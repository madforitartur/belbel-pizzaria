import { useEffect, useState } from 'react';
import { load, save } from '../data/storage';

interface InstallEvent extends Event { prompt(): Promise<void> }
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallEvent;
  listeners.forEach((l) => l());
});

export function InstallPrompt() {
  const [, refresh] = useState(0);
  const [hidden, setHidden] = useState(() => load('belbel-install-hidden', false));
  useEffect(() => {
    const l = () => refresh((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
  // o iPhone não tem botão de instalação: é preciso explicar o gesto
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (hidden || standalone || (!deferred && !ios)) return null;
  const dismiss = () => { setHidden(true); save('belbel-install-hidden', true); };
  return (
    <aside className="install">
      <p>{ios && !deferred
        ? 'Para instalar no iPhone, toque em Partilhar no Safari e escolha «Adicionar ao ecrã principal».'
        : 'Instale a Bel Bel no ecrã principal para encomendar mais depressa.'}</p>
      <div className="row">
        {deferred && <button className="button" onClick={async () => { await deferred?.prompt(); deferred = null; dismiss(); }}>Instalar</button>}
        <button className="button button-quiet" onClick={dismiss}>Agora não</button>
      </div>
    </aside>
  );
}
