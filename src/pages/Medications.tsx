import { useState } from 'react';
import { Plus, Pill, Check, X, Bell, BellOff, Pencil, Trash2, AlertCircle, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useMedLogs, useMeds, useMutate, useSideEffects } from '@/data/hooks';
import { Button, Empty, Field, PageHeader, SectionTitle, Segmented, Sheet, Toggle, cx } from '@/components/ui';
import { fmtDate, fmtTime } from '@/lib/format';
import type { Medication, SideEffect } from '@shared/types';
import { dateKey } from '@shared/dates';

export default function Medications() {
  const { t, locale } = useI18n();
  const { data: meds = [] } = useMeds();
  const { data: logs = [] } = useMedLogs();
  const { data: effects = [] } = useSideEffects();
  const mm = useMutate('medications');
  const ml = useMutate('medication_logs');
  const [edit, setEdit] = useState<Partial<Medication> | null>(null);
  const [fx, setFx] = useState<Partial<SideEffect> | null>(null);

  const today = dateKey(new Date());
  const active = meds.filter((m) => m.active);
  const slot = (time: string) => { const [h, mi] = time.split(':').map(Number); const d = new Date(); d.setHours(h, mi, 0, 0); return d.toISOString(); };
  const logFor = (mid: string, iso: string) => logs.find((l) => l.medication_id === mid && new Date(l.scheduled_for).getTime() === new Date(iso).getTime());

  const adherence = (days: number) => {
    const since = Date.now() - days * 864e5;
    const expected = active.reduce((a, m) => a + m.times.length * days, 0);
    const taken = logs.filter((l) => l.status === 'taken' && new Date(l.scheduled_for).getTime() >= since).length;
    return expected ? Math.min(100, Math.round((taken / expected) * 100)) : null;
  };

  async function mark(mid: string, iso: string, status: 'taken' | 'skipped') {
    await ml.upsert.mutateAsync({ rows: [{ medication_id: mid, scheduled_for: iso, status, logged_at: new Date().toISOString(), is_demo: false }], onConflict: 'medication_id,scheduled_for' });
  }

  return (
    <div>
      <PageHeader title={t('nav.medications')} action={<button onClick={() => setEdit({ name: '', dose: '', times: ['08:00'], active: true, reminders: true })} className="h-9 w-9 rounded-full bg-accent text-white grid place-items-center"><Plus size={20} /></button>} />
      <div className="rounded-3xl p-4 bg-accent/8 bg-accent/10 text-[13px] leading-snug flex gap-2.5 mb-4"><ShieldAlert size={18} className="text-accent shrink-0" />{t('med.safety')}</div>

      {active.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {[7, 30].map((d) => <div key={d} className="card p-4"><div className="text-[12px] text-muted font-semibold">{t('med.adherence', { d })}</div><div className="text-[28px] font-bold tabular mt-1">{adherence(d) ?? '–'}%</div></div>)}
          </div>
          <SectionTitle>{t('med.today')}</SectionTitle>
          <div className="card p-0 divide-y divide-line/[0.06]">
            {active.flatMap((m) => m.times.map((tm) => ({ m, tm }))).sort((a, b) => a.tm.localeCompare(b.tm)).map(({ m, tm }) => {
              const iso = slot(tm), l = logFor(m.id, iso);
              return (
                <div key={m.id + tm} className="flex items-center gap-3 px-4 py-3">
                  <div className="text-[13px] tabular text-muted w-12">{tm}</div>
                  <div className="flex-1"><div className="font-semibold text-[15px]">{m.name}</div><div className="text-[12px] text-muted">{m.dose}</div></div>
                  <button onClick={() => mark(m.id, iso, 'skipped')} className={cx('h-9 w-9 rounded-full grid place-items-center', l?.status === 'skipped' ? 'bg-orange-500 text-white' : 'bg-elev text-muted')}><X size={16} /></button>
                  <button onClick={() => mark(m.id, iso, 'taken')} className={cx('h-9 w-9 rounded-full grid place-items-center', l?.status === 'taken' ? 'bg-[#30D158] text-white' : 'bg-elev text-muted')}><Check size={16} /></button>
                </div>
              );
            })}
          </div>
        </>
      )}

      <SectionTitle>{t('med.list')}</SectionTitle>
      {meds.length === 0 ? <Empty icon={<Pill />} title={t('med.none')} text={t('med.noneText')} /> : (
        <div className="card p-0 divide-y divide-line/[0.06]">
          {meds.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3.5">
              <div className={cx('h-9 w-9 rounded-xl grid place-items-center', m.active ? 'bg-[#FF375F]/12 text-[#FF375F]' : 'bg-elev text-muted')}><Pill size={18} /></div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[15px] truncate">{m.name} <span className="text-muted font-normal">{m.dose}</span></div>
                <div className="text-[12px] text-muted">{m.times.join(', ')}{!m.active ? ` · ${t('med.inactive')}` : ''}{m.is_demo ? ` · ${t('demo.tag')}` : ''}</div>
              </div>
              {m.reminders ? <Bell size={15} className="text-accent" /> : <BellOff size={15} className="text-muted" />}
              <button onClick={() => setEdit(m)} className="p-2 text-muted"><Pencil size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <SectionTitle action={<button onClick={() => setFx({ medication_id: active[0]?.id ?? null, description: '', severity: 1, occurred_at: new Date().toISOString() })} className="text-accent text-[14px] font-semibold">{t('common.add')}</button>}>{t('med.sideEffects')}</SectionTitle>
      {effects.length === 0 ? <div className="card p-4 text-[14px] text-muted">{t('med.noSideEffects')}</div> : (
        <div className="card p-0 divide-y divide-line/[0.06]">
          {[...effects].reverse().map((e) => (
            <div key={e.id} className="flex items-start gap-3 px-4 py-3">
              <AlertCircle size={18} className={cx('shrink-0 mt-0.5', e.severity === 3 ? 'text-red-500' : e.severity === 2 ? 'text-orange-500' : 'text-yellow-500')} />
              <div className="flex-1">
                <div className="text-[14px]">{e.description}</div>
                <div className="text-[12px] text-muted">{fmtDate(e.occurred_at, locale)} {fmtTime(e.occurred_at, locale)} · {meds.find((m) => m.id === e.medication_id)?.name ?? '–'} · {t(`severity.${e.severity}`)}</div>
              </div>
              <SideEffectDelete id={e.id} />
            </div>
          ))}
        </div>
      )}
      <p className="text-[12px] text-muted mt-3 px-1">{t('med.sideEffectHint')}</p>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? t('med.edit') : t('med.add')}>
        {edit && (
          <>
            <Field label={t('med.name')}><input className="input" value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('med.dose')}><input className="input" placeholder="5 mg" value={edit.dose ?? ''} onChange={(e) => setEdit({ ...edit, dose: e.target.value })} /></Field>
            <Field label={t('med.times')}>
              <div className="space-y-2">
                {(edit.times ?? []).map((tm, i) => (
                  <div key={i} className="flex gap-2">
                    <input type="time" className="input" value={tm} onChange={(e) => setEdit({ ...edit, times: edit.times!.map((x, j) => (j === i ? e.target.value : x)) })} />
                    <button onClick={() => setEdit({ ...edit, times: edit.times!.filter((_, j) => j !== i) })} className="h-12 w-12 shrink-0 rounded-2xl bg-elev grid place-items-center"><X size={16} /></button>
                  </div>
                ))}
                <Button variant="secondary" className="w-full !py-2.5" onClick={() => setEdit({ ...edit, times: [...(edit.times ?? []), '20:00'] })}><Plus size={16} />{t('med.addTime')}</Button>
              </div>
            </Field>
            <div className="card p-4 flex items-center justify-between mb-3"><span className="text-[14px] font-medium">{t('med.reminders')}</span><Toggle checked={!!edit.reminders} onChange={(v) => setEdit({ ...edit, reminders: v })} /></div>
            <div className="card p-4 flex items-center justify-between mb-4"><span className="text-[14px] font-medium">{t('med.active')}</span><Toggle checked={!!edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
            <Field label={t('med.notes')}><textarea className="input" value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
            <div className={cx('grid gap-3', edit.id ? 'grid-cols-2' : 'grid-cols-1')}>
              {edit.id && <Button variant="danger" onClick={async () => { if (confirm(t('common.confirmDelete'))) { await mm.remove.mutateAsync(edit.id!); setEdit(null); } }}><Trash2 size={16} />{t('common.delete')}</Button>}
              <Button disabled={!edit.name?.trim()} onClick={async () => {
                const row = { name: edit.name!.trim(), dose: edit.dose ?? '', times: (edit.times ?? []).filter(Boolean).sort(), active: !!edit.active, reminders: !!edit.reminders, notes: edit.notes ?? null };
                if (edit.id) await mm.update.mutateAsync({ id: edit.id, patch: row });
                else await mm.insert.mutateAsync([{ ...row, start_date: today, is_demo: false }]);
                setEdit(null);
              }}>{t('common.save')}</Button>
            </div>
          </>
        )}
      </Sheet>

      <SideEffectSheet value={fx} onClose={() => setFx(null)} meds={meds} />
    </div>
  );
}

function SideEffectDelete({ id }: { id: string }) {
  const m = useMutate('side_effects');
  const t = useI18n().t;
  return <button onClick={() => confirm(t('common.confirmDelete')) && m.remove.mutate(id)} className="p-1 text-muted"><Trash2 size={15} /></button>;
}

function SideEffectSheet({ value, onClose, meds }: { value: Partial<SideEffect> | null; onClose: () => void; meds: Medication[] }) {
  const t = useI18n().t;
  const m = useMutate('side_effects');
  const [v, setV] = useState<Partial<SideEffect> | null>(null);
  const cur = v ?? value;
  return (
    <Sheet open={!!value} onClose={() => { setV(null); onClose(); }} title={t('med.addSideEffect')}>
      {cur && (
        <>
          <Field label={t('nav.medications')}>
            <select className="input" value={cur.medication_id ?? ''} onChange={(e) => setV({ ...cur, medication_id: e.target.value || null })}>
              <option value="">{t('med.unknown')}</option>
              {meds.map((x) => <option key={x.id} value={x.id}>{x.name} {x.dose}</option>)}
            </select>
          </Field>
          <Field label={t('med.sideEffectDesc')}><textarea className="input min-h-[90px]" value={cur.description ?? ''} onChange={(e) => setV({ ...cur, description: e.target.value })} /></Field>
          <Field label={t('med.severity')}><Segmented value={cur.severity ?? 1} onChange={(s) => setV({ ...cur, severity: s })} options={([1, 2, 3] as const).map((s) => ({ value: s, label: t(`severity.${s}`) }))} /></Field>
          {cur.severity === 3 && <div className="rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 p-3 text-[13px] mb-3">{t('med.severeWarning')}</div>}
          <Button className="w-full" disabled={!cur.description?.trim()} onClick={async () => {
            await m.insert.mutateAsync([{ medication_id: cur.medication_id ?? null, description: cur.description!.trim(), severity: cur.severity ?? 1, occurred_at: cur.occurred_at ?? new Date().toISOString(), is_demo: false }]);
            setV(null); onClose();
          }}>{t('common.save')}</Button>
        </>
      )}
    </Sheet>
  );
}
