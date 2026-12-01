import { exampleImage } from './images.js';
import type { StoreData, TimeWindow } from './types.js';

const windows: TimeWindow[] = [{ open: '12:00', close: '14:30' }, { open: '18:00', close: '22:30' }];
const ing = (id: string, name: string, extraPrice: number) => ({ id, name, extraPrice, available: true });
const pizza = (id: string, name: string, ingredients: string[], base: number, allergens: string[], featured = false) => ({
  id, name, categoryId: 'pizzas', kind: 'pizza' as const, available: true, halfAllowed: true, featured, allergens, ingredients,
  description: '', sizePrices: { p: base, m: base + 250, g: base + 500 },
});
const simple = (id: string, categoryId: string, name: string, price: number, description = '', allergens: string[] = []) => ({
  id, categoryId, name, price, description, allergens, kind: 'simple' as const, available: true,
});

/** MENU DE EXEMPLO: nomes, preços, alergénios e horários são fictícios e têm de ser substituídos. */
export function sampleData(): StoreData {
  const ingredients = [
    ing('tomate', 'Molho de tomate', 60), ing('mozzarella', 'Mozzarella', 120), ing('fiambre', 'Fiambre', 100),
    ing('cogumelos', 'Cogumelos', 90), ing('pepperoni', 'Pepperoni', 120), ing('cebola', 'Cebola', 60),
    ing('pimento', 'Pimento', 70), ing('azeitonas', 'Azeitonas', 70), ing('atum', 'Atum', 120),
    ing('ananas', 'Ananás', 80), ing('frango', 'Frango', 130), ing('bacon', 'Bacon', 120),
    ing('oregaos', 'Orégãos', 0), ing('manjericao', 'Manjericão', 50),
  ];
  const nameOf = (id: string) => ingredients.find((i) => i.id === id)!.name;
  const pizzas = [
    pizza('margherita', 'Margherita', ['tomate', 'mozzarella', 'manjericao'], 650, ['Glúten', 'Leite'], true),
    pizza('fiambre-cogumelos', 'Fiambre e cogumelos', ['tomate', 'mozzarella', 'fiambre', 'cogumelos', 'oregaos'], 750, ['Glúten', 'Leite'], true),
    pizza('pepperoni', 'Pepperoni', ['tomate', 'mozzarella', 'pepperoni', 'oregaos'], 790, ['Glúten', 'Leite'], true),
    pizza('atum', 'Atum', ['tomate', 'mozzarella', 'atum', 'cebola', 'azeitonas'], 790, ['Glúten', 'Leite', 'Peixe']),
    pizza('tropical', 'Tropical', ['tomate', 'mozzarella', 'fiambre', 'ananas'], 790, ['Glúten', 'Leite']),
    pizza('frango-bacon', 'Frango e bacon', ['tomate', 'mozzarella', 'frango', 'bacon', 'pimento'], 850, ['Glúten', 'Leite']),
  ].map((p) => ({ ...p, description: p.ingredients.map(nameOf).join(', ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) }));
  return {
    settings: {
      name: 'Pizzaria Bel Bel', address: '', phone: '', instagram: '', mapsUrl: '', photos: [],
      hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), windows.map((w) => ({ ...w }))])),
      closedDates: [], slotMinutes: 15, prepMinutes: 20, slotCapacity: 6, daysAhead: 7,
      acceptingOrders: true, allowCounterPayment: true, allowOnlinePayment: true, multibancoMinHours: 24,
      halfRule: 'max', sampleData: true,
    },
    catalog: {
      categories: [
        { id: 'pizzas', name: 'Pizzas', order: 1 }, { id: 'snacks', name: 'Snacks', order: 2 },
        { id: 'bebidas', name: 'Bebidas', order: 3 }, { id: 'sobremesas', name: 'Sobremesas', order: 4 },
      ],
      sizes: [
        { id: 'p', name: 'Pequena', extraFactor: 1 }, { id: 'm', name: 'Média', extraFactor: 1.3 },
        { id: 'g', name: 'Grande', extraFactor: 1.6 },
      ],
      doughs: [
        { id: 'fina', name: 'Fina', price: 0 }, { id: 'alta', name: 'Alta', price: 0 },
        { id: 'recheada', name: 'Com borda recheada', price: 150 },
      ],
      ingredients,
      maxExtras: 6,
    },
    products: [
      ...pizzas,
      simple('pao-alho', 'snacks', 'Pão de alho', 280, 'Com manteiga de alho e salsa', ['Glúten', 'Leite']),
      simple('batatas', 'snacks', 'Batatas fritas', 220),
      simple('tosta', 'snacks', 'Tosta mista', 300, 'Fiambre e queijo', ['Glúten', 'Leite']),
      simple('agua', 'bebidas', 'Água 50 cl', 100),
      simple('refrigerante', 'bebidas', 'Refrigerante 33 cl', 150),
      simple('mousse', 'sobremesas', 'Mousse de chocolate', 250, 'Caseira', ['Leite', 'Ovos']),
    ].map((p) => ({ ...p, image: exampleImage(p.id) })),
    promotions: [{
      id: 'terca', title: 'Terça das pizzas', description: 'Todas as pizzas com 15% de desconto à terça-feira.',
      active: true, days: [2], categoryId: 'pizzas', percentOff: 15,
    }],
  };
}
