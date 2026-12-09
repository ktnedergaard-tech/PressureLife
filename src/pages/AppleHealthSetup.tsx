// Opsætning af Apple Health-import via iOS Genveje (virker uden native app).
import { useState } from 'react';
import { Copy, Check, KeyRound } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { SUPABASE_URL } from '@/lib/config';
import { Button, Sheet, Spinner } from '@/components/ui';

export const HEALTH_IMPORT_URL = `${SUPABASE_URL}/functions/v1/health-import`;

function CopyRow({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="mb-3">
      <div className="text-[12px] font-semibold text-muted mb-1 px-1">{label}</div>
      <div className="flex gap-2">
        <code className="flex-1 min-w-0 rounded-xl bg-elev px-3 py-2.5 text-[12px] break-all select-all">{value}</code>
        <button className="h-10 w-10 shrink-0 rounded-xl bg-accent/10 text-accent grid place-items-center"
          onClick={async () => { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>
          {ok ? <Check size={16} /> : <Copy size={16} />}
        </button>
      </div>
    </div>
  );
}

export default function AppleHealthSetup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function create() {
    if (!supabase) return;
    if (token === null && !confirm(t('ah.confirmNew'))) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('create_health_import_token');
    setBusy(false);
    if (error) setErr(error.message); else setToken(data as string);
  }

  const steps = [1, 2, 3, 4, 5, 6] as const;
  return (
    <Sheet open={open} onClose={() => { setToken(null); onClose(); }} title={t('ah.title')}>
      <p className="text-[14px] leading-snug mb-4">{t('ah.intro')}</p>
      {!token ? (
        <Button className="w-full mb-4" disabled={busy} onClick={create}>{busy ? <Spinner /> : <><KeyRound size={16} />{t('ah.create')}</>}</Button>
      ) : (
        <div className="rounded-2xl bg-accent/5 p-3 mb-4">
          <CopyRow label={t('ah.url')} value={HEALTH_IMPORT_URL} />
          <CopyRow label={t('ah.header')} value={`Bearer ${token}`} />
          <p className="text-[12px] text-orange-500 leading-snug">{t('ah.once')}</p>
        </div>
      )}
      {err && <p className="text-[13px] text-red-500 mb-3">{err}</p>}
      <ol className="space-y-3 text-[14px] leading-snug list-decimal pl-5">
        {steps.map((n) => <li key={n}>{t(`ah.step${n}`)}</li>)}
      </ol>
      <div className="rounded-2xl bg-elev/60 p-3 mt-4 text-[12px] leading-snug text-muted">{t('ah.extra')}</div>
    </Sheet>
  );
}
