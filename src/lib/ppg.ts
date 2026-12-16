// Puls fra kameraet (PPG): fingeren dækker kameraet, og den røde farve svinger let med hvert hjerteslag.
// Ren signalbehandling – testes i vitest. Vejledende, ikke medicinsk udstyr. Måler IKKE blodtryk.

export type Sample = { t: number; v: number }; // t i ms, v = gennemsnitlig rød-værdi

/** Lineær omsampling til fast frekvens (kameraets billeder kommer ujævnt). */
export function resample(s: Sample[], hz = 30): number[] {
  if (s.length < 2) return [];
  const out: number[] = [];
  const step = 1000 / hz;
  let j = 0;
  for (let t = s[0].t; t <= s[s.length - 1].t; t += step) {
    while (j < s.length - 2 && s[j + 1].t < t) j++;
    const a = s[j], b = s[j + 1];
    const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    out.push(a.v + (b.v - a.v) * Math.min(1, Math.max(0, f)));
  }
  return out;
}

/** Fjerner langsom drift (vejrtrækning, lysændring) med et glidende gennemsnit. */
export function detrend(x: number[], win: number): number[] {
  const h = Math.floor(win / 2);
  const pre = [0];
  for (const v of x) pre.push(pre[pre.length - 1] + v);
  return x.map((v, i) => {
    const a = Math.max(0, i - h), b = Math.min(x.length, i + h + 1);
    return v - (pre[b] - pre[a]) / (b - a);
  });
}

function smooth(x: number[], w = 3): number[] {
  return detrend(x, w).map((d, i) => x[i] - d);
}

/** Puls (slag/min) via autokorrelation. quality 0–1: hvor regelmæssigt signalet er. */
export function estimateBpm(samples: Sample[], hz = 30): { bpm: number; quality: number } | null {
  const raw = resample(samples, hz);
  if (raw.length < hz * 6) return null; // mindst 6 sekunder
  const x = smooth(detrend(raw, Math.round(hz * 1.5)), 3);
  const minLag = Math.floor((hz * 60) / 200), maxLag = Math.ceil((hz * 60) / 40);
  const r: number[] = [];
  for (let lag = 0; lag <= maxLag + 1; lag++) {
    let s = 0, e1 = 0, e2 = 0;
    for (let i = 0; i + lag < x.length; i++) { s += x[i] * x[i + lag]; e1 += x[i] * x[i]; e2 += x[i + lag] * x[i + lag]; }
    r.push(e1 && e2 ? s / Math.sqrt(e1 * e2) : 0);
  }
  const peaks: number[] = [];
  for (let l = minLag; l <= maxLag; l++) if (r[l] > r[l - 1] && r[l] >= r[l + 1] && r[l] > 0) peaks.push(l);
  if (!peaks.length) return null;
  const best = Math.max(...peaks.map((l) => r[l]));
  // Grundfrekvensen er den korteste periode med næsten lige så stærk korrelation (ellers fanges dobbeltslag).
  const lag = peaks.find((l) => r[l] >= best * 0.85)!;
  const d = r[lag - 1] - 2 * r[lag] + r[lag + 1];
  const fine = d ? lag + (0.5 * (r[lag - 1] - r[lag + 1])) / d : lag; // parabolsk finjustering
  const bpm = (60 * hz) / fine;
  if (bpm < 40 || bpm > 200) return null;
  return { bpm: Math.round(bpm), quality: Math.max(0, Math.min(1, r[lag])) };
}

/** Dækker fingeren kameraet? Billedet skal være overvejende rødt. */
export function fingerCovers(r: number, g: number, b: number) {
  return r > 25 && r > g * 1.4 && r > b * 1.4;
}
