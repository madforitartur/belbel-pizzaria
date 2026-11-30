import { useEffect, useRef, useState } from 'react';
import { money } from '../../shared/format';
import { STATUS_LABEL } from '../../shared/order';
import { lisbonNow, slotLabel } from '../../shared/time';
import type { Order, OrderStatus } from '../../shared/types';
import { ErrorText, useAction } from '../ui/bits';
import { useApp, useNow } from '../ui/store';

const COLUMNS: { status: OrderStatus; title: string; next: OrderStatus; action: string }[] = [
  { status: 'received', title: 'Novas', next: 'preparing', action: 'Começar a preparar' },
  { status: 'preparing', title: 'Em preparação', next: 'ready', action: 'Marcar como pronta' },
  { status: 'ready', title: 'Prontas', next: 'collected', action: 'Entregue ao cliente' },
];

function chime(ctx: AudioContext) {
  [880, 1175, 880, 1175].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = ctx.currentTime + i * 0.22;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.21);
  });
}

export default function Kitchen() {
  const { backend } = useApp();
  const now = useNow();
  const action = useAction();
  const [orders, setOrders] = useState<Order[]>();
  const [loadError, setLoadError] = useState('');
  const [sound, setSound] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [printing, setPrinting] = useState<Order>();
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => backend.watchStaffOrders(
    (list) => { setOrders(list); setLoadError(''); },
    () => setLoadError('Perdeu-se a ligação às encomendas. Atualize a página.'),
  ), [backend]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  // manter o ecrã ligado enquanto o painel está aberto
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined;
    const request = () => {
      if (document.visibilityState === 'visible') {
        (navigator as { wakeLock?: { request(t: 'screen'): Promise<typeof lock> } }).wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => { document.removeEventListener('visibilitychange', request); void lock?.release(); };
  }, []);

  const today = lisbonNow(now).date;
  const waitingToday = orders?.some((o) => o.status === 'received' && o.pickupSlot.slice(0, 10) <= today) ?? false;

  useEffect(() => {
    if (!orders) return;
    const incoming = orders.filter((o) => o.status === 'received').map((o) => o.id);
    if (seen.current && sound && audio.current && incoming.some((id) => !seen.current!.has(id))) chime(audio.current);
    seen.current = new Set(incoming);
  }, [orders]);

  // o alerta repete até alguém começar a preparar
  useEffect(() => {
    if (!sound || !waitingToday) return;
    const id = setInterval(() => audio.current && chime(audio.current), 15_000);
    return () => clearInterval(id);
  }, [sound, waitingToday]);

  useEffect(() => {
    if (!printing) return;
    window.print();
    setPrinting(undefined);
  }, [printing]);

  function toggleSound() {
    if (!sound) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
      chime(audio.current);
    }
    setSound(!sound);
  }

  const move = (o: Order, status: OrderStatus) => action.run(() => backend.setOrderStatus(o.id, status));
  const bySlot = (a: Order, b: Order) => a.pickupSlot.localeCompare(b.pickupSlot) || a.createdAt - b.createdAt;
  const current = (orders ?? []).filter((o) => o.pickupSlot.slice(0, 10) <= today).sort(bySlot);
  const future = (orders ?? []).filter((o) => o.pickupSlot.slice(0, 10) > today && !['cancelled', 'collected'].includes(o.status)).sort(bySlot);
  const unpaid = current.filter((o) => o.status === 'awaiting_payment');
  const done = current.filter((o) => o.pickupSlot.startsWith(today) && ['cancelled', 'collected'].includes(o.status));
  const refunds = (orders ?? []).filter((o) => o.payment.refundNeeded);

  const card = (o: Order, column?: (typeof COLUMNS)[number]) => (
    <article key={o.id} className="kcard">
      <header>
        <span className="kcode">{o.code}</span>
        <span>{slotLabel(o.pickupSlot, now)}</span>
      </header>
      <p><strong>{o.customer.name}</strong> <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></p>
      <ul>
        {o.lines.map((l, i) => <li key={i}><strong>{l.quantity}× {l.name}</strong>{l.details.map((d, j) => <span key={j}>{d}</span>)}</li>)}
      </ul>
      {o.notes && <p className="knote">{o.notes}</p>}
      <p className={o.payment.status === 'paid' ? 'paid' : 'due'}>
        {o.payment.status === 'paid' ? `Pago ${money(o.total)}` : o.payment.method === 'counter' ? `Cobrar ${money(o.total)}` : `Pagamento por confirmar, ${money(o.total)}`}
        {o.customer.nif && `. NIF ${o.customer.nif}`}
      </p>
      <div className="row">
        {column && <button className="button" disabled={action.busy} onClick={() => move(o, column.next)}>{column.action}</button>}
        <button className="link" onClick={() => setPrinting(o)}>Imprimir talão</button>
        <button className="link danger" disabled={action.busy} onClick={() => confirm(`Cancelar a encomenda ${o.code} de ${o.customer.name}?`) && move(o, 'cancelled')}>Cancelar</button>
      </div>
    </article>
  );

  return (
    <div className="kitchen">
      <div className="row spread">
        <h1>Encomendas</h1>
        <button className={sound ? 'button' : 'button button-quiet'} aria-pressed={sound} onClick={toggleSound}>{sound ? 'Som ligado' : 'Ligar som'}</button>
      </div>
      {!online && <p className="error" role="alert">Sem internet. As encomendas novas não aparecem até a ligação voltar.</p>}
      {!sound && <p className="notice">Ligue o som para ouvir as encomendas novas.</p>}
      <ErrorText>{loadError || action.error}</ErrorText>
      {refunds.length > 0 && <p className="error">Devolver o pagamento no painel da Stripe: {refunds.map((o) => `${o.code} (${o.customer.name}, ${money(o.total)}, ${o.pickupSlot.slice(0, 10)})`).join('; ')}.</p>}
      <div className="columns">
        {COLUMNS.map((c) => {
          const list = current.filter((o) => o.status === c.status);
          return (
            <section key={c.status} className={`column column-${c.status}`}>
              <h2>{c.title} <span>{list.length}</span></h2>
              {list.map((o) => card(o, c))}
              {!list.length && <p className="muted">Nada aqui.</p>}
            </section>
          );
        })}
      </div>
      {unpaid.length > 0 && <details><summary>A aguardar pagamento ({unpaid.length}). Não preparar</summary>{unpaid.map((o) => card(o))}</details>}
      {future.length > 0 && <details><summary>Próximos dias ({future.length})</summary>{future.map((o) => card(o, COLUMNS.find((c) => c.status === o.status)))}</details>}
      {done.length > 0 && (
        <details><summary>Concluídas hoje ({done.length})</summary>
          <ul>{done.map((o) => <li key={o.id}>{o.code}, {o.customer.name}, {money(o.total)}, {STATUS_LABEL[o.status].toLowerCase()}</li>)}</ul>
        </details>
      )}
      {printing && (
        <div className="print-ticket">
          <h2>Bel Bel — {printing.code}</h2>
          <p>{slotLabel(printing.pickupSlot, now)} ({printing.pickupSlot})</p>
          <p>{printing.customer.name}, {printing.customer.phone}</p>
          {printing.lines.map((l, i) => <div key={i}><strong>{l.quantity}× {l.name}</strong>{l.details.map((d, j) => <div key={j}>{d}</div>)}</div>)}
          {printing.notes && <p>Obs.: {printing.notes}</p>}
          <p><strong>{money(printing.total)} — {printing.payment.status === 'paid' ? 'PAGO' : 'POR PAGAR'}</strong></p>
          {printing.customer.nif && <p>NIF {printing.customer.nif}</p>}
          <p>Este talão não é uma fatura.</p>
        </div>
      )}
    </div>
  );
}
