import { useMemo, useState } from 'react';
import { Plus, Trophy, Pencil, Trash2, Heart, Scale, Moon, Dumbbell, Brain, Salad, Footprints } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useGoals, useMedLogs, useMeds, useMetrics, useMutate, useProfile, useReadings } from '@/data/hooks';
import { Button, Field, NumberInput, PageHeader, Ring, SectionTitle, Sheet, Empty, Bar, cx } from '@/components/ui';
import { goalCurrent, goalProgress, MILESTONES } from '@/lib/goals';
import { progressScore } from '@shared/score';
import type { Goal, GoalKind } from '@shared/types';

const KIND: Record<GoalKind, { I: typeof Heart; c: string; unit: string }> = {
  bp: { I: Heart, c: '#FF453A', unit: 'mmHg' }, weight: { I: Scale, c: '#FFD60A', unit: 'kg' }, sleep: { I: Moon, c: '#5E5CE6', unit: 'h' },
  exercise: { I: Dumbbell, c: '#FF9F0A', unit: 'min' }, stress: { I: Brain, c: '#BF5AF2', unit: '1–5' }, diet: { I: Salad, c: '#30D158', unit: '%' }, steps: { I: Footprints, c: '#34C759', unit: '' },
};

export default function Goals() {
  const { t, locale } = useI18n();
  const { profile } = useProfile();
  const { data: goals = [] } = useGoals();
  const { data: readings = [] } = useReadings();
  const { data: metrics = [] } = useMetrics();
  const { data: meds = [] } = useMeds();
  const { data: logs = [] } = useMedLogs();
  const gm = useMutate('goals');
  const [edit, setEdit] = useState<Partial<Goal> | null>(null);
  const score = useMemo(() => progressScore(profile, readings, metrics, meds, logs), [profile, readings, metrics, meds, logs]);
  const active = goals.filter((g) => g.status === 'active');
  const done = goals.filter((g) => g.status === 'done');

  return (
    <div>
      <PageHeader title={t('nav.goals')} action={<button onClick={() => setEdit({ kind: 'bp', title: '', unit: 'mmHg', status: 'active' })} className="h-9 w-9 rounded-full bg-accent text-white grid place-items-center"><Plus size={20} /></button>} />

      <div className="card p-5 flex items-center gap-5">
        <Ring value={(score.score ?? 0) / 100} size={104}><div className="text-[28px] font-bold tabular">{score.score ?? '–'}</div></Ring>
        <div className="flex-1 min-w-0">
          <div className="font-semibold">{t('score.title')}</div>
          <p className="text-[12px] text-muted leading-snug mt-1">{t('score.disclaimer')}</p>
        </div>
      </div>
      <div className="card p-4 mt-3 space-y-3">
        {score.components.map((c) => (
          <div key={c.id}>
            <div className="flex justify-between text-[13px] mb-1"><span>{t(`score.c.${c.id}`, c.detail)}</span><span className="tabular text-muted">{Math.round(c.value * 100)}%</span></div>
            <Bar value={c.value} />
          </div>
        ))}
      </div>

      <SectionTitle>{t('goals.active')}</SectionTitle>
      {active.length === 0 && <Empty icon={<Trophy />} title={t('goals.none')} />}
      <div className="space-y-3">
        {active.map((g) => {
          const cur = goalCurrent(g, readings, metrics);
          const pr = goalProgress(g, cur);
          const K = KIND[g.kind];
          return (
            <div key={g.id} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl grid place-items-center" style={{ background: K.c + '1F', color: K.c }}><K.I size={19} /></div>
                <div className="flex-1 min-w-0"><div className="font-semibold truncate">{g.title}</div>
                  <div className="text-[12px] text-muted tabular">{t('goals.now')}: {cur != null ? cur.toLocaleString(locale) : '–'} {g.unit} · {t('goals.target')}: {g.target_value ?? '–'} {g.unit}{g.is_demo ? ` · ${t('demo.tag')}` : ''}</div></div>
                <button onClick={() => setEdit(g)} className="p-2 text-muted"><Pencil size={16} /></button>
              </div>
              <div className="mt-3"><Bar value={pr ?? 0} color={K.c} /></div>
              <div className="flex gap-1.5 mt-3">
                {MILESTONES.map((m) => (
                  <span key={m} className={cx('flex-1 text-center rounded-full py-1 text-[11px] font-semibold', (pr ?? 0) >= m ? 'text-white' : 'bg-elev text-muted')} style={(pr ?? 0) >= m ? { background: K.c } : undefined}>
                    {m === 1 ? <Trophy size={11} className="inline -mt-0.5" /> : `${m * 100}%`}
                  </span>
                ))}
              </div>
              {(pr ?? 0) >= 1 && <Button variant="secondary" className="w-full mt-3 !py-2.5" onClick={() => gm.update.mutate({ id: g.id, patch: { status: 'done' } })}><Trophy size={15} />{t('goals.markDone')}</Button>}
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-muted mt-3 px-1">{t('goals.gentle')}</p>

      {done.length > 0 && (
        <>
          <SectionTitle>{t('goals.completed')}</SectionTitle>
          <div className="card p-0 divide-y divide-line/[0.06]">
            {done.map((g) => <div key={g.id} className="flex items-center gap-3 px-4 py-3"><Trophy size={16} className="text-[#FFD60A]" /><span className="flex-1 text-[14px]">{g.title}</span><button onClick={() => gm.remove.mutate(g.id)} className="p-1 text-muted"><Trash2 size={15} /></button></div>)}
          </div>
        </>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? t('goals.edit') : t('goals.new')}>
        {edit && (
          <>
            <Field label={t('goals.kind')}>
              <select className="input" value={edit.kind} onChange={(e) => { const k = e.target.value as GoalKind; setEdit({ ...edit, kind: k, unit: KIND[k].unit }); }}>
                {(Object.keys(KIND) as GoalKind[]).map((k) => <option key={k} value={k}>{t(`goal.kind.${k}`)}</option>)}
              </select>
            </Field>
            <Field label={t('goals.title')}><input className="input" value={edit.title ?? ''} placeholder={t(`goal.kind.${edit.kind}`)} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('goals.start')}><NumberInput value={edit.start_value} onChange={(v) => setEdit({ ...edit, start_value: v })} suffix={edit.unit ?? ''} step={0.1} /></Field>
              <Field label={t('goals.target')}><NumberInput value={edit.target_value} onChange={(v) => setEdit({ ...edit, target_value: v })} suffix={edit.unit ?? ''} step={0.1} /></Field>
            </div>
            <Field label={t('goals.deadline')}><input type="date" className="input" value={edit.deadline ?? ''} onChange={(e) => setEdit({ ...edit, deadline: e.target.value || null })} /></Field>
            <div className={cx('grid gap-3', edit.id ? 'grid-cols-2' : 'grid-cols-1')}>
              {edit.id && <Button variant="danger" onClick={async () => { if (confirm(t('common.confirmDelete'))) { await gm.remove.mutateAsync(edit.id!); setEdit(null); } }}><Trash2 size={16} />{t('common.delete')}</Button>}
              <Button onClick={async () => {
                const row = { kind: edit.kind, title: edit.title?.trim() || t(`goal.kind.${edit.kind}`), start_value: edit.start_value ?? null, target_value: edit.target_value ?? null, unit: edit.unit ?? null, deadline: edit.deadline ?? null, status: edit.status ?? 'active' };
                if (edit.id) await gm.update.mutateAsync({ id: edit.id, patch: row }); else await gm.insert.mutateAsync([{ ...row, is_demo: false }]);
                setEdit(null);
              }}>{t('common.save')}</Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
