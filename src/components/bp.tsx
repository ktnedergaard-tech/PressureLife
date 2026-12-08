import { AlertTriangle, Phone, Info, Stethoscope } from 'lucide-react';
import { classifyBP, BP_COLORS, assessSafety, type BPCategory } from '@shared/bp';
import { useT } from '@/lib/i18n';
import { cx } from './ui';
import { Link } from 'react-router-dom';

export function BPBadge({ sys, dia, cat, className }: { sys?: number; dia?: number; cat?: BPCategory | null; className?: string }) {
  const t = useT();
  const c = cat ?? (sys != null && dia != null ? classifyBP(sys, dia) : null);
  if (!c) return null;
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold', className)} style={{ color: BP_COLORS[c], background: BP_COLORS[c] + '1F' }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: BP_COLORS[c] }} />{t(`bp.cat.${c}`)}
    </span>
  );
}

export function BPScale({ sys, dia }: { sys: number; dia: number }) {
  const t = useT();
  const cats: BPCategory[] = ['optimal', 'normal', 'high_normal', 'grade1', 'grade2', 'grade3'];
  const c = classifyBP(sys, dia);
  const idx = Math.max(0, cats.indexOf(c));
  return (
    <div>
      <div className="flex gap-1">
        {cats.map((k, i) => (
          <div key={k} className="h-1.5 flex-1 rounded-full transition-all" style={{ background: BP_COLORS[k], opacity: i === idx ? 1 : 0.22 }} />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted mt-1.5"><span>{t('bp.cat.optimal')}</span><span>{t('bp.cat.grade3')}</span></div>
    </div>
  );
}

export function SafetyAlert({ sys, dia, pulse, symptoms }: { sys: number; dia: number; pulse: number | null; symptoms: string[] }) {
  const t = useT();
  const a = assessSafety(sys, dia, pulse, symptoms);
  if (a.level === 'ok') return null;
  const style = {
    emergency: 'bg-red-600 text-white',
    urgent: 'bg-red-500/12 text-red-600 dark:text-red-400 border border-red-500/30',
    contact_doctor: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border border-orange-500/30',
    info: 'bg-yellow-500/12 text-yellow-800 dark:text-yellow-200 border border-yellow-500/30',
  }[a.level];
  const Icon = a.level === 'emergency' ? Phone : a.level === 'urgent' ? AlertTriangle : a.level === 'contact_doctor' ? Stethoscope : Info;
  return (
    <div className={cx('rounded-3xl p-4', style)} role="alert">
      <div className="flex gap-3">
        <Icon size={22} className="shrink-0 mt-0.5" />
        <div className="text-[14px] leading-snug">
          <div className="font-bold text-[15px] mb-1">{t(`safety.title.${a.level}`)}</div>
          {a.reasons.map((r) => <p key={r}>{t(r)}</p>)}
          <p className="mt-1.5">{t(`safety.action.${a.level}`)}</p>
          {a.level === 'emergency' && <a href="tel:112" className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-white text-red-600 px-4 py-2.5 font-bold"><Phone size={16} /> {t('safety.call112')}</a>}
          {a.level !== 'emergency' && <Link to="/guide" className="mt-2 inline-block underline underline-offset-2 opacity-80">{t('safety.howToMeasure')}</Link>}
        </div>
      </div>
    </div>
  );
}
