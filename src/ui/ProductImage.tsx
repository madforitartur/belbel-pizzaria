import { useEffect, useState } from 'react';
import { isUploadedImage } from '../../shared/images';
import type { Backend } from '../data/backend';
import { useApp } from './store';

// uma fotografia carregada nunca muda (substituí-la cria outra), por isso basta pedi-la uma vez
const cache = new Map<string, Promise<string>>();

function load(backend: Backend, src: string) {
  let pending = cache.get(src);
  if (!pending) {
    pending = backend.loadImage(src);
    cache.set(src, pending);
    pending.catch(() => cache.delete(src));
  }
  return pending;
}

export function ProductImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const { backend } = useApp();
  const [resolved, setResolved] = useState({ src: '', url: '' });
  const [broken, setBroken] = useState('');
  useEffect(() => {
    if (!isUploadedImage(src)) return;
    let active = true;
    load(backend, src).then((url) => { if (active) setResolved({ src, url }); }).catch(() => {});
    return () => { active = false; };
  }, [backend, src]);
  const url = isUploadedImage(src) ? (resolved.src === src ? resolved.url : '') : src;
  // reserva o espaço enquanto carrega, ou se a imagem falhar
  if (!url || broken === url) return <span className={`photo photo-empty ${className}`} aria-hidden="true" />;
  return <img className={`photo ${className}`} src={url} alt={alt} width="960" height="720" loading="lazy" onError={() => setBroken(url)} />;
}
