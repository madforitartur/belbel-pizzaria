import type Stripe from 'stripe';
import type { PaymentEvent } from '../shared/order.js';
import { OrderError } from '../shared/types.js';
import { db } from './_lib/firebase.js';
import { handle, json } from './_lib/http.js';
import { recordPayment } from './_lib/orders.js';
import { stripe } from './_lib/stripe.js';

export function paymentEventFor(event: Stripe.Event): PaymentEvent | null {
  switch (event.type) {
    case 'checkout.session.completed':
      return event.data.object.payment_status === 'paid' ? 'paid' : 'processing';
    case 'checkout.session.async_payment_succeeded': return 'paid';
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': return 'failed';
    default: return null;
  }
}

export function POST(request: Request) {
  return handle(async () => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const signature = request.headers.get('stripe-signature');
    if (!secret || !signature) throw new OrderError('Aviso de pagamento sem assinatura.', 400);
    // a assinatura é calculada sobre o corpo original, sem o reinterpretar
    const raw = await request.text();
    let event: Stripe.Event;
    try {
      event = await stripe().webhooks.constructEventAsync(raw, signature, secret);
    } catch {
      throw new OrderError('Assinatura inválida.', 400);
    }
    const result = paymentEventFor(event);
    if (result) {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (orderId) await recordPayment(db(), orderId, session.id, session.amount_total, result, Date.now());
    }
    return json({ received: true });
  });
}
