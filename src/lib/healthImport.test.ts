import { test, expect } from 'vitest';
import { parseNum, toMetrics, localDate } from '@shared/healthImport';

test('parseNum håndterer dansk formatering fra Genveje', () => {
  expect(parseNum('7.523', true)).toBe(7523);
  expect(parseNum('7,5')).toBe(7.5);
  expect(parseNum('1.234,5')).toBe(1234.5);
  expect(parseNum('83,4 kg')).toBe(83.4);
  expect(parseNum('12.345 skridt', true)).toBe(12345);
  expect(parseNum(6123)).toBe(6123);
  expect(parseNum(['1.000', '2.500'], true)).toBe(3500);
  expect(parseNum('')).toBeNull();
  expect(parseNum('abc')).toBeNull();
});

test('toMetrics filtrerer ugyldige værdier og bruger dags dato', () => {
  const now = new Date('2026-12-09T22:30:00Z'); // 23:30 i København
  const r = toMetrics({ steps: '9.864', sleep_minutes: '432', weight_kg: '83,4', resting_hr: '999', hrv_ms: '' }, now);
  expect(r.date).toBe('2026-12-09');
  expect(r.metrics).toEqual([
    { date: '2026-12-09', type: 'steps', value: 9864 },
    { date: '2026-12-09', type: 'sleep_hours', value: 7.2 },
    { date: '2026-12-09', type: 'weight_kg', value: 83.4 },
  ]);
  expect(localDate(new Date('2026-12-09T23:30:00Z'))).toBe('2026-12-10');
});

test('aliaser, mellemrum og objekter', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  expect(toMetrics({ ' Steps ': { value: 8432 } }, now).metrics).toEqual([{ date: '2026-12-09', type: 'steps', value: 8432 }]);
  expect(toMetrics({ Skridt: '8.432' }, now).metrics[0].value).toBe(8432);
});

test('søvn i timer, minutter eller sekunder', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  expect(toMetrics({ sleep: 7.5 }, now).metrics[0].value).toBe(7.5);
  expect(toMetrics({ 'Søvn': 450 }, now).metrics[0].value).toBe(7.5);
  expect(toMetrics({ sleep: 27000 }, now).metrics[0].value).toBe(7.5);
});

test('0 skridt gemmes ikke (låst iPhone giver 0)', () => {
  expect(toMetrics({ steps: 0 }, new Date('2026-12-09T12:00:00Z')).metrics).toEqual([]);
});
