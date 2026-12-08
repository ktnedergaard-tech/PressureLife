import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import type { Table } from './store';
import type { BPReading, HealthMetric, Medication, MedicationLog, Profile, Goal, Meal, SideEffect, DailyPlan, WeeklyReport, ChatMessage, Consent, IntegrationConnection } from '@shared/types';

export function useStore() {
  const { store } = useAuth();
  if (!store) throw new Error('No store');
  return store;
}

export function useList<T>(table: Table) {
  const { store, user } = useAuth();
  return useQuery({
    queryKey: [store?.mode, user?.id, table],
    queryFn: () => store!.list<T>(table),
    enabled: !!store,
    staleTime: 30_000,
  });
}

export function useMutate(table: Table) {
  const store = useStore();
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ predicate: (q) => q.queryKey[2] === table || (table === 'medications' && q.queryKey[2] === 'medication_logs') });
  return {
    insert: useMutation({ mutationFn: (rows: Record<string, any>[]) => store.insert(table, rows), onSuccess: inv }),
    upsert: useMutation({ mutationFn: ({ rows, onConflict }: { rows: Record<string, any>[]; onConflict: string }) => store.upsert(table, rows, onConflict), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Record<string, any> }) => store.update(table, id, patch), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => store.remove(table, id), onSuccess: inv }),
  };
}

export const useReadings = () => useList<BPReading>('bp_readings');
export const useMetrics = () => useList<HealthMetric>('health_metrics');
export const useMeds = () => useList<Medication>('medications');
export const useMedLogs = () => useList<MedicationLog>('medication_logs');
export const useSideEffects = () => useList<SideEffect>('side_effects');
export const useGoals = () => useList<Goal>('goals');
export const useMeals = () => useList<Meal>('meals');
export const usePlans = () => useList<DailyPlan>('daily_plans');
export const useReports = () => useList<WeeklyReport>('weekly_reports');
export const useChat = () => useList<ChatMessage>('chat_messages');
export const useConsents = () => useList<Consent>('consents');
export const useConnections = () => useList<IntegrationConnection>('integration_connections');

export function useProfile() {
  const q = useList<Profile>('profiles');
  return { ...q, profile: q.data?.[0] ?? null };
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}
