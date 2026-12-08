import { useT } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';

const SECTIONS = ['controller', 'data', 'purpose', 'legal', 'processors', 'ai', 'images', 'security', 'retention', 'rights', 'complaint'];

export default function Privacy() {
  const t = useT();
  return (
    <div className="pb-10">
      <PageHeader title={t('privacy.title')} subtitle="GDPR" />
      <div className="space-y-3">
        {SECTIONS.map((s) => (
          <div key={s} className="card p-4">
            <div className="font-semibold mb-1">{t(`privacy.${s}.title`)}</div>
            <p className="text-[14px] text-ink/75 leading-snug whitespace-pre-line">{t(`privacy.${s}.text`)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
