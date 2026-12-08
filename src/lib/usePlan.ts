import { useEffect, useMemo, useRef } from 'react';
import { generateDailyPlan } from '@shared/plan';
import { dateKey } from '@shared/dates';
import type { PlanItem } from '@shared/types';
import { useConsents, useMeds, useMetrics, useMutate, usePlans, useProfile, useReadings } from '@/data/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { useI18n } from './i18n';
import { requestDailyNote } from './ai';
import { useQueryClient } from '@tanstack/react-query';

export function useTodayPlan() {
  const today = dateKey(new Date());
  const { profile } = useProfile();
  const { data: readings = [] } = useReadings();
  const { data: metrics = [] } = useMetrics();
  const { data: meds = [] } = useMeds();
  const { data: plans = [], isFetched } = usePlans();
  const { data: consents = [] } = useConsents();
  const { status } = useAuth();
  const { lang } = useI18n();
  const qc = useQueryClient();
  const m = useMutate('daily_plans');
  const stored = plans.find((p) => p.date === today) ?? null;

  const generated = useMemo(() => generateDailyPlan(profile, readings, metrics, meds), [profile, readings, metrics, meds]);
  const items: PlanItem[] = useMemo(() => {
    const done = new Set((stored?.items ?? []).filter((i) => i.done).map((i) => i.id));
    return generated.map((i) => ({ ...i, done: done.has(i.id) }));
  }, [generated, stored]);

  const requested = useRef(false);
  const aiOk = consents.some((c) => c.kind === 'ai_processing' && c.granted);
  useEffect(() => {
    if (status !== 'cloud' || !aiOk || !isFetched || requested.current || stored?.ai_note || !profile) return;
    requested.current = true;
    requestDailyNote(today, generated, lang).then(() => qc.invalidateQueries({ predicate: (q) => q.queryKey[2] === 'daily_plans' })).catch(() => {});
  }, [status, aiOk, isFetched, stored, profile, today, generated, lang, qc]);

  const toggle = (id: string) => {
    const next = items.map((i) => (i.id === id ? { ...i, done: !i.done } : i));
    m.upsert.mutate({ rows: [{ date: today, items: next, ai_note: stored?.ai_note ?? null, generated_by: stored?.generated_by ?? 'rules' }], onConflict: 'user_id,date' });
  };
  return { items, aiNote: stored?.ai_note ?? null, toggle };
}
