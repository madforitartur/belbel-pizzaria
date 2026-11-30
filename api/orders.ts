import { parseOrderRequest } from '../shared/order.js';
import { OrderError } from '../shared/types.js';
import { db, requireUser } from './_lib/firebase.js';
import { handle, json, readJson } from './_lib/http.js';
import { changeStatus, createOrder } from './_lib/orders.js';
import { createCheckout, stripeConfigured } from './_lib/stripe.js';

export function POST(request: Request) {
  return handle(async () => {
    const uid = await requireUser(request);
    const req = parseOrderRequest(await readJson(request));
    if (req.payment === 'online' && !stripeConfigured()) {
      throw new OrderError('O pagamento online ainda não está disponível. Escolha pagar no balcão.', 503);
    }
    const store = db();
    const { order, data } = await createOrder(store, uid, req, Date.now());
    if (order.payment.method !== 'online' || order.status !== 'awaiting_payment') return json({ orderId: order.id });
    if (order.payment.checkoutUrl) return json({ orderId: order.id, checkoutUrl: order.payment.checkoutUrl });
    try {
      const appUrl = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, '');
      const checkout = await createCheckout(order, data.settings, appUrl);
      await store.collection('orders').doc(order.id).update({
        'payment.sessionId': checkout.sessionId, 'payment.checkoutUrl': checkout.checkoutUrl,
      });
      return json({ orderId: order.id, checkoutUrl: checkout.checkoutUrl });
    } catch (error) {
      console.error(error);
      await changeStatus(store, order.id, 'cancelled', 'staff', Date.now());
      throw new OrderError('Não foi possível iniciar o pagamento. Tente novamente ou pague no balcão.', 502);
    }
  });
}
