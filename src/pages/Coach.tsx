import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Sparkles, Trash2, Info } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthProvider';
import { useChat, useConsents, useMetrics, useReadings, useStore } from '@/data/hooks';
import { PageHeader, Segmented, cx } from '@/components/ui';
import { InsightCard } from '@/components/insights';
import { computeInsights } from '@shared/analysis';
import { askCoach } from '@/lib/ai';
import { localCoachReply } from '@/lib/localCoach';
import { Link } from 'react-router-dom';

const SUGGEST = ['coach.q.sleep', 'coach.q.exercise', 'coach.q.morning', 'coach.q.weight', 'coach.q.stress', 'coach.q.alcohol', 'coach.q.week'];

export default function Coach() {
  const { t, lang } = useI18n();
  const { status } = useAuth();
  const store = useStore();
  const qc = useQueryClient();
  const { data: msgs = [] } = useChat();
  const { data: readings = [] } = useReadings();
  const { data: metrics = [] } = useMetrics();
  const { data: consents = [] } = useConsents();
  const [tab, setTab] = useState<'chat' | 'insights'>('chat');
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const insights = useMemo(() => computeInsights(readings, metrics), [readings, metrics]);
  const aiOk = status === 'cloud' && consents.some((c) => c.kind === 'ai_processing' && c.granted);
  const refresh = () => qc.invalidateQueries({ predicate: (q) => q.queryKey[2] === 'chat_messages' });

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length, pending]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || pending) return;
    setInput(''); setPending(q); setErr(null);
    try {
      if (aiOk) {
        await askCoach(q, lang);
      } else {
        const reply = localCoachReply(q, insights, t);
        await store.insert('chat_messages', [{ role: 'user', content: q, created_at: new Date().toISOString() }]);
        await store.insert('chat_messages', [{ role: 'assistant', content: reply, created_at: new Date(Date.now() + 1).toISOString() }]);
      }
      await refresh();
    } catch (e) {
      setErr(t('coach.error'));
      setInput(q);
    } finally { setPending(null); }
  }

  async function clear() {
    if (!confirm(t('coach.clearConfirm'))) return;
    for (const m of msgs) await store.remove('chat_messages', m.id);
    refresh();
  }

  return (
    <div>
      <PageHeader title={t('coach.title')} subtitle={aiOk ? t('coach.subtitleAI') : t('coach.subtitleLocal')} action={tab === 'chat' && msgs.length > 0 ? <button onClick={clear} className="chip"><Trash2 size={14} /></button> : undefined} />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'chat', label: t('coach.chat') }, { value: 'insights', label: t('coach.insights') }]} />

      {tab === 'insights' ? (
        <div className="mt-4 space-y-3">
          <div className="card p-4 text-[13px] leading-snug flex gap-2.5"><Info size={16} className="text-accent shrink-0 mt-0.5" /><span>{t('coach.insightsIntro')}</span></div>
          {insights.map((i) => <InsightCard key={i.id} ins={i} />)}
        </div>
      ) : (
        <div className="mt-4">
          {!aiOk && (
            <div className="card p-4 mb-4 text-[13px] leading-snug flex gap-2.5">
              <Info size={16} className="text-orange-500 shrink-0 mt-0.5" />
              <span>{status === 'cloud' ? <>{t('coach.noConsent')} <Link className="underline" to="/settings">{t('nav.settings')}</Link></> : t('coach.localMode')}</span>
            </div>
          )}
          {msgs.length === 0 && !pending && (
            <div className="text-center py-6">
              <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-accent to-accent2 grid place-items-center text-white"><Sparkles size={28} /></div>
              <div className="font-bold text-[20px] mt-4">{t('coach.hello')}</div>
              <p className="text-muted text-[14px] mt-1 px-6">{t('coach.helloText')}</p>
            </div>
          )}
          <div className="space-y-3">
            {msgs.map((m) => <Bubble key={m.id} role={m.role} text={m.content} />)}
            {pending && <><Bubble role="user" text={pending} /><Typing /></>}
          </div>
          {err && <p className="text-red-500 text-[13px] mt-3">{err}</p>}
          <div ref={endRef} />
          <div className="flex gap-2 overflow-x-auto no-scrollbar mt-5 -mx-4 px-4">
            {SUGGEST.map((k) => <button key={k} onClick={() => send(t(k))} className="chip shrink-0">{t(k)}</button>)}
          </div>
          <p className="text-[11px] text-muted text-center mt-4 px-4">{t('coach.disclaimer')}</p>
        </div>
      )}

      {tab === 'chat' && (
        <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-30 px-4 pb-3">
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="mx-auto max-w-lg glass rounded-[26px] border border-line/[0.08] shadow-xl flex items-end gap-2 p-1.5 pl-4">
            <textarea rows={1} value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('coach.placeholder')}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
              className="flex-1 resize-none bg-transparent outline-none py-2.5 text-[16px] max-h-32" />
            <button disabled={!input.trim() || !!pending} className="h-10 w-10 shrink-0 rounded-full bg-accent text-white grid place-items-center disabled:opacity-30"><ArrowUp size={20} strokeWidth={2.5} /></button>
          </form>
        </div>
      )}
      {tab === 'chat' && <div className="h-20" />}
    </div>
  );
}

function Bubble({ role, text }: { role: 'user' | 'assistant'; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('flex', role === 'user' ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[86%] rounded-[22px] px-4 py-2.5 text-[15px] leading-snug whitespace-pre-wrap',
        role === 'user' ? 'bg-accent text-white rounded-br-md' : 'card !rounded-[22px] rounded-bl-md')}>{text}</div>
    </motion.div>
  );
}

function Typing() {
  return (
    <div className="flex"><div className="card !rounded-[22px] px-4 py-3.5 flex gap-1">
      {[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full bg-muted" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />)}
    </div></div>
  );
}
