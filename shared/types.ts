/** Todos os valores monetários são inteiros em cêntimos. */
export type Cents = number;

export interface Category { id: string; name: string; order: number }
export interface Size { id: string; name: string; extraFactor: number }
export interface Dough { id: string; name: string; price: Cents }
export interface Ingredient { id: string; name: string; extraPrice: Cents; available: boolean }

export interface CatalogConfig {
  categories: Category[];
  sizes: Size[];
  doughs: Dough[];
  ingredients: Ingredient[];
  maxExtras: number;
}

export interface Product {
  id: string;
  categoryId: string;
  kind: 'pizza' | 'simple';
  name: string;
  description: string;
  image?: string;
  available: boolean;
  featured?: boolean;
  allergens: string[];
  /** apenas produtos simples */
  price?: Cents;
  /** apenas pizzas: preço por tamanho */
  sizePrices?: Record<string, Cents>;
  /** ingredientes da receita, que o cliente pode retirar */
  ingredients?: string[];
  halfAllowed?: boolean;
}

export interface Promotion {
  id: string;
  title: string;
  description: string;
  active: boolean;
  /** 0 = domingo … 6 = sábado; vazio = todos os dias */
  days: number[];
  /** vazio = todas as categorias */
  categoryId: string;
  /** 0 = apenas informativa */
  percentOff: number;
}

export interface TimeWindow { open: string; close: string }

export interface StoreSettings {
  name: string;
  address: string;
  phone: string;
  instagram: string;
  mapsUrl: string;
  photos: string[];
  hours: Record<string, TimeWindow[]>;
  closedDates: string[];
  slotMinutes: number;
  prepMinutes: number;
  slotCapacity: number;
  daysAhead: number;
  acceptingOrders: boolean;
  allowCounterPayment: boolean;
  allowOnlinePayment: boolean;
  multibancoMinHours: number;
  halfRule: 'max' | 'average';
  /** true enquanto os dados forem de exemplo */
  sampleData: boolean;
}

export interface StoreData {
  settings: StoreSettings;
  catalog: CatalogConfig;
  products: Product[];
  promotions: Promotion[];
}

export interface Half { productId: string; removed: string[]; extras: string[] }

export interface CartLine {
  id: string;
  productId: string;
  quantity: number;
  note: string;
  sizeId?: string;
  doughId?: string;
  /** pizzas: 1 elemento (inteira) ou 2 (metade/metade) */
  halves?: Half[];
}

export interface OrderLine {
  name: string;
  details: string[];
  quantity: number;
  unitPrice: Cents;
  discount: Cents;
  total: Cents;
  source: CartLine;
}

export type OrderStatus = 'awaiting_payment' | 'received' | 'preparing' | 'ready' | 'collected' | 'cancelled';
export type PaymentMethod = 'counter' | 'online';
export type PaymentStatus = 'pending' | 'processing' | 'paid' | 'failed';

export interface Customer { name: string; phone: string; nif: string }

export interface Order {
  id: string;
  code: string;
  ownerUid: string;
  customer: Customer;
  lines: OrderLine[];
  subtotal: Cents;
  discount: Cents;
  total: Cents;
  pickupSlot: string;
  notes: string;
  payment: { method: PaymentMethod; status: PaymentStatus; checkoutUrl?: string; sessionId?: string; refundNeeded?: boolean };
  status: OrderStatus;
  createdAt: number;
  updatedAt: number;
}

export interface OrderRequest {
  requestId: string;
  lines: CartLine[];
  customer: Customer;
  /** "AAAA-MM-DD HH:mm" (hora de Lisboa) ou "asap" */
  pickup: string;
  payment: PaymentMethod;
  notes: string;
  expectedTotal: Cents;
}

export interface Review {
  id: string;
  ownerUid: string;
  name: string;
  rating: number;
  text: string;
  approved: boolean;
  createdAt: number;
}

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = 'OrderError';
  }
}
