import { Salad, Pill, Target, FileText, Link2, Settings, BookOpen, ClipboardCheck, ListChecks, Shield, LogOut } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { List, PageHeader, Row } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';

export default function More() {
  const t = useT();
  const { signOut, status } = useAuth();
  return (
    <div>
      <PageHeader title={t('nav.more')} />
      <List>
        <Row icon={<ListChecks size={18} />} title={t('nav.plan')} subtitle={t('more.plan')} to="/plan" />
        <Row icon={<ClipboardCheck size={18} />} title={t('nav.checkin')} subtitle={t('more.checkin')} to="/checkin" />
        <Row icon={<Salad size={18} />} title={t('nav.nutrition')} subtitle={t('more.nutrition')} to="/nutrition" />
        <Row icon={<Pill size={18} />} title={t('nav.medications')} subtitle={t('more.medications')} to="/medications" />
        <Row icon={<Target size={18} />} title={t('nav.goals')} subtitle={t('more.goals')} to="/goals" />
        <Row icon={<FileText size={18} />} title={t('nav.report')} subtitle={t('more.report')} to="/report" />
      </List>
      <List className="mt-4">
        <Row icon={<Link2 size={18} />} title={t('nav.integrations')} subtitle={t('more.integrations')} to="/integrations" />
        <Row icon={<BookOpen size={18} />} title={t('nav.guide')} subtitle={t('more.guide')} to="/guide" />
        <Row icon={<Settings size={18} />} title={t('nav.settings')} subtitle={t('more.settings')} to="/settings" />
        <Row icon={<Shield size={18} />} title={t('nav.privacy')} to="/privacy" />
      </List>
      <List className="mt-4">
        <Row icon={<LogOut size={18} />} danger title={status === 'local' ? t('settings.leaveLocal') : t('settings.signOut')} onClick={signOut} />
      </List>
    </div>
  );
}
