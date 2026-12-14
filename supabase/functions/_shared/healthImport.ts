// Fortolkning af data fra iOS Genveje (Apple Health). Ren logik – testes i vitest.
// Genveje sender ofte tal som tekst med dansk formatering ("7.523", "7,5") og evt. enheder.

export const HEALTH_FIELDS = {
  steps: { type: 'steps', int: true, min: 1, max: 150000 }, // 0 = ingen adgang (låst iPhone) → gem ikke,
  sleep_hours: { type: 'sleep_hours', int: false, min: 0, max: 24 },
  weight_kg: { type: 'weight_kg', int: false, min: 20, max: 400 },
  resting_hr: { type: 'resting_hr', int: true, min: 20, max: 250 },
  hrv_ms: { type: 'hrv_ms', int: true, min: 1, max: 500 },
  active_kcal: { type: 'active_kcal', int: true, min: 0, max: 20000 },
  exercise_min: { type: 'exercise_min', int: true, min: 0, max: 1440 },
} as const;

/** Tal fra Genveje → number. Håndterer "7.523" (tusindtal), "7,5" (decimal), "1.234,5" og enheder. */
export function parseNum(v: unknown, int = false): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v && typeof v === 'object' && !Array.isArray(v)) { // fx { value: 8432, unit: 'count' }
    const o = v as Record<string, unknown>;
    return parseNum(o.value ?? o.quantity ?? o.amount ?? null, int);
  }
  if (Array.isArray(v)) { // flere prøver → summér (fx skridt pr. time)
    const xs = v.map((x) => parseNum(x, int)).filter((x): x is number => x != null);
    return xs.length ? xs.reduce((a, b) => a + b, 0) : null;
  }
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d.,-]/g, '');
  if (!s || !/\d/.test(s)) return null;
  if (s.includes('.') && s.includes(',')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = /,\d{3}$/.test(s) && int ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/\.\d{3}$/.test(s) && (int || (s.match(/\./g) ?? []).length > 1)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Dagens dato i en given tidszone (standard Europe/Copenhagen). */
export function localDate(now = new Date(), tz = 'Europe/Copenhagen') {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// Danske/alternative feltnavne, som folk naturligt skriver i Genveje.
const ALIASES: Record<string, string> = { skridt: 'steps', step: 'steps', 'søvn': 'sleep_hours', sleep: 'sleep_hours', 'vægt': 'weight_kg', weight: 'weight_kg',
  hvilepuls: 'resting_hr', hrv: 'hrv_ms', 'træning': 'exercise_min', 'aktive_kalorier': 'active_kcal', sleepminutes: 'sleep_minutes' };

/** Normaliserer feltnavne: små bogstaver, uden mellemrum, med danske aliaser. */
export function normalizeBody(raw: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    const key = k.trim().toLowerCase().replace(/\s+/g, '_');
    out[ALIASES[key] ?? key] = v;
  }
  return out;
}

export function toMetrics(rawBody: Record<string, unknown>, now = new Date()) {
  const body = normalizeBody(rawBody);
  const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : localDate(now);
  const metrics: { date: string; type: string; value: number }[] = [];
  for (const [key, f] of Object.entries(HEALTH_FIELDS)) {
    let v = parseNum(body[key], f.int);
    if (key === 'sleep_hours' && v == null && body.sleep_minutes != null) { const m = parseNum(body.sleep_minutes); v = m == null ? null : m / 60; }
    // Søvn fra Genveje kommer ofte i minutter eller sekunder: gæt enheden ud fra størrelsen.
    if (key === 'sleep_hours' && v != null && v > 24) v = v <= 1440 ? v / 60 : v / 3600;
    if (v == null || v < f.min || v > f.max) continue;
    metrics.push({ date, type: f.type, value: f.int ? Math.round(v) : Math.round(v * 10) / 10 });
  }
  return { date, metrics };
}
