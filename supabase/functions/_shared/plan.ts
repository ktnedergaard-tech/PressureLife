// Regelbaseret daglig handlingsplan (deterministisk). AI kan efterfølgende tilføje en personlig note.
// Anbefalingerne følger ESH 2023 livsstilsanbefalinger og Sundhedsstyrelsens råd.

import type { BPReading, HealthMetric, Medication, PlanItem, Profile } from './types.ts';
import { metricByDay, summarize, filterSince } from './analysis.ts';
import { addDays, dateKey } from './dates.ts';
import { mean, round } from './stats.ts';

export function generateDailyPlan(
  profile: Partial<Profile> | null, readings: BPReading[], metrics: HealthMetric[], meds: Medication[], now = new Date(),
): PlanItem[] {
  const today = dateKey(now);
  const last7 = (type: Parameters<typeof metricByDay>[1]) =>
    [...metricByDay(metrics, type)].filter(([d]) => d >= addDays(today, -7) && d < today).map(([, v]) => v);
  const items: PlanItem[] = [];
  const limited = !!profile?.limitations?.trim();

  // Blodtryksmåling – ESH: 2 målinger morgen og aften
  const times = profile?.reminder_times?.length ? profile.reminder_times : ['07:30', '21:00'];
  times.forEach((t, i) => items.push({ id: `measure-${i}`, category: 'measure', key: 'plan.measure', params: { time: t }, time: t }));

  // Medicin
  for (const m of meds.filter((x) => x.active)) {
    for (const t of m.times) items.push({ id: `med-${m.id}-${t}`, category: 'medication', key: 'plan.medication', params: { name: m.name, dose: m.dose, time: t }, time: t });
  }

  // Skridt: +10 % af gennemsnit, mellem 5.000 og profilens mål (standard 10.000)
  const steps = last7('steps');
  const avgSteps = steps.length ? mean(steps) : null;
  const cap = profile?.step_goal ?? 10000;
  const stepTarget = avgSteps == null ? Math.min(cap, 7000) : Math.min(cap, Math.max(5000, Math.round((avgSteps * 1.1) / 500) * 500));
  items.push({ id: 'steps', category: 'steps', key: 'plan.steps', params: { steps: stepTarget } });

  // Motion: 150 min/uge moderat aerob + modstandstræning 2-3x/uge (ESH 2023)
  const exWeek = last7('exercise_min').reduce((a, b) => a + b, 0);
  const remaining = Math.max(0, 150 - exWeek);
  const dow = (now.getDay() + 6) % 7;
  if (limited) items.push({ id: 'exercise', category: 'exercise', key: 'plan.exercise_limited', params: {} });
  else if (dow === 1 || dow === 3 || dow === 5) items.push({ id: 'exercise', category: 'exercise', key: 'plan.exercise_strength', params: { min: 20 } });
  else items.push({ id: 'exercise', category: 'exercise', key: 'plan.exercise_aerobic', params: { min: remaining > 90 ? 40 : 30 } });

  // Kost & salt
  const salt = last7('salt_level');
  items.push({ id: 'salt', category: 'salt', key: salt.length && mean(salt) > 1.8 ? 'plan.salt_focus' : 'plan.salt', params: { grams: 5 } });
  const dietKeys = ['plan.diet_dash', 'plan.diet_veg', 'plan.diet_potassium', 'plan.diet_fish', 'plan.diet_wholegrain', 'plan.diet_nuts', 'plan.diet_dairy'];
  items.push({ id: 'diet', category: 'diet', key: dietKeys[dow], params: {} });

  // Åndedræt / stress
  const recent = filterSince(readings, 7, now);
  const highStress = recent.filter((r) => (r.stress ?? 0) >= 4).length >= 2 || mean(last7('stress')) >= 3.5;
  items.push({ id: 'breathing', category: 'breathing', key: 'plan.breathing', params: { min: highStress ? 10 : 5 } });
  if (highStress) items.push({ id: 'stress', category: 'stress', key: 'plan.stress', params: {} });

  // Søvn
  const sleep = last7('sleep_hours');
  const avgSleep = sleep.length ? round(mean(sleep), 1) : null;
  items.push({ id: 'sleep', category: 'sleep', key: avgSleep != null && avgSleep < 7 ? 'plan.sleep_more' : 'plan.sleep', params: { hours: 7.5, avg: avgSleep ?? 0 } });

  // Alkohol
  const alc = last7('alcohol_units').reduce((a, b) => a + b, 0);
  if (alc > 7) items.push({ id: 'alcohol', category: 'diet', key: 'plan.alcohol', params: { units: round(alc, 1) } });

  // Vægt
  if (profile?.weight_kg && profile?.target_weight_kg && profile.weight_kg > profile.target_weight_kg + 0.5) {
    items.push({ id: 'weight', category: 'weight', key: 'plan.weight', params: { target: profile.target_weight_kg } });
  }

  // Hvis BT er højt den seneste uge: ekstra fokus på måling efter vejledning
  const s = summarize(recent);
  if (s.avgSys && s.avgSys >= 135) items.push({ id: 'measure-guide', category: 'measure', key: 'plan.measure_guide', params: {} });

  return items;
}
