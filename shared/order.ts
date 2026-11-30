import { isValidNif, isValidPhone, normalizePhone } from './format.js';
import { priceCart } from './pricing.js';
import { asapSlot, pickupDays } from './time.js';
import { OrderError, type Order, type OrderRequest, type OrderStatus, type StoreData } from './types.js';

export const MAX_ACTIVE_ORDERS = 3;
export const ACTIVE: OrderStatus[] = ['awaiting_payment', 'received', 'preparing', 'ready'];

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Confirma a forma do pedido recebido pela rede antes de o processar. */
export function parseOrderRequest(body: unknown): OrderRequest {
  const b = body as Partial<OrderRequest> | null;
  const strings = (v: unknown) => Array.isArray(v) && v.length <= 40 && v.every((x) => typeof x === 'string');
  if (
    !b || typeof b !== 'object' || typeof b.requestId !== 'string' || !/^[\w-]{8,64}$/.test(b.requestId) ||
    !Array.isArray(b.lines) || b.lines.length > 30 || typeof b.pickup !== 'string' ||
    (b.payment !== 'counter' && b.payment !== 'online') || !Number.isInteger(b.expectedTotal) ||
    !b.customer || typeof b.customer !== 'object'
  ) throw new OrderError('Pedido inválido.');
  const lines = b.lines.map((l) => {
    if (!l || typeof l.productId !== 'string' || typeof l.quantity !== 'number') throw new OrderError('Pedido inválido.');
    if (l.halves !== undefined && (!Array.isArray(l.halves) || l.halves.some((h) => !h || typeof h.productId !== 'string' || !strings(h.removed) || !strings(h.extras)))) {
      throw new OrderError('Pedido inválido.');
    }
    return {
      id: text(l.id, 64), productId: l.productId, quantity: l.quantity, note: text(l.note, 140),
      ...(l.sizeId ? { sizeId: text(l.sizeId, 64) } : {}),
      ...(l.doughId ? { doughId: text(l.doughId, 64) } : {}),
      ...(l.halves ? { halves: l.halves.map((h) => ({ productId: h.productId, removed: [...h.removed], extras: [...h.extras] })) } : {}),
    };
  });
  return {
    requestId: b.requestId, lines, pickup: b.pickup, payment: b.payment, expectedTotal: b.expectedTotal as number,
    customer: { name: text(b.customer.name, 60), phone: text(b.customer.phone, 24), nif: text(b.customer.nif, 9) },
    notes: text(b.notes, 280),
  };
}

export interface BuildContext {
  data: StoreData;
  nowMs: number;
  slotCounts: Record<string, number>;
  uid: string;
  orderId: string;
  /** número sequencial do dia de recolha */
  sequence: (date: string) => number;
  activeOrders: number;
}

export function resolveSlot(req: OrderRequest, ctx: Pick<BuildContext, 'data' | 'nowMs' | 'slotCounts'>): string {
  const { settings } = ctx.data;
  if (req.pickup === 'asap') {
    const slot = asapSlot(settings, ctx.nowMs, ctx.slotCounts);
    if (!slot) throw new OrderError('Já não há recolhas imediatas hoje. Escolha uma hora para outro dia.', 409);
    return slot.key;
  }
  const slot = pickupDays(settings, ctx.nowMs, ctx.slotCounts).flatMap((d) => d.slots).find((s) => s.key === req.pickup);
  if (!slot) throw new OrderError('Essa hora de recolha já não está disponível. Escolha outra.', 409);
  if (slot.full) throw new OrderError('Essa hora ficou completa. Escolha outra.', 409);
  return slot.key;
}

export function buildOrder(req: OrderRequest, ctx: BuildContext): Order {
  const { settings } = ctx.data;
  if (!settings.acceptingOrders) throw new OrderError('De momento não estamos a aceitar encomendas online.', 409);
  if (req.customer.name.length < 2) throw new OrderError('Indique o seu nome.');
  if (!isValidPhone(req.customer.phone)) throw new OrderError('Indique um número de telefone válido.');
  if (req.customer.nif && !isValidNif(req.customer.nif)) throw new OrderError('O NIF não é válido. Corrija-o ou deixe o campo vazio.');
  if (req.payment === 'counter' && !settings.allowCounterPayment) throw new OrderError('O pagamento no balcão não está disponível.', 409);
  if (req.payment === 'online' && !settings.allowOnlinePayment) throw new OrderError('O pagamento online não está disponível.', 409);
  if (ctx.activeOrders >= MAX_ACTIVE_ORDERS) {
    throw new OrderError(`Já tem ${MAX_ACTIVE_ORDERS} encomendas em curso. Contacte a pizzaria para pedir mais.`, 429);
  }
  const pickupSlot = resolveSlot(req, ctx);
  const date = pickupSlot.slice(0, 10);
  const priced = priceCart(ctx.data, req.lines, date);
  if (priced.total !== req.expectedTotal) {
    throw new OrderError('Os preços ou promoções mudaram. Reveja o total antes de confirmar.', 409);
  }
  if (req.payment === 'online' && priced.total < 50) throw new OrderError('O pagamento online exige um mínimo de 0,50 €.');
  return {
    id: ctx.orderId,
    code: String(ctx.sequence(date)).padStart(3, '0'),
    ownerUid: ctx.uid,
    customer: { ...req.customer, phone: normalizePhone(req.customer.phone) },
    ...priced,
    pickupSlot,
    notes: req.notes,
    payment: { method: req.payment, status: 'pending' },
    status: req.payment === 'online' ? 'awaiting_payment' : 'received',
    createdAt: ctx.nowMs,
    updatedAt: ctx.nowMs,
  };
}

const STAFF_FLOW: Record<OrderStatus, OrderStatus[]> = {
  awaiting_payment: ['cancelled'],
  received: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['collected', 'cancelled'],
  collected: [],
  cancelled: [],
};

export function canTransition(order: Order, next: OrderStatus, actor: 'staff' | 'owner'): boolean {
  if (actor === 'staff') return STAFF_FLOW[order.status].includes(next);
  // o cliente só pode desistir antes de a cozinha começar e sem dinheiro já movimentado
  if (next !== 'cancelled') return false;
  if (order.status === 'awaiting_payment') return order.payment.status === 'pending';
  return order.status === 'received' && order.payment.method === 'counter';
}

export function applyTransition(order: Order, next: OrderStatus, actor: 'staff' | 'owner', nowMs: number): Order {
  if (!canTransition(order, next, actor)) throw new OrderError('Essa alteração já não é possível para esta encomenda.', 409);
  const payment = { ...order.payment };
  if (next === 'collected' && payment.method === 'counter') payment.status = 'paid';
  if (next === 'cancelled' && payment.status === 'paid') payment.refundNeeded = true;
  return { ...order, status: next, payment, updatedAt: nowMs };
}

export type PaymentEvent = 'paid' | 'processing' | 'failed';

/** Efeito de um aviso do fornecedor de pagamentos. É idempotente porque os avisos podem repetir-se. */
export function applyPayment(order: Order, event: PaymentEvent, nowMs: number): { order: Order; releaseSlot: boolean } {
  if (order.payment.status === 'paid') return { order, releaseSlot: false };
  const payment = { ...order.payment };
  let status = order.status;
  let releaseSlot = false;
  if (event === 'paid') {
    payment.status = 'paid';
    if (status === 'awaiting_payment') status = 'received';
    else if (status === 'cancelled') payment.refundNeeded = true;
  } else if (event === 'processing') {
    if (status === 'awaiting_payment') payment.status = 'processing';
  } else {
    payment.status = 'failed';
    if (status === 'awaiting_payment') { status = 'cancelled'; releaseSlot = true; }
  }
  return { order: { ...order, payment, status, updatedAt: nowMs }, releaseSlot };
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'A aguardar pagamento',
  received: 'Recebida',
  preparing: 'Em preparação',
  ready: 'Pronta para levantar',
  collected: 'Levantada',
  cancelled: 'Cancelada',
};
