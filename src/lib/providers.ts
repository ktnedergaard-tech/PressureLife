// Statisk oversigt (spejler supabase/functions/_shared/providers.ts) – bruges når serveren ikke kan spørges.
import type { ProviderStatus } from './ai';
export const PROVIDER_LIST: ProviderStatus[] = [
  { id: 'apple_health', availability: 'native_required', dataTypes: ['bp', 'pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'weight', 'activity'], note: null, configured: false },
  { id: 'apple_watch', availability: 'native_required', dataTypes: ['pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'activity'], note: null, configured: false },
  { id: 'omron', availability: 'partner_required', dataTypes: ['bp', 'pulse', 'weight'], note: null, configured: false },
  { id: 'withings', availability: 'oauth', dataTypes: ['bp', 'pulse', 'weight', 'steps', 'sleep'], note: null, configured: false },
  { id: 'garmin', availability: 'partner_required', dataTypes: ['pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'weight', 'bp'], note: null, configured: false },
  { id: 'hume', availability: 'unavailable', dataTypes: ['weight'], note: null, configured: false },
  { id: 'whoop', availability: 'oauth', dataTypes: ['resting_hr', 'hrv', 'sleep', 'exercise', 'weight'], note: null, configured: false },
  { id: 'oura', availability: 'oauth', dataTypes: ['resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'activity'], note: null, configured: false },
];
export const PROVIDER_ORDER = PROVIDER_LIST.map((p) => p.id);
export const PROVIDER_META: Record<string, { name: string; color: string; letter: string }> = {
  apple_health: { name: 'Apple Health', color: '#FF2D55', letter: '♥' },
  apple_watch: { name: 'Apple Watch', color: '#1C1C1E', letter: '⌚' },
  omron: { name: 'OMRON', color: '#005EB8', letter: 'O' },
  withings: { name: 'Withings', color: '#00B2A9', letter: 'W' },
  garmin: { name: 'Garmin', color: '#007CC3', letter: 'G' },
  hume: { name: 'Hume Health', color: '#111827', letter: 'H' },
  whoop: { name: 'WHOOP', color: '#000000', letter: 'W' },
  oura: { name: 'Oura Ring', color: '#2F3A4A', letter: 'O' },
};
