import { Sparkles, Bell } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { PageHeader, Bar } from '@/components/ui';
import { PlanList } from '@/components/PlanList';
import { useTodayPlan } from '@/lib/usePlan';
import { fmtDate } from '@/lib/format';
import { Link } from 'react-router-dom';

export default function Plan() {
  const { t, locale } = useI18n();
  const { items, aiNote, toggle } = useTodayPlan();
  const done = items.filter((i) => i.done).length;
  return (
    <div>
      <PageHeader title={t('nav.plan')} subtitle={fmtDate(new Date(), locale, { weekday: 'long', day: 'numeric', month: 'long' })} />
      <div className="card p-5 mb-4">
        <div className="flex justify-between items-baseline mb-2"><span className="font-semibold">{t('plan.progress')}</span><span className="tabular text-muted text-[14px]">{done}/{items.length}</span></div>
        <Bar value={items.length ? done / items.length : 0} />
      </div>
      {aiNote && <div className="card p-4 mb-4 flex gap-3"><Sparkles size={18} className="text-accent shrink-0 mt-0.5" /><p className="text-[14px] leading-snug">{aiNote}</p></div>}
      <PlanList items={items} onToggle={toggle} />
      <Link to="/settings#notifications" className="card p-4 mt-4 flex items-center gap-3 text-[14px]"><Bell size={18} className="text-accent" />{t('plan.reminders')}</Link>
      <p className="text-[12px] text-muted mt-4 px-1 leading-snug">{t('plan.basis')}</p>
    </div>
  );
}
