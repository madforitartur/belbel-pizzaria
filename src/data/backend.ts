import type {
  CatalogConfig, Order, OrderRequest, OrderStatus, Product, Promotion, Review, StoreData, StoreSettings,
} from '../../shared/types';

export type Unsubscribe = () => void;
/** Falha sem resposta do servidor: não se sabe se o pedido chegou. */
export class NetworkError extends Error {}
export interface User { uid: string; anonymous: boolean; email: string; name: string; staff: boolean }
export interface PaymentConfig { online: boolean; testMode: boolean }
type Listener<T> = (value: T) => void;
type Fail = (error: Error) => void;

export interface Backend {
  mode: 'demo' | 'firebase';
  /** null quando a loja ainda não foi configurada */
  watchStore(cb: Listener<StoreData | null>, fail: Fail): Unsubscribe;
  watchSlotCounts(cb: Listener<Record<string, number>>): Unsubscribe;
  watchUser(cb: Listener<User | null>): Unsubscribe;
  signInGoogle(): Promise<void>;
  signInEmail(email: string, password: string, create: boolean): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  paymentConfig(): Promise<PaymentConfig>;
  createOrder(request: OrderRequest): Promise<{ orderId: string; checkoutUrl?: string }>;
  setOrderStatus(orderId: string, status: OrderStatus): Promise<void>;
  watchOrder(orderId: string, cb: Listener<Order | null>, fail: Fail): Unsubscribe;
  watchMyOrders(uid: string, cb: Listener<Order[]>, fail: Fail): Unsubscribe;
  watchStaffOrders(cb: Listener<Order[]>, fail: Fail): Unsubscribe;
  watchReviews(staff: boolean, cb: Listener<Review[]>, fail: Fail): Unsubscribe;
  submitReview(review: Pick<Review, 'name' | 'rating' | 'text'>): Promise<void>;
  approveReview(id: string, approved: boolean): Promise<void>;
  deleteReview(id: string): Promise<void>;
  /** guarda uma fotografia já reduzida e devolve a referência a colocar no produto */
  uploadImage(dataUrl: string): Promise<string>;
  loadImage(ref: string): Promise<string>;
  deleteImage(ref: string): Promise<void>;
  saveProduct(product: Product): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  saveCatalog(catalog: CatalogConfig): Promise<void>;
  savePromotion(promotion: Promotion): Promise<void>;
  deletePromotion(id: string): Promise<void>;
  saveSettings(settings: StoreSettings): Promise<void>;
  loadSampleData(): Promise<void>;
}
