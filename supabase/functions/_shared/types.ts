// Delte datatyper – bruges af både frontend (React) og Supabase Edge Functions (Deno).

export type Sex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type DayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';
export type Source =
  | 'manual' | 'camera' | 'upload' | 'demo'
  | 'apple_health' | 'apple_watch' | 'omron' | 'withings' | 'garmin' | 'hume' | 'whoop' | 'oura';

export interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  birth_year: number | null;
  sex: Sex | null;
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  baseline_sys: number | null;
  baseline_dia: number | null;
  resting_hr: number | null;
  activity_level: ActivityLevel | null;
  sleep_hours: number | null;
  sleep_quality: number | null; // 1-5
  alcohol_units_week: number | null;
  health_goals: string[];
  target_sys: number | null;
  target_dia: number | null;
  doctor_target: boolean;
  limitations: string | null;
  doctor_name?: string | null;
  step_goal: number | null;
  reminder_times: string[]; // "07:30"
  onboarded_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BPReading {
  id: string;
  user_id?: string;
  measured_at: string; // ISO
  systolic: number;
  diastolic: number;
  pulse: number | null;
  period: DayPeriod;
  session_id: string | null;
  stress: number | null; // 1-5
  symptoms: string[];
  note: string | null;
  source: Source;
  ocr_confidence: number | null;
  is_demo: boolean;
  created_at?: string;
}

export type MetricType =
  | 'sleep_hours' | 'sleep_quality' | 'steps' | 'exercise_min' | 'weight_kg'
  | 'resting_hr' | 'hrv_ms' | 'alcohol_units' | 'stress' | 'salt_level' | 'active_kcal';

export interface HealthMetric {
  id: string;
  user_id?: string;
  date: string; // YYYY-MM-DD
  type: MetricType;
  value: number;
  source: Source;
  is_demo: boolean;
  created_at?: string;
}

export interface Medication {
  id: string;
  user_id?: string;
  name: string;
  dose: string;
  times: string[]; // "08:00"
  active: boolean;
  reminders: boolean;
  start_date: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at?: string;
}

export interface MedicationLog {
  id: string;
  user_id?: string;
  medication_id: string;
  scheduled_for: string; // ISO
  status: 'taken' | 'skipped';
  logged_at: string;
  is_demo: boolean;
}

export interface SideEffect {
  id: string;
  user_id?: string;
  medication_id: string | null;
  occurred_at: string;
  description: string;
  severity: 1 | 2 | 3;
  is_demo: boolean;
}

export interface MealItem {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
  sodium_mg?: number;
  potassium_mg?: number;
}

export interface Meal {
  id: string;
  user_id?: string;
  eaten_at: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  items: MealItem[];
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sodium_mg: number | null;
  bp_friendly_score: number | null; // 1-10
  ai_notes: string | null;
  scale_reference: string | null;
  confidence: number | null;
  is_demo: boolean;
}

export type GoalKind = 'bp' | 'weight' | 'sleep' | 'exercise' | 'stress' | 'diet' | 'steps';

export interface Goal {
  id: string;
  user_id?: string;
  kind: GoalKind;
  title: string;
  start_value: number | null;
  target_value: number | null;
  unit: string | null;
  deadline: string | null;
  status: 'active' | 'done' | 'archived';
  is_demo: boolean;
  created_at?: string;
}

export interface ChatMessage {
  id: string;
  user_id?: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface PlanItem {
  id: string;
  category: 'steps' | 'exercise' | 'diet' | 'salt' | 'breathing' | 'stress' | 'sleep' | 'measure' | 'weight' | 'medication';
  key: string; // i18n-nøgle
  params?: Record<string, string | number>;
  done?: boolean;
  time?: string;
}

export interface DailyPlan {
  id: string;
  user_id?: string;
  date: string;
  items: PlanItem[];
  ai_note: string | null;
  generated_by: 'rules' | 'ai';
}

export interface WeeklyReport {
  id: string;
  user_id?: string;
  week_start: string;
  data: unknown;
  ai_summary: string | null;
  created_at?: string;
}

export interface IntegrationConnection {
  id: string;
  user_id?: string;
  provider: Source;
  status: 'connected' | 'error' | 'revoked';
  connected_at: string;
  last_sync_at: string | null;
  last_error: string | null;
}

export interface Consent {
  id: string;
  user_id?: string;
  kind: 'health_data' | 'ai_processing' | 'integrations' | 'notifications';
  granted: boolean;
  version: string;
  updated_at: string;
}
