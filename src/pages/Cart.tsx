import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isValidNif, isValidPhone, money } from '../../shared/format';
import { priceLine } from '../../shared/pricing';
import { WEEKDAYS, addDays, asapSlot, lisbonNow, pickupDays, slotLabel, weekdayOf } from '../../shared/time';
import type { Customer, PaymentMethod } from '../../shared/types';
import { NetworkError } from '../data/backend';
import { load, newId, save } from '../data/storage';
import { Choice, ErrorText, Page, Stepper, useAction } from '../ui/bits';
import { useApp, useNow } from '../ui/store';

export default function Cart() {
  const { data, cart, updateLine, removeLine, replaceCart, backend, slotCounts, payments, user } = useApp();
  const { settings } = data!;
  const now = useNow();
  const navigate = useNavigate();
  const action = useAction();
  const [customer, setCustomer] = useState<Customer>(() => load('belbel-customer', { name: '', phone: '', nif: '' }));
  const [remember, setRemember] = useState(() => load('belbel-customer', null) !== null);
  const [when, setWhen] = useState<'asap' | 'later'>('asap');
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [notes, setNotes] = useState('');
  // o mesmo identificador em repetições evita encomendas duplicadas
  const requestId = useRef(newId());
  useEffect(() => { requestId.current = newId(); }, [cart, when, slot, method, notes, customer]);
  useEffect(() => { if (!customer.name && user?.name) setCustomer((c) => ({ ...c, name: user.name })); }, [user?.name]);

  const days = pickupDays(settings, now, slotCounts);
  const asap = asapSlot(settings, now, slotCounts);
  const mode = asap ? when : 'later';
  const selectedDay = days.find((d) => d.date === day) ?? days[0];
  const selectedSlot = selectedDay?.slots.find((s) => s.key === slot && !s.full);
  const pickupDate = mode === 'asap' ? lisbonNow(now).date : selectedDay?.date ?? lisbonNow(now).date;

  const priced = cart.map((line) => {
    try { return { line, result: priceLine(data!, line, pickupDate), error: '' }; }
    catch (e) { return { line, result: null, error: (e as Error).message }; }
  });
  const total = priced.reduce((n, p) => n + (p.result?.total ?? 0), 0);
  const discount = priced.reduce((n, p) => n + (p.result?.discount ?? 0), 0);

  const methods: { id: PaymentMethod; title: string; detail: string }[] = [
    ...(settings.allowOnlinePayment && payments.online ? [{ id: 'online' as const, title: 'Pagar agora', detail: backend.mode === 'demo' ? 'Simulado nesta demonstração' : 'Cartão, MB WAY, Apple Pay, Google Pay ou Multibanco' }] : []),
    ...(settings.allowCounterPayment ? [{ id: 'counter' as const, title: 'Pagar no balcão', detail: 'Quando levantar a encomenda' }] : []),
  ];
  const payment = methods.find((m) => m.id === method)?.id ?? methods[0]?.id;

  const problem = !settings.acceptingOrders ? 'As encomendas online estão em pausa. Contacte a pizzaria.'
    : priced.some((p) => p.error) ? 'Resolva os artigos assinalados no carrinho.'
    : !days.length ? 'Não há horas de recolha disponíveis.'
    : !payment ? 'Não há métodos de pagamento disponíveis. Contacte a pizzaria.' : '';

  if (!cart.length) {
    return <Page title="Carrinho"><p>O carrinho está vazio.</p><Link className="button" to="/menu">Escolher no menu</Link></Page>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (customer.name.trim().length < 2) return action.setError('Indique o seu nome.');
    if (!isValidPhone(customer.phone)) return action.setError('Indique um número de telemóvel válido, por exemplo 912 345 678.');
    if (customer.nif && !isValidNif(customer.nif)) return action.setError('O NIF não é válido. Corrija-o ou deixe o campo vazio.');
    if (mode === 'later' && !selectedSlot) return action.setError('Escolha a hora de recolha.');
    await action.run(async () => {
      save('belbel-customer', remember ? customer : null);
      const result = await backend.createOrder({
        requestId: requestId.current, lines: cart, customer, notes, payment: payment!,
        pickup: mode === 'asap' ? 'asap' : selectedSlot!.key, expectedTotal: total,
      }).catch((error) => {
        if (!(error instanceof NetworkError)) requestId.current = newId();
        throw error;
      });
      replaceCart([]);
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
      else navigate(`/pedido/${result.orderId}`);
    });
  }

  const dayName = (date: string) => {
    const today = lisbonNow(now).date;
    return date === today ? 'Hoje' : date === addDays(today, 1) ? 'Amanhã' : `${WEEKDAYS[weekdayOf(date)]} ${date.slice(8)}/${date.slice(5, 7)}`;
  };

  return (
    <Page title="Carrinho" wide>
      <div className="checkout">
        <section aria-label="Artigos">
          <ul className="cart-lines">
            {priced.map(({ line, result, error }) => {
              const product = data!.products.find((p) => p.id === line.productId);
              return (
                <li key={line.id}>
                  <div className="row spread">
                    <strong>{result?.name ?? product?.name ?? 'Produto removido'}</strong>
                    <span className="price">{result ? money(result.total) : ''}</span>
                  </div>
                  {result?.details.map((d, i) => <small key={i}>{d}</small>)}
                  <ErrorText>{error}</ErrorText>
                  <div className="row">
                    <Stepper value={line.quantity} onChange={(q) => updateLine(line.id, { quantity: q })} label={`Quantidade de ${product?.name}`} />
                    {product && <Link className="link" to={`/produto/${product.id}?linha=${line.id}`}>Alterar</Link>}
                    <button type="button" className="link" onClick={() => removeLine(line.id)}>Remover</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link className="link" to="/menu">Adicionar mais artigos</Link>
        </section>

        <form onSubmit={submit} className="stack" noValidate>
          <fieldset>
            <legend>Quando vem levantar?</legend>
            <Choice name="when" title="O mais rápido possível" detail={asap ? `Cerca das ${asap.time}` : 'Indisponível hoje'} disabled={!asap} checked={mode === 'asap'} onChange={() => setWhen('asap')} />
            <Choice name="when" title="Escolher dia e hora" checked={mode === 'later'} onChange={() => setWhen('later')} />
            {mode === 'later' && selectedDay && (
              <>
                <label className="field">Dia
                  <select value={selectedDay.date} onChange={(e) => { setDay(e.target.value); setSlot(''); }}>
                    {days.map((d) => <option key={d.date} value={d.date}>{dayName(d.date)}</option>)}
                  </select>
                </label>
                <div className="slots" role="radiogroup" aria-label="Hora de recolha">
                  {selectedDay.slots.map((s) => (
                    <button type="button" role="radio" aria-checked={selectedSlot?.key === s.key} key={s.key} disabled={s.full} onClick={() => setSlot(s.key)}>
                      {s.time}{s.full && <small>cheio</small>}
                    </button>
                  ))}
                </div>
              </>
            )}
          </fieldset>
          <fieldset>
            <legend>Os seus dados</legend>
            <label className="field">Nome
              <input autoComplete="name" maxLength={60} value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
            </label>
            <label className="field">Telemóvel
              <input type="tel" autoComplete="tel" inputMode="tel" maxLength={24} value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
            </label>
            <label className="field">NIF para a fatura (opcional)
              <input inputMode="numeric" maxLength={9} value={customer.nif} onChange={(e) => setCustomer({ ...customer, nif: e.target.value.replace(/\D/g, '') })} />
            </label>
            <label className="field">Observações (opcional)
              <textarea maxLength={280} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <Choice type="checkbox" name="remember" title="Guardar os meus dados neste dispositivo" checked={remember} onChange={setRemember} />
          </fieldset>
          <fieldset>
            <legend>Pagamento</legend>
            {methods.map((m) => <Choice key={m.id} name="payment" title={m.title} detail={m.detail} checked={payment === m.id} onChange={() => setMethod(m.id)} />)}
            {payment === 'online' && payments.testMode && backend.mode !== 'demo' && <p className="notice">Pagamentos em modo de teste: não há cobrança real.</p>}
          </fieldset>

          <div className="totals">
            {discount > 0 && <p><span>Desconto</span><span>−{money(discount)}</span></p>}
            <p className="grand"><span>Total</span><span>{money(total)}</span></p>
            {mode === 'later' && selectedSlot && <p><span>Recolha</span><span>{slotLabel(selectedSlot.key, now)}</span></p>}
          </div>
          <ErrorText>{action.error || problem}</ErrorText>
          <button className="button button-large" disabled={action.busy || !!problem}>
            {action.busy ? 'A enviar…' : payment === 'online' ? 'Encomendar e pagar' : 'Encomendar'}
          </button>
          <p className="muted">Ao encomendar, os dados são usados apenas para preparar e entregar o pedido. <Link to="/privacidade">Privacidade</Link></p>
        </form>
      </div>
    </Page>
  );
}
