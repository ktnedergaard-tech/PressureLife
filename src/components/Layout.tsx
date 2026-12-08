import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { Home, LineChart, Plus, Sparkles, LayoutGrid, FlaskConical } from 'lucide-react';
import { motion } from 'framer-motion';
import { Logo } from './Logo';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useReadings } from '@/data/hooks';
import { cx } from './ui';
import { useEffect } from 'react';

export function Layout() {
  const t = useT();
  const { status, user } = useAuth();
  const { data: readings } = useReadings();
  const hasDemo = readings?.some((r) => r.is_demo);
  const loc = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 glass safe-top border-b border-line/[0.05]">
        <div className="mx-auto max-w-lg flex items-center justify-between px-5 h-14">
          <Link to="/" aria-label={t('nav.home')}><Logo /></Link>
          <div className="flex items-center gap-2">
            {status === 'local' && <span className="chip !py-1 !text-[11px]">{t('mode.local')}</span>}
            <Link to="/settings" className="h-8 w-8 rounded-full overflow-hidden bg-elev grid place-items-center text-[13px] font-bold text-muted">
              {user?.avatar ? <img src={user.avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : (user?.name?.[0] ?? 'P')}
            </Link>
          </div>
        </div>
        {hasDemo && (
          <Link to="/settings#demo" className="block bg-gradient-to-r from-amber-500/90 to-orange-500/90 text-white text-[12px] font-semibold text-center py-1.5">
            <FlaskConical size={12} className="inline -mt-0.5 mr-1" />{t('demo.banner')}
          </Link>
        )}
      </header>
      <main className="mx-auto max-w-lg px-4 pb-36 pt-3">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}

function BottomNav() {
  const t = useT();
  const items = [
    { to: '/', icon: Home, label: t('nav.home') },
    { to: '/history', icon: LineChart, label: t('nav.history') },
    { to: '/measure', icon: Plus, label: t('nav.measure'), center: true },
    { to: '/coach', icon: Sparkles, label: t('nav.coach') },
    { to: '/more', icon: LayoutGrid, label: t('nav.more') },
  ];
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 glass border-t border-line/[0.06] safe-bottom">
      <div className="mx-auto max-w-lg grid grid-cols-5 h-[62px] px-2">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.to === '/'} className="relative flex flex-col items-center justify-center gap-0.5">
            {({ isActive }) => it.center ? (
              <motion.div whileTap={{ scale: 0.9 }} className="-mt-6 h-14 w-14 rounded-[20px] grid place-items-center text-white bg-gradient-to-br from-accent to-accent2 shadow-[0_10px_30px_-8px_rgb(var(--accent)/0.7)]">
                <it.icon size={26} strokeWidth={2.5} />
              </motion.div>
            ) : (
              <>
                <it.icon size={23} strokeWidth={isActive ? 2.4 : 1.8} className={cx('transition-colors', isActive ? 'text-accent' : 'text-muted')} />
                <span className={cx('text-[10px] font-semibold transition-colors', isActive ? 'text-accent' : 'text-muted')}>{it.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
