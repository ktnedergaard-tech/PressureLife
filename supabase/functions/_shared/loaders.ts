// Indlæser brugerens data med brugerens egen JWT (RLS).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { BPReading, HealthMetric, Medication, Profile } from './types.ts';

export async function loadUserData(sb: SupabaseClient, days = 180) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const [p, r, m, meds] = await Promise.all([
    sb.from('profiles').select('*').maybeSingle(),
    sb.from('bp_readings').select('*').gte('measured_at', since).order('measured_at'),
    sb.from('health_metrics').select('*').gte('date', since.slice(0, 10)),
    sb.from('medications').select('*'),
  ]);
  return {
    profile: (p.data ?? null) as Profile | null,
    readings: (r.data ?? []) as BPReading[],
    metrics: ((m.data ?? []) as HealthMetric[]).map((x) => ({ ...x, value: Number(x.value) })),
    meds: (meds.data ?? []) as Medication[],
  };
}

/** Profil uden direkte identifikatorer (dataminimering før AI-kald). */
export function anonymizedProfile(p: Profile | null) {
  if (!p) return null;
  const age = p.birth_year ? new Date().getFullYear() - p.birth_year : null;
  return {
    age, sex: p.sex, height_cm: p.height_cm, weight_kg: p.weight_kg, target_weight_kg: p.target_weight_kg,
    resting_hr: p.resting_hr, activity_level: p.activity_level, sleep_hours: p.sleep_hours,
    alcohol_units_week: p.alcohol_units_week, health_goals: p.health_goals,
    bp_target: p.target_sys ? `${p.target_sys}/${p.target_dia}${p.doctor_target ? ' (aftalt med læge)' : ''}` : null,
    limitations: p.limitations, step_goal: p.step_goal,
  };
}
