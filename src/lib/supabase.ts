import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { BACKEND_CONFIGURED, SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

export const supabase: SupabaseClient | null = BACKEND_CONFIGURED
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } })
  : null;
