import { Suspense, lazy, useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import logo from './assets/logo.webp';
import Cart from './pages/Cart';
import Home from './pages/Home';
import { Clients, Place, Privacy, SpecialDays } from './pages/Info';
import Menu from './pages/Menu';
import OrderPage from './pages/OrderPage';
import Orders from './pages/Orders';
import ProductPage from './pages/Product';
import { Loading, Page } from './ui/bits';
import { BagIcon, HomeIcon, PizzaIcon, ReceiptIcon } from './ui/icons';
import { useApp } from './ui/store';

const Admin = lazy(() => import('./admin/Admin'));

export default function App() {
  const { data, error, backend, cartCount } = useApp();
  const { pathname } = useLocation();
  const admin = pathname.startsWith('/gestao');
  const home = pathname === '/';
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // a atualização é pedida ao utilizador para não perder um formulário a meio
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  const nav = [
    { to: '/', label: 'Início', Icon: HomeIcon },
    { to: '/menu', label: 'Menu', Icon: PizzaIcon },
    { to: '/carrinho', label: 'Carrinho', Icon: BagIcon },
    { to: '/pedidos', label: 'Pedidos', Icon: ReceiptIcon },
  ];

  const needsStore = (element: React.ReactNode) => {
    if (error) return <Page title="Sem ligação"><p>{error}</p></Page>;
    if (data === undefined) return <Loading label="A carregar o menu…" />;
    if (data === null) return <Page title="Estamos a preparar tudo"><p>A loja online ainda não está disponível.</p><Link to="/gestao">Sou da pizzaria</Link></Page>;
    return element;
  };

  return (
    <>
      <a className="skip" href="#conteudo">Saltar para o conteúdo</a>
      {backend.mode === 'demo'
        ? <p className="banner">Demonstração: as encomendas não chegam à pizzaria. <Link to={admin ? '/' : '/gestao'}>{admin ? 'Ver como cliente' : 'Ver área da pizzaria'}</Link></p>
        : data?.settings.sampleData && <p className="banner">Menu, preços e horários de exemplo.</p>}
      {needRefresh && <p className="banner">Há uma versão nova. <button className="link" onClick={() => updateServiceWorker(true)}>Atualizar</button></p>}
      <header className={`topbar ${home ? 'topbar-home' : ''}`}>
        <Link to="/" className="brand"><img src={logo} alt="Bel Bel, início" width="1000" height="521" /></Link>
        {!admin && (
          <nav className="mainnav" aria-label="Principal">
            {nav.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} end={to === '/'}>
                <Icon />
                <span>{label}</span>
                {to === '/carrinho' && cartCount > 0 && <b aria-label={`${cartCount} artigos`}>{cartCount}</b>}
              </NavLink>
            ))}
          </nav>
        )}
        {admin && <span className="topbar-title">Gestão</span>}
      </header>
      <main id="conteudo" className={admin ? 'main-admin' : ''}>
        <Routes>
          <Route path="/" element={needsStore(<Home />)} />
          <Route path="/menu" element={needsStore(<Menu />)} />
          <Route path="/produto/:id" element={needsStore(<ProductPage />)} />
          <Route path="/carrinho" element={needsStore(<Cart />)} />
          <Route path="/pedido/:id" element={<OrderPage />} />
          <Route path="/pedidos" element={<Orders />} />
          <Route path="/clientes" element={<Clients />} />
          <Route path="/dias-especiais" element={needsStore(<SpecialDays />)} />
          <Route path="/espaco" element={needsStore(<Place />)} />
          <Route path="/privacidade" element={<Privacy />} />
          <Route path="/gestao/*" element={<Suspense fallback={<Loading />}><Admin /></Suspense>} />
          <Route path="*" element={<Page title="Página não encontrada"><Link className="button" to="/">Ir para o início</Link></Page>} />
        </Routes>
      </main>
    </>
  );
}
