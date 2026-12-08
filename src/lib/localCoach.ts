// Offline-svar når AI-backend ikke er tilgængelig. Bruger den samme statistiske analysemotor.
import type { Insight } from '@shared/analysis';
import { describeInsight } from '@/components/insights';

const MAP: [RegExp, Insight['id'][]][] = [
  [/søvn|sleep|sove|træt/i, ['sleep']],
  [/motion|træn|exercis|workout|løb|gå(tur)?|walk/i, ['exercise', 'steps']],
  [/vægt|weight|kg|tab/i, ['weight']],
  [/stress|pres|anspænd/i, ['stress']],
  [/alkohol|alcohol|vin|øl|beer|wine|drink/i, ['alcohol']],
  [/salt|kost|mad|diet|food|natrium|sodium/i, ['salt']],
  [/morgen|aften|morning|evening|tidspunkt|time of day/i, ['morning_evening']],
  [/udvikl|trend|bedre|værre|better|worse|progress/i, ['trend', 'variability']],
];
const MED = /medicin|medication|pille|pill|dosis|dose|stop|ophør|amlodipin|losartan|ramipril|tablet/i;

export function localCoachReply(q: string, insights: Insight[], t: (k: string, p?: Record<string, string | number>) => string): string {
  if (MED.test(q)) return t('coach.local.medication');
  const ids = MAP.filter(([re]) => re.test(q)).flatMap(([, ids]) => ids);
  const chosen = (ids.length ? insights.filter((i) => ids.includes(i.id)) : insights.filter((i) => i.status === 'pattern')).slice(0, 3);
  if (!chosen.length) return t('coach.local.none');
  const lines = chosen.map((i) => {
    const d = describeInsight(i, t);
    return `• ${d.title}: ${d.text}${i.documented ? ` (${t('insight.documented')})` : ''}`;
  });
  return `${t('coach.local.intro')}\n\n${lines.join('\n\n')}\n\n${t('insight.notCausal')}`;
}
