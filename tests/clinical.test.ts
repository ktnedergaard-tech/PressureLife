import { describe, it, expect } from 'vitest';
import { classifyBP, assessSafety } from '../supabase/functions/_shared/bp';
import { welch, pearson, tTestP } from '../supabase/functions/_shared/stats';
import { computeInsights } from '../supabase/functions/_shared/analysis';
import type { BPReading, HealthMetric } from '../supabase/functions/_shared/types';

describe('ESH 2023-klassifikation', () => {
  it('klassificerer korrekt og bruger højeste kategori', () => {
    expect(classifyBP(115, 75)).toBe('optimal');
    expect(classifyBP(125, 82)).toBe('normal');
    expect(classifyBP(135, 70)).toBe('high_normal');
    expect(classifyBP(120, 95)).toBe('grade1');
    expect(classifyBP(165, 85)).toBe('grade2');
    expect(classifyBP(150, 112)).toBe('grade3');
    expect(classifyBP(85, 55)).toBe('low');
  });
});

describe('Sikkerhedsvurdering', () => {
  it('alarmsymptomer → 112 uanset blodtryk', () => expect(assessSafety(130, 80, 70, ['chest_pain']).level).toBe('emergency'));
  it('≥180/110 uden symptomer → urgent', () => expect(assessSafety(182, 100, 70).level).toBe('urgent'));
  it('grad 2 → kontakt læge', () => expect(assessSafety(165, 95, 70).level).toBe('contact_doctor'));
  it('normal → ok', () => expect(assessSafety(122, 78, 64).level).toBe('ok'));
  it('høj puls → kontakt læge', () => expect(assessSafety(125, 80, 130).level).toBe('contact_doctor'));
});

describe('Statistik', () => {
  it('t-test p-værdi', () => {
    expect(tTestP(2.228, 10)).toBeCloseTo(0.05, 2);
    expect(tTestP(0, 10)).toBeCloseTo(1, 5);
  });
  it('Welch finder klar forskel', () => {
    const w = welch([150, 152, 149, 151, 153, 150], [140, 141, 139, 142, 140, 138])!;
    expect(w.diff).toBeGreaterThan(9);
    expect(w.p).toBeLessThan(0.001);
  });
  it('Pearson', () => {
    const c = pearson([1, 2, 3, 4, 5, 6], [2, 4, 6, 8, 10, 12])!;
    expect(c.r).toBeCloseTo(1, 5);
    expect(c.slope).toBeCloseTo(2, 5);
  });
});

describe('Analysemotor', () => {
  it('markerer for lidt data som insufficient og fremstiller ikke mønstre uden data', () => {
    const ins = computeInsights([], []);
    expect(ins.every((i) => i.status === 'insufficient')).toBe(true);
  });
  it('finder morgen/aften-mønster', () => {
    const rs: BPReading[] = [];
    const now = new Date('2026-12-08T22:00:00');
    for (let i = 1; i <= 20; i++) {
      for (const [h, period, sys] of [[7, 'morning', 150], [21, 'evening', 138]] as const) {
        const d = new Date(now); d.setDate(d.getDate() - i); d.setHours(h);
        rs.push({ id: `${i}${h}`, measured_at: d.toISOString(), systolic: sys + (i % 3), diastolic: 90, pulse: 70, period, session_id: null, stress: null, symptoms: [], note: null, source: 'manual', ocr_confidence: null, is_demo: false });
      }
    }
    const me = computeInsights(rs, [] as HealthMetric[], { now }).find((i) => i.id === 'morning_evening')!;
    expect(me.status).toBe('pattern');
    expect(me.effect).toBeCloseTo(12, 0);
  });
});

import { resolveDisplayDate } from '../supabase/functions/_shared/displayDate';
describe('Display-dato (Beurer "16/2" + "4:51")', () => {
  it('vælger seneste ikke-fremtidige fortolkning', () => {
    const now = new Date(2027, 1, 16, 17, 10); // 16. feb kl. 17:10
    const r = resolveDisplayDate({ a: 16, b: 2, hour: 4, minute: 51 }, now)!;
    expect(r.date.getMonth()).toBe(1);
    expect(r.date.getDate()).toBe(16);
    expect(r.date.getHours()).toBe(16); // 4:51 på 12-timers display → 16:51
  });
  it('om morgenen bruges 04:51', () => {
    const r = resolveDisplayDate({ a: 16, b: 2, hour: 4, minute: 51 }, new Date(2027, 1, 16, 5, 0))!;
    expect(r.date.getHours()).toBe(4);
  });
  it('gammel måling giver høj alder', () => {
    const r = resolveDisplayDate({ a: 16, b: 2, hour: 4, minute: 51 }, new Date(2026, 11, 8, 22, 0))!;
    expect(r.ageHours).toBeGreaterThan(24 * 200);
  });
  it('uden tid → null', () => expect(resolveDisplayDate({ a: 1, b: 2, hour: null, minute: null })).toBeNull());
});
