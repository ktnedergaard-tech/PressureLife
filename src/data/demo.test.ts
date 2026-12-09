import { test, expect } from 'vitest';
import { loadDemoData } from './demo';
test('demo readings unique', async () => {
  const rows: any[] = [];
  const store: any = new Proxy({}, { get: (_t, k) => k === 'insert' ? async (t: string, r: any[]) => { if (t === 'bp_readings') rows.push(...r); return r.map((x, i) => ({ ...x, id: String(i) })); } : async () => [] });
  await loadDemoData(store, 'da');
  const keys = rows.map((r) => r.source + r.measured_at);
  expect(rows.length).toBeGreaterThan(100);
  expect(new Set(keys).size).toBe(keys.length);
});
