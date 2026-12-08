// Bro til native iOS (HealthKit) via Capacitor. I PWA'en er broen ikke tilgængelig, og Apple Health
// vises derfor ærligt som "Kræver iOS-app". Når appen pakkes med Capacitor (se docs/NATIVE_IOS.md),
// registrerer native-koden pluginet "PressureLifeHealth", og den samme UI-kode aktiverer integrationen.

export interface HealthSample { type: string; date: string; value: number; start?: string; end?: string; systolic?: number; diastolic?: number }

export interface PressureLifeHealthPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  requestAuthorization(opts: { read: string[]; write: string[] }): Promise<{ granted: boolean }>;
  query(opts: { types: string[]; startDate: string; endDate: string }): Promise<{ samples: HealthSample[] }>;
  writeBloodPressure(opts: { systolic: number; diastolic: number; pulse?: number; date: string }): Promise<void>;
}

export const HEALTHKIT_READ = [
  'bloodPressure', 'heartRate', 'restingHeartRate', 'heartRateVariability', 'sleepAnalysis',
  'stepCount', 'workouts', 'bodyMass', 'activeEnergyBurned', 'appleExerciseTime',
];

export function nativeHealth(): PressureLifeHealthPlugin | null {
  const cap = (window as any).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return (cap.Plugins?.PressureLifeHealth as PressureLifeHealthPlugin) ?? null;
}

/** Mapper HealthKit-samples til appens datamodel. */
export function mapHealthSamples(samples: HealthSample[]) {
  const metrics: { date: string; type: string; value: number }[] = [];
  const readings: { measured_at: string; systolic: number; diastolic: number; pulse: number | null }[] = [];
  const sums = new Map<string, number>();
  for (const s of samples) {
    const day = s.date.slice(0, 10);
    switch (s.type) {
      case 'bloodPressure': if (s.systolic && s.diastolic) readings.push({ measured_at: s.date, systolic: Math.round(s.systolic), diastolic: Math.round(s.diastolic), pulse: null }); break;
      case 'restingHeartRate': metrics.push({ date: day, type: 'resting_hr', value: Math.round(s.value) }); break;
      case 'heartRateVariability': metrics.push({ date: day, type: 'hrv_ms', value: Math.round(s.value) }); break;
      case 'bodyMass': metrics.push({ date: day, type: 'weight_kg', value: Math.round(s.value * 10) / 10 }); break;
      case 'stepCount': sums.set(`steps|${day}`, (sums.get(`steps|${day}`) ?? 0) + s.value); break;
      case 'appleExerciseTime': sums.set(`exercise_min|${day}`, (sums.get(`exercise_min|${day}`) ?? 0) + s.value); break;
      case 'activeEnergyBurned': sums.set(`active_kcal|${day}`, (sums.get(`active_kcal|${day}`) ?? 0) + s.value); break;
      case 'sleepAnalysis': sums.set(`sleep_hours|${(s.end ?? s.date).slice(0, 10)}`, (sums.get(`sleep_hours|${(s.end ?? s.date).slice(0, 10)}`) ?? 0) + s.value / 60); break;
    }
  }
  for (const [k, v] of sums) { const [type, date] = k.split('|'); metrics.push({ date, type, value: Math.round(v * 10) / 10 }); }
  return { metrics, readings };
}
