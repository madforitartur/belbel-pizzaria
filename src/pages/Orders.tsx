import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { money } from '../../shared/format';
import { STATUS_LABEL } from '../../shared/order';
import { slotLabel } from '../../shared/time';
import type { Order } from '../../shared/types';
import { SignInForm } from '../ui/Account';
import { ErrorText, Page } from '../ui/bits';
import { useApp, useNow } from '../ui/store';

export default function Orders() {
  const { backend, user, replaceCart } = useApp();
  const now = useNow();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    setOrders([]);
    if (!user) return;
    return backend.watchMyOrders(user.uid, setOrders, () => setError('Não foi possível carregar as encomendas.'));
  }, [backend, user?.uid]);

  return (
    <Page title="As minhas encomendas">
      <ErrorText>{error}</ErrorText>
      {!orders.length && <p>Ainda não há encomendas. <Link to="/menu">Escolher no menu</Link></p>}
      <ul className="cart-lines">
        {orders.map((o) => (
          <li key={o.id}>
            <div className="row spread"><strong>Número {o.code}</strong><span className="price">{money(o.total)}</span></div>
            <small>{slotLabel(o.pickupSlot, now)}. {STATUS_LABEL[o.status]}</small>
            <small>{o.lines.map((l) => `${l.quantity}× ${l.name}`).join(', ')}</small>
            <div className="row">
              <Link className="link" to={`/pedido/${o.id}`}>Ver encomenda</Link>
              <button className="link" onClick={() => { replaceCart(o.lines.map((l) => l.source)); navigate('/carrinho'); }}>Pedir de novo</button>
            </div>
          </li>
        ))}
      </ul>
      <section className="account">
        <h2>Conta</h2>
        {user && !user.anonymous && backend.mode !== 'demo' ? (
          <>
            <p>Sessão iniciada como {user.name || user.email}.</p>
            <button className="button button-quiet" onClick={() => backend.signOut()}>Terminar sessão</button>
          </>
        ) : (
          <>
            <p>A conta é opcional. Serve para ver o histórico em qualquer dispositivo.</p>
            <SignInForm />
          </>
        )}
      </section>
    </Page>
  );
}
