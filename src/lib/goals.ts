import type { BPReading, Goal, HealthMetric } from '@shared/types';
import { metricByDay, filterSince } from '@shared/analysis';
import { mean, round } from '@shared/stats';
import { addDays, dateKey } from '@shared/dates';

export function goalCurrent(goal: Goal, readings: BPReading[], metrics: HealthMetric[]): number | null {
  const today = dateKey(new Date());
  const lastN = (type: Parameters<typeof metricByDay>[1], n: number) => [...metricByDay(metrics, type)].filter(([d]) => d > addDays(today, -n)).map(([, v]) => v);
  switch (goal.kind) {
    case 'bp': { const r = filterSince(readings, 14); return r.length ? round(mean(r.map((x) => x.systolic))) : null; }
    case 'weight': { const w = [...metricByDay(metrics, 'weight_kg')].sort((a, b) => a[0].localeCompare(b[0])); return w.length ? w[w.length - 1][1] : null; }
    case 'sleep': { const s = lastN('sleep_hours', 7); return s.length ? round(mean(s), 1) : null; }
    case 'exercise': { const e = lastN('exercise_min', 7); return e.length ? Math.round(e.reduce((a, b) => a + b, 0)) : null; }
    case 'steps': { const s = lastN('steps', 7); return s.length ? Math.round(mean(s)) : null; }
    case 'stress': { const s = filterSince(readings, 14).map((r) => r.stress).filter((x): x is number => x != null); return s.length ? round(mean(s), 1) : null; }
    case 'diet': { const s = lastN('salt_level', 14); return s.length ? round((100 * s.filter((v) => v <= 1.5).length) / s.length) : null; }
  }
}

export function goalProgress(goal: Goal, current: number | null): number | null {
  if (current == null || goal.target_value == null) return null;
  if (goal.start_value == null || goal.start_value === goal.target_value) {
    // Mål uden startværdi: andel af mål (fx minutter/uge)
    return Math.max(0, Math.min(1, current / goal.target_value));
  }
  return Math.max(0, Math.min(1, (goal.start_value - current) / (goal.start_value - goal.target_value)));
}

export const MILESTONES = [0.25, 0.5, 0.75, 1];
