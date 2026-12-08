// Ugentlig sundhedsrapport – deterministisk datagrundlag (AI tilføjer sammenfatning).
import type { BPReading, HealthMetric } from './types.ts';
import { summarize, computeInsights, metricByDay, type Insight, type BPSummary } from './analysis.ts';
import { addDays, dateKey } from './dates.ts';
import { mean, round } from './stats.ts';

export interface WeeklyReportData {
  weekStart: string;
  weekEnd: string;
  bp: BPSummary;
  bpPrev: BPSummary;
  morning: BPSummary;
  evening: BPSummary;
  weight: { start: number | null; end: number | null; change: number | null };
  sleep: { avg: number | null; prevAvg: number | null; nights: number };
  activity: { avgSteps: number | null; exerciseMin: number; prevExerciseMin: number };
  alcoholUnits: number | null;
  insights: Insight[];
  wentWell: string[];   // i18n-nøgler
  improve: string[];    // i18n-nøgler
  nextWeek: string[];   // i18n-nøgler
  last3Days: BPReading[];
}

export function buildWeeklyReport(readings: BPReading[], metrics: HealthMetric[], weekStart: string): WeeklyReportData {
  const weekEnd = addDays(weekStart, 6);
  const prevStart = addDays(weekStart, -7);
  const inRange = (k: string, a: string, b: string) => k >= a && k <= b;
  const rw = readings.filter((r) => inRange(dateKey(r.measured_at), weekStart, weekEnd));
  const rp = readings.filter((r) => inRange(dateKey(r.measured_at), prevStart, addDays(weekStart, -1)));
  const series = (t: Parameters<typeof metricByDay>[1], a: string, b: string) =>
    [...metricByDay(metrics, t)].filter(([d]) => inRange(d, a, b)).sort((x, y) => x[0].localeCompare(y[0]));

  const w = series('weight_kg', weekStart, weekEnd);
  const sl = series('sleep_hours', weekStart, weekEnd).map(([, v]) => v);
  const slp = series('sleep_hours', prevStart, addDays(weekStart, -1)).map(([, v]) => v);
  const st = series('steps', weekStart, weekEnd).map(([, v]) => v);
  const ex = series('exercise_min', weekStart, weekEnd).reduce((a, [, v]) => a + v, 0);
  const exp = series('exercise_min', prevStart, addDays(weekStart, -1)).reduce((a, [, v]) => a + v, 0);
  const al = series('alcohol_units', weekStart, weekEnd).map(([, v]) => v);

  const bp = summarize(rw), bpPrev = summarize(rp);
  const sleepAvg = sl.length ? round(mean(sl), 1) : null;
  const weightChange = w.length >= 2 ? round(w[w.length - 1][1] - w[0][1], 1) : null;
  const alcohol = al.length ? round(al.reduce((a, b) => a + b, 0), 1) : null;

  const wentWell: string[] = [], improve: string[] = [], nextWeek: string[] = [];
  if (bp.avgSys && bpPrev.avgSys && bp.avgSys <= bpPrev.avgSys - 2) wentWell.push('report.well.bp_down');
  if (rw.length >= 10) wentWell.push('report.well.measured');
  else improve.push('report.improve.measure_more');
  if (ex >= 150) wentWell.push('report.well.exercise'); else improve.push('report.improve.exercise');
  if (sleepAvg != null && sleepAvg >= 7) wentWell.push('report.well.sleep'); else if (sleepAvg != null) improve.push('report.improve.sleep');
  if (weightChange != null && weightChange < 0) wentWell.push('report.well.weight');
  if (alcohol != null && alcohol > 10) improve.push('report.improve.alcohol');
  if (bp.avgSys && bp.avgSys >= 135) nextWeek.push('report.next.discuss_doctor');
  nextWeek.push('report.next.measure_protocol');
  if (ex < 150) nextWeek.push('report.next.exercise');
  if (sleepAvg != null && sleepAvg < 7) nextWeek.push('report.next.sleep');
  nextWeek.push('report.next.salt');

  const sorted = [...readings].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  const lastDayKeys = [...new Set(sorted.map((r) => dateKey(r.measured_at)))].slice(0, 3);
  const last3Days = sorted.filter((r) => lastDayKeys.includes(dateKey(r.measured_at))).reverse();

  return {
    weekStart, weekEnd, bp, bpPrev,
    morning: summarize(rw.filter((r) => r.period === 'morning')),
    evening: summarize(rw.filter((r) => r.period === 'evening')),
    weight: { start: w[0]?.[1] ?? null, end: w[w.length - 1]?.[1] ?? null, change: weightChange },
    sleep: { avg: sleepAvg, prevAvg: slp.length ? round(mean(slp), 1) : null, nights: sl.length },
    activity: { avgSteps: st.length ? Math.round(mean(st)) : null, exerciseMin: Math.round(ex), prevExerciseMin: Math.round(exp) },
    alcoholUnits: alcohol,
    insights: computeInsights(readings.filter((r) => dateKey(r.measured_at) <= weekEnd), metrics, { now: new Date(weekEnd + 'T23:59:00') }),
    wentWell, improve, nextWeek, last3Days,
  };
}
