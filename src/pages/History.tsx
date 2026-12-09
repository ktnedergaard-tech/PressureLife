import { useMemo, useState } from 'react';
import { Heart, Pencil, Trash2, Sun, Moon, Sunset, Download } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useMutate, useProfile, useReadings } from '@/data/hooks';
import { Card, PageHeader, Segmented, SectionTitle, Sheet, Button, Field, Chips, Empty } from '@/components/ui';
import { BPBadge } from '@/components/bp';
import { BPTrendChart } from '@/components/charts';
import { summarize, filterSince } from '@shared/analysis';
import { classifyBP, BP_COLORS, MILD_SYMPTOMS, RED_FLAG_SYMPTOMS, type BPCategory } from '@shared/bp';
import { fmtDate, fmtTime, fromLocalInput, toLocalInput } from '@/lib/format';
import type { BPReading, DayPeriod } from '@shared/types';
import { dateKey } from '@shared/dates';

const RANGES = [7, 14, 30, 90, 365] as const;

export default function History() {
  const { t, locale } = useI18n();
  const { profile } = useProfile();
  const { data: readings = [] } = useReadings();
  const [range, setRange] = useState<number>(30);
  const [period, setPeriod] = useState<'all' | DayPeriod>('all');
  const [edit, setEdit] = useState<BPReading | null>(null);

  const inRange = useMemo(() => filterSince(readings, range).filter((r) => period === 'all' || r.period === period), [readings, range, period]);
  const s = summarize(inRange);
  const prev = summarize(readings.filter((r) => {
    const age = (Date.now() - new Date(r.measured_at).getTime()) / 864e5;
    return age >= range && age < range * 2 && (period === 'all' || r.period === period);
  }));
  const morning = summarize(inRange.filter((r) => r.period === 'morning'));
  const evening = summarize(inRange.filter((r) => r.period === 'evening'));

  const dist = useMemo(() => {
    const c: Partial<Record<BPCategory, number>> = {};
    for (const r of inRange) { const k = classifyBP(r.systolic, r.diastolic); c[k] = (c[k] ?? 0) + 1; }
    return c;
  }, [inRange]);

  const grouped = useMemo(() => {
    const g = new Map<string, BPReading[]>();
    for (const r of [...inRange].reverse()) { const k = dateKey(r.measured_at); if (!g.has(k)) g.set(k, []); g.get(k)!.push(r); }
    return [...g.entries()];
  }, [inRange]);

  function exportCsv() {
    const rows = [['measured_at', 'systolic', 'diastolic', 'pulse', 'period', 'stress', 'symptoms', 'note', 'source', 'demo'],
      ...inRange.map((r) => [r.measured_at, r.systolic, r.diastolic, r.pulse ?? '', r.period, r.stress ?? '', r.symptoms.join('|'), (r.note ?? '').replace(/[\n;,]/g, ' '), r.source, r.is_demo])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pressurelife-${range}d.csv`; a.click();
  }

  return (
    <div>
      <PageHeader title={t('history.title')} action={<button onClick={exportCsv} className="chip"><Download size={14} />CSV</button>} />
      <Segmented value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r, label: r === 365 ? t('history.1y') : `${r} ${t('unit.daysShort')}` }))} />
      <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
        {(['all', 'morning', 'afternoon', 'evening', 'night'] as const).map((p) => (
          <button key={p} onClick={() => setPeriod(p)} className={`chip shrink-0 ${period === p ? 'chip-on' : ''}`}>{p === 'all' ? t('common.all') : t(`period.${p}`)}</button>
        ))}
      </div>

      <Card className="mt-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="label">{t('stats.average')}</div>
            <div className="text-[40px] font-bold tabular tracking-tight leading-none mt-1">{s.avgSys ?? '–'}<span className="text-muted/50 font-light">/</span>{s.avgDia ?? '–'}</div>
            <div className="mt-2 flex items-center gap-2"><BPBadge cat={s.category} />{s.avgPulse && <span className="text-[13px] text-muted flex items-center gap-1"><Heart size={13} className="text-[#FF375F]" />{s.avgPulse}</span>}</div>
          </div>
          {prev.avgSys != null && s.avgSys != null && (
            <div className="text-right">
              <div className="text-[11px] text-muted">{t('history.vsPrev')}</div>
              <div className="text-[18px] font-bold tabular" style={{ color: s.avgSys - prev.avgSys <= -1 ? '#30D158' : s.avgSys - prev.avgSys >= 1 ? '#FF9F0A' : undefined }}>
                {s.avgSys - prev.avgSys > 0 ? '+' : ''}{s.avgSys - prev.avgSys} mmHg
              </div>
            </div>
          )}
        </div>
        {inRange.length > 1 ? <div className="mt-3"><BPTrendChart readings={inRange} height={230} target={profile?.target_sys ? { sys: profile.target_sys, dia: profile.target_dia ?? 85 } : null} /></div>
          : <div className="h-28 grid place-items-center text-muted text-[13px]">{t('common.noData')}</div>}
      </Card>

      <div className="grid grid-cols-3 gap-3 mt-3">
        <Stat label={t('stats.highest')} v={s.max ? `${s.max.systolic}/${s.max.diastolic}` : '–'} sub={s.max ? fmtDate(s.max.measured_at, locale) : ''} />
        <Stat label={t('stats.lowest')} v={s.min ? `${s.min.systolic}/${s.min.diastolic}` : '–'} sub={s.min ? fmtDate(s.min.measured_at, locale) : ''} />
        <Stat label={t('stats.count')} v={String(s.count)} sub={s.sdSys ? `SD ±${s.sdSys}` : ''} />
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Stat label={<span className="flex items-center gap-1"><Sun size={12} />{t('period.morning')}</span>} v={morning.avgSys ? `${morning.avgSys}/${morning.avgDia}` : '–'} sub={`n=${morning.count}`} />
        <Stat label={<span className="flex items-center gap-1"><Sunset size={12} />{t('period.evening')}</span>} v={evening.avgSys ? `${evening.avgSys}/${evening.avgDia}` : '–'} sub={`n=${evening.count}`} />
      </div>

      {s.count > 0 && (
        <Card className="mt-3">
          <div className="label mb-3">{t('history.distribution')}</div>
          <div className="flex h-3 rounded-full overflow-hidden">
            {(['low', 'optimal', 'normal', 'high_normal', 'grade1', 'grade2', 'grade3'] as BPCategory[]).map((k) => dist[k] ? <div key={k} style={{ width: `${(dist[k]! / s.count) * 100}%`, background: BP_COLORS[k] }} /> : null)}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
            {(Object.entries(dist) as [BPCategory, number][]).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-[12px]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: BP_COLORS[k] }} />{t(`bp.cat.${k}`)}</span><span className="tabular text-muted">{Math.round((v / s.count) * 100)}%</span></div>
            ))}
          </div>
        </Card>
      )}

      <SectionTitle>{t('history.readings')}</SectionTitle>
      {!grouped.length && <Empty icon={<Moon />} title={t('common.noData')} />}
      <div className="space-y-4">
        {grouped.map(([day, rs]) => (
          <div key={day}>
            <div className="label px-1 mb-1.5">{fmtDate(day + 'T12:00:00', locale, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
            <div className="card p-0 divide-y divide-line/[0.06]">
              {rs.map((r) => (
                <button key={r.id} onClick={() => setEdit(r)} className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-elev/50">
                  <span className="h-8 w-1.5 rounded-full" style={{ background: BP_COLORS[classifyBP(r.systolic, r.diastolic)] }} />
                  <div className="flex-1">
                    <div className="text-[17px] font-bold tabular">{r.systolic}/{r.diastolic} <span className="text-[12px] text-muted font-normal">mmHg</span></div>
                    <div className="text-[12px] text-muted">{fmtTime(r.measured_at, locale)} · {t(`period.${r.period}`)}{r.pulse ? ` · ${r.pulse} bpm` : ''}{r.stress ? ` · ${t('measure.stressShort')} ${r.stress}` : ''}{r.is_demo ? ` · ${t('demo.tag')}` : ''}</div>
                    {r.note && <div className="text-[12px] text-ink/70 truncate">{r.note}</div>}
                  </div>
                  <Pencil size={15} className="text-muted/60" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <EditReading reading={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function Stat({ label, v, sub }: { label: React.ReactNode; v: string; sub?: string }) {
  return <div className="card p-3.5"><div className="text-[11px] text-muted font-semibold">{label}</div><div className="text-[19px] font-bold tabular mt-1">{v}</div>{sub && <div className="text-[11px] text-muted mt-0.5">{sub}</div>}</div>;
}

function EditReading({ reading, onClose }: { reading: BPReading | null; onClose: () => void }) {
  const t = useI18n().t;
  const m = useMutate('bp_readings');
  const [d, setD] = useState<BPReading | null>(null);
  const cur = d?.id === reading?.id ? d : reading;
  const set = (p: Partial<BPReading>) => setD({ ...(cur as BPReading), ...p });
  if (!reading || !cur) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  return (
    <Sheet open={!!reading} onClose={() => { setD(null); onClose(); }} title={t('history.edit')}>
      <div className="grid grid-cols-3 gap-2">
        {(['systolic', 'diastolic', 'pulse'] as const).map((k) => (
          <Field key={k} label={k === 'pulse' ? t('measure.pulse') : k === 'systolic' ? 'SYS' : 'DIA'}>
            <input className="input tabular" type="number" value={cur[k] ?? ''} onChange={(e) => set({ [k]: e.target.value === '' ? null : Number(e.target.value) } as any)} />
          </Field>
        ))}
      </div>
      <Field label={t('common.time')}><input className="input" type="datetime-local" value={toLocalInput(new Date(cur.measured_at))} onChange={(e) => { const iso = fromLocalInput(e.target.value); if (iso) set({ measured_at: iso }); }} /></Field>
      <Field label={t('measure.periodLabel')}><Segmented value={cur.period} onChange={(v) => set({ period: v })} options={(['morning', 'afternoon', 'evening', 'night'] as const).map((p) => ({ value: p, label: t(`period.${p}`) }))} /></Field>
      <Field label={t('measure.stress')}><Segmented value={cur.stress ?? 0} onChange={(v) => set({ stress: v || null })} options={[0, 1, 2, 3, 4, 5].map((v) => ({ value: v, label: v ? String(v) : '–' }))} /></Field>
      <Field label={t('measure.symptoms')}><Chips multi value={cur.symptoms} onChange={(v) => set({ symptoms: v })} options={[...MILD_SYMPTOMS, ...RED_FLAG_SYMPTOMS].map((s) => ({ value: s, label: t(`symptom.${s}`) }))} /></Field>
      <Field label={t('measure.note')}><textarea className="input" value={cur.note ?? ''} onChange={(e) => set({ note: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3 mt-2">
        <Button variant="danger" onClick={async () => { if (confirm(t('common.confirmDelete'))) { await m.remove.mutateAsync(cur.id); setD(null); onClose(); } }}><Trash2 size={16} />{t('common.delete')}</Button>
        <Button disabled={!cur.systolic || !cur.diastolic || cur.systolic <= cur.diastolic} onClick={async () => {
          await m.update.mutateAsync({ id: cur.id, patch: { systolic: cur.systolic, diastolic: cur.diastolic, pulse: cur.pulse, measured_at: cur.measured_at, period: cur.period, stress: cur.stress, symptoms: cur.symptoms, note: cur.note } });
          setD(null); onClose();
        }}>{t('common.save')}</Button>
      </div>
    </Sheet>
  );
}
