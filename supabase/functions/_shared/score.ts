// Fremdriftsscore: måler opfyldelse af sunde vaner de seneste 7 dage.
// VIGTIGT: Scoren er IKKE en medicinsk risikovurdering.

import type { BPReading, HealthMetric, Medication, MedicationLog, Profile } from './types.ts';
import { metricByDay } from './analysis.ts';
import { addDays, dateKey } from './dates.ts';

export interface ScoreComponent { id: 'measure' | 'steps' | 'sleep' | 'exercise' | 'alcohol' | 'medication' | 'salt'; value: number; weight: number; detail: Record<string, number> }
export interface ProgressScore { score: number | null; components: ScoreComponent[] }

export function progressScore(
  profile: Partial<Profile> | null, readings: BPReading[], metrics: HealthMetric[],
  meds: Medication[] = [], medLogs: MedicationLog[] = [], now = new Date(),
): ProgressScore {
  const today = dateKey(now);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const inWindow = (k: string) => days.includes(k);
  const comps: ScoreComponent[] = [];

  const rs = readings.filter((r) => inWindow(dateKey(r.measured_at)));
  comps.push({ id: 'measure', weight: 2, value: Math.min(1, rs.length / 14), detail: { count: rs.length, target: 14 } });

  const stepGoal = profile?.step_goal ?? 8000;
  const steps = [...metricByDay(metrics, 'steps')].filter(([d]) => inWindow(d));
  if (steps.length >= 3) {
    const hit = steps.filter(([, v]) => v >= stepGoal).length;
    comps.push({ id: 'steps', weight: 1.5, value: hit / steps.length, detail: { hit, days: steps.length, goal: stepGoal } });
  }

  const sleep = [...metricByDay(metrics, 'sleep_hours')].filter(([d]) => inWindow(d));
  if (sleep.length >= 3) {
    const hit = sleep.filter(([, v]) => v >= 7).length;
    comps.push({ id: 'sleep', weight: 1.5, value: hit / sleep.length, detail: { hit, days: sleep.length } });
  }

  const ex = [...metricByDay(metrics, 'exercise_min')].filter(([d]) => inWindow(d));
  if (ex.length >= 1) {
    const total = ex.reduce((a, [, v]) => a + v, 0);
    comps.push({ id: 'exercise', weight: 1.5, value: Math.min(1, total / 150), detail: { minutes: Math.round(total), target: 150 } });
  }

  const al = [...metricByDay(metrics, 'alcohol_units')].filter(([d]) => inWindow(d));
  if (al.length >= 3) {
    const units = al.reduce((a, [, v]) => a + v, 0);
    comps.push({ id: 'alcohol', weight: 1, value: units <= 10 ? 1 : Math.max(0, 1 - (units - 10) / 10), detail: { units: Math.round(units * 10) / 10, limit: 10 } });
  }

  const salt = [...metricByDay(metrics, 'salt_level')].filter(([d]) => inWindow(d));
  if (salt.length >= 3) {
    const hit = salt.filter(([, v]) => v <= 1.5).length;
    comps.push({ id: 'salt', weight: 1, value: hit / salt.length, detail: { hit, days: salt.length } });
  }

  const active = meds.filter((m) => m.active && m.times.length);
  if (active.length) {
    const expected = active.reduce((a, m) => a + m.times.length * 7, 0);
    const taken = medLogs.filter((l) => l.status === 'taken' && inWindow(dateKey(l.scheduled_for))).length;
    comps.push({ id: 'medication', weight: 2, value: Math.min(1, taken / expected), detail: { taken, expected } });
  }

  const wsum = comps.reduce((a, c) => a + c.weight, 0);
  const score = wsum ? Math.round((100 * comps.reduce((a, c) => a + c.value * c.weight, 0)) / wsum) : null;
  return { score, components: comps };
}
