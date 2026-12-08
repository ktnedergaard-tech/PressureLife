import { Coffee, Armchair, Ruler, Timer, Hand, MessageCircleOff, Repeat, CalendarDays, CheckCircle2, ExternalLink, Phone } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { PageHeader, SectionTitle } from '@/components/ui';

const STEPS = [
  { I: CheckCircle2, k: 'device' }, { I: Ruler, k: 'cuff' }, { I: Coffee, k: 'before' }, { I: Timer, k: 'rest' },
  { I: Armchair, k: 'posture' }, { I: Hand, k: 'arm' }, { I: MessageCircleOff, k: 'quiet' }, { I: Repeat, k: 'repeat' }, { I: CalendarDays, k: 'schedule' },
];

export default function Guide() {
  const t = useT();
  return (
    <div>
      <PageHeader title={t('guide.title')} subtitle={t('guide.subtitle')} />
      <div className="card p-5 bg-gradient-to-br from-accent/15 to-accent2/10">
        <p className="text-[15px] leading-snug">{t('guide.intro')}</p>
      </div>
      <SectionTitle>{t('guide.steps')}</SectionTitle>
      <div className="space-y-3">
        {STEPS.map(({ I, k }, i) => (
          <div key={k} className="card p-4 flex gap-3.5">
            <div className="h-10 w-10 shrink-0 rounded-2xl bg-accent/10 text-accent grid place-items-center"><I size={19} /></div>
            <div>
              <div className="font-semibold text-[15px]"><span className="text-muted tabular mr-1.5">{i + 1}.</span>{t(`guide.${k}.title`)}</div>
              <p className="text-[14px] text-ink/75 leading-snug mt-0.5">{t(`guide.${k}.text`)}</p>
            </div>
          </div>
        ))}
      </div>
      <a href="https://www.stridebp.org/bp-monitors" target="_blank" rel="noreferrer" className="card p-4 mt-4 flex items-center gap-3 text-[14px] font-semibold text-accent"><ExternalLink size={17} />{t('guide.validated')}</a>
      <SectionTitle>{t('guide.thresholds')}</SectionTitle>
      <div className="card p-4 text-[14px] leading-relaxed space-y-1.5">
        <p>{t('guide.th.home')}</p>
        <p>{t('guide.th.office')}</p>
        <p className="text-muted text-[12px]">{t('guide.th.source')}</p>
      </div>
      <SectionTitle>{t('guide.emergency')}</SectionTitle>
      <div className="rounded-3xl p-4 bg-red-500/10 border border-red-500/25 text-[14px] leading-snug">
        <p>{t('guide.emergencyText')}</p>
        <a href="tel:112" className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-red-600 text-white px-4 py-2.5 font-bold"><Phone size={16} />{t('safety.call112')}</a>
      </div>
    </div>
  );
}
