// Genererer TYDELIGT MARKEREDE demodata (is_demo = true). Kan slettes med ét tryk.
import type { DataStore } from './store';
import { periodForDate } from '@shared/bp';
import { dateKey } from '@shared/dates';
import { uid } from '@/lib/format';

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

export async function loadDemoData(store: DataStore, lang: 'da' | 'en') {
  const r = rng(42);
  const g = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const now = new Date();
  const readings: Record<string, any>[] = [];
  const metrics: Record<string, any>[] = [];
  const DAYS = 120;
  let weight = 92.4;

  for (let i = DAYS; i >= 0; i--) {
    const day = new Date(now); day.setDate(now.getDate() - i);
    const key = dateKey(day);
    const progress = (DAYS - i) / DAYS; // gradvis forbedring
    const sleep = Math.max(4.5, Math.min(9, 6.9 + g() * 0.9));
    const exercise = r() < 0.45 ? Math.round(25 + r() * 35) : 0;
    const alcohol = r() < 0.2 ? Math.round(2 + r() * 4) : 0;
    const steps = Math.round(5200 + progress * 3000 + g() * 1800 + (exercise ? 2500 : 0));
    const salt = r() < 0.3 ? 3 : r() < 0.6 ? 2 : 1;
    weight = weight - 0.045 + g() * 0.15;
    metrics.push(
      { date: key, type: 'sleep_hours', value: Math.round(sleep * 10) / 10 },
      { date: key, type: 'steps', value: Math.max(1200, steps) },
      { date: key, type: 'exercise_min', value: exercise },
      { date: key, type: 'alcohol_units', value: alcohol },
      { date: key, type: 'salt_level', value: salt },
      { date: key, type: 'resting_hr', value: Math.round(66 - progress * 4 + g() * 2) },
      { date: key, type: 'hrv_ms', value: Math.round(38 + progress * 6 + g() * 5) },
    );
    if (i % 2 === 0) metrics.push({ date: key, type: 'weight_kg', value: Math.round(weight * 10) / 10 });

    const prevAlcohol = (metrics.filter((m) => m.type === 'alcohol_units').slice(-2)[0]?.value as number) ?? 0;
    for (const [h, period] of [[7, 'morning'], [21, 'evening']] as const) {
      if (r() < 0.12) continue; // glemte målinger
      const session = uid();
      const stress = Math.max(1, Math.min(5, Math.round(2.5 + g())));
      const base = 148 - progress * 12 + (period === 'morning' ? 4 : -2) + (sleep < 6.5 ? 5 : 0) + prevAlcohol * 1.2 + (stress - 2.5) * 2.5 + (salt === 3 ? 2 : 0);
      const m0 = 5 + Math.round(r() * 10);
      for (let k = 0; k < 2; k++) {
        // 2. måling 2–4 min efter 1. (unikt tidspunkt pr. kilde kræves af databasen)
        const t = new Date(day); t.setHours(h, k === 0 ? m0 : m0 + 2 + Math.round(r() * 2), 0, 0);
        if (t > now) continue;
        const sys = Math.round(base + g() * 5);
        readings.push({
          measured_at: t.toISOString(), systolic: sys, diastolic: Math.round(sys * 0.62 + 2 + g() * 3), pulse: Math.round(70 - progress * 4 + g() * 4),
          period: periodForDate(t), session_id: session, stress: k === 0 ? stress : stress, symptoms: [], note: null, source: 'demo', ocr_confidence: null,
        });
      }
    }
  }

  const tag = (rows: Record<string, any>[]) => rows.map((x) => ({ ...x, is_demo: true }));
  await store.insert('bp_readings', tag(readings));
  for (let i = 0; i < metrics.length; i += 500) await store.insert('health_metrics', tag(metrics.slice(i, i + 500).map((m) => ({ ...m, source: 'demo' }))));
  const da = lang === 'da';
  const [med] = await store.insert<{ id: string }>('medications', tag([{ name: 'Amlodipin', dose: '5 mg', times: ['08:00'], active: true, reminders: true, start_date: dateKey(new Date(now.getTime() - 90 * 86400000)), notes: da ? 'Demo-medicin' : 'Demo medication' }]));
  const logs: Record<string, any>[] = [];
  for (let i = 13; i >= 1; i--) {
    const d = new Date(now); d.setDate(now.getDate() - i); d.setHours(8, 0, 0, 0);
    logs.push({ medication_id: med.id, scheduled_for: d.toISOString(), status: r() < 0.9 ? 'taken' : 'skipped', logged_at: d.toISOString() });
  }
  await store.insert('medication_logs', tag(logs));
  await store.insert('side_effects', tag([{ medication_id: med.id, occurred_at: new Date(now.getTime() - 20 * 86400000).toISOString(), description: da ? 'Let hævede ankler om aftenen' : 'Mild ankle swelling in the evening', severity: 1 }]));
  await store.insert('goals', tag([
    { kind: 'bp', title: da ? 'Hjemmeblodtryk under 135/85' : 'Home BP below 135/85', start_value: 148, target_value: 135, unit: 'mmHg', status: 'active' },
    { kind: 'weight', title: da ? 'Tab 6 kg' : 'Lose 6 kg', start_value: 92.4, target_value: 86.4, unit: 'kg', status: 'active' },
    { kind: 'sleep', title: da ? 'Sove 7+ timer' : 'Sleep 7+ hours', start_value: 6.6, target_value: 7, unit: 'h', status: 'active' },
    { kind: 'exercise', title: da ? '150 min motion om ugen' : '150 min exercise per week', start_value: 60, target_value: 150, unit: 'min', status: 'active' },
  ]));
  const mealAt = (h: number) => { const d = new Date(now); d.setHours(h, 0, 0, 0); if (d > now) d.setDate(d.getDate() - 1); return d.toISOString(); };
  await store.insert('meals', tag([
    { eaten_at: mealAt(7), meal_type: 'breakfast', title: da ? 'Havregryn med blåbær og skyr' : 'Oats with blueberries and skyr', items: [
      { name: da ? 'Havregryn' : 'Oats', grams: 60, kcal: 223, protein_g: 8, carbs_g: 36, fat_g: 4, sodium_mg: 2 },
      { name: 'Skyr', grams: 150, kcal: 95, protein_g: 16, carbs_g: 6, fat_g: 0.3, sodium_mg: 60 },
      { name: da ? 'Blåbær' : 'Blueberries', grams: 80, kcal: 46, protein_g: 0.6, carbs_g: 11, fat_g: 0.3, sodium_mg: 1 }],
      kcal: 364, protein_g: 24.6, carbs_g: 53, fat_g: 4.6, sodium_mg: 63, bp_friendly_score: 9, ai_notes: da ? 'Demo: Fiberrigt og saltfattigt – godt valg.' : 'Demo: High fibre, low salt – great choice.', scale_reference: da ? 'Skål ≈ 15 cm' : 'Bowl ≈ 15 cm', confidence: 0.8 },
  ]));
}
