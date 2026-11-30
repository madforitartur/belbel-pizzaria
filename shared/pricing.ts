import { weekdayOf } from './time.js';
import { OrderError, type CartLine, type OrderLine, type Product, type Promotion, type StoreData } from './types.js';

export const MAX_QUANTITY = 20;
export const MAX_ITEMS = 30;

function findProduct(data: StoreData, id: string): Product {
  const p = data.products.find((x) => x.id === id);
  if (!p) throw new OrderError('Um dos produtos já não existe no menu.', 409);
  if (!p.available) throw new OrderError(`${p.name} está esgotado.`, 409);
  return p;
}

export function bestPromotion(promotions: Promotion[], categoryId: string, date: string): Promotion | undefined {
  const day = weekdayOf(date);
  return promotions
    .filter((p) => p.active && p.percentOff > 0 && p.percentOff <= 100)
    .filter((p) => (!p.categoryId || p.categoryId === categoryId) && (!p.days.length || p.days.includes(day)))
    .sort((a, b) => b.percentOff - a.percentOff)[0];
}

/** Calcula o preço de uma linha a partir do catálogo. O servidor nunca confia em preços enviados pelo cliente. */
export function priceLine(data: StoreData, line: CartLine, pickupDate: string): OrderLine {
  const { catalog, settings } = data;
  if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
    throw new OrderError(`A quantidade tem de estar entre 1 e ${MAX_QUANTITY}.`);
  }
  const product = findProduct(data, line.productId);
  const details: string[] = [];
  let name = product.name;
  let unitPrice: number;

  if (product.kind === 'simple') {
    unitPrice = product.price ?? NaN;
  } else {
    const size = catalog.sizes.find((s) => s.id === line.sizeId);
    const dough = catalog.doughs.find((d) => d.id === line.doughId);
    const halves = line.halves ?? [];
    if (!size || !dough) throw new OrderError(`Escolha o tamanho e a massa de ${product.name}.`);
    if (halves.length < 1 || halves.length > 2 || halves[0].productId !== product.id) {
      throw new OrderError(`Escolha de metades inválida em ${product.name}.`);
    }
    const isHalf = halves.length === 2;
    const parts = halves.map((half) => {
      const p = findProduct(data, half.productId);
      const base = p.sizePrices?.[size.id];
      if (p.kind !== 'pizza' || base === undefined) throw new OrderError(`${p.name} não existe no tamanho ${size.name}.`);
      if (isHalf && !p.halfAllowed) throw new OrderError(`${p.name} não pode ser pedida em metades.`);
      return { half, p, base };
    });
    const bases = parts.map((x) => x.base);
    unitPrice = settings.halfRule === 'average'
      ? Math.round(bases.reduce((a, b) => a + b, 0) / bases.length)
      : Math.max(...bases);
    unitPrice += dough.price;
    details.push(`${size.name}, massa ${dough.name.toLowerCase()}`);
    if (isHalf) name = `Metade ${parts[0].p.name} / metade ${parts[1].p.name}`;

    let extraCount = 0;
    for (const { half, p } of parts) {
      const changes: string[] = [];
      for (const id of new Set(half.removed)) {
        const ing = catalog.ingredients.find((i) => i.id === id);
        if (!ing || !p.ingredients?.includes(id)) throw new OrderError(`Ingrediente inválido em ${p.name}.`);
        changes.push(`sem ${ing.name.toLowerCase()}`);
      }
      for (const id of half.extras) {
        const ing = catalog.ingredients.find((i) => i.id === id);
        if (!ing || !ing.available) throw new OrderError(`Um dos extras de ${p.name} está indisponível.`, 409);
        // um extra numa metade custa metade do valor
        unitPrice += Math.round(ing.extraPrice * size.extraFactor * (isHalf ? 0.5 : 1));
        changes.push(`extra ${ing.name.toLowerCase()}`);
        extraCount++;
      }
      if (changes.length) details.push(isHalf ? `${p.name}: ${changes.join(', ')}` : changes.join(', '));
    }
    if (extraCount > catalog.maxExtras) throw new OrderError(`Máximo de ${catalog.maxExtras} extras por pizza.`);
  }

  if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new OrderError(`${product.name} não tem preço definido.`, 409);
  const note = String(line.note ?? '').trim().slice(0, 140);
  if (note) details.push(`Nota: ${note}`);
  const gross = unitPrice * line.quantity;
  const promo = bestPromotion(data.promotions, product.categoryId, pickupDate);
  const discount = promo ? Math.round((gross * promo.percentOff) / 100) : 0;
  if (promo) details.push(`${promo.title} (−${promo.percentOff}%)`);
  return { name, details, quantity: line.quantity, unitPrice, discount, total: gross - discount, source: line };
}

export function priceCart(data: StoreData, lines: CartLine[], pickupDate: string) {
  if (!Array.isArray(lines) || !lines.length) throw new OrderError('O carrinho está vazio.');
  if (lines.length > MAX_ITEMS || lines.reduce((n, l) => n + l.quantity, 0) > MAX_ITEMS) {
    throw new OrderError(`Para mais de ${MAX_ITEMS} artigos, contacte a pizzaria.`);
  }
  const priced = lines.map((l) => priceLine(data, l, pickupDate));
  const total = priced.reduce((n, l) => n + l.total, 0);
  const discount = priced.reduce((n, l) => n + l.discount, 0);
  return { lines: priced, subtotal: total + discount, discount, total };
}
