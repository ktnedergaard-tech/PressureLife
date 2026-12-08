// Fortolker dato/tid fra en blodtryksmålers display (typisk uden år, fx "16/2" og "4:51").
// Dato-rækkefølgen (dag/måned eller måned/dag) og 12/24-timers visning varierer mellem målere,
// så vi vælger den fortolkning, der ligger tættest på "nu" uden at ligge i fremtiden.

export interface DisplayDateTime { a: number | null; b: number | null; hour: number | null; minute: number | null }
export interface ResolvedDate { date: Date; ageHours: number; ambiguous: boolean }

export function resolveDisplayDate(d: DisplayDateTime | null | undefined, now = new Date()): ResolvedDate | null {
  if (!d || d.hour == null || d.minute == null) return null;
  const hours = d.hour < 12 ? [d.hour, d.hour + 12] : [d.hour];
  const dayMonth: [number, number][] = [];
  if (d.a != null && d.b != null) {
    if (d.b >= 1 && d.b <= 12) dayMonth.push([d.a, d.b]);       // dag/måned (europæisk)
    if (d.a >= 1 && d.a <= 12 && d.a !== d.b) dayMonth.push([d.b, d.a]); // måned/dag
  } else {
    dayMonth.push([now.getDate(), now.getMonth() + 1]); // kun klokkeslæt → i dag/i går
    const y = new Date(now.getTime() - 864e5); dayMonth.push([y.getDate(), y.getMonth() + 1]);
  }
  const cands: Date[] = [];
  for (const [day, month] of dayMonth) for (const h of hours) for (const yr of [now.getFullYear(), now.getFullYear() - 1]) {
    const c = new Date(yr, month - 1, day, h, d.minute, 0, 0);
    if (c.getMonth() !== month - 1 || c.getDate() !== day) continue; // ugyldig dato
    if (c.getTime() <= now.getTime() + 10 * 60000) cands.push(c);
  }
  if (!cands.length) return null;
  cands.sort((x, y) => y.getTime() - x.getTime());
  const best = cands[0];
  const ageHours = (now.getTime() - best.getTime()) / 36e5;
  // Tvetydig hvis en anden fortolkning også ligger inden for de seneste 7 dage
  const ambiguous = cands.slice(1).some((c) => (now.getTime() - c.getTime()) / 36e5 < 24 * 7);
  return { date: best, ageHours, ambiguous };
}
