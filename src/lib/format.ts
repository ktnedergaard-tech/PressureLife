export function fmtDate(iso: string | Date, locale: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(locale, opts).format(typeof iso === 'string' ? new Date(iso) : iso);
}
export function fmtTime(iso: string | Date, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(typeof iso === 'string' ? new Date(iso) : iso);
}
export function fmtNum(n: number | null | undefined, locale: string, d = 0) {
  if (n == null || isNaN(n)) return '–';
  return n.toLocaleString(locale, { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
export function uid() { return crypto.randomUUID(); }
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** datetime-local-værdi → ISO-streng; null hvis feltet er tomt/ugyldigt (fx efter "Nulstil" på iPhone). */
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
