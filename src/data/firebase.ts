import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  EmailAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, getAuth, linkWithCredential, linkWithPopup,
  onAuthStateChanged, sendPasswordResetEmail, signInAnonymously, signInWithCredential, signInWithEmailAndPassword,
  signInWithPopup, signOut, type User as AuthUser,
} from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocFromCache, initializeFirestore, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { isUploadedImage } from '../../shared/images';
import { sampleData } from '../../shared/sample';
import { addDays, lisbonNow } from '../../shared/time';
import type { CatalogConfig, Order, Product, Promotion, Review, StoreData, StoreSettings } from '../../shared/types';
import { NetworkError, type Backend, type User } from './backend';

const AUTH_ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'Email ou palavra-passe incorretos.',
  'auth/invalid-email': 'O email não é válido.',
  'auth/email-already-in-use': 'Já existe uma conta com este email. Entre em vez de criar.',
  'auth/weak-password': 'A palavra-passe precisa de pelo menos 6 caracteres.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Autorize-a e tente de novo.',
  'auth/too-many-requests': 'Demasiadas tentativas. Aguarde uns minutos.',
};
const friendly = (error: unknown) =>
  new Error(AUTH_ERRORS[(error as { code?: string }).code ?? ''] ?? 'Não foi possível iniciar sessão.');

export function firebaseBackend(config: FirebaseOptions): Backend {
  const app = initializeApp(config);
  const auth = getAuth(app);
  auth.languageCode = 'pt-PT';
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  const userListeners = new Set<(u: User | null) => void>();
  let current: User | null | undefined;

  async function describe(u: AuthUser): Promise<User> {
    const staff = !u.isAnonymous && (await getDoc(doc(db, 'staff', u.uid)).then((s) => s.exists()).catch(() => false));
    return { uid: u.uid, anonymous: u.isAnonymous, email: u.email ?? '', name: u.displayName ?? '', staff };
  }
  async function publish(u: AuthUser | null) {
    current = u ? await describe(u) : null;
    userListeners.forEach((l) => l(current!));
  }
  onAuthStateChanged(auth, (u) => { void publish(u); });

  async function session(): Promise<AuthUser> {
    await auth.authStateReady();
    return auth.currentUser ?? (await signInAnonymously(auth)).user;
  }
  async function api<T>(path: string, body: unknown): Promise<T> {
    const token = await (await session()).getIdToken();
    const res = await fetch(path, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    }).catch(() => { throw new NetworkError('Sem ligação à internet. Verifique a rede e tente novamente.'); });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? 'O servidor não respondeu. Tente novamente.');
    return data as T;
  }
  const orders = collection(db, 'orders');
  const sorted = <T extends { createdAt: number }>(list: T[]) => list.sort((a, b) => b.createdAt - a.createdAt);

  return {
    mode: 'firebase',
    watchStore(cb, fail) {
      const part: Partial<StoreData> & { missing: Set<string> } = { missing: new Set() };
      const push = () => {
        if (part.missing.size) return cb(null);
        const { settings, catalog, products, promotions } = part;
        if (settings && catalog && products && promotions) cb({ settings, catalog, products, promotions });
      };
      const single = <T,>(path: string, key: 'settings' | 'catalog') =>
        onSnapshot(doc(db, path), (s) => {
          if (s.exists()) { part.missing.delete(key); Object.assign(part, { [key]: s.data() as T }); }
          // sem confirmação do servidor, a ausência pode ser apenas cache vazia
          else if (!s.metadata.fromCache) part.missing.add(key);
          push();
        }, fail);
      const list = <T,>(path: string, key: 'products' | 'promotions') =>
        onSnapshot(collection(db, path), (s) => {
          Object.assign(part, { [key]: s.docs.map((d) => ({ ...d.data(), id: d.id }) as T) });
          push();
        }, fail);
      const subs = [
        single<StoreSettings>('settings/store', 'settings'), single<CatalogConfig>('catalog/config', 'catalog'),
        list<Product>('products', 'products'), list<Promotion>('promotions', 'promotions'),
      ];
      return () => subs.forEach((u) => u());
    },
    watchSlotCounts: (cb) => onSnapshot(
      query(collection(db, 'slots'), where('date', '>=', lisbonNow(Date.now()).date)),
      (s) => cb(Object.fromEntries(s.docs.map((d) => [d.id, Number(d.data().count) || 0]))),
      () => cb({}),
    ),
    watchUser(cb) {
      userListeners.add(cb);
      if (current !== undefined) cb(current);
      return () => { userListeners.delete(cb); };
    },
    async signInGoogle() {
      const provider = new GoogleAuthProvider();
      try {
        // ligar a conta anónima mantém as encomendas já feitas como convidado
        if (auth.currentUser?.isAnonymous) {
          try {
            await publish((await linkWithPopup(auth.currentUser, provider)).user);
          } catch (e) {
            const credential = GoogleAuthProvider.credentialFromError(e as never);
            if ((e as { code?: string }).code !== 'auth/credential-already-in-use' || !credential) throw e;
            await signInWithCredential(auth, credential);
          }
        } else await signInWithPopup(auth, provider);
      } catch (e) { throw friendly(e); }
    },
    async signInEmail(email, password, create) {
      try {
        if (create && auth.currentUser?.isAnonymous) {
          await publish((await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password))).user);
        } else if (create) await createUserWithEmailAndPassword(auth, email, password);
        else await signInWithEmailAndPassword(auth, email, password);
      } catch (e) { throw friendly(e); }
    },
    async resetPassword(email) { try { await sendPasswordResetEmail(auth, email); } catch (e) { throw friendly(e); } },
    signOut: () => signOut(auth),
    async paymentConfig() {
      try {
        const res = await fetch('/api/config');
        if (!res.ok) throw new Error();
        return await res.json();
      } catch { return { online: false, testMode: true }; }
    },
    createOrder: (request) => api('/api/orders', request),
    async setOrderStatus(orderId, status) { await api('/api/order-status', { orderId, status }); },
    watchOrder: (id, cb, fail) => onSnapshot(doc(orders, id), (s) => cb(s.exists() ? (s.data() as Order) : null), fail),
    watchMyOrders: (uid, cb, fail) => onSnapshot(
      query(orders, where('ownerUid', '==', uid)), (s) => cb(sorted(s.docs.map((d) => d.data() as Order))), fail,
    ),
    watchStaffOrders: (cb, fail) => onSnapshot(
      query(orders, where('pickupSlot', '>=', addDays(lisbonNow(Date.now()).date, -2))),
      (s) => cb(sorted(s.docs.map((d) => d.data() as Order))), fail,
    ),
    watchReviews(staff, cb, fail) {
      const all = collection(db, 'reviews');
      return onSnapshot(staff ? all : query(all, where('approved', '==', true)),
        (s) => cb(sorted(s.docs.map((d) => d.data() as Review))), fail);
    },
    async submitReview(review) {
      const uid = (await session()).uid;
      try {
        await setDoc(doc(db, 'reviews', uid), { ...review, id: uid, ownerUid: uid, approved: false, createdAt: Date.now() });
      } catch { throw new Error('Não foi possível enviar. Cada pessoa pode deixar uma opinião.'); }
    },
    approveReview: (id, approved) => updateDoc(doc(db, 'reviews', id), { approved }),
    deleteReview: (id) => deleteDoc(doc(db, 'reviews', id)),
    async uploadImage(dataUrl) {
      const target = doc(collection(db, 'images'));
      await setDoc(target, { data: dataUrl, createdAt: Date.now() });
      return `img:${target.id}`;
    },
    async loadImage(ref) {
      const source = doc(db, 'images', ref.slice(4));
      // ler primeiro da memória do dispositivo poupa leituras e funciona sem rede
      const cached = await getDocFromCache(source).catch(() => null);
      const data = (cached?.exists() ? cached : await getDoc(source)).data()?.data;
      if (typeof data !== 'string' || !data.startsWith('data:image/')) throw new Error('Fotografia não encontrada.');
      return data;
    },
    async deleteImage(ref) { if (isUploadedImage(ref)) await deleteDoc(doc(db, 'images', ref.slice(4))); },
    saveProduct: (p) => setDoc(doc(db, 'products', p.id), clean(p)),
    deleteProduct: (id) => deleteDoc(doc(db, 'products', id)),
    saveCatalog: (c) => setDoc(doc(db, 'catalog', 'config'), clean(c)),
    savePromotion: (p) => setDoc(doc(db, 'promotions', p.id), clean(p)),
    deletePromotion: (id) => deleteDoc(doc(db, 'promotions', id)),
    saveSettings: (s) => setDoc(doc(db, 'settings', 'store'), clean(s)),
    async loadSampleData() {
      const data = sampleData();
      const batch = writeBatch(db);
      batch.set(doc(db, 'settings', 'store'), data.settings);
      batch.set(doc(db, 'catalog', 'config'), data.catalog);
      data.products.forEach((p) => batch.set(doc(db, 'products', p.id), clean(p)));
      data.promotions.forEach((p) => batch.set(doc(db, 'promotions', p.id), p));
      await batch.commit();
    },
  };
}

/** O Firestore não aceita campos com valor undefined. */
function clean<T extends object>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
