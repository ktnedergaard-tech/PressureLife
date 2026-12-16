import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Moon, Footprints, Dumbbell, Wine, Brain, Droplets, Scale, Heart, Activity } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useMetrics, useMutate } from '@/data/hooks';
import { Button, PageHeader, Segmented, NumberInput, Spinner } from '@/components/ui';
import PulseMeasure from '@/components/PulseMeasure';
import { dateKey } from '@shared/dates';
import type { MetricType } from '@shared/types';

const FIELDS: { type: MetricType; icon: typeof Moon; color: string; step?: number; unit?: string }[] = [
  { type: 'sleep_hours', icon: Moon, color: '#5E5CE6', step: 0.5, unit: 'unit.hours' },
  { type: 'steps', icon: Footprints, color: '#30D158', step: 100 },
  { type: 'exercise_min', icon: Dumbbell, color: '#FF9F0A', step: 5, unit: 'unit.min' },
  { type: 'alcohol_units', icon: Wine, color: '#FF375F', step: 1, unit: 'unit.units' },
  { type: 'weight_kg', icon: Scale, color: '#FFD60A', step: 0.1, unit: 'kg' },
  { type: 'resting_hr', icon: Heart, color: '#FF453A', step: 1, unit: 'bpm' },
  { type: 'hrv_ms', icon: Activity, color: '#64D2FF', step: 1, unit: 'ms' },
];

export default function CheckIn() {
  const { t } = useI18n();
  const nav = useNavigate();
  const { data: metrics = [] } = useMetrics();
  const m = useMutate('health_metrics');
  const [date, setDate] = useState(dateKey(new Date()));
  const [vals, setVals] = useState<Partial<Record<MetricType, number | null>>>({});
  const [pulseOpen, setPulseOpen] = useState(false);

  useEffect(() => {
    const v: Partial<Record<MetricType, number | null>> = {};
    for (const x of metrics) if (x.date === date && x.source === 'manual') v[x.type] = x.value;
    setVals(v);
  }, [date, metrics]);

  const set = (k: MetricType, v: number | null) => setVals((x) => ({ ...x, [k]: v }));
  async function save() {
    const rows = (Object.entries(vals) as [MetricType, number | null][]).filter(([, v]) => v != null && !isNaN(v)).map(([type, value]) => ({ date, type, value, source: 'manual', is_demo: false }));
    if (rows.length) await m.upsert.mutateAsync({ rows, onConflict: 'user_id,date,type,source' });
    nav('/');
  }

  return (
    <div>
      <PageHeader title={t('nav.checkin')} subtitle={t('checkin.subtitle')} />
      <input type="date" className="input mb-4" value={date} max={dateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
      <div className="card p-4 space-y-4">
        {FIELDS.map((f) => (
          <div key={f.type} className="flex items-center gap-3">
            <div className="h-9 w-9 shrink-0 rounded-xl grid place-items-center" style={{ background: f.color + '1F', color: f.color }}><f.icon size={18} /></div>
            <div className="flex-1 text-[14px] font-medium">{t(`metric.${f.type}`)}
              {f.type === 'resting_hr' && <button className="ml-2 chip !py-0.5 text-[12px]" onClick={() => setPulseOpen(true)}><Heart size={12} />{t('pulse.measure')}</button>}
            </div>
            <div className="w-36"><NumberInput value={vals[f.type]} onChange={(v) => set(f.type, v)} step={f.step} suffix={f.unit ? (f.unit.startsWith('unit.') ? t(f.unit) : f.unit) : undefined} /></div>
          </div>
        ))}
      </div>
      <div className="card p-4 mt-3">
        <div className="flex items-center gap-2 mb-2 text-[14px] font-medium"><Brain size={16} className="text-[#BF5AF2]" />{t('metric.stress')}</div>
        <Segmented value={vals.stress ?? 0} onChange={(v) => set('stress', v || null)} options={[0, 1, 2, 3, 4, 5].map((v) => ({ value: v, label: v ? String(v) : '–' }))} />
        <div className="flex items-center gap-2 mt-5 mb-2 text-[14px] font-medium"><Droplets size={16} className="text-[#5AC8FA]" />{t('metric.salt_level')}</div>
        <Segmented value={vals.salt_level ?? 0} onChange={(v) => set('salt_level', v || null)} options={[{ value: 0, label: '–' }, { value: 1, label: t('salt.low') }, { value: 2, label: t('salt.medium') }, { value: 3, label: t('salt.high') }]} />
        <p className="text-[12px] text-muted mt-2">{t('checkin.saltHint')}</p>
      </div>
      <p className="text-[12px] text-muted mt-3 px-1">{t('checkin.integrationsHint')}</p>
      <PulseMeasure open={pulseOpen} onClose={() => setPulseOpen(false)} onResult={(bpm) => set('resting_hr', bpm)} />
      <Button className="w-full h-14 mt-4" onClick={save} disabled={m.upsert.isPending}>{m.upsert.isPending ? <Spinner /> : t('common.save')}</Button>
    </div>
  );
}
