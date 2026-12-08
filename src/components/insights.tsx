import { BookOpen, Activity, Shuffle, HelpCircle } from 'lucide-react';
import type { Insight } from '@shared/analysis';
import { useT } from '@/lib/i18n';
import { cx } from './ui';

type T = ReturnType<typeof useT>;

export function describeInsight(ins: Insight, t: T) {
  const eff = ins.effect ?? 0;
  const params: Record<string, string | number> = {
    ...ins.params,
    abs: Math.abs(Math.round(eff * 10) / 10),
    dir: eff >= 0 ? t('common.higher') : t('common.lower'),
    n: ins.n,
    p: ins.p != null ? (ins.p < 0.001 ? '<0,001' : ins.p.toFixed(3).replace('.', t('common.decimal'))) : '–',
  };
  if (ins.id === 'trend') params.dirWord = t(`insight.trend.dir.${ins.params.direction}`);
  return {
    title: t(`insight.${ins.id}.title`),
    text: t(`insight.${ins.id}.${ins.status}`, params),
  };
}

export function StatusBadge({ status }: { status: Insight['status'] }) {
  const t = useT();
  const s = {
    pattern: { c: 'text-accent bg-accent/10', I: Activity },
    noise: { c: 'text-muted bg-line/[0.06]', I: Shuffle },
    insufficient: { c: 'text-muted bg-line/[0.06]', I: HelpCircle },
  }[status];
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', s.c)}><s.I size={11} />{t(`insight.status.${status}`)}</span>;
}

export function InsightCard({ ins, compact }: { ins: Insight; compact?: boolean }) {
  const t = useT();
  const d = describeInsight(ins, t);
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        <StatusBadge status={ins.status} />
        {ins.documented && <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#20C4B2] bg-[#20C4B2]/10"><BookOpen size={11} />{t('insight.documented')}</span>}
      </div>
      <div className="font-semibold text-[15px]">{d.title}</div>
      <p className="text-[14px] text-ink/75 mt-1 leading-snug">{d.text}</p>
      {!compact && ins.evidence && <p className="text-[12px] text-muted mt-2 leading-snug">{t('insight.evidenceLabel')}: {ins.evidence}</p>}
      {!compact && ins.status === 'pattern' && <p className="text-[12px] text-muted mt-1.5">{t('insight.notCausal')}</p>}
    </div>
  );
}
