import { isUploadedImage } from '../../shared/images';
import { ACTIVE, applyPayment, applyTransition, buildOrder } from '../../shared/order';
import { sampleData } from '../../shared/sample';
import { OrderError, type Order, type Review, type StoreData } from '../../shared/types';
import type { Backend, User } from './backend';
import { load, newId, save } from './storage';

interface DemoState {
  data: StoreData;
  orders: Order[];
  reviews: Review[];
  user: User;
}

const KEY = 'belbel-demo-v1';
const IMAGE_KEY = 'belbel-demo-';
const guest: User = { uid: 'demo', anonymous: true, email: '', name: '', staff: true };

/** Modo de demonstração: tudo fica neste navegador e nada chega à pizzaria. */
export function demoBackend(): Backend {
  const initial = (): DemoState => ({ data: sampleData(), orders: [], reviews: [], user: guest });
  let state = load<DemoState>(KEY, initial());
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const change = (fn: (s: DemoState) => void) => {
    const next = structuredClone(state);
    fn(next);
    state = next;
    save(KEY, state);
    emit();
  };
  // outro separador (por exemplo, o ecrã da cozinha) vê as mesmas encomendas
  globalThis.addEventListener?.('storage', (e) => {
    if (e.key === KEY) { state = load<DemoState>(KEY, initial()); emit(); }
  });
  const watch = (fn: () => void) => {
    listeners.add(fn);
    queueMicrotask(() => { if (listeners.has(fn)) fn(); });
    return () => { listeners.delete(fn); };
  };
  const counts = () => state.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.pickupSlot]: (acc[o.pickupSlot] ?? 0) + 1 }), {});
  const newest = (orders: Order[]) => [...orders].sort((a, b) => b.createdAt - a.createdAt);
  const upsert = <T extends { id: string }>(list: T[], item: T) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

  return {
    mode: 'demo',
    watchStore: (cb) => watch(() => cb(state.data)),
    watchSlotCounts: (cb) => watch(() => cb(counts())),
    watchUser: (cb) => watch(() => cb(state.user)),
    async signInGoogle() { throw new OrderError('As contas só funcionam depois de ligar o Firebase.'); },
    async signInEmail() { throw new OrderError('As contas só funcionam depois de ligar o Firebase.'); },
    async resetPassword() { throw new OrderError('As contas só funcionam depois de ligar o Firebase.'); },
    async signOut() {},
    async paymentConfig() { return { online: true, testMode: true }; },
    async createOrder(req) {
      const orderId = `demo_${req.requestId}`;
      if (!state.orders.some((o) => o.id === orderId)) {
        let order = buildOrder(req, {
          data: state.data, nowMs: Date.now(), slotCounts: counts(), uid: state.user.uid, orderId,
          activeOrders: state.orders.filter((o) => ACTIVE.includes(o.status)).length,
          sequence: (date) => state.orders.filter((o) => o.pickupSlot.startsWith(date)).length + 1,
        });
        // o pagamento é simulado: não há cobrança
        if (order.payment.method === 'online') order = applyPayment(order, 'paid', Date.now()).order;
        change((s) => { s.orders.push(order); });
      }
      return { orderId };
    },
    async setOrderStatus(orderId, status) {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) throw new OrderError('Encomenda não encontrada.');
      const updated = applyTransition(order, status, 'staff', Date.now());
      change((s) => { s.orders = upsert(s.orders, updated); });
    },
    watchOrder: (id, cb) => watch(() => cb(state.orders.find((o) => o.id === id) ?? null)),
    watchMyOrders: (_uid, cb) => watch(() => cb(newest(state.orders))),
    watchStaffOrders: (cb) => watch(() => cb(newest(state.orders))),
    watchReviews: (staff, cb) => watch(() => cb(state.reviews.filter((r) => staff || r.approved || r.ownerUid === state.user.uid))),
    async submitReview(review) {
      change((s) => {
        s.reviews = upsert(s.reviews, { ...review, id: s.user.uid, ownerUid: s.user.uid, approved: false, createdAt: Date.now() });
      });
    },
    async approveReview(id, approved) { change((s) => { s.reviews = s.reviews.map((r) => (r.id === id ? { ...r, approved } : r)); }); },
    async deleteReview(id) { change((s) => { s.reviews = s.reviews.filter((r) => r.id !== id); }); },
    async uploadImage(dataUrl) {
      const ref = `img:${newId()}`;
      try { localStorage.setItem(IMAGE_KEY + ref, dataUrl); }
      catch { throw new OrderError('O navegador não tem espaço para mais fotografias na demonstração.'); }
      return ref;
    },
    async loadImage(ref) {
      const found = localStorage.getItem(IMAGE_KEY + ref);
      if (!found) throw new OrderError('Fotografia não encontrada.');
      return found;
    },
    async deleteImage(ref) { if (isUploadedImage(ref)) localStorage.removeItem(IMAGE_KEY + ref); },
    async saveProduct(p) { change((s) => { s.data.products = upsert(s.data.products, p); }); },
    async deleteProduct(id) { change((s) => { s.data.products = s.data.products.filter((p) => p.id !== id); }); },
    async saveCatalog(catalog) { change((s) => { s.data.catalog = catalog; }); },
    async savePromotion(p) { change((s) => { s.data.promotions = upsert(s.data.promotions, p); }); },
    async deletePromotion(id) { change((s) => { s.data.promotions = s.data.promotions.filter((p) => p.id !== id); }); },
    async saveSettings(settings) { change((s) => { s.data.settings = settings; }); },
    async loadSampleData() { change((s) => { s.data = sampleData(); }); },
  };
}
