// Datohjælpere. tzOffsetMin = minutter øst for UTC (fx 60 for CET). Udeladt → lokal tid.
export function dateKey(d: Date | string, tzOffsetMin?: number): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  if (tzOffsetMin === undefined) {
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  const s = new Date(x.getTime() + tzOffsetMin * 60000);
  return s.toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  const d = new Date(key + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + 'T12:00:00Z').getTime() - new Date(a + 'T12:00:00Z').getTime()) / 86400000);
}

export function startOfWeekKey(key: string): string {
  const d = new Date(key + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // mandag = 0
  return addDays(key, -dow);
}

export function localHour(iso: string, tzOffsetMin?: number): number {
  const d = new Date(iso);
  if (tzOffsetMin === undefined) return d.getHours();
  return new Date(d.getTime() + tzOffsetMin * 60000).getUTCHours();
}
