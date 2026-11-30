import { describe, expect, it } from 'vitest';
import { isValidNif, isValidPhone } from '../../shared/format';
import { applyPayment, applyTransition, buildOrder, canTransition, parseOrderRequest, type BuildContext } from '../../shared/order';
import { priceCart, priceLine } from '../../shared/pricing';
import { sampleData } from '../../shared/sample';
import { asapSlot, lisbonNow, openState, pickupDays } from '../../shared/time';
import type { CartLine, OrderRequest, StoreData } from '../../shared/types';

// 2026-12-02 é quarta-feira, sem promoções; em dezembro Lisboa coincide com UTC
const WED = Date.parse('2026-12-02T11:00:00Z');
const data = sampleData();

const pizza = (patch: Partial<CartLine> = {}): CartLine => ({
  id: '1', productId: 'margherita', quantity: 1, note: '', sizeId: 'm', doughId: 'fina',
  halves: [{ productId: 'margherita', removed: [], extras: [] }], ...patch,
});

describe('preços', () => {
  it('calcula tamanho, massa e extras', () => {
    const line = priceLine(data, pizza({ quantity: 2, doughId: 'recheada', halves: [{ productId: 'margherita', removed: ['manjericao'], extras: ['fiambre'] }] }), '2026-12-02');
    expect(line.unitPrice).toBe(900 + 150 + 130);
    expect(line.total).toBe(2360);
    expect(line.details.join()).toContain('sem manjericão');
  });
  it('cobra o sabor mais caro na metade e metade, e meio extra', () => {
    const halves = [{ productId: 'margherita', removed: [], extras: ['fiambre'] }, { productId: 'frango-bacon', removed: [], extras: [] }];
    expect(priceLine(data, pizza({ halves }), '2026-12-02').unitPrice).toBe(1100 + 65);
  });
  it('permite a regra da média', () => {
    const avg: StoreData = { ...data, settings: { ...data.settings, halfRule: 'average' } };
    const halves = [{ productId: 'margherita', removed: [], extras: [] }, { productId: 'frango-bacon', removed: [], extras: [] }];
    expect(priceLine(avg, pizza({ halves }), '2026-12-02').unitPrice).toBe(1000);
  });
  it('aplica a promoção pelo dia da recolha, só à categoria certa', () => {
    const cart = [pizza(), { id: '2', productId: 'agua', quantity: 1, note: '' }];
    expect(priceCart(data, cart, '2026-12-01')).toMatchObject({ subtotal: 1000, discount: 135, total: 865 });
    expect(priceCart(data, cart, '2026-12-02')).toMatchObject({ discount: 0, total: 1000 });
  });
  it.each([
    ['quantidade zero', pizza({ quantity: 0 })],
    ['quantidade fracionária', pizza({ quantity: 1.5 })],
    ['tamanho inexistente', pizza({ sizeId: 'xxl' })],
    ['sabor trocado', pizza({ halves: [{ productId: 'atum', removed: [], extras: [] }] })],
    ['ingrediente alheio', pizza({ halves: [{ productId: 'margherita', removed: ['atum'], extras: [] }] })],
    ['extras a mais', pizza({ halves: [{ productId: 'margherita', removed: [], extras: Array(7).fill('fiambre') }] })],
  ])('recusa %s', (_name, line) => expect(() => priceLine(data, line, '2026-12-02')).toThrow());
  it('recusa produtos esgotados', () => {
    const out = { ...data, products: data.products.map((p) => (p.id === 'margherita' ? { ...p, available: false } : p)) };
    expect(() => priceLine(out, pizza(), '2026-12-02')).toThrow(/esgotado/);
  });
});

describe('horas de recolha', () => {
  const s = data.settings;
  it('respeita o tempo de preparação', () => {
    expect(asapSlot(s, Date.parse('2026-12-02T12:07:00Z'))?.time).toBe('12:30');
    expect(asapSlot(s, WED)?.time).toBe('12:30');
    expect(asapSlot(s, Date.parse('2026-12-02T14:20:00Z'))?.time).toBe('18:30');
    expect(asapSlot(s, Date.parse('2026-12-02T22:20:00Z'))).toBeNull();
  });
  it('usa a hora de Lisboa também no verão', () => {
    expect(lisbonNow(Date.parse('2026-07-01T23:30:00Z'))).toEqual({ date: '2026-07-02', minutes: 30 });
  });
  it('salta intervalos cheios e dias encerrados', () => {
    expect(asapSlot(s, WED, { '2026-12-02 12:30': 6 })?.time).toBe('12:45');
    expect(pickupDays({ ...s, closedDates: ['2026-12-02'] }, WED)[0].date).toBe('2026-12-03');
  });
  it('diz se está aberto', () => {
    expect(openState(s, Date.parse('2026-12-02T13:00:00Z'))).toEqual({ open: true, label: 'Aberto até às 14:30' });
    expect(openState(s, Date.parse('2026-12-02T23:00:00Z')).label).toBe('Fechado. Abre amanhã às 12:00');
  });
});

const request = (patch: Partial<OrderRequest> = {}): OrderRequest => ({
  requestId: 'abcdefgh1234', lines: [pizza()], pickup: 'asap', payment: 'counter', notes: '',
  customer: { name: 'Ana', phone: '912 345 678', nif: '' }, expectedTotal: 900, ...patch,
});
const ctx = (patch: Partial<BuildContext> = {}): BuildContext => ({
  data, nowMs: WED, slotCounts: {}, uid: 'u1', orderId: 'o1', sequence: () => 7, activeOrders: 0, ...patch,
});

describe('encomendas', () => {
  it('cria a encomenda com número e telefone normalizado', () => {
    expect(buildOrder(request(), ctx())).toMatchObject({ code: '007', total: 900, status: 'received', pickupSlot: '2026-12-02 12:30', customer: { phone: '912345678' } });
  });
  it.each([
    ['total adulterado', request({ expectedTotal: 1 }), ctx()],
    ['hora fora do horário', request({ pickup: '2026-12-02 03:00' }), ctx()],
    ['hora cheia', request({ pickup: '2026-12-02 19:00' }), ctx({ slotCounts: { '2026-12-02 19:00': 6 } })],
    ['telefone inválido', request({ customer: { name: 'Ana', phone: '123', nif: '' } }), ctx()],
    ['NIF inválido', request({ customer: { name: 'Ana', phone: '912345678', nif: '123456780' } }), ctx()],
    ['demasiadas em curso', request(), ctx({ activeOrders: 3 })],
    ['loja em pausa', request(), ctx({ data: { ...data, settings: { ...data.settings, acceptingOrders: false } } })],
  ])('recusa %s', (_n, r, c) => expect(() => buildOrder(r, c)).toThrow());
  it('valida a forma do pedido', () => {
    expect(() => parseOrderRequest({ lines: 'x' })).toThrow();
    expect(parseOrderRequest(request()).lines[0].halves).toHaveLength(1);
  });
});

describe('estados e pagamentos', () => {
  const counter = buildOrder(request(), ctx());
  const online = buildOrder(request({ payment: 'online' }), ctx());
  it('segue a ordem da cozinha e marca o balcão como pago na entrega', () => {
    expect(() => applyTransition(counter, 'ready', 'staff', WED)).toThrow();
    const done = (['preparing', 'ready', 'collected'] as const).reduce((o, s) => applyTransition(o, s, 'staff', WED), counter);
    expect(done.payment.status).toBe('paid');
  });
  it('limita o que o cliente pode cancelar', () => {
    expect(canTransition(counter, 'cancelled', 'owner')).toBe(true);
    expect(canTransition(applyTransition(counter, 'preparing', 'staff', WED), 'cancelled', 'owner')).toBe(false);
    expect(canTransition(counter, 'preparing', 'owner')).toBe(false);
    expect(canTransition(applyPayment(online, 'processing', WED).order, 'cancelled', 'owner')).toBe(false);
  });
  it('só envia para a cozinha depois de pago e é idempotente', () => {
    expect(online.status).toBe('awaiting_payment');
    const paid = applyPayment(online, 'paid', WED).order;
    expect(paid.status).toBe('received');
    expect(applyPayment(paid, 'failed', WED)).toEqual({ order: paid, releaseSlot: false });
  });
  it('liberta o intervalo uma única vez quando o pagamento falha', () => {
    const first = applyPayment(online, 'failed', WED);
    expect(first.releaseSlot).toBe(true);
    expect(applyPayment(first.order, 'failed', WED).releaseSlot).toBe(false);
  });
  it('assinala reembolso se o pagamento chega depois do cancelamento', () => {
    const cancelled = applyTransition(online, 'cancelled', 'staff', WED);
    expect(applyPayment(cancelled, 'paid', WED).order).toMatchObject({ status: 'cancelled', payment: { refundNeeded: true } });
  });
});

describe('validações portuguesas', () => {
  it('NIF e telefone', () => {
    expect(isValidNif('123456789')).toBe(true);
    expect(isValidNif('123456780')).toBe(false);
    expect(isValidPhone('+351 912 345 678')).toBe(true);
    expect(isValidPhone('812345678')).toBe(false);
  });
});
