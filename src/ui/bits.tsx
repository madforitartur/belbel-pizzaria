import { useState, type ReactNode } from 'react';

export function Page({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'page page-wide' : 'page'}>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export const Loading = ({ label = 'A carregar…' }) => <p className="loading" role="status">{label}</p>;
export const ErrorText = ({ children }: { children: ReactNode }) => (children ? <p className="error" role="alert">{children}</p> : null);

export function Stepper({ value, onChange, label, min = 1, max = 20 }: { value: number; onChange(v: number): void; label: string; min?: number; max?: number }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Menos um">−</button>
      <output>{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Mais um">+</button>
    </div>
  );
}

export function Choice({ name, checked, onChange, title, detail, disabled, type = 'radio' }: {
  name: string; checked: boolean; onChange(checked: boolean): void; title: string; detail?: string; disabled?: boolean; type?: 'radio' | 'checkbox';
}) {
  return (
    <label className="choice">
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{title}</span>
      {detail && <small>{detail}</small>}
    </label>
  );
}

/** Executa uma ação assíncrona, bloqueando repetições e mostrando a falha. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(fn: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError('');
    try { await fn(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : 'Algo falhou. Tente novamente.'); return false; }
    finally { setBusy(false); }
  }
  return { busy, error, run, setError };
}
