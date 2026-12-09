import { useEffect, useState } from 'react';
import { User, Moon, Globe, Bell, Download, FlaskConical, Trash2, Shield, Sparkles, LogOut, KeyRound, Pencil, Activity, Salad, Pill, Target, Plus, X, Info } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useI18n, type LangPref } from '@/lib/i18n';
import { useTheme, type ThemePref } from '@/lib/theme';
import { useAuth } from '@/auth/AuthProvider';
import { useConsents, useMutate, useProfile, useReadings, useStore } from '@/data/hooks';
import { Button, Field, List, NumberInput, PageHeader, Row, SectionTitle, Segmented, Sheet, Spinner, Toggle } from '@/components/ui';
import { enableNotifications, isStandalone, notificationsSupported } from '@/lib/notifications';
import { loadDemoData } from '@/data/demo';
import { CONSENT_VERSION } from '@/lib/config';
import type { ActivityLevel, Profile, Sex } from '@shared/types';

export default function Settings() {
  const { t, pref: langPref, setPref: setLang, lang } = useI18n();
  const { pref: themePref, setPref: setTheme } = useTheme();
  const { status, user, signOut, setPassword } = useAuth();
  const store = useStore();
  const qc = useQueryClient();
  const { profile } = useProfile();
  const { data: consents = [] } = useConsents();
  const { data: readings = [] } = useReadings();
  const pm = useMutate('profiles');
  const [editProfile, setEditProfile] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notif, setNotif] = useState<string | null>(notificationsSupported() ? Notification.permission : 'unsupported');
  const hasDemo = readings.some((r) => r.is_demo);
  const consent = (k: string) => consents.find((c) => c.kind === k)?.granted ?? false;

  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }, []);

  async function setConsent(kind: string, granted: boolean) {
    if (kind === 'health_data' && !granted) {
      if (!confirm(t('settings.withdrawHealth'))) return;
      return deleteAll();
    }
    await store.upsert('consents', [{ kind, granted, version: CONSENT_VERSION, updated_at: new Date().toISOString() }], 'user_id,kind');
    qc.invalidateQueries();
  }

  async function exportJson() {
    setBusy('export');
    const data = await store.exportAll();
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), app: 'PressureLife AI', format_version: 1, data }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pressurelife-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setBusy(null);
  }

  async function deleteAll() {
    if (!confirm(t('settings.deleteAllConfirm'))) return;
    setBusy('delete');
    try {
      await store.removeAllData();
      await signOut();
    } catch (e) { alert((e as Error).message); setBusy(null); }
  }

  const reminderTimes = profile?.reminder_times ?? [];
  const saveTimes = (times: string[]) => profile && pm.update.mutate({ id: profile.id, patch: { reminder_times: times.filter(Boolean).sort() } });

  return (
    <div>
      <PageHeader title={t('nav.settings')} />

      <List>
        <Row icon={user?.avatar ? <img src={user.avatar} className="h-9 w-9 rounded-xl" alt="" referrerPolicy="no-referrer" /> : <User size={18} />} title={profile?.display_name || user?.name || t('settings.you')}
          subtitle={status === 'cloud' ? user?.email : t('settings.localMode')} />
        <Row icon={<Pencil size={18} />} title={t('settings.editProfile')} onClick={() => setEditProfile(true)} />
      </List>

      <SectionTitle>{t('settings.appearance')}</SectionTitle>
      <div className="card p-4 space-y-4">
        <div><div className="flex items-center gap-2 text-[14px] font-medium mb-2"><Moon size={16} />{t('settings.theme')}</div>
          <Segmented value={themePref} onChange={(v: ThemePref) => setTheme(v)} options={[{ value: 'system', label: t('settings.system') }, { value: 'light', label: t('settings.light') }, { value: 'dark', label: t('settings.dark') }]} /></div>
        <div><div className="flex items-center gap-2 text-[14px] font-medium mb-2"><Globe size={16} />{t('settings.language')}</div>
          <Segmented value={langPref} onChange={(v: LangPref) => setLang(v)} options={[{ value: 'system', label: t('settings.followIphone') }, { value: 'da', label: 'Dansk' }, { value: 'en', label: 'English' }]} /></div>
      </div>

      <SectionTitle><span id="notifications">{t('settings.notifications')}</span></SectionTitle>
      <div className="card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[14px] font-medium"><Bell size={16} />{t('settings.reminders')}</div>
          {notif === 'granted' || notif === 'push-registered' ? <span className="text-[13px] text-[#30D158] font-semibold">{t('settings.enabled')}</span>
            : <Button className="!py-2 !px-3 text-[13px]" disabled={notif === 'unsupported' || notif === 'denied'} onClick={async () => setNotif(await enableNotifications())}>{t('settings.enable')}</Button>}
        </div>
        {notif === 'unsupported' && <p className="text-[12px] text-muted mt-2">{t('settings.notifUnsupported')}</p>}
        {notif === 'denied' && <p className="text-[12px] text-muted mt-2">{t('settings.notifDenied')}</p>}
        {!isStandalone() && <p className="text-[12px] text-muted mt-2 flex gap-1.5"><Info size={12} className="shrink-0 mt-0.5" />{t('settings.addToHome')}</p>}
        <div className="label mt-4 mb-2">{t('settings.measureTimes')}</div>
        <div className="space-y-2">
          {reminderTimes.map((tm, i) => (
            <div key={i} className="flex gap-2">
              <input type="time" className="input !py-2.5" value={tm} onChange={(e) => saveTimes(reminderTimes.map((x, j) => (j === i ? e.target.value : x)))} />
              <button onClick={() => saveTimes(reminderTimes.filter((_, j) => j !== i))} className="h-11 w-11 shrink-0 rounded-2xl bg-elev grid place-items-center"><X size={16} /></button>
            </div>
          ))}
          <Button variant="secondary" className="w-full !py-2.5" onClick={() => saveTimes([...reminderTimes, '12:00'])}><Plus size={16} />{t('med.addTime')}</Button>
        </div>
        <p className="text-[12px] text-muted mt-2">{t('settings.medRemindersHint')}</p>
      </div>

      <SectionTitle>{t('settings.entries')}</SectionTitle>
      <List>
        <Row icon={<Activity size={18} />} title={t('settings.editReadings')} to="/history" />
        <Row icon={<Salad size={18} />} title={t('settings.editMeals')} to="/nutrition" />
        <Row icon={<Pill size={18} />} title={t('settings.editMeds')} to="/medications" />
        <Row icon={<Target size={18} />} title={t('settings.editGoals')} to="/goals" />
      </List>

      <SectionTitle>{t('settings.privacy')}</SectionTitle>
      <div className="card p-4 space-y-4">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-[14px] font-medium"><Shield size={16} />{t('onb.consentHealth')}</div><Toggle checked={consent('health_data')} onChange={(v) => setConsent('health_data', v)} /></div>
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-[14px] font-medium"><Sparkles size={16} />{t('onb.consentAI')}</div><Toggle checked={consent('ai_processing')} onChange={(v) => setConsent('ai_processing', v)} /></div>
        <p className="text-[12px] text-muted">{t('settings.consentNote')}</p>
      </div>
      <List className="mt-3">
        <Row icon={<Shield size={18} />} title={t('nav.privacy')} to="/privacy" />
        <Row icon={busy === 'export' ? <Spinner /> : <Download size={18} />} title={t('settings.export')} subtitle={t('settings.exportHint')} onClick={exportJson} />
      </List>

      <SectionTitle><span id="demo">{t('settings.demo')}</span></SectionTitle>
      <div className="card p-4">
        <div className="flex gap-2.5 text-[13px] leading-snug"><FlaskConical size={16} className="text-amber-500 shrink-0 mt-0.5" />{t('settings.demoText')}</div>
        <div className="mt-3">
          {hasDemo
            ? <Button variant="danger" className="w-full" disabled={busy === 'demo'} onClick={async () => { if (!confirm(t('settings.deleteDemoConfirm'))) return; setBusy('demo'); await store.removeDemo(); await qc.invalidateQueries(); setBusy(null); }}>{busy === 'demo' ? <Spinner /> : <><Trash2 size={16} />{t('settings.deleteDemo')}</>}</Button>
            : <Button variant="secondary" className="w-full" disabled={busy === 'demo'} onClick={async () => { setBusy('demo'); await loadDemoData(store, lang); await qc.invalidateQueries(); setBusy(null); }}>{busy === 'demo' ? <Spinner /> : <><FlaskConical size={16} />{t('settings.loadDemo')}</>}</Button>}
        </div>
      </div>

      <SectionTitle>{t('settings.account')}</SectionTitle>
      <List>
        {status === 'cloud' && <Row icon={<KeyRound size={18} />} title={t('settings.setPassword')} subtitle={t('settings.setPasswordHint')} onClick={async () => {
          const pw = prompt(t('login.pwPh'));
          if (!pw) return;
          if (pw.length < 6) return alert(t('login.pwPh'));
          try { await setPassword(pw); alert(t('settings.passwordSaved')); } catch (e) { alert((e as Error).message); }
        }} />}
        <Row icon={<LogOut size={18} />} title={status === 'local' ? t('settings.leaveLocal') : t('settings.signOut')} onClick={signOut} />
        <Row icon={busy === 'delete' ? <Spinner /> : <Trash2 size={18} />} danger title={status === 'cloud' ? t('settings.deleteAccount') : t('settings.deleteLocal')} subtitle={t('settings.deleteHint')} onClick={deleteAll} />
      </List>
      <p className="text-[11px] text-muted text-center mt-6 leading-snug px-4">PressureLife AI v1.0 · {t('common.medicalDisclaimer')}</p>

      <ProfileSheet open={editProfile} onClose={() => setEditProfile(false)} profile={profile} />
    </div>
  );
}

function ProfileSheet({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: Profile | null }) {
  const t = useI18n().t;
  const pm = useMutate('profiles');
  const [p, setP] = useState<Partial<Profile>>({});
  useEffect(() => { if (open && profile) setP(profile); }, [open, profile]);
  const set = (x: Partial<Profile>) => setP({ ...p, ...x });
  return (
    <Sheet open={open} onClose={onClose} title={t('settings.editProfile')}>
      <Field label={t('profile.name')}><input className="input" value={p.display_name ?? ''} onChange={(e) => set({ display_name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('profile.birthYear')}><NumberInput value={p.birth_year} onChange={(v) => set({ birth_year: v })} /></Field>
        <Field label={t('profile.sex')}><select className="input" value={p.sex ?? ''} onChange={(e) => set({ sex: (e.target.value || null) as Sex })}><option value="">–</option><option value="male">{t('sex.male')}</option><option value="female">{t('sex.female')}</option><option value="other">{t('sex.other')}</option></select></Field>
        <Field label={t('profile.height')}><NumberInput value={p.height_cm} onChange={(v) => set({ height_cm: v })} suffix="cm" /></Field>
        <Field label={t('profile.weight')}><NumberInput value={p.weight_kg} onChange={(v) => set({ weight_kg: v })} suffix="kg" step={0.1} /></Field>
        <Field label={t('profile.targetWeight')}><NumberInput value={p.target_weight_kg} onChange={(v) => set({ target_weight_kg: v })} suffix="kg" step={0.1} /></Field>
        <Field label={t('profile.restingHR')}><NumberInput value={p.resting_hr} onChange={(v) => set({ resting_hr: v })} suffix="bpm" /></Field>
        <Field label={t('profile.bpTarget') + ' SYS'}><NumberInput value={p.target_sys} onChange={(v) => set({ target_sys: v })} /></Field>
        <Field label={t('profile.bpTarget') + ' DIA'}><NumberInput value={p.target_dia} onChange={(v) => set({ target_dia: v })} /></Field>
        <Field label={t('profile.sleepHours')}><NumberInput value={p.sleep_hours} onChange={(v) => set({ sleep_hours: v })} step={0.5} /></Field>
        <Field label={t('profile.alcohol')}><NumberInput value={p.alcohol_units_week} onChange={(v) => set({ alcohol_units_week: v })} /></Field>
        <Field label={t('profile.stepGoal')}><NumberInput value={p.step_goal} onChange={(v) => set({ step_goal: v })} step={500} /></Field>
        <Field label={t('profile.activity')}><select className="input" value={p.activity_level ?? ''} onChange={(e) => set({ activity_level: e.target.value as ActivityLevel })}>{(['sedentary', 'light', 'moderate', 'active', 'very_active'] as const).map((a) => <option key={a} value={a}>{t(`activity.${a}`)}</option>)}</select></Field>
      </div>
      <div className="card p-4 flex items-center justify-between mb-4"><span className="text-[14px] font-medium">{t('profile.doctorTarget')}</span><Toggle checked={!!p.doctor_target} onChange={(v) => set({ doctor_target: v })} /></div>
      <Field label={t('profile.doctorName')}><input className="input" value={p.doctor_name ?? ''} onChange={(e) => set({ doctor_name: e.target.value })} /></Field>
      <Field label={t('profile.limitations')}><textarea className="input" value={p.limitations ?? ''} onChange={(e) => set({ limitations: e.target.value })} /></Field>
      <Button className="w-full" disabled={!profile} onClick={async () => {
        const { id, user_id, created_at, updated_at, ...patch } = p as Profile;
        void user_id; void created_at; void updated_at;
        await pm.update.mutateAsync({ id: profile!.id, patch });
        onClose();
      }}>{t('common.save')}</Button>
    </Sheet>
  );
}
