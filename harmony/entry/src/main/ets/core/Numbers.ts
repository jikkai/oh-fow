import type { Locale } from './Localizer';

// Keep the original rounding and trailing zeros, including tiny global coverage values.
export function numberText(value: number, locale: Locale, digits?: number): string {
  if (digits === undefined) return value.toLocaleString(locale);
  const parts = value.toFixed(digits).split('.');
  const integer = Number(parts[0]).toLocaleString(locale);
  return parts.length === 1 ? integer : integer + (locale === 'de' ? ',' : '.') + parts[1];
}

export function percentText(value: number, locale: Locale, digits: number): string {
  return numberText(value, locale, digits) + (locale === 'de' ? '\u00a0%' : '%');
}
