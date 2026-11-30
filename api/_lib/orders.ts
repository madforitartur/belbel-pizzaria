import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { ACTIVE, applyPayment, applyTransition, buildOrder, resolveSlot, type PaymentEvent } from '../../shared/order.js';
import {
  OrderError, type CatalogConfig, type Order, type OrderRequest, type OrderStatus, type Product,
  type Promotion, type StoreData, type StoreSettings,
} from '../../shared/types.js';

async function readStore(db: Firestore, tx: Transaction): Promise<StoreData> {
  const [settings, catalog, products, promotions] = await Promise.all([
    tx.get(db.doc('settings/store')), tx.get(db.doc('catalog/config')),
    tx.get(db.collection('products')), tx.get(db.collection('promotions')),
  ]);
  if (!settings.exists || !catalog.exists) throw new OrderError('A loja ainda não está configurada.', 503);
  return {
    settings: settings.data() as StoreSettings,
    catalog: catalog.data() as CatalogConfig,
    products: products.docs.map((d) => ({ ...(d.data() as Product), id: d.id })),
    promotions: promotions.docs.map((d) => ({ ...(d.data() as Promotion), id: d.id })),
  };
}

const releaseSlot = (db: Firestore, tx: Transaction, slot: string) =>
  tx.set(db.doc(`slots/${slot}`), { date: slot.slice(0, 10), count: FieldValue.increment(-1) }, { merge: true });

/** Cria a encomenda numa transação: preços, capacidade e numeração são verificados em conjunto. */
export async function createOrder(db: Firestore, uid: string, req: OrderRequest, nowMs: number): Promise<{ order: Order; data: StoreData; created: boolean }> {
  const orderId = `${uid}_${req.requestId}`;
  const ref = db.collection('orders').doc(orderId);
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    const data = await readStore(db, tx);
    // repetir o mesmo pedido (rede instável, duplo toque) devolve a encomenda já criada
    if (existing.exists) return { order: existing.data() as Order, data, created: false };

    const mine = await tx.get(db.collection('orders').where('ownerUid', '==', uid));
    const activeOrders = mine.docs.filter((d) => ACTIVE.includes((d.data() as Order).status)).length;

    // a hora é resolvida primeiro para ler o contador desse intervalo e desse dia
    const today = new Date(nowMs - 86_400_000).toISOString().slice(0, 10);
    const slots = await tx.get(db.collection('slots').where('date', '>=', today));
    const slotCounts = Object.fromEntries(slots.docs.map((d) => [d.id, Number(d.data().count) || 0]));
    const slot = resolveSlot(req, { data, nowMs, slotCounts });
    const counterRef = db.doc(`counters/${slot.slice(0, 10)}`);
    const sequence = (Number((await tx.get(counterRef)).data()?.last) || 0) + 1;

    const order = buildOrder(req, { data, nowMs, slotCounts, uid, orderId, activeOrders, sequence: () => sequence });
    tx.create(ref, order);
    tx.set(counterRef, { last: sequence });
    tx.set(db.doc(`slots/${slot}`), { date: slot.slice(0, 10), count: (slotCounts[slot] ?? 0) + 1 });
    return { order, data, created: true };
  });
}

export async function isStaff(db: Firestore, uid: string) {
  return (await db.doc(`staff/${uid}`).get()).exists;
}

export async function changeStatus(
  db: Firestore, orderId: string, next: OrderStatus, actor: 'staff' | 'owner', nowMs: number,
): Promise<Order> {
  const ref = db.collection('orders').doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new OrderError('Encomenda não encontrada.', 404);
    const updated = applyTransition(snap.data() as Order, next, actor, nowMs);
    tx.set(ref, updated);
    if (next === 'cancelled') releaseSlot(db, tx, updated.pickupSlot);
    return updated;
  });
}

export async function recordPayment(
  db: Firestore, orderId: string, sessionId: string, amount: number | null, event: PaymentEvent, nowMs: number,
): Promise<void> {
  const ref = db.collection('orders').doc(orderId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const current = snap.data() as Order;
    if (current.payment.method !== 'online') return;
    if (current.payment.sessionId && current.payment.sessionId !== sessionId) return;
    if (event === 'paid' && amount !== current.total) {
      throw new Error(`Valor pago (${amount}) diferente do total (${current.total}) na encomenda ${orderId}`);
    }
    const result = applyPayment(current, event, nowMs);
    if (result.order === current) return;
    tx.set(ref, result.order);
    if (result.releaseSlot) releaseSlot(db, tx, current.pickupSlot);
  });
}
