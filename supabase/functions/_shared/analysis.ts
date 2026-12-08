// Analysemotor: finder mulige sammenhænge i brugerens egne data.
// Princip: Vi skelner mellem (1) sammenhænge der generelt er dokumenteret i forskning,
// (2) mønstre der er statistisk tydelige i brugerens egne data, og (3) tilfældige udsving.
// En sammenhæng i egne data er ALDRIG bevis for årsag (korrelation ≠ kausalitet).

import type { BPReading, HealthMetric, MetricType } from './types.ts';
import { classifyBP, type BPCategory } from './bp.ts';
import { mean, sd, welch, pearson, linearTrend, round } from './stats.ts';
import { addDays, dateKey, startOfWeekKey, daysBetween, localHour } from './dates.ts';

export type InsightId =
  | 'trend' | 'morning_evening' | 'sleep' | 'exercise' | 'alcohol' | 'stress' | 'salt' | 'weight' | 'steps' | 'variability';

export type InsightStatus = 'pattern' | 'noise' | 'insufficient';

export interface Insight {
  id: InsightId;
  status: InsightStatus;
  /** Er sammenhængen generelt dokumenteret i klinisk forskning? */
  documented: boolean;
  evidence: string | null;
  /** Effekt i mmHg systolisk (positiv = højere i "eksponeret" gruppe). */
  effect: number | null;
  p: number | null;
  n: number;
  params: Record<string, number | string>;
}

export const EVIDENCE: Record<string, string> = {
  exercise: 'Cornelissen & Smart, J Am Heart Assoc 2013; ESH 2023: aerob træning sænker systolisk BT ca. 5–8 mmHg hos personer med hypertension.',
  alcohol: 'Roerecke et al., Lancet Public Health 2017: reduktion af alkohol sænker BT hos personer med forbrug >2 genstande/dag.',
  salt: 'He et al., BMJ 2013; WHO: reduktion af saltindtag sænker BT, mest udtalt ved hypertension. Mål: <5 g salt/dag.',
  weight: 'Neter et al., Hypertension 2003: ca. 1 mmHg lavere systolisk BT pr. kg vægttab.',
  sleep: 'Observationelle studier (fx Wang et al., Sleep Med 2015) viser association mellem kort søvn og højere BT – årsagssammenhæng er ikke fastslået.',
  stress: 'Akut stress hæver BT forbigående (veldokumenteret). Kronisk stress og vedvarende BT-stigning er mindre entydigt dokumenteret.',
  morning_evening: 'ESH 2023: BT varierer over døgnet; morgen-BT er ofte højere. Hjemmemåling morgen og aften anbefales.',
  steps: 'Daglig fysisk aktivitet er forbundet med lavere BT (ESH 2023). Effekten af skridt alene er mindre veldokumenteret end struktureret træning.',
};

export interface DayAgg { date: string; sys: number; dia: number; pulse: number | null; n: number; morningSys: number | null; eveningSys: number | null }

export function aggregateByDay(readings: BPReading[], tz?: number): DayAgg[] {
  const map = new Map<string, BPReading[]>();
  for (const r of readings) {
    const k = dateKey(r.measured_at, tz);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return [...map.entries()]
    .map(([date, rs]) => {
      const pulses = rs.map((r) => r.pulse).filter((x): x is number => x != null);
      const morning = rs.filter((r) => r.period === 'morning').map((r) => r.systolic);
      const evening = rs.filter((r) => r.period === 'evening').map((r) => r.systolic);
      return {
        date,
        sys: mean(rs.map((r) => r.systolic)),
        dia: mean(rs.map((r) => r.diastolic)),
        pulse: pulses.length ? mean(pulses) : null,
        n: rs.length,
        morningSys: morning.length ? mean(morning) : null,
        eveningSys: evening.length ? mean(evening) : null,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function metricByDay(metrics: HealthMetric[], type: MetricType): Map<string, number> {
  const groups = new Map<string, number[]>();
  for (const m of metrics) {
    if (m.type !== type) continue;
    if (!groups.has(m.date)) groups.set(m.date, []);
    groups.get(m.date)!.push(m.value);
  }
  const out = new Map<string, number>();
  // Flere kilder samme dag: skridt/kcal → max (undgå dobbelttælling), øvrige → gennemsnit.
  for (const [d, vs] of groups) out.set(d, type === 'steps' || type === 'active_kcal' ? Math.max(...vs) : mean(vs));
  return out;
}

export interface BPSummary {
  count: number;
  avgSys: number | null;
  avgDia: number | null;
  avgPulse: number | null;
  max: BPReading | null;
  min: BPReading | null;
  category: BPCategory | null;
  sdSys: number | null;
}

export function summarize(readings: BPReading[]): BPSummary {
  if (!readings.length) return { count: 0, avgSys: null, avgDia: null, avgPulse: null, max: null, min: null, category: null, sdSys: null };
  const sys = readings.map((r) => r.systolic);
  const dia = readings.map((r) => r.diastolic);
  const pulses = readings.map((r) => r.pulse).filter((x): x is number => x != null);
  const sorted = [...readings].sort((a, b) => a.systolic - b.systolic || a.diastolic - b.diastolic);
  const avgSys = round(mean(sys)), avgDia = round(mean(dia));
  return {
    count: readings.length,
    avgSys, avgDia,
    avgPulse: pulses.length ? round(mean(pulses)) : null,
    max: sorted[sorted.length - 1],
    min: sorted[0],
    category: classifyBP(avgSys, avgDia),
    sdSys: readings.length > 2 ? round(sd(sys), 1) : null,
  };
}

export function filterSince(readings: BPReading[], days: number, now = new Date()): BPReading[] {
  const from = now.getTime() - days * 86400000;
  return readings.filter((r) => new Date(r.measured_at).getTime() >= from);
}

const MIN_EFFECT = 3; // mmHg – mindre forskelle betragtes som klinisk ubetydelige udsving

function statusFrom(p: number | null, effect: number | null, enough: boolean): InsightStatus {
  if (!enough || p == null || effect == null) return 'insufficient';
  return p < 0.05 && Math.abs(effect) >= MIN_EFFECT ? 'pattern' : 'noise';
}

/** Sammenlign BT på dage hvor eksponering (fra dagen før eller samme dag) var høj vs. lav. */
function exposureCompare(
  days: DayAgg[], exposure: Map<string, number>, lag: number,
  isHigh: (v: number) => boolean, isLow: (v: number) => boolean,
) {
  const hi: number[] = [], lo: number[] = [], xs: number[] = [], ys: number[] = [];
  for (const d of days) {
    const v = exposure.get(addDays(d.date, -lag));
    if (v == null) continue;
    const y = d.morningSys ?? d.sys;
    xs.push(v); ys.push(y);
    if (isHigh(v)) hi.push(y);
    else if (isLow(v)) lo.push(y);
  }
  return { hi, lo, xs, ys, w: welch(hi, lo), c: pearson(xs, ys) };
}

export function computeInsights(readings: BPReading[], metrics: HealthMetric[], opts: { tz?: number; now?: Date } = {}): Insight[] {
  const now = opts.now ?? new Date();
  const recent = readings.filter((r) => new Date(r.measured_at).getTime() >= now.getTime() - 120 * 86400000);
  const days = aggregateByDay(recent, opts.tz);
  const out: Insight[] = [];

  // 1. Trend seneste 30 dage
  {
    const today = dateKey(now, opts.tz);
    const pts = days.filter((d) => daysBetween(d.date, today) <= 30).map((d) => ({ x: -daysBetween(d.date, today), y: d.sys }));
    const tr = pts.length >= 7 ? linearTrend(pts) : null;
    const perWeek = tr ? round(tr.slopePerDay * 7, 1) : null;
    out.push({
      id: 'trend', documented: false, evidence: null,
      status: tr ? (tr.p < 0.05 && Math.abs(tr.slopePerDay * 30) >= MIN_EFFECT ? 'pattern' : 'noise') : 'insufficient',
      effect: perWeek, p: tr?.p ?? null, n: pts.length,
      params: { perWeek: perWeek ?? 0, direction: perWeek == null ? 'flat' : perWeek < 0 ? 'down' : 'up' },
    });
  }

  // 2. Morgen vs. aften
  {
    const m = recent.filter((r) => r.period === 'morning').map((r) => r.systolic);
    const e = recent.filter((r) => r.period === 'evening').map((r) => r.systolic);
    const w = welch(m, e);
    const enough = m.length >= 5 && e.length >= 5;
    out.push({
      id: 'morning_evening', documented: true, evidence: EVIDENCE.morning_evening,
      status: statusFrom(w?.p ?? null, w ? round(w.diff, 1) : null, enough),
      effect: w ? round(w.diff, 1) : null, p: w?.p ?? null, n: m.length + e.length,
      params: { morning: w ? round(w.m1) : 0, evening: w ? round(w.m2) : 0 },
    });
  }

  // 3. Søvn (natten før) – kort (<6,5 t) vs. tilstrækkelig (≥7 t)
  {
    const sleep = metricByDay(metrics, 'sleep_hours');
    const r = exposureCompare(days, sleep, 0, (v) => v < 6.5, (v) => v >= 7);
    const eff = r.w ? round(r.w.diff, 1) : null;
    out.push({
      id: 'sleep', documented: true, evidence: EVIDENCE.sleep,
      status: statusFrom(r.w?.p ?? null, eff, r.hi.length >= 3 && r.lo.length >= 3),
      effect: eff, p: r.w?.p ?? null, n: r.xs.length,
      params: { short: r.w ? round(r.w.m1) : 0, enough: r.w ? round(r.w.m2) : 0, nShort: r.hi.length, nEnough: r.lo.length },
    });
  }

  // 4. Motion (dagen før) – ≥20 min vs. <10 min. Effekt = BT efter motion minus uden.
  {
    const ex = metricByDay(metrics, 'exercise_min');
    const r = exposureCompare(days, ex, 1, (v) => v >= 20, (v) => v < 10);
    const eff = r.w ? round(r.w.diff, 1) : null;
    out.push({
      id: 'exercise', documented: true, evidence: EVIDENCE.exercise,
      status: statusFrom(r.w?.p ?? null, eff, r.hi.length >= 3 && r.lo.length >= 3),
      effect: eff, p: r.w?.p ?? null, n: r.xs.length,
      params: { after: r.w ? round(r.w.m1) : 0, without: r.w ? round(r.w.m2) : 0 },
    });
  }

  // 5. Alkohol (dagen før) – ≥3 genstande vs. 0
  {
    const al = metricByDay(metrics, 'alcohol_units');
    const r = exposureCompare(days, al, 1, (v) => v >= 3, (v) => v === 0);
    const eff = r.w ? round(r.w.diff, 1) : null;
    out.push({
      id: 'alcohol', documented: true, evidence: EVIDENCE.alcohol,
      status: statusFrom(r.w?.p ?? null, eff, r.hi.length >= 3 && r.lo.length >= 3),
      effect: eff, p: r.w?.p ?? null, n: r.xs.length,
      params: { after: r.w ? round(r.w.m1) : 0, without: r.w ? round(r.w.m2) : 0 },
    });
  }

  // 6. Stress ved måling (selvrapporteret) – høj (4-5) vs. lav (1-2)
  {
    const hi = recent.filter((r) => (r.stress ?? 0) >= 4).map((r) => r.systolic);
    const lo = recent.filter((r) => r.stress != null && r.stress <= 2).map((r) => r.systolic);
    const w = welch(hi, lo);
    const eff = w ? round(w.diff, 1) : null;
    out.push({
      id: 'stress', documented: true, evidence: EVIDENCE.stress,
      status: statusFrom(w?.p ?? null, eff, hi.length >= 3 && lo.length >= 3),
      effect: eff, p: w?.p ?? null, n: hi.length + lo.length,
      params: { high: w ? round(w.m1) : 0, low: w ? round(w.m2) : 0 },
    });
  }

  // 7. Salt (selvrapporteret saltniveau 1–3 samme dag og dagen før)
  {
    const salt = metricByDay(metrics, 'salt_level');
    const r = exposureCompare(days, salt, 1, (v) => v >= 2.5, (v) => v <= 1.5);
    const eff = r.w ? round(r.w.diff, 1) : null;
    out.push({
      id: 'salt', documented: true, evidence: EVIDENCE.salt,
      status: statusFrom(r.w?.p ?? null, eff, r.hi.length >= 3 && r.lo.length >= 3),
      effect: eff, p: r.w?.p ?? null, n: r.xs.length,
      params: { high: r.w ? round(r.w.m1) : 0, low: r.w ? round(r.w.m2) : 0 },
    });
  }

  // 8. Vægt – ugentlige gennemsnit vs. ugentligt BT
  {
    const wt = metricByDay(metrics, 'weight_kg');
    const weeks = new Map<string, { w: number[]; s: number[] }>();
    for (const [d, v] of wt) {
      const k = startOfWeekKey(d);
      if (!weeks.has(k)) weeks.set(k, { w: [], s: [] });
      weeks.get(k)!.w.push(v);
    }
    for (const d of days) {
      const k = startOfWeekKey(d.date);
      if (weeks.has(k)) weeks.get(k)!.s.push(d.sys);
    }
    const pairs = [...weeks.values()].filter((x) => x.w.length && x.s.length);
    const c = pearson(pairs.map((x) => mean(x.w)), pairs.map((x) => mean(x.s)));
    const slope = c ? round(c.slope, 1) : null; // mmHg pr. kg
    const enough = pairs.length >= 5;
    const weights = [...wt.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const change = weights.length >= 2 ? round(weights[weights.length - 1][1] - weights[0][1], 1) : 0;
    out.push({
      id: 'weight', documented: true, evidence: EVIDENCE.weight,
      status: !enough || !c ? 'insufficient' : c.p < 0.05 && c.r > 0.3 ? 'pattern' : 'noise',
      effect: slope, p: c?.p ?? null, n: pairs.length,
      params: { perKg: slope ?? 0, r: c ? round(c.r, 2) : 0, weightChange: change },
    });
  }

  // 9. Skridt (samme dag) – ≥8000 vs. <5000
  {
    const st = metricByDay(metrics, 'steps');
    const r = exposureCompare(days, st, 1, (v) => v >= 8000, (v) => v < 5000);
    const eff = r.w ? round(r.w.diff, 1) : null;
    out.push({
      id: 'steps', documented: true, evidence: EVIDENCE.steps,
      status: statusFrom(r.w?.p ?? null, eff, r.hi.length >= 3 && r.lo.length >= 3),
      effect: eff, p: r.w?.p ?? null, n: r.xs.length,
      params: { active: r.w ? round(r.w.m1) : 0, inactive: r.w ? round(r.w.m2) : 0 },
    });
  }

  // 10. Variation (dag-til-dag)
  {
    const s = days.map((d) => d.sys);
    const v = s.length >= 7 ? round(sd(s), 1) : null;
    out.push({
      id: 'variability', documented: false, evidence: null,
      status: v == null ? 'insufficient' : 'noise',
      effect: v, p: null, n: s.length,
      params: { sd: v ?? 0 },
    });
  }

  return out;
}

/** Kort, struktureret datasammendrag til AI-coachen (ingen personhenførbare oplysninger). */
export function buildAIContext(readings: BPReading[], metrics: HealthMetric[], opts: { tz?: number; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const periods = [7, 30, 90].map((d) => ({ days: d, ...summaryLite(filterSince(readings, d, now)) }));
  const latest = [...readings].sort((a, b) => b.measured_at.localeCompare(a.measured_at)).slice(0, 10).map((r) => ({
    at: r.measured_at, sys: r.systolic, dia: r.diastolic, pulse: r.pulse, period: r.period, stress: r.stress, symptoms: r.symptoms,
    hour: localHour(r.measured_at, opts.tz),
  }));
  const metricTypes: MetricType[] = ['sleep_hours', 'steps', 'exercise_min', 'weight_kg', 'resting_hr', 'hrv_ms', 'alcohol_units', 'salt_level'];
  const m14: Record<string, number | null> = {};
  const since = dateKey(new Date(now.getTime() - 14 * 86400000), opts.tz);
  for (const t of metricTypes) {
    const vals = metrics.filter((m) => m.type === t && m.date >= since).map((m) => m.value);
    m14[t] = vals.length ? round(mean(vals), 1) : null;
  }
  return { periods, latest, metrics14dAvg: m14, insights: computeInsights(readings, metrics, opts) };
}

function summaryLite(rs: BPReading[]) {
  const s = summarize(rs);
  return { count: s.count, avgSys: s.avgSys, avgDia: s.avgDia, avgPulse: s.avgPulse, maxSys: s.max?.systolic ?? null, minSys: s.min?.systolic ?? null, category: s.category };
}
