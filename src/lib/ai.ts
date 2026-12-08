// Klient til server-side AI (Supabase Edge Functions). API-nøgler findes KUN på serveren.
import { supabase } from './supabase';

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('backend_not_configured');
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw error;
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

const tz = () => -new Date().getTimezoneOffset();

export interface OcrResult { systolic: number | null; diastolic: number | null; pulse: number | null; display_datetime: import('@shared/displayDate').DisplayDateTime | null; brand: string | null; confidence: number; notes: string }
export const readBPImage = (image: string) => invoke<OcrResult>('bp-ocr', { image });

export interface MealResult { title: string; items: import('@shared/types').MealItem[]; scale_reference: string; confidence: number; bp_friendly_score: number; notes: string }
export const analyzeMeal = (image: string, lang: string, reference?: string, hint?: string) => invoke<MealResult>('meal-analyze', { image, lang, reference, hint });

export const askCoach = (message: string, lang: string) => invoke<{ reply: string; safety: string | null }>('ai-coach', { message, lang, tz: tz() });
export const requestDailyNote = (date: string, items: unknown[], lang: string) => invoke<import('@shared/types').DailyPlan>('daily-plan', { date, items, lang, tz: tz() });
export const requestWeeklyReport = (weekStart: string, lang: string) => invoke<import('@shared/types').WeeklyReport>('weekly-report', { weekStart, lang });

export interface ProviderStatus { id: string; availability: 'oauth' | 'native_required' | 'partner_required' | 'unavailable'; dataTypes: string[]; note: string | null; configured: boolean }
export const integrationStatus = () => invoke<ProviderStatus[]>('integrations-oauth', { action: 'status' });
export const startIntegration = (provider: string) => invoke<{ url: string }>('integrations-oauth', { action: 'start', provider, redirect_to: `${location.origin}${import.meta.env.BASE_URL}integrations` });
export const disconnectIntegration = (provider: string) => invoke<{ ok: boolean }>('integrations-oauth', { action: 'disconnect', provider });
export const syncIntegration = (provider: string) => invoke<{ ok: boolean; metrics: number; readings: number }>('integrations-sync', { provider });
