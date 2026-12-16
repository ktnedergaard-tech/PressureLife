import { expect, test } from 'vitest';
import { estimateBpm, fingerCovers, type Sample } from './ppg';

function synth(bpm: number, secs = 20, noise = 0.2, fps = 29.7): Sample[] {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const out: Sample[] = [];
  for (let t = 0; t < secs * 1000; t += 1000 / fps + rnd() * 6) {
    const p = (2 * Math.PI * bpm * t) / 60000;
    // pulsform med overtone + langsom drift (vejrtrækning) + støj
    out.push({ t, v: 150 + Math.sin(p) + 0.5 * Math.sin(2 * p + 1) + 3 * Math.sin((2 * Math.PI * t) / 5000) + noise * rnd() });
  }
  return out;
}

test.each([52, 72, 95, 130])('finder %i slag/min', (bpm) => {
  const r = estimateBpm(synth(bpm))!;
  expect(Math.abs(r.bpm - bpm)).toBeLessThanOrEqual(2);
  expect(r.quality).toBeGreaterThan(0.6);
});

test('ren støj giver lav kvalitet', () => {
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const s: Sample[] = Array.from({ length: 600 }, (_, i) => ({ t: i * 33.3, v: 150 + rnd() }));
  const r = estimateBpm(s);
  expect(r == null || r.quality < 0.5).toBe(true);
});

test('for kort måling giver null', () => {
  expect(estimateBpm(synth(70, 3))).toBeNull();
});

test('fingerCovers', () => {
  expect(fingerCovers(180, 40, 30)).toBe(true);
  expect(fingerCovers(120, 110, 100)).toBe(false);
});
