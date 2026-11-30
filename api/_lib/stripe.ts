import Stripe from 'stripe';
import { OrderError, type Order, type StoreSettings } from '../../shared/types.js';

let client: Stripe | undefined;

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new OrderError('O pagamento online ainda não está configurado.', 503);
  return (client ??= new Stripe(key));
}

/** Hora de Lisboa ("AAAA-MM-DD HH:mm") em milissegundos, com precisão suficiente para comparar antecedências. */
function slotToMs(slot: string): number {
  const utc = Date.parse(`${slot.replace(' ', 'T')}:00Z`);
  const shown = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'medium' })
    .format(new Date(utc));
  return utc - (Date.parse(`${shown.replace(' ', 'T')}Z`) - utc);
}

export async function createCheckout(order: Order, settings: StoreSettings, appUrl: string) {
  // uma referência Multibanco pode demorar dias a ser paga: só serve para recolhas com antecedência
  const soon = slotToMs(order.pickupSlot) - Date.now() < settings.multibancoMinHours * 3_600_000;
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    locale: 'pt',
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    line_items: order.lines.map((line) => ({
      quantity: 1,
      price_data: { currency: 'eur', unit_amount: line.total, product_data: { name: `${line.quantity}× ${line.name}`.slice(0, 250) } },
    })).filter((item) => item.price_data.unit_amount > 0),
    ...(soon ? { excluded_payment_method_types: ['multibanco' as const] } : {}),
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${appUrl}/pedido/${order.id}?pagamento=ok`,
    cancel_url: `${appUrl}/pedido/${order.id}?pagamento=interrompido`,
  }, { idempotencyKey: `checkout-${order.id}` });
  if (!session.url) throw new OrderError('Não foi possível iniciar o pagamento.', 502);
  return { sessionId: session.id, checkoutUrl: session.url };
}
