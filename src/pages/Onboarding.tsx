import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ShieldCheck, Plus, Trash2, FlaskConical } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { useI18n } from '@/lib/i18n';
import { CONSENT_VERSION } from '@/lib/config';
import { Button, Chips, Field, NumberInput, Segmented, Toggle, Spinner } from '@/components/ui';
import { LogoMark } from '@/components/Logo';
import { loadDemoData } from '@/data/demo';
import { dateKey } from '@shared/dates';
import type { ActivityLevel, Profile, Sex, GoalKind } from '@shared/types';
import { Link } from 'react-router-dom';

type Med = { name: string; dose: string; times: string[] };
const GOALS: { v: string; kind: GoalKind }[] = [
  { v: 'lower_bp', kind: 'bp' }, { v: 'weight_loss', kind: 'weight' }, { v: 'better_sleep', kind: 'sleep' },
  { v: 'more_exercise', kind: 'exercise' }, { v: 'less_stress', kind: 'stress' }, { v: 'healthier_diet', kind: 'diet' },
];

export default function Onboarding() {
  const { t, lang } = useI18n();
  const { store, user, signOut } = useAuth();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [consent, setConsent] = useState({ health: false, ai: true });
  const [demo, setDemo] = useState(true);
  const [meds, setMeds] = useState<Med[]>([]);
  const [p, setP] = useState<Partial<Profile>>({
    display_name: user?.name ?? '', sex: null, activity_level: 'light', sleep_quality: 3, health_goals: ['lower_bp'],
    doctor_target: false, reminder_times: ['07:30', '21:00'], step_goal: 8000,
  });
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const steps = 6;

  async function finish() {
    if (!store) return;
    setBusy(true); setErr(null);
    try {
      await store.upsert('consents', [
        { kind: 'health_data', granted: true, version: CONSENT_VERSION, updated_at: new Date().toISOString() },
        { kind: 'ai_processing', granted: consent.ai, version: CONSENT_VERSION, updated_at: new Date().toISOString() },
      ], 'user_id,kind');
      await store.upsert('profiles', [{ ...p, onboarded_at: new Date().toISOString() }], 'user_id');
      if (p.weight_kg) await store.upsert('health_metrics', [{ date: dateKey(new Date()), type: 'weight_kg', value: p.weight_kg, source: 'manual', is_demo: false }], 'user_id,date,type,source');
      if (meds.length) await store.insert('medications', meds.filter((m) => m.name.trim()).map((m) => ({ ...m, active: true, reminders: true, start_date: null, notes: null, is_demo: false })));
      const goals = GOALS.filter((g) => p.health_goals?.includes(g.v)).map((g) => ({
        kind: g.kind, title: t(`goal.preset.${g.v}`), status: 'active', is_demo: false,
        ...(g.kind === 'bp' ? { start_value: p.baseline_sys ?? null, target_value: p.target_sys ?? 135, unit: 'mmHg' } : {}),
        ...(g.kind === 'weight' && p.weight_kg ? { start_value: p.weight_kg, target_value: p.target_weight_kg ?? null, unit: 'kg' } : {}),
        ...(g.kind === 'sleep' ? { start_value: p.sleep_hours ?? null, target_value: 7.5, unit: 'h' } : {}),
        ...(g.kind === 'exercise' ? { start_value: null, target_value: 150, unit: 'min' } : {}),
      }));
      if (goals.length) await store.insert('goals', goals);
      // Demodata må aldrig blokere for at komme i gang; fejler det, kan de indlæses senere under Indstillinger.
      if (demo) { try { await store.removeDemo(); await loadDemoData(store, lang); } catch (e) { console.error(e); } }
      await qc.invalidateQueries();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const canNext = [consent.health, !!p.birth_year && !!p.sex && !!p.height_cm && !!p.weight_kg, true, true, true, true][step];

  return (
    <div className="min-h-full flex flex-col safe-top safe-bottom">
      <div className="mx-auto max-w-lg w-full px-5 pt-4 flex items-center gap-3">
        {step > 0 ? <button onClick={() => setStep(step - 1)} className="h-9 w-9 rounded-full bg-elev grid place-items-center"><ChevronLeft size={18} /></button> : <LogoMark size={36} />}
        <div className="flex-1 flex gap-1.5">
          {Array.from({ length: steps }).map((_, i) => <div key={i} className="h-1 flex-1 rounded-full overflow-hidden bg-line/10"><motion.div className="h-full bg-accent" animate={{ width: i <= step ? '100%' : '0%' }} /></div>)}
        </div>
      </div>

      <div className="mx-auto max-w-lg w-full flex-1 px-5 pt-8 pb-32">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            {step === 0 && (
              <>
                <h1 className="text-[30px] font-bold tracking-tight leading-tight">{t('onb.welcome')}</h1>
                <p className="text-muted mt-2 mb-6">{t('onb.welcomeText')}</p>
                <div className="card p-5 space-y-4">
                  <div className="flex items-start gap-3"><ShieldCheck className="text-accent shrink-0" /><p className="text-[14px] leading-snug">{t('onb.consentIntro')}</p></div>
                  <div className="flex items-center justify-between gap-4"><span className="text-[14px] font-medium">{t('onb.consentHealth')}</span><Toggle checked={consent.health} onChange={(v) => setConsent({ ...consent, health: v })} /></div>
                  <div className="flex items-center justify-between gap-4"><span className="text-[14px] font-medium">{t('onb.consentAI')}</span><Toggle checked={consent.ai} onChange={(v) => setConsent({ ...consent, ai: v })} /></div>
                  <p className="text-[12px] text-muted">{t('onb.consentNote')} <Link to="/privacy" className="underline">{t('login.privacy')}</Link></p>
                </div>
                <div className="mt-4 rounded-3xl bg-yellow-500/10 border border-yellow-500/20 p-4 text-[13px] leading-snug">{t('onb.disclaimer')}</div>
              </>
            )}
            {step === 1 && (
              <>
                <h1 className="text-[28px] font-bold tracking-tight mb-6">{t('onb.aboutYou')}</h1>
                <Field label={t('profile.name')}><input className="input" value={p.display_name ?? ''} onChange={(e) => set({ display_name: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('profile.birthYear')}><NumberInput value={p.birth_year} onChange={(v) => set({ birth_year: v })} placeholder="1970" /></Field>
                  <Field label={t('profile.sex')}>
                    <select className="input" value={p.sex ?? ''} onChange={(e) => set({ sex: (e.target.value || null) as Sex })}>
                      <option value="">–</option><option value="male">{t('sex.male')}</option><option value="female">{t('sex.female')}</option><option value="other">{t('sex.other')}</option>
                    </select>
                  </Field>
                  <Field label={t('profile.height')}><NumberInput value={p.height_cm} onChange={(v) => set({ height_cm: v })} suffix="cm" /></Field>
                  <Field label={t('profile.weight')}><NumberInput value={p.weight_kg} onChange={(v) => set({ weight_kg: v })} step={0.1} suffix="kg" /></Field>
                </div>
                <Field label={t('profile.targetWeight')}><NumberInput value={p.target_weight_kg} onChange={(v) => set({ target_weight_kg: v })} step={0.1} suffix="kg" /></Field>
              </>
            )}
            {step === 2 && (
              <>
                <h1 className="text-[28px] font-bold tracking-tight mb-6">{t('onb.bp')}</h1>
                <Field label={t('profile.currentBP')} hint={t('profile.currentBPHint')}>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberInput value={p.baseline_sys} onChange={(v) => set({ baseline_sys: v })} placeholder="SYS" suffix="mmHg" />
                    <NumberInput value={p.baseline_dia} onChange={(v) => set({ baseline_dia: v })} placeholder="DIA" suffix="mmHg" />
                  </div>
                </Field>
                <Field label={t('profile.restingHR')}><NumberInput value={p.resting_hr} onChange={(v) => set({ resting_hr: v })} suffix="bpm" /></Field>
                <Field label={t('profile.bpTarget')} hint={t('profile.bpTargetHint')}>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberInput value={p.target_sys} onChange={(v) => set({ target_sys: v })} placeholder="135" suffix="mmHg" />
                    <NumberInput value={p.target_dia} onChange={(v) => set({ target_dia: v })} placeholder="85" suffix="mmHg" />
                  </div>
                </Field>
                <div className="card p-4 flex items-center justify-between"><span className="text-[14px] font-medium">{t('profile.doctorTarget')}</span><Toggle checked={!!p.doctor_target} onChange={(v) => set({ doctor_target: v })} /></div>
              </>
            )}
            {step === 3 && (
              <>
                <h1 className="text-[28px] font-bold tracking-tight mb-6">{t('onb.lifestyle')}</h1>
                <Field label={t('profile.activity')}>
                  <select className="input" value={p.activity_level ?? ''} onChange={(e) => set({ activity_level: e.target.value as ActivityLevel })}>
                    {(['sedentary', 'light', 'moderate', 'active', 'very_active'] as const).map((a) => <option key={a} value={a}>{t(`activity.${a}`)}</option>)}
                  </select>
                </Field>
                <Field label={t('profile.sleepHours')}><NumberInput value={p.sleep_hours} onChange={(v) => set({ sleep_hours: v })} step={0.5} suffix={t('unit.hours')} /></Field>
                <Field label={t('profile.sleepQuality')}>
                  <Segmented value={p.sleep_quality ?? 3} onChange={(v) => set({ sleep_quality: v })} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: t(`quality.${v}`) }))} />
                </Field>
                <Field label={t('profile.alcohol')} hint={t('profile.alcoholHint')}><NumberInput value={p.alcohol_units_week} onChange={(v) => set({ alcohol_units_week: v })} suffix={t('unit.units')} /></Field>
              </>
            )}
            {step === 4 && (
              <>
                <h1 className="text-[28px] font-bold tracking-tight mb-2">{t('onb.meds')}</h1>
                <p className="text-muted mb-6 text-[14px]">{t('onb.medsText')}</p>
                {meds.map((m, i) => (
                  <div key={i} className="card p-4 mb-3 space-y-3">
                    <div className="flex gap-2">
                      <input className="input" placeholder={t('med.name')} value={m.name} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <button onClick={() => setMeds(meds.filter((_, j) => j !== i))} className="h-12 w-12 shrink-0 rounded-2xl bg-red-500/10 text-red-500 grid place-items-center"><Trash2 size={18} /></button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input className="input" placeholder={t('med.dose')} value={m.dose} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, dose: e.target.value } : x)))} />
                      <input className="input" type="time" value={m.times[0] ?? '08:00'} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, times: [e.target.value] } : x)))} />
                    </div>
                  </div>
                ))}
                <Button variant="secondary" className="w-full" onClick={() => setMeds([...meds, { name: '', dose: '', times: ['08:00'] }])}><Plus size={18} />{t('med.add')}</Button>
              </>
            )}
            {step === 5 && (
              <>
                <h1 className="text-[28px] font-bold tracking-tight mb-6">{t('onb.goals')}</h1>
                <Chips multi value={p.health_goals ?? []} onChange={(v) => set({ health_goals: v })} options={GOALS.map((g) => ({ value: g.v, label: t(`goal.preset.${g.v}`) }))} />
                <div className="mt-6"><Field label={t('profile.limitations')} hint={t('profile.limitationsHint')}><textarea className="input min-h-[90px]" value={p.limitations ?? ''} onChange={(e) => set({ limitations: e.target.value })} /></Field></div>
                <div className="card p-4 flex items-center justify-between gap-3 mt-2">
                  <div className="flex items-center gap-3"><FlaskConical className="text-amber-500" size={20} /><div><div className="text-[14px] font-medium">{t('onb.demo')}</div><div className="text-[12px] text-muted">{t('onb.demoHint')}</div></div></div>
                  <Toggle checked={demo} onChange={setDemo} />
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {err && <p className="text-red-500 text-[13px] mt-4">{err}</p>}
      </div>

      <div className="fixed bottom-0 inset-x-0 glass border-t border-line/[0.06] safe-bottom">
        <div className="mx-auto max-w-lg px-5 py-3 flex gap-3">
          {step === 0 && <Button variant="secondary" onClick={signOut}>{t('common.cancel')}</Button>}
          <Button className="flex-1 h-14" disabled={!canNext || busy} onClick={() => (step < steps - 1 ? setStep(step + 1) : finish())}>
            {busy ? <Spinner /> : step < steps - 1 ? t('common.next') : t('onb.finish')}
          </Button>
        </div>
      </div>
    </div>
  );
}
