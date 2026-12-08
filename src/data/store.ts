// Datalag med to implementeringer:
//  - CloudStore: Supabase (Postgres + RLS) – bruges når brugeren er logget ind med Google.
//  - LocalStore: localStorage på enheden – bruges i lokal tilstand uden konto.
import type { SupabaseClient } from '@supabase/supabase-js';
import { uid } from '@/lib/format';

export type Table =
  | 'profiles' | 'bp_readings' | 'health_metrics' | 'medications' | 'medication_logs' | 'side_effects'
  | 'meals' | 'goals' | 'chat_messages' | 'daily_plans' | 'weekly_reports' | 'consents' | 'integration_connections';

export const ALL_TABLES: Table[] = ['profiles', 'bp_readings', 'health_metrics', 'medications', 'medication_logs', 'side_effects',
  'meals', 'goals', 'chat_messages', 'daily_plans', 'weekly_reports', 'consents', 'integration_connections'];

const DEMO_TABLES: Table[] = ['bp_readings', 'health_metrics', 'medications', 'medication_logs', 'side_effects', 'meals', 'goals'];

const ORDER: Partial<Record<Table, string>> = {
  bp_readings: 'measured_at', health_metrics: 'date', medication_logs: 'scheduled_for', side_effects: 'occurred_at',
  meals: 'eaten_at', chat_messages: 'created_at', daily_plans: 'date', weekly_reports: 'week_start', goals: 'created_at', medications: 'created_at',
};

type Row = Record<string, any>;

export interface DataStore {
  mode: 'cloud' | 'local';
  list<T>(table: Table): Promise<T[]>;
  insert<T>(table: Table, rows: Row[]): Promise<T[]>;
  upsert<T>(table: Table, rows: Row[], onConflict: string): Promise<T[]>;
  update<T>(table: Table, id: string, patch: Row): Promise<T>;
  remove(table: Table, id: string): Promise<void>;
  removeDemo(): Promise<void>;
  exportAll(): Promise<Record<string, unknown[]>>;
  removeAllData(): Promise<void>;
}

export class CloudStore implements DataStore {
  mode = 'cloud' as const;
  constructor(private sb: SupabaseClient, private userId: string) {}
  async list<T>(table: Table) {
    const o = ORDER[table];
    let q = this.sb.from(table).select('*').limit(10000);
    if (o) q = q.order(o, { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(numify) as T[];
  }
  async insert<T>(table: Table, rows: Row[]) {
    const { data, error } = await this.sb.from(table).insert(rows.map((r) => ({ ...r, user_id: this.userId }))).select();
    if (error) throw error;
    return (data ?? []).map(numify) as T[];
  }
  async upsert<T>(table: Table, rows: Row[], onConflict: string) {
    const { data, error } = await this.sb.from(table).upsert(rows.map((r) => ({ ...r, user_id: this.userId })), { onConflict }).select();
    if (error) throw error;
    return (data ?? []).map(numify) as T[];
  }
  async update<T>(table: Table, id: string, patch: Row) {
    const { data, error } = await this.sb.from(table).update(patch).eq('id', id).select().single();
    if (error) throw error;
    return numify(data) as T;
  }
  async remove(table: Table, id: string) {
    const { error } = await this.sb.from(table).delete().eq('id', id);
    if (error) throw error;
  }
  async removeDemo() {
    for (const t of [...DEMO_TABLES].reverse()) {
      const { error } = await this.sb.from(t).delete().eq('is_demo', true);
      if (error) throw error;
    }
  }
  async exportAll() {
    const out: Record<string, unknown[]> = {};
    for (const t of ALL_TABLES) out[t] = await this.list(t);
    return out;
  }
  async removeAllData() {
    const { error } = await this.sb.rpc('delete_my_account');
    if (error) throw error;
  }
}

// Numeric-kolonner returneres som strings fra Postgres – konverter.
const NUMERIC = ['height_cm', 'weight_kg', 'target_weight_kg', 'sleep_hours', 'alcohol_units_week', 'value', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'sodium_mg', 'confidence', 'ocr_confidence', 'start_value', 'target_value'];
function numify(r: Row): Row {
  if (!r) return r;
  for (const k of NUMERIC) if (typeof r[k] === 'string') r[k] = Number(r[k]);
  return r;
}

export class LocalStore implements DataStore {
  mode = 'local' as const;
  private key = (t: Table) => `pl.local.${t}`;
  private read(t: Table): Row[] {
    try { return JSON.parse(localStorage.getItem(this.key(t)) || '[]'); } catch { return []; }
  }
  private write(t: Table, rows: Row[]) { localStorage.setItem(this.key(t), JSON.stringify(rows)); }
  private sort(t: Table, rows: Row[]) {
    const o = ORDER[t];
    return o ? [...rows].sort((a, b) => String(a[o]).localeCompare(String(b[o]))) : rows;
  }
  async list<T>(table: Table) { return this.sort(table, this.read(table)) as T[]; }
  async insert<T>(table: Table, rows: Row[]) {
    const now = new Date().toISOString();
    const created = rows.map((r) => ({ id: uid(), created_at: now, ...r, user_id: 'local' }));
    this.write(table, [...this.read(table), ...created]);
    return created as T[];
  }
  async upsert<T>(table: Table, rows: Row[], onConflict: string) {
    const keys = onConflict.split(',').map((k) => k.trim()).filter((k) => k !== 'user_id');
    const all = this.read(table);
    const out: Row[] = [];
    for (const r of rows) {
      const i = all.findIndex((x) => keys.every((k) => x[k] === r[k]));
      if (i >= 0) { all[i] = { ...all[i], ...r }; out.push(all[i]); }
      else { const n = { id: uid(), created_at: new Date().toISOString(), ...r, user_id: 'local' }; all.push(n); out.push(n); }
    }
    this.write(table, all);
    return out as T[];
  }
  async update<T>(table: Table, id: string, patch: Row) {
    const all = this.read(table);
    const i = all.findIndex((x) => x.id === id);
    if (i < 0) throw new Error('not_found');
    all[i] = { ...all[i], ...patch, updated_at: new Date().toISOString() };
    this.write(table, all);
    return all[i] as T;
  }
  async remove(table: Table, id: string) {
    this.write(table, this.read(table).filter((x) => x.id !== id));
    if (table === 'medications') {
      this.write('medication_logs', this.read('medication_logs').filter((x) => x.medication_id !== id));
    }
  }
  async removeDemo() { for (const t of DEMO_TABLES) this.write(t, this.read(t).filter((x) => !x.is_demo)); }
  async exportAll() {
    const out: Record<string, unknown[]> = {};
    for (const t of ALL_TABLES) out[t] = this.read(t);
    return out;
  }
  async removeAllData() {
    for (const t of ALL_TABLES) localStorage.removeItem(this.key(t));
  }
}
