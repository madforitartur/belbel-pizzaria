import { useState } from 'react';

export const toCents = (value: string) => Math.round(Number(value.replace(',', '.')) * 100);

/** Campo de preço em euros que guarda cêntimos. */
export function Euro({ label, value, onChange }: { label: string; value: number | undefined; onChange(v: number | undefined): void }) {
  const [text, setText] = useState(value === undefined ? '' : (value / 100).toFixed(2).replace('.', ','));
  return (
    <label className="field">{label}
      <input inputMode="decimal" value={text} onChange={(e) => {
        setText(e.target.value);
        const cents = toCents(e.target.value);
        onChange(e.target.value.trim() && Number.isFinite(cents) && cents >= 0 ? cents : undefined);
      }} />
    </label>
  );
}

export function Text({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange(v: string): void; type?: string }) {
  return <label className="field">{label}<input type={type} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

export function Num({ label, value, onChange, min, max, step }: { label: string; value: number; onChange(v: number): void; min: number; max: number; step?: number }) {
  return (
    <label className="field">{label}
      <input type="number" min={min} max={max} step={step ?? 1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export const slug = (name: string) =>
  `${name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)}-${Date.now().toString(36).slice(-4)}`;
