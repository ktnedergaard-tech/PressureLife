import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Lock, Sparkles, HardDrive } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LogoMark } from '@/components/Logo';
import { useAuth } from '@/auth/AuthProvider';
import { useT } from '@/lib/i18n';
import { BACKEND_CONFIGURED } from '@/lib/config';
import { Spinner } from '@/components/ui';
import { Mail } from 'lucide-react';

// iOS-hjemmeskærms-app: Google-redirect gemmer login i Safari i stedet for appen → foreslå e-mail-kode.
const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export default function Login() {
  const t = useT();
  const { signInWithGoogle, sendEmailCode, verifyEmailCode, useLocalMode } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(false); } };

  return (
    <div className="min-h-full relative overflow-hidden flex flex-col safe-top safe-bottom">
      <div className="absolute -top-40 -left-32 h-96 w-96 rounded-full bg-accent/30 blur-[100px]" />
      <div className="absolute top-40 -right-40 h-96 w-96 rounded-full bg-accent2/25 blur-[110px]" />
      <div className="relative mx-auto max-w-md w-full flex-1 flex flex-col px-6 pt-20 pb-8">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
          <LogoMark size={76} />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-8 text-[40px] leading-[1.05] font-bold tracking-tight">
          PressureLife<span className="gradient-text"> AI</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-3 text-[17px] text-muted leading-snug">{t('login.tagline')}</motion.p>

        <div className="mt-10 space-y-4">
          {[{ I: Sparkles, k: 'login.f1' }, { I: ShieldCheck, k: 'login.f2' }, { I: Lock, k: 'login.f3' }].map(({ I, k }, i) => (
            <motion.div key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08 }} className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-card border border-line/[0.06] grid place-items-center text-accent"><I size={19} /></div>
              <div className="text-[15px]">{t(k)}</div>
            </motion.div>
          ))}
        </div>

        <div className="mt-auto pt-10 space-y-3">
          <button disabled={!BACKEND_CONFIGURED || busy} onClick={() => run(signInWithGoogle)}
            className="btn w-full bg-ink text-bg h-14 text-[16px]">
            {busy ? <Spinner /> : <GoogleIcon />} {t('login.google')}
          </button>
          {BACKEND_CONFIGURED && (
            <div className="rounded-2xl bg-card border border-line/[0.06] p-3 space-y-2">
              {standalone && <p className="text-[12px] text-muted leading-snug">{t('login.emailHint')}</p>}
              {!sent ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await sendEmailCode(email.trim()); setSent(true); }); }}>
                  <input type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('login.emailPh')} className="input flex-1 min-w-0 h-12" />
                  <button disabled={busy || !email.includes('@')} className="btn-secondary h-12 px-4"><Mail size={18} /> {t('login.emailSend')}</button>
                </form>
              ) : (
                <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => verifyEmailCode(email.trim(), code.trim())); }}>
                  <p className="text-[13px] text-muted">{t('login.codeSent')} <b>{email}</b></p>
                  <div className="flex gap-2">
                    <input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456" className="input flex-1 min-w-0 h-12 tracking-[0.3em] text-center" />
                    <button disabled={busy || code.length < 6} className="btn bg-ink text-bg h-12 px-5">{busy ? <Spinner /> : t('login.codeVerify')}</button>
                  </div>
                  <button type="button" className="text-[12px] text-muted underline" onClick={() => { setSent(false); setCode(''); }}>{t('login.codeBack')}</button>
                </form>
              )}
            </div>
          )}
          {!BACKEND_CONFIGURED && <p className="text-[12px] text-muted text-center">{t('login.noBackend')}</p>}
          {err && <p className="text-[13px] text-red-500 text-center">{err}</p>}
          <button onClick={useLocalMode} className="btn-secondary w-full h-14"><HardDrive size={18} /> {t('login.local')}</button>
          <p className="text-[12px] text-muted text-center leading-snug px-4">{t('login.legal')} <Link to="/privacy" className="underline">{t('login.privacy')}</Link></p>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
  );
}
