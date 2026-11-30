import { useState } from 'react';
import type { CatalogConfig, Product } from '../../shared/types';
import { Choice, ErrorText, useAction } from '../ui/bits';
import { useApp } from '../ui/store';
import { fromPrice } from '../pages/Menu';
import { Euro, Num, Text, slug } from './fields';

export default function MenuAdmin() {
  const { data, backend } = useApp();
  const [editing, setEditing] = useState<Product>();
  const action = useAction();
  const { catalog, products } = data!;

  if (editing) return <ProductForm key={editing.id} initial={editing} close={() => setEditing(undefined)} />;

  const blank = (): Product => ({ id: '', categoryId: catalog.categories[0]?.id ?? '', kind: 'simple', name: '', description: '', available: true, allergens: [] });
  return (
    <div className="admin-page">
      <div className="row spread"><h1>Menu</h1><button className="button" onClick={() => setEditing(blank())}>Novo produto</button></div>
      <ErrorText>{action.error}</ErrorText>
      {[...catalog.categories].sort((a, b) => a.order - b.order).map((c) => (
        <section key={c.id}>
          <h2>{c.name}</h2>
          <ul className="admin-list">
            {products.filter((p) => p.categoryId === c.id).sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((p) => (
              <li key={p.id}>
                <span><strong>{p.name}</strong> <small>{fromPrice(p)}</small></span>
                <label className="switch"><input type="checkbox" checked={p.available} onChange={(e) => action.run(() => backend.saveProduct({ ...p, available: e.target.checked }))} /> Disponível</label>
                <button className="link" onClick={() => setEditing(p)}>Editar</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <CatalogForm />
    </div>
  );
}

function ProductForm({ initial, close }: { initial: Product; close(): void }) {
  const { data, backend } = useApp();
  const { catalog } = data!;
  const action = useAction();
  const [p, setP] = useState(initial);
  const [allergens, setAllergens] = useState(initial.allergens.join(', '));
  const set = (patch: Partial<Product>) => setP((x) => ({ ...x, ...patch }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (p.name.trim().length < 2) return action.setError('Dê um nome ao produto.');
    if (p.kind === 'simple' && p.price === undefined) return action.setError('Indique o preço.');
    if (p.kind === 'pizza' && !Object.keys(p.sizePrices ?? {}).length) return action.setError('Indique o preço de pelo menos um tamanho.');
    if (p.image && !p.image.startsWith('https://') && !p.image.startsWith('/')) return action.setError('A fotografia tem de ser um endereço que comece por https://.');
    const product: Product = {
      ...p, id: p.id || slug(p.name), name: p.name.trim(),
      allergens: allergens.split(',').map((a) => a.trim()).filter(Boolean),
      ...(p.kind === 'pizza' ? { price: undefined } : { sizePrices: undefined, ingredients: undefined, halfAllowed: undefined }),
    };
    if (await action.run(() => backend.saveProduct(product))) close();
  }

  return (
    <form className="admin-page stack" onSubmit={submit} noValidate>
      <h1>{initial.id ? `Editar ${initial.name}` : 'Novo produto'}</h1>
      <Text label="Nome" value={p.name} onChange={(name) => set({ name })} />
      <Text label="Descrição" value={p.description} onChange={(description) => set({ description })} />
      <label className="field">Categoria
        <select value={p.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
          {catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="field">Tipo
        <select value={p.kind} onChange={(e) => set({ kind: e.target.value as Product['kind'] })}>
          <option value="simple">Produto simples</option>
          <option value="pizza">Pizza (tamanhos, massas e ingredientes)</option>
        </select>
      </label>
      {p.kind === 'simple' ? <Euro label="Preço (€)" value={p.price} onChange={(price) => set({ price })} /> : (
        <>
          <fieldset>
            <legend>Preços por tamanho (vazio = não disponível)</legend>
            {catalog.sizes.map((s) => (
              <Euro key={s.id} label={`${s.name} (€)`} value={p.sizePrices?.[s.id]} onChange={(v) => setP((x) => {
                const sizePrices = { ...x.sizePrices };
                if (v === undefined) delete sizePrices[s.id]; else sizePrices[s.id] = v;
                return { ...x, sizePrices };
              })} />
            ))}
          </fieldset>
          <fieldset>
            <legend>Ingredientes da receita</legend>
            {catalog.ingredients.map((i) => (
              <Choice key={i.id} type="checkbox" name={i.id} title={i.name} checked={p.ingredients?.includes(i.id) ?? false}
                onChange={(on) => set({ ingredients: on ? [...(p.ingredients ?? []), i.id] : p.ingredients?.filter((x) => x !== i.id) })} />
            ))}
          </fieldset>
          <Choice type="checkbox" name="half" title="Pode ser pedida em metade e metade" checked={p.halfAllowed ?? false} onChange={(halfAllowed) => set({ halfAllowed })} />
        </>
      )}
      <Text label="Alergénios (separados por vírgulas)" value={allergens} onChange={setAllergens} />
      <Text label="Fotografia (endereço https, opcional)" value={p.image ?? ''} onChange={(image) => set({ image: image.trim() || undefined })} />
      <Choice type="checkbox" name="featured" title="Destacar no ecrã inicial" checked={p.featured ?? false} onChange={(featured) => set({ featured })} />
      <Choice type="checkbox" name="available" title="Disponível para encomenda" checked={p.available} onChange={(available) => set({ available })} />
      <ErrorText>{action.error}</ErrorText>
      <div className="row">
        <button className="button" disabled={action.busy}>Guardar produto</button>
        <button type="button" className="button button-quiet" onClick={close}>Voltar</button>
        {initial.id && <button type="button" className="link danger" onClick={async () => { if (confirm(`Eliminar ${initial.name}?`) && await action.run(() => backend.deleteProduct(initial.id))) close(); }}>Eliminar produto</button>}
      </div>
    </form>
  );
}

function CatalogForm() {
  const { data, backend } = useApp();
  const action = useAction();
  const [c, setC] = useState<CatalogConfig>(() => structuredClone(data!.catalog));
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);

  function patch<K extends 'categories' | 'sizes' | 'doughs' | 'ingredients'>(key: K, id: string, change: Partial<CatalogConfig[K][number]>) {
    setSaved(false);
    setC((x) => ({ ...x, [key]: x[key].map((item) => (item.id === id ? { ...item, ...change } : item)) }));
  }
  function add<K extends 'categories' | 'sizes' | 'doughs' | 'ingredients'>(key: K, item: CatalogConfig[K][number]) {
    setC((x) => ({ ...x, [key]: [...x[key], item] }));
  }
  function remove(key: 'categories' | 'sizes' | 'doughs' | 'ingredients', id: string) {
    const used = data!.products.some((p) => (key === 'categories' ? p.categoryId === id : key === 'sizes' ? p.sizePrices?.[id] !== undefined : key === 'ingredients' ? p.ingredients?.includes(id) : false));
    if (used) return action.setError('Há produtos que usam este elemento. Altere-os primeiro.');
    setC((x) => ({ ...x, [key]: x[key].filter((i) => i.id !== id) }));
    setVersion((v) => v + 1);
  }

  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      if ([...c.categories, ...c.sizes, ...c.doughs, ...c.ingredients].some((i) => !i.name.trim())) return action.setError('Todos os elementos precisam de nome.');
      setSaved(await action.run(() => backend.saveCatalog(c)));
    }}>
      <h2>Opções do menu</h2>
      <details><summary>Categorias</summary>
        {c.categories.map((x) => <div className="inline" key={x.id}><Text label="Nome" value={x.name} onChange={(name) => patch('categories', x.id, { name })} /><Num label="Ordem" min={0} max={99} value={x.order} onChange={(order) => patch('categories', x.id, { order })} /><button type="button" className="link danger" onClick={() => remove('categories', x.id)}>Remover</button></div>)}
        <button type="button" className="link" onClick={() => add('categories', { id: slug('categoria'), name: '', order: c.categories.length + 1 })}>Adicionar categoria</button>
      </details>
      <details><summary>Tamanhos</summary>
        {c.sizes.map((x) => <div className="inline" key={x.id}><Text label="Nome" value={x.name} onChange={(name) => patch('sizes', x.id, { name })} /><Num label="Multiplicador dos extras" min={0} max={10} step={0.1} value={x.extraFactor} onChange={(extraFactor) => patch('sizes', x.id, { extraFactor })} /><button type="button" className="link danger" onClick={() => remove('sizes', x.id)}>Remover</button></div>)}
        <button type="button" className="link" onClick={() => add('sizes', { id: slug('tamanho'), name: '', extraFactor: 1 })}>Adicionar tamanho</button>
      </details>
      <details><summary>Massas</summary>
        {c.doughs.map((x) => <div className="inline" key={`${x.id}-${version}`}><Text label="Nome" value={x.name} onChange={(name) => patch('doughs', x.id, { name })} /><Euro label="Suplemento (€)" value={x.price} onChange={(v) => patch('doughs', x.id, { price: v ?? 0 })} /><button type="button" className="link danger" onClick={() => remove('doughs', x.id)}>Remover</button></div>)}
        <button type="button" className="link" onClick={() => add('doughs', { id: slug('massa'), name: '', price: 0 })}>Adicionar massa</button>
      </details>
      <details><summary>Ingredientes e extras</summary>
        <p className="muted">Preço 0 significa que não é oferecido como extra.</p>
        {c.ingredients.map((x) => <div className="inline" key={`${x.id}-${version}`}><Text label="Nome" value={x.name} onChange={(name) => patch('ingredients', x.id, { name })} /><Euro label="Extra (€)" value={x.extraPrice} onChange={(v) => patch('ingredients', x.id, { extraPrice: v ?? 0 })} /><label className="switch"><input type="checkbox" checked={x.available} onChange={(e) => patch('ingredients', x.id, { available: e.target.checked })} /> Disponível</label><button type="button" className="link danger" onClick={() => remove('ingredients', x.id)}>Remover</button></div>)}
        <button type="button" className="link" onClick={() => add('ingredients', { id: slug('ingrediente'), name: '', extraPrice: 0, available: true })}>Adicionar ingrediente</button>
      </details>
      <Num label="Máximo de extras por pizza" min={0} max={20} value={c.maxExtras} onChange={(maxExtras) => { setSaved(false); setC({ ...c, maxExtras }); }} />
      <ErrorText>{action.error}</ErrorText>
      {saved && <p className="notice" role="status">Opções guardadas.</p>}
      <button className="button" disabled={action.busy}>Guardar opções</button>
    </form>
  );
}
