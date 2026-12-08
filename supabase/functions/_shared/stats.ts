// Små, afhængighedsfri statistikfunktioner (deterministiske og testbare).

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function sd(xs: number[]) {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export const round = (x: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(x * f) / f;
};

function logGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200, EPS = 3e-12, FPMIN = 1e-300;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** Regulariseret ufuldstændig beta-funktion I_x(a,b). */
export function incBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/** Tosidet p-værdi for t-fordeling. */
export function tTestP(t: number, df: number): number {
  if (!isFinite(t) || df <= 0) return 1;
  return incBeta(df / (df + t * t), df / 2, 0.5);
}

export interface TwoSample { diff: number; t: number; df: number; p: number; n1: number; n2: number; m1: number; m2: number }

/** Welch's t-test (ulige varianser). */
export function welch(a: number[], b: number[]): TwoSample | null {
  if (a.length < 3 || b.length < 3) return null;
  const m1 = mean(a), m2 = mean(b);
  const v1 = sd(a) ** 2 / a.length, v2 = sd(b) ** 2 / b.length;
  const se = Math.sqrt(v1 + v2);
  if (se === 0) return { diff: m1 - m2, t: 0, df: a.length + b.length - 2, p: 1, n1: a.length, n2: b.length, m1, m2 };
  const t = (m1 - m2) / se;
  const df = (v1 + v2) ** 2 / ((v1 ** 2) / (a.length - 1) + (v2 ** 2) / (b.length - 1));
  return { diff: m1 - m2, t, df, p: tTestP(t, df), n1: a.length, n2: b.length, m1, m2 };
}

export interface Corr { r: number; p: number; n: number; slope: number }

/** Pearson-korrelation med p-værdi og hældning (y pr. enhed x). */
export function pearson(xs: number[], ys: number[]): Corr | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 5) return null;
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return { r: 0, p: 1, n, slope: 0 };
  const r = sxy / Math.sqrt(sxx * syy);
  const t = r * Math.sqrt((n - 2) / Math.max(1e-12, 1 - r * r));
  return { r, p: tTestP(t, n - 2), n, slope: sxy / sxx };
}

/** Lineær regression mod tid (x i dage). Returnerer hældning pr. dag. */
export function linearTrend(points: { x: number; y: number }[]) {
  const c = pearson(points.map((p) => p.x), points.map((p) => p.y));
  return c ? { slopePerDay: c.slope, p: c.p, r: c.r, n: c.n } : null;
}
