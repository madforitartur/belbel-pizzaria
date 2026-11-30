import { useState } from 'react';
import { ErrorText, useAction } from './bits';
import { useApp } from './store';

export function SignInForm({ allowCreate = true }: { allowCreate?: boolean }) {
  const { backend } = useApp();
  const action = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [create, setCreate] = useState(false);
  const [sent, setSent] = useState(false);
  if (backend.mode === 'demo') return <p className="notice">As contas ficam disponíveis depois de ligar o Firebase.</p>;
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void action.run(() => backend.signInEmail(email.trim(), password, create)); }}>
      <button type="button" className="button button-quiet" disabled={action.busy} onClick={() => action.run(() => backend.signInGoogle())}>Continuar com o Google</button>
      <label className="field">Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field">Palavra-passe<input type="password" required minLength={6} autoComplete={create ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <ErrorText>{action.error}</ErrorText>
      {sent && <p className="notice">Se o email tiver conta, vai receber uma mensagem para definir nova palavra-passe.</p>}
      <button className="button" disabled={action.busy}>{create ? 'Criar conta' : 'Entrar'}</button>
      <div className="row">
        {allowCreate && <button type="button" className="link" onClick={() => setCreate(!create)}>{create ? 'Já tenho conta' : 'Criar conta nova'}</button>}
        <button type="button" className="link" onClick={() => (email ? action.run(async () => { await backend.resetPassword(email.trim()); setSent(true); }) : action.setError('Escreva primeiro o seu email.'))}>Esqueci a palavra-passe</button>
      </div>
    </form>
  );
}
