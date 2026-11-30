import type { StoreSettings } from './types.js';

export const TIME_ZONE = 'Europe/Lisbon';
export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

/** Data e minutos do dia no relógio de Lisboa, independentemente do fuso do dispositivo ou servidor. */
export function lisbonNow(ms: number): { date: string; minutes: number } {
  const p = Object.fromEntries(formatter.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

export function toMinutes(time: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

export const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export interface Slot { key: string; time: string; full: boolean }
export interface SlotDay { date: string; slots: Slot[] }

/** Intervalos de recolha possíveis a partir de agora, respeitando horário, preparação e capacidade. */
export function pickupDays(settings: StoreSettings, nowMs: number, counts: Record<string, number> = {}): SlotDay[] {
  const now = lisbonNow(nowMs);
  const step = Math.max(5, settings.slotMinutes);
  const earliest = now.minutes + settings.prepMinutes;
  const result: SlotDay[] = [];
  for (let offset = 0; offset <= settings.daysAhead; offset++) {
    const date = addDays(now.date, offset);
    if (settings.closedDates.includes(date)) continue;
    const slots: Slot[] = [];
    const windows = [...(settings.hours[String(weekdayOf(date))] ?? [])].sort((a, b) => a.open.localeCompare(b.open));
    for (const w of windows) {
      const open = toMinutes(w.open);
      const close = toMinutes(w.close);
      if (Number.isNaN(open) || Number.isNaN(close)) continue;
      // o primeiro levantamento de cada turno só é possível depois do tempo de preparação
      for (let t = Math.ceil((open + settings.prepMinutes) / step) * step; t <= close; t += step) {
        if (offset * 1440 + t < earliest) continue;
        const time = toTime(t);
        const key = `${date} ${time}`;
        if (slots.some((s) => s.key === key)) continue;
        slots.push({ key, time, full: (counts[key] ?? 0) >= settings.slotCapacity });
      }
    }
    if (slots.length) result.push({ date, slots });
  }
  return result;
}

/** "O mais rápido possível": primeiro intervalo livre de hoje. */
export function asapSlot(settings: StoreSettings, nowMs: number, counts: Record<string, number> = {}): Slot | null {
  const today = lisbonNow(nowMs).date;
  return pickupDays(settings, nowMs, counts).find((d) => d.date === today)?.slots.find((s) => !s.full) ?? null;
}

export function openState(settings: StoreSettings, nowMs: number): { open: boolean; label: string } {
  const now = lisbonNow(nowMs);
  for (let offset = 0; offset <= 14; offset++) {
    const date = addDays(now.date, offset);
    if (settings.closedDates.includes(date)) continue;
    const windows = [...(settings.hours[String(weekdayOf(date))] ?? [])].sort((a, b) => a.open.localeCompare(b.open));
    for (const w of windows) {
      if (offset === 0 && now.minutes >= toMinutes(w.close)) continue;
      if (offset === 0 && now.minutes >= toMinutes(w.open)) return { open: true, label: `Aberto até às ${w.close}` };
      const day = offset === 0 ? 'hoje' : offset === 1 ? 'amanhã' : WEEKDAYS[weekdayOf(date)].toLowerCase();
      return { open: false, label: `Fechado. Abre ${day} às ${w.open}` };
    }
  }
  return { open: false, label: 'Fechado' };
}

export function slotLabel(key: string, nowMs: number): string {
  const [date, time] = key.split(' ');
  const today = lisbonNow(nowMs).date;
  if (date === today) return `Hoje às ${time}`;
  if (date === addDays(today, 1)) return `Amanhã às ${time}`;
  const [, m, d] = date.split('-');
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m} às ${time}`;
}
