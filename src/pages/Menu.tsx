import { Link } from 'react-router-dom';
import { money } from '../../shared/format';
import { imageFor, isExampleImage } from '../../shared/images';
import type { Product } from '../../shared/types';
import { Page } from '../ui/bits';
import { ProductImage } from '../ui/ProductImage';
import { useApp } from '../ui/store';

export function fromPrice(p: Product): string {
  if (p.kind === 'simple') return money(p.price ?? 0);
  return `desde ${money(Math.min(...Object.values(p.sizePrices ?? {})))}`;
}

export default function Menu() {
  const { data } = useApp();
  const categories = [...data!.catalog.categories]
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ ...c, products: data!.products.filter((p) => p.categoryId === c.id).sort((a, b) => Number(b.available) - Number(a.available) || a.name.localeCompare(b.name, 'pt')) }))
    .filter((c) => c.products.length);
  const { sampleData } = data!.settings;
  const illustrated = data!.products.some((p) => isExampleImage(imageFor(p, sampleData)));
  return (
    <Page title="Menu">
      <nav className="chips" aria-label="Categorias">
        {categories.map((c) => (
          <button key={c.id} onClick={() => document.getElementById(`cat-${c.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{c.name}</button>
        ))}
      </nav>
      {categories.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} className="menu-section">
          <h2>{c.name}</h2>
          <ul className="menu-list">
            {c.products.map((p) => {
              const body = (
                <>
                  {imageFor(p, sampleData) && <ProductImage className="thumb" src={imageFor(p, sampleData)} alt="" />}
                  <span><strong>{p.name}</strong><small>{p.description}</small></span>
                  <span className="price">{p.available ? fromPrice(p) : 'Esgotado'}</span>
                </>
              );
              return <li key={p.id}>{p.available ? <Link to={`/produto/${p.id}`}>{body}</Link> : <div className="sold-out">{body}</div>}</li>;
            })}
          </ul>
        </section>
      ))}
      {!categories.length && <p>O menu está a ser preparado.</p>}
      {illustrated && <p className="footnote">Imagens ilustrativas.</p>}
    </Page>
  );
}
