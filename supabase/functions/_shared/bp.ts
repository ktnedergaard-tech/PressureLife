// Klassifikation og sikkerhedsvurdering af blodtryk.
// Kilder: 2023 ESH Guidelines for the management of arterial hypertension (Mancia et al., J Hypertens 2023),
// 2024 ESC Guidelines for elevated blood pressure and hypertension (McEvoy et al., Eur Heart J 2024),
// Dansk Hypertensionsselskab – behandlingsvejledning (følger ESH), Sundhedsstyrelsen.
// Appen stiller IKKE diagnoser. Klassifikationen er vejledende og baseret på enkeltmålinger.

export type BPCategory = 'low' | 'optimal' | 'normal' | 'high_normal' | 'grade1' | 'grade2' | 'grade3';

export const BP_CATEGORY_ORDER: BPCategory[] = ['low', 'optimal', 'normal', 'high_normal', 'grade1', 'grade2', 'grade3'];

export const BP_COLORS: Record<BPCategory, string> = {
  low: '#5AC8FA',
  optimal: '#30D158',
  normal: '#8BD346',
  high_normal: '#FFD60A',
  grade1: '#FF9F0A',
  grade2: '#FF453A',
  grade3: '#BF2D5E',
};

function sysCat(s: number): BPCategory {
  if (s >= 180) return 'grade3';
  if (s >= 160) return 'grade2';
  if (s >= 140) return 'grade1';
  if (s >= 130) return 'high_normal';
  if (s >= 120) return 'normal';
  return 'optimal';
}
function diaCat(d: number): BPCategory {
  if (d >= 110) return 'grade3';
  if (d >= 100) return 'grade2';
  if (d >= 90) return 'grade1';
  if (d >= 85) return 'high_normal';
  if (d >= 80) return 'normal';
  return 'optimal';
}

/** ESH 2023-kategori. Ved uenighed mellem systolisk og diastolisk bruges den højeste. */
export function classifyBP(sys: number, dia: number): BPCategory {
  if (sys < 90 || dia < 60) return 'low';
  const a = sysCat(sys), b = diaCat(dia);
  return BP_CATEGORY_ORDER.indexOf(a) >= BP_CATEGORY_ORDER.indexOf(b) ? a : b;
}

/** Hjemmeblodtryk: gennemsnit ≥135/85 svarer til hypertension (ESH 2023 / ESC 2024). */
export const HOME_BP_THRESHOLD = { sys: 135, dia: 85 };

export function homeAverageAboveThreshold(sys: number, dia: number) {
  return sys >= HOME_BP_THRESHOLD.sys || dia >= HOME_BP_THRESHOLD.dia;
}

export const RED_FLAG_SYMPTOMS = [
  'chest_pain', 'shortness_of_breath', 'severe_headache', 'vision_changes',
  'numbness_weakness', 'speech_difficulty', 'confusion', 'fainting',
] as const;

export const MILD_SYMPTOMS = ['headache', 'dizziness', 'palpitations', 'nausea', 'fatigue', 'nosebleed'] as const;

export type SafetyLevel = 'ok' | 'info' | 'contact_doctor' | 'urgent' | 'emergency';

export interface SafetyAssessment {
  level: SafetyLevel;
  reasons: string[]; // i18n-nøgler
}

/**
 * Sikkerhedsvurdering af en enkelt måling (eller gennemsnit af en session).
 * - Alarmsymptomer (brystsmerter, lammelser, talebesvær m.fl.) → ring 112 uanset blodtryk.
 * - ≥180/110 uden symptomer → hvil 5 min og mål igen; fortsat højt → kontakt læge/lægevagt samme dag.
 * - ≥160/100 → kontakt egen læge inden for kort tid.
 * - <90/60 med svimmelhed/besvimelse → kontakt læge (besvimelse → 112).
 * - Puls >120 eller <40 i hvile → kontakt læge.
 */
export function assessSafety(sys: number, dia: number, pulse: number | null, symptoms: string[] = []): SafetyAssessment {
  const reasons: string[] = [];
  const redFlags = symptoms.filter((s) => (RED_FLAG_SYMPTOMS as readonly string[]).includes(s));
  const severe = sys >= 180 || dia >= 110;

  if (redFlags.length > 0) {
    reasons.push(severe ? 'safety.reason.severe_with_symptoms' : 'safety.reason.red_flag_symptoms');
    return { level: 'emergency', reasons };
  }
  if (severe) {
    reasons.push('safety.reason.severe');
    return { level: 'urgent', reasons };
  }
  if (sys < 90 || dia < 60) {
    if (symptoms.includes('dizziness') || symptoms.includes('fainting')) {
      reasons.push('safety.reason.low_with_symptoms');
      return { level: 'contact_doctor', reasons };
    }
    reasons.push('safety.reason.low');
    return { level: 'info', reasons };
  }
  if (pulse != null && (pulse > 120 || pulse < 40)) {
    reasons.push('safety.reason.pulse');
    return { level: 'contact_doctor', reasons };
  }
  if (sys >= 160 || dia >= 100) {
    reasons.push('safety.reason.grade2');
    return { level: 'contact_doctor', reasons };
  }
  if (sys >= 140 || dia >= 90) {
    reasons.push('safety.reason.grade1');
    return { level: 'info', reasons };
  }
  return { level: 'ok', reasons };
}

export function periodForDate(d: Date): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = d.getHours();
  if (h >= 4 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'afternoon';
  if (h >= 17 && h < 23) return 'evening';
  return 'night';
}
