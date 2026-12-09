import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useConsents, useProfile } from '@/data/hooks';
import { Layout } from '@/components/Layout';
import { LogoMark } from '@/components/Logo';
import Login from '@/pages/Login';
import Onboarding from '@/pages/Onboarding';
import Dashboard from '@/pages/Dashboard';
import Measure from '@/pages/Measure';
import History from '@/pages/History';
import Coach from '@/pages/Coach';
import More from '@/pages/More';
import { useReminderScheduler } from '@/lib/notifications';
import { useAutoSync } from '@/lib/autoSync';

const Nutrition = lazy(() => import('@/pages/Nutrition'));
const Report = lazy(() => import('@/pages/Report'));
const Medications = lazy(() => import('@/pages/Medications'));
const Goals = lazy(() => import('@/pages/Goals'));
const Integrations = lazy(() => import('@/pages/Integrations'));
const Settings = lazy(() => import('@/pages/Settings'));
const Guide = lazy(() => import('@/pages/Guide'));
const CheckIn = lazy(() => import('@/pages/CheckIn'));
const Plan = lazy(() => import('@/pages/Plan'));
const Privacy = lazy(() => import('@/pages/Privacy'));

function Splash() {
  return <div className="h-full grid place-items-center"><div className="animate-pulse"><LogoMark size={64} /></div></div>;
}

function Authed() {
  const { profile, isLoading } = useProfile();
  const { data: consents, isLoading: cl } = useConsents();
  useReminderScheduler();
  useAutoSync();
  if (isLoading || cl) return <Splash />;
  const consented = consents?.some((c) => c.kind === 'health_data' && c.granted);
  if (!profile?.onboarded_at || !consented) return <Onboarding />;
  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="measure" element={<Measure />} />
          <Route path="history" element={<History />} />
          <Route path="coach" element={<Coach />} />
          <Route path="more" element={<More />} />
          <Route path="nutrition" element={<Nutrition />} />
          <Route path="report" element={<Report />} />
          <Route path="medications" element={<Medications />} />
          <Route path="goals" element={<Goals />} />
          <Route path="integrations" element={<Integrations />} />
          <Route path="settings" element={<Settings />} />
          <Route path="guide" element={<Guide />} />
          <Route path="checkin" element={<CheckIn />} />
          <Route path="plan" element={<Plan />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const { status } = useAuth();
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut') return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route path="privacy" element={<div className="mx-auto max-w-lg p-4"><Privacy /></div>} />
        <Route path="*" element={<Login />} />
      </Routes>
    </Suspense>
  );
  return <Authed />;
}
