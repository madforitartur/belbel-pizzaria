import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { money } from '../../shared/format';
import { STATUS_LABEL, canTransition } from '../../shared/order';
import { slotLabel } from '../../shared/time';
import type { Order, OrderStatus } from '../../shared/types';
import { ErrorText, Loading, Page, useAction } from '../ui/bits';
import { useApp, useNow } from '../ui/store';

const STEPS: OrderStatus[] = ['received', 'preparing', 'ready', 'collected'];

export default function OrderPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const { backend, user, data } = useApp();
  const now = useNow();
  const action = useAction();
  const [order, setOrder] = useState<Order | null>();
  const [failed, setFailed] = useState(false);
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'denied'));
  const previous = useRef<OrderStatus | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    setFailed(false);
    return backend.watchOrder(id, setOrder, () => setFailed(true));
  }, [backend, id, user?.uid]);

  useEffect(() => {
    if (order?.status === 'ready' && previous.current && previous.current !== 'ready') {
      navigator.vibrate?.([200, 100, 200]);
      if (permission === 'granted') {
        navigator.serviceWorker?.ready.then((r) => r.showNotification('A sua encomenda está pronta', { body: `Número ${order.code}. Pode vir levantar.`, icon: '/icons/icon-192.png' }));
      }
    }
    previous.current = order?.status;
  }, [order?.status]);

  if (failed || order === null || user === null) {
    return <Page title="Encomenda não encontrada"><p>Só é possível ver uma encomenda no dispositivo ou na conta em que foi feita.</p><Link className="button" to="/pedidos">As minhas encomendas</Link></Page>;
  }
  if (!order) return <Loading label="A procurar a encomenda…" />;

  const waiting = order.status === 'awaiting_payment';
  const cancelled = order.status === 'cancelled';
  const step = STEPS.indexOf(order.status);

  return (
    <Page title={cancelled ? 'Encomenda cancelada' : waiting ? 'Falta o pagamento' : order.status === 'ready' ? 'Está pronta!' : 'Encomenda confirmada'}>
      <div className={`ticket ${cancelled ? 'ticket-void' : ''}`}>
        <div className="ticket-inner">
          <p>Número de recolha</p>
          <p className="ticket-code">{order.code}</p>
          <p className="ticket-when">{slotLabel(order.pickupSlot, now)}</p>
          <p aria-live="polite">{STATUS_LABEL[order.status]}</p>
        </div>
      </div>

      {waiting && (
        <div className="stack">
          <p>{order.payment.status === 'processing'
            ? 'A referência foi emitida. A encomenda só avança para a cozinha depois de o pagamento ser confirmado.'
            : params.get('pagamento') === 'ok' ? 'A confirmar o pagamento. Esta página atualiza sozinha.'
            : 'A cozinha só recebe a encomenda depois do pagamento. A ligação de pagamento expira ao fim de 30 minutos.'}</p>
          {order.payment.status === 'pending' && order.payment.checkoutUrl && params.get('pagamento') !== 'ok' && (
            <a className="button" href={order.payment.checkoutUrl}>Pagar {money(order.total)}</a>
          )}
        </div>
      )}
      {cancelled && order.payment.refundNeeded && <p className="notice">O pagamento será devolvido pela pizzaria. Se tiver dúvidas, contacte-nos.</p>}

      {step >= 0 && (
        <ol className="progress">
          {STEPS.map((s, i) => <li key={s} className={i <= step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{STATUS_LABEL[s]}</li>)}
        </ol>
      )}
      {step >= 0 && step < 2 && permission === 'default' && (
        <p><button className="button button-quiet" onClick={() => Notification.requestPermission().then(setPermission)}>Avisar-me quando estiver pronta</button>
          <small className="muted">O aviso funciona com a aplicação aberta.</small></p>
      )}

      <h2>Resumo</h2>
      <ul className="cart-lines">
        {order.lines.map((l, i) => (
          <li key={i}>
            <div className="row spread"><strong>{l.quantity}× {l.name}</strong><span className="price">{money(l.total)}</span></div>
            {l.details.map((d, j) => <small key={j}>{d}</small>)}
          </li>
        ))}
      </ul>
      <div className="totals">
        <p className="grand"><span>Total</span><span>{money(order.total)}</span></p>
        <p><span>Pagamento</span><span>{order.payment.status === 'paid' ? 'Pago' : order.payment.method === 'counter' ? 'No balcão' : 'Por confirmar'}</span></p>
      </div>
      <p className="muted">Este resumo não substitui a fatura.</p>
      {data?.settings.phone && <p>Alguma dúvida? Ligue para <a href={`tel:${data.settings.phone}`}>{data.settings.phone}</a>.</p>}
      <ErrorText>{action.error}</ErrorText>
      {canTransition(order, 'cancelled', 'owner') && (
        <button className="link danger" disabled={action.busy} onClick={() => confirm('Cancelar esta encomenda?') && action.run(() => backend.setOrderStatus(order.id, 'cancelled'))}>
          Cancelar encomenda
        </button>
      )}
    </Page>
  );
}
