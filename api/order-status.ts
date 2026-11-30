import { canTransition } from '../shared/order.js';
import { OrderError, type Order, type OrderStatus } from '../shared/types.js';
import { db, requireUser } from './_lib/firebase.js';
import { handle, json, readJson } from './_lib/http.js';
import { changeStatus, isStaff } from './_lib/orders.js';
import { stripe } from './_lib/stripe.js';

const STATUSES: OrderStatus[] = ['preparing', 'ready', 'collected', 'cancelled'];

export function POST(request: Request) {
  return handle(async () => {
    const uid = await requireUser(request);
    const body = (await readJson(request)) as { orderId?: unknown; status?: unknown };
    const { orderId, status } = body ?? {};
    if (typeof orderId !== 'string' || !/^[\w-]{1,200}$/.test(orderId) || !STATUSES.includes(status as OrderStatus)) {
      throw new OrderError('Pedido inválido.');
    }
    const store = db();
    const snap = await store.collection('orders').doc(orderId).get();
    const order = snap.data() as Order | undefined;
    const staff = await isStaff(store, uid);
    if (!order || (!staff && order.ownerUid !== uid)) throw new OrderError('Encomenda não encontrada.', 404);
    const actor = staff ? 'staff' : 'owner';
    if (!canTransition(order, status as OrderStatus, actor)) {
      throw new OrderError('Essa alteração já não é possível para esta encomenda.', 409);
    }
    // fechar a sessão de pagamento antes de cancelar impede cobranças de encomendas canceladas
    if (status === 'cancelled' && order.status === 'awaiting_payment' && order.payment.sessionId) {
      const session = await stripe().checkout.sessions.retrieve(order.payment.sessionId);
      if (session.status === 'open') await stripe().checkout.sessions.expire(session.id);
      else if (session.status === 'complete' && !staff) {
        throw new OrderError('O pagamento já foi iniciado. Contacte a pizzaria para cancelar.', 409);
      }
    }
    const updated = await changeStatus(store, orderId, status as OrderStatus, actor, Date.now()).catch(async (error) => {
      // o aviso de expiração do Stripe pode ter cancelado a encomenda entretanto
      const latest = (await store.collection('orders').doc(orderId).get()).data() as Order;
      if (status === 'cancelled' && latest.status === 'cancelled') return latest;
      throw error;
    });
    return json({ status: updated.status });
  });
}
