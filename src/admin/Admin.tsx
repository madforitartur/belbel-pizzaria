import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { SignInForm } from '../ui/Account';
import { ErrorText, Loading, Page, useAction } from '../ui/bits';
import { useApp } from '../ui/store';
import Kitchen from './Kitchen';
import MenuAdmin from './MenuAdmin';
import { PromotionsAdmin, ReviewsAdmin, SettingsAdmin } from './StoreAdmin';
import './admin.css';

export default function Admin() {
  const { backend, user, data } = useApp();
  const action = useAction();
  if (user === undefined) return <Loading />;
  if (!user?.staff) {
    return (
      <Page title="Área da pizzaria">
        {user && !user.anonymous ? (
          <>
            <p>A conta {user.email} ainda não tem acesso de equipa.</p>
            <p>Na consola do Firebase, abra o Firestore, crie a coleção <code>staff</code> e um documento com este identificador:</p>
            <p><code className="uid">{user.uid}</code></p>
            <div className="row">
              <button className="button" onClick={() => location.reload()}>Verificar novamente</button>
              <button className="button button-quiet" onClick={() => backend.signOut()}>Usar outra conta</button>
            </div>
          </>
        ) : <><p>Entre com a conta da equipa.</p><SignInForm /></>}
      </Page>
    );
  }
  if (data === undefined) return <Loading />;
  if (data === null) {
    return (
      <Page title="Preparar a loja">
        <p>A base de dados está vazia. Carregue o menu de exemplo e depois substitua os produtos, preços, alergénios e horários pelos reais.</p>
        <ErrorText>{action.error}</ErrorText>
        <button className="button" disabled={action.busy} onClick={() => action.run(() => backend.loadSampleData())}>Carregar menu de exemplo</button>
      </Page>
    );
  }
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Gestão">
        <NavLink end to="/gestao">Encomendas</NavLink>
        <NavLink to="/gestao/menu">Menu</NavLink>
        <NavLink to="/gestao/promocoes">Promoções</NavLink>
        <NavLink to="/gestao/loja">Loja</NavLink>
        <NavLink to="/gestao/opinioes">Opiniões</NavLink>
        {backend.mode !== 'demo' && <button className="link" onClick={() => backend.signOut()}>Sair</button>}
      </nav>
      <Routes>
        <Route index element={<Kitchen />} />
        <Route path="menu" element={<MenuAdmin />} />
        <Route path="promocoes" element={<PromotionsAdmin />} />
        <Route path="loja" element={<SettingsAdmin />} />
        <Route path="opinioes" element={<ReviewsAdmin />} />
      </Routes>
    </div>
  );
}
