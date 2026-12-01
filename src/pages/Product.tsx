import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { money } from '../../shared/format';
import { imageFor, isExampleImage } from '../../shared/images';
import { priceLine } from '../../shared/pricing';
import { lisbonNow } from '../../shared/time';
import type { CartLine, Half, Product } from '../../shared/types';
import { Choice, Page, Stepper } from '../ui/bits';
import { ProductImage } from '../ui/ProductImage';
import { useApp } from '../ui/store';

export default function ProductPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data, cart } = useApp();
  const product = data!.products.find((p) => p.id === id);
  const editing = cart.find((l) => l.id === params.get('linha') && l.productId === id);
  if (!product || !product.available) {
    return <Page title="Produto indisponível"><p>Este produto não está disponível neste momento.</p><Link className="button" to="/menu">Ver o menu</Link></Page>;
  }
  return <Customize key={`${product.id}-${editing?.id ?? 'novo'}`} product={product} editing={editing} />;
}

function Customize({ product, editing }: { product: Product; editing?: CartLine }) {
  const { data, addLine, updateLine } = useApp();
  const { catalog } = data!;
  const navigate = useNavigate();
  const sizes = catalog.sizes.filter((s) => product.sizePrices?.[s.id] !== undefined);
  const [sizeId, setSize] = useState(editing?.sizeId ?? (sizes.find((s) => s.id === 'm') ?? sizes[0])?.id);
  const [doughId, setDough] = useState(editing?.doughId ?? catalog.doughs[0]?.id);
  const [halves, setHalves] = useState<Half[]>(editing?.halves ?? [{ productId: product.id, removed: [], extras: [] }]);
  const [side, setSide] = useState(0);
  const [quantity, setQuantity] = useState(editing?.quantity ?? 1);
  const [note, setNote] = useState(editing?.note ?? '');
  const isPizza = product.kind === 'pizza';
  const image = imageFor(product, data!.settings.sampleData);
  const others = data!.products.filter((p) => p.kind === 'pizza' && p.available && p.halfAllowed && p.sizePrices?.[sizeId ?? ''] !== undefined);

  const line: CartLine = {
    id: editing?.id ?? '', productId: product.id, quantity, note,
    ...(isPizza ? { sizeId, doughId, halves } : {}),
  };
  const preview = useMemo(() => {
    try { return { priced: priceLine(data!, line, lisbonNow(Date.now()).date), error: '' }; }
    catch (e) { return { priced: null, error: (e as Error).message }; }
  }, [data, JSON.stringify(line)]);

  const half = halves[Math.min(side, halves.length - 1)];
  const halfProduct = data!.products.find((p) => p.id === half.productId);
  const size = catalog.sizes.find((s) => s.id === sizeId);
  const extraCount = halves.reduce((n, h) => n + h.extras.length, 0);
  const patchHalf = (patch: Partial<Half>) => setHalves((all) => all.map((h, i) => (i === Math.min(side, all.length - 1) ? { ...h, ...patch } : h)));
  const toggle = (list: string[], value: string, on: boolean) => (on ? [...list, value] : list.filter((x) => x !== value));

  function setHalfMode(on: boolean) {
    const second = others.find((p) => p.id !== product.id);
    if (on && second) { setHalves([halves[0], { productId: second.id, removed: [], extras: [] }]); setSide(1); }
    else { setHalves([halves[0]]); setSide(0); }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!preview.priced) return;
    const { id, ...rest } = line;
    if (editing) updateLine(id, rest); else addLine(rest);
    navigate(editing ? '/carrinho' : '/menu');
  }

  return (
    <Page title={product.name}>
      {image && (
        <figure className="product-photo">
          <ProductImage src={image} alt={product.name} />
          {isExampleImage(image) && <figcaption className="muted">Imagem ilustrativa.</figcaption>}
        </figure>
      )}
      {product.description && <p>{product.description}</p>}
      <p className="muted">
        {product.allergens.length ? `Alergénios: ${product.allergens.join(', ')}.` : 'Sem alergénios indicados.'} Em caso de alergia, confirme com a pizzaria.
      </p>

      <form onSubmit={submit} className="stack">
        {isPizza && (
          <>
            <fieldset>
              <legend>Tamanho</legend>
              {sizes.map((s) => <Choice key={s.id} name="size" title={s.name} detail={money(product.sizePrices![s.id])} checked={sizeId === s.id} onChange={() => setSize(s.id)} />)}
            </fieldset>
            <fieldset>
              <legend>Massa</legend>
              {catalog.doughs.map((d) => <Choice key={d.id} name="dough" title={d.name} detail={d.price ? `+ ${money(d.price)}` : undefined} checked={doughId === d.id} onChange={() => setDough(d.id)} />)}
            </fieldset>
            {product.halfAllowed && others.some((p) => p.id !== product.id) && (
              <fieldset>
                <legend>Sabores</legend>
                <Choice name="mode" title="Pizza inteira" checked={halves.length === 1} onChange={() => setHalfMode(false)} />
                <Choice name="mode" title="Metade e metade" detail={data!.settings.halfRule === 'max' ? 'Paga o sabor mais caro' : 'Paga a média dos dois'} checked={halves.length === 2} onChange={() => setHalfMode(true)} />
                {halves.length === 2 && (
                  <label className="field">Segunda metade
                    <select value={halves[1].productId} onChange={(e) => { setHalves([halves[0], { productId: e.target.value, removed: [], extras: [] }]); setSide(1); }}>
                      {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                )}
              </fieldset>
            )}
            {halves.length === 2 && (
              <div className="tabs" role="group" aria-label="Metade a personalizar">
                {halves.map((h, i) => (
                  <button type="button" key={i} aria-pressed={side === i} onClick={() => setSide(i)}>
                    {data!.products.find((p) => p.id === h.productId)?.name}
                  </button>
                ))}
              </div>
            )}
            {!!halfProduct?.ingredients?.length && (
              <fieldset>
                <legend>Ingredientes</legend>
                <p className="muted">Desmarque o que quer retirar.</p>
                {halfProduct.ingredients.map((ingId) => {
                  const ing = catalog.ingredients.find((i) => i.id === ingId);
                  return ing && <Choice key={`${side}-${ingId}`} type="checkbox" name={ingId} title={ing.name} checked={!half.removed.includes(ingId)} onChange={(on) => patchHalf({ removed: toggle(half.removed, ingId, !on) })} />;
                })}
              </fieldset>
            )}
            <fieldset>
              <legend>Extras</legend>
              {catalog.ingredients.filter((i) => i.available && i.extraPrice > 0).map((i) => {
                const on = half.extras.includes(i.id);
                const price = Math.round(i.extraPrice * (size?.extraFactor ?? 1) * (halves.length === 2 ? 0.5 : 1));
                return <Choice key={`${side}-${i.id}`} type="checkbox" name={`extra-${i.id}`} title={i.name} detail={`+ ${money(price)}`} checked={on} disabled={!on && extraCount >= catalog.maxExtras} onChange={(v) => patchHalf({ extras: toggle(half.extras, i.id, v) })} />;
              })}
            </fieldset>
          </>
        )}
        <label className="field">Nota para a cozinha (opcional)
          <input value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="buy-bar">
          <Stepper value={quantity} onChange={setQuantity} label="Quantidade" />
          <button className="button" disabled={!preview.priced}>
            {editing ? 'Guardar alterações' : 'Adicionar'}
            {preview.priced && <span>{money(preview.priced.total)}</span>}
          </button>
        </div>
        {preview.error && <p className="error" role="alert">{preview.error}</p>}
      </form>
    </Page>
  );
}
