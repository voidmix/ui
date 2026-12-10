export function safeLocale(locale?: string) {
  if (!locale) return undefined;
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch {
    return undefined;
  }
}

export const clamp = (d: Date, min?: Date, max?: Date) =>
  min && d < min ? min : max && d > max ? max : d;

export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const valid = (d?: Date | null): d is Date =>
  d instanceof Date && !Number.isNaN(d.getTime());

export const same = (a?: Date | null, b?: Date | null) => !!a && !!b && a.getTime() === b.getTime();
