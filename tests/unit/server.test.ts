import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import Stripe from 'stripe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeStatus, createOrder, recordPayment } from '../../api/_lib/orders';
import { paymentEventFor, POST as webhook } from '../../api/stripe-webhook';
import { POST as createRoute } from '../../api/orders';
import { sampleData } from '../../shared/sample';
import type { Order, OrderRequest } from '../../shared/types';

type Doc = Record<string, unknown>;

/** Firestore mínimo em memória: o suficiente para exercitar as transações do servidor. */
function fakeDb() {
  const docs = new Map<string, Doc>();
  const snap = (path: string) => ({ id: path.slice(path.indexOf('/') + 1), exists: docs.has(path), data: () => docs.get(path) });
  const query = (name: string, filter: (d: Doc) => boolean = () => true) => ({
    doc: (id: string) => ref(`${name}/${id}`),
    where: (field: string, op: string, value: string) =>
      query(name, (d) => (op === '==' ? d[field] === value : String(d[field]) >= value)),
    read: () => ({ docs: [...docs.keys()].filter((k) => k.startsWith(`${name}/`) && filter(docs.get(k)!)).map(snap) }),
  });
  const ref = (path: string) => ({ path, read: () => snap(path), get: async () => snap(path) });
  let queue: Promise<unknown> = Promise.resolve();
  const db = {
    doc: ref,
    collection: query,
    // as transações correm uma de cada vez, como garante o Firestore em caso de conflito
    runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const run = async () => {
        const writes: (() => void)[] = [];
        const result = await fn({
          get: async (r: { read(): unknown }) => { expect(writes).toHaveLength(0); return r.read(); },
          create: (r: { path: string }, d: Doc) => writes.push(() => { if (docs.has(r.path)) throw new Error('existe'); docs.set(r.path, structuredClone(d)); }),
          set: (r: { path: string }, d: Doc, o?: { merge: boolean }) => writes.push(() => {
            const next: Doc = o?.merge ? { ...docs.get(r.path) } : {};
            for (const [k, v] of Object.entries(d)) next[k] = v instanceof FieldValue ? Number(next[k] ?? 0) + (v as unknown as { operand: number }).operand : v;
            docs.set(r.path, next);
          }),
        });
        writes.forEach((w) => w());
        return result;
      };
      const result = queue.then(run);
      queue = result.catch(() => {});
      return result;
    },
  };
  const { products, promotions, settings, catalog } = sampleData();
  docs.set('settings/store', { ...settings, slotCapacity: 2 });
  docs.set('catalog/config', { ...catalog });
  products.forEach((p) => docs.set(`products/${p.id}`, { ...p }));
  promotions.forEach((p) => docs.set(`promotions/${p.id}`, { ...p }));
  return { db: db as unknown as Firestore, docs };
}

const NOW = Date.parse('2026-12-02T11:00:00Z');
const SLOT = '2026-12-02 19:00';
const req = (id: string, payment: 'counter' | 'online' = 'counter'): OrderRequest => ({
  requestId: `request-${id}`, payment, pickup: SLOT, notes: '', expectedTotal: 100,
  customer: { name: 'Ana', phone: '912345678', nif: '' },
  lines: [{ id: 'a', productId: 'agua', quantity: 1, note: '' }],
});

describe('servidor: encomendas', () => {
  it('numera por dia, respeita a capacidade e não duplica repetições', async () => {
    const { db, docs } = fakeDb();
    const first = await createOrder(db, 'u1', req('1'), NOW);
    const again = await createOrder(db, 'u1', req('1'), NOW);
    expect(again).toMatchObject({ created: false, order: { id: first.order.id } });
    const second = await createOrder(db, 'u2', req('2'), NOW);
    expect([first.order.code, second.order.code]).toEqual(['001', '002']);
    expect(docs.get(`slots/${SLOT}`)).toMatchObject({ count: 2 });
    await expect(createOrder(db, 'u3', req('3'), NOW)).rejects.toThrow(/completa/);
  });
  it('não vende a mesma vaga duas vezes em pedidos simultâneos', async () => {
    const { db } = fakeDb();
    const results = await Promise.allSettled(['a', 'b', 'c', 'd'].map((x) => createOrder(db, x, req(x), NOW)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
  });
  it('limita encomendas em curso por pessoa', async () => {
    const { db, docs } = fakeDb();
    docs.set('settings/store', { ...docs.get('settings/store'), slotCapacity: 20 });
    for (const x of ['1', '2', '3']) await createOrder(db, 'u1', req(x), NOW);
    await expect(createOrder(db, 'u1', req('4'), NOW)).rejects.toThrow(/em curso/);
  });
  it('liberta a vaga ao cancelar', async () => {
    const { db, docs } = fakeDb();
    const { order } = await createOrder(db, 'u1', req('1'), NOW);
    await changeStatus(db, order.id, 'cancelled', 'owner', NOW);
    expect(docs.get(`slots/${SLOT}`)).toMatchObject({ count: 0 });
    await expect(changeStatus(db, order.id, 'cancelled', 'staff', NOW)).rejects.toThrow();
  });
  it('só aceita o pagamento com o valor e a sessão certos', async () => {
    const { db, docs } = fakeDb();
    const { order } = await createOrder(db, 'u1', req('1', 'online'), NOW);
    const key = `orders/${order.id}`;
    docs.set(key, { ...docs.get(key), payment: { ...order.payment, sessionId: 'cs_1' } });
    await expect(recordPayment(db, order.id, 'cs_1', 1, 'paid', NOW)).rejects.toThrow(/diferente/);
    await recordPayment(db, order.id, 'cs_outra', 100, 'paid', NOW);
    expect((docs.get(key) as unknown as Order).status).toBe('awaiting_payment');
    await recordPayment(db, order.id, 'cs_1', 100, 'paid', NOW);
    await recordPayment(db, order.id, 'cs_1', 100, 'failed', NOW);
    expect(docs.get(key)).toMatchObject({ status: 'received', payment: { status: 'paid' } });
    expect(docs.get(`slots/${SLOT}`)).toMatchObject({ count: 1 });
  });
});

describe('servidor: rotas', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('recusa pedidos sem sessão', async () => {
    const res = await createRoute(new Request('http://x/api/orders', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(401);
  });
  it('verifica a assinatura do aviso de pagamento', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_falsa');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_teste');
    const body = JSON.stringify({ id: 'evt_1', object: 'event', type: 'customer.created', data: { object: {} } });
    const call = (signature: string) => webhook(new Request('http://x/api/stripe-webhook', { method: 'POST', body, headers: { 'stripe-signature': signature } }));
    expect((await call('t=1,v1=errada')).status).toBe(400);
    const good = new Stripe('sk_test_falsa').webhooks.generateTestHeaderString({ payload: body, secret: 'whsec_teste' });
    expect((await call(good)).status).toBe(200);
  });
  it('traduz os avisos da Stripe', () => {
    const ev = (type: string, payment_status = 'paid') => ({ type, data: { object: { payment_status } } }) as unknown as Stripe.Event;
    expect(paymentEventFor(ev('checkout.session.completed'))).toBe('paid');
    expect(paymentEventFor(ev('checkout.session.completed', 'unpaid'))).toBe('processing');
    expect(paymentEventFor(ev('checkout.session.expired'))).toBe('failed');
    expect(paymentEventFor(ev('charge.updated'))).toBeNull();
  });
});
