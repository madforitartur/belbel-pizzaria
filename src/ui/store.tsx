import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartLine, StoreData } from '../../shared/types';
import type { Backend, PaymentConfig, User } from '../data/backend';
import { load, newId, save } from '../data/storage';

interface Ctx {
  backend: Backend;
  data: StoreData | null | undefined;
  error: string;
  user: User | null | undefined;
  slotCounts: Record<string, number>;
  payments: PaymentConfig;
  cart: CartLine[];
  cartCount: number;
  addLine(line: Omit<CartLine, 'id'>): void;
  updateLine(id: string, line: Partial<CartLine>): void;
  removeLine(id: string): void;
  replaceCart(lines: CartLine[]): void;
}

const AppContext = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppContext)!;

const CART = 'belbel-cart-v1';

export function AppProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [data, setData] = useState<StoreData | null>();
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>();
  const [slotCounts, setSlotCounts] = useState<Record<string, number>>({});
  const [payments, setPayments] = useState<PaymentConfig>({ online: false, testMode: true });
  const [cart, setCart] = useState<CartLine[]>(() => load<CartLine[]>(CART, []));

  useEffect(() => backend.watchStore(setData, () => setError('Não foi possível carregar o menu. Verifique a ligação e atualize a página.')), [backend]);
  useEffect(() => backend.watchUser(setUser), [backend]);
  useEffect(() => backend.watchSlotCounts(setSlotCounts), [backend]);
  useEffect(() => { void backend.paymentConfig().then(setPayments); }, [backend]);
  useEffect(() => { save(CART, cart); }, [cart]);

  const value = useMemo<Ctx>(() => ({
    backend, data, error, user, slotCounts, payments, cart,
    cartCount: cart.reduce((n, l) => n + l.quantity, 0),
    addLine: (line) => setCart((c) => [...c, { ...line, id: newId() }]),
    updateLine: (id, patch) => setCart((c) => c.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    removeLine: (id) => setCart((c) => c.filter((l) => l.id !== id)),
    replaceCart: (lines) => setCart(lines.map((l) => ({ ...l, id: newId() }))),
  }), [backend, data, error, user, slotCounts, payments, cart]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** Relógio que avança a cada 30 segundos, para manter horários e esperas atualizados. */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
