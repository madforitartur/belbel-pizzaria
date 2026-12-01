import { Link } from 'react-router-dom';
import { imageFor, isExampleImage } from '../../shared/images';
import { bestPromotion } from '../../shared/pricing';
import { asapSlot, lisbonNow, openState } from '../../shared/time';
import logo from '../assets/logo.webp';
import { ClientsIcon, DishesIcon, PlaceIcon, SpecialDaysIcon } from '../ui/icons';
import { useApp, useNow } from '../ui/store';
import { InstallPrompt } from '../ui/Install';
import { ProductImage } from '../ui/ProductImage';
import { fromPrice } from './Menu';

const shortcuts = [
  { to: '/clientes', label: 'Clientes', Icon: ClientsIcon },
  { to: '/menu', label: 'Pratos', Icon: DishesIcon },
  { to: '/dias-especiais', label: 'Dias Especiais', Icon: SpecialDaysIcon },
  { to: '/espaco', label: 'Espaço', Icon: PlaceIcon },
];

export default function Home() {
  const { data, slotCounts } = useApp();
  const now = useNow();
  const settings = data!.settings;
  const state = openState(settings, now);
  const asap = settings.acceptingOrders ? asapSlot(settings, now, slotCounts) : null;
  const today = lisbonNow(now).date;
  const promo = data!.promotions.find((p) => bestPromotion([p], p.categoryId, today));
  const featured = data!.products.filter((p) => p.featured && p.available).slice(0, 4);

  return (
    <>
      <section className="hero">
        <h1><img src={logo} alt="Bel Bel, pizzaria e snack" width="1000" height="521" /></h1>
        <p className="hero-lead">Encomende agora e passe só para levantar.</p>
        <Link className="button button-large" to="/menu">Fazer encomenda</Link>
        <p className="hero-status">
          <span className={state.open ? 'dot dot-open' : 'dot'} aria-hidden="true" />
          {!settings.acceptingOrders ? 'Encomendas online em pausa' : asap ? `${state.label}. ${state.open ? 'Recolha a partir das' : 'Primeira recolha às'} ${asap.time}` : state.label}
        </p>
      </section>

      <nav className="shortcuts" aria-label="Descobrir a Bel Bel">
        {shortcuts.map(({ to, label, Icon }) => (
          <Link key={to} to={to}>
            <span className="shortcut-ring"><span className="shortcut-disc"><Icon /></span></span>
            {label}
          </Link>
        ))}
      </nav>

      <div className="page">
        <InstallPrompt />
        {promo && (
          <Link to="/dias-especiais" className="promo-today">
            <strong>Hoje: {promo.title}</strong>
            <span>{promo.description}</span>
          </Link>
        )}
        {featured.length > 0 && (
          <section>
            <h2>As mais pedidas</h2>
            <ul className="menu-list">
              {featured.map((p) => (
                <li key={p.id}>
                  <Link to={`/produto/${p.id}`}>
                    {imageFor(p, settings.sampleData) && <ProductImage className="thumb" src={imageFor(p, settings.sampleData)} alt="" />}
                    <span><strong>{p.name}</strong><small>{p.description}</small></span>
                    <span className="price">{fromPrice(p)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="footnote">
          {featured.some((p) => isExampleImage(imageFor(p, settings.sampleData))) && <>Imagens ilustrativas. </>}
          <Link to="/privacidade">Privacidade</Link>
        </p>
      </div>
    </>
  );
}
