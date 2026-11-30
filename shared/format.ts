const euro = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
export const money = (cents: number) => euro.format(cents / 100);

export function normalizePhone(value: string): string {
  const v = value.replace(/[\s().-]/g, '').replace(/^00/, '+');
  return v.startsWith('+351') ? v.slice(4) : v;
}

export const isValidPhone = (value: string) => /^([29]\d{8}|\+\d{8,15})$/.test(normalizePhone(value));

/** Valida o dígito de controlo de um NIF português. */
export function isValidNif(nif: string): boolean {
  if (!/^\d{9}$/.test(nif)) return false;
  const sum = [...nif.slice(0, 8)].reduce((acc, d, i) => acc + Number(d) * (9 - i), 0);
  const check = 11 - (sum % 11);
  return Number(nif[8]) === (check >= 10 ? 0 : check);
}
