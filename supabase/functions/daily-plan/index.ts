// Daglig handlingsplan: regelmotor + personlig AI-note. Gemmes pr. dato.
import { json, preflight, userClient } from '../_shared/http.ts';
import { chat } from '../_shared/openai.ts';
import { dailyNotePrompt } from '../_shared/prompts.ts';
import { loadUserData, anonymizedProfile } from '../_shared/loaders.ts';
import { generateDailyPlan } from '../_shared/plan.ts';
import { buildAIContext } from '../_shared/analysis.ts';

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  try {
    const { lang = 'da', tz, date, items: clientItems } = await req.json();
    const { profile, readings, metrics, meds } = await loadUserData(u.sb, 120);
    const items = Array.isArray(clientItems) && clientItems.length ? clientItems : generateDailyPlan(profile, readings, metrics, meds);
    let note: string | null = null;
    try {
      const ctx = { profile: anonymizedProfile(profile), plan: items, ...buildAIContext(readings, metrics, { tz }) };
      note = await chat([
        { role: 'system', content: dailyNotePrompt(lang) },
        { role: 'user', content: `CONTEXT:\n${JSON.stringify(ctx)}` },
      ], { maxTokens: 220, temperature: 0.6 });
    } catch (e) { console.error('note failed', e); }
    const row = { date, items, ai_note: note, generated_by: note ? 'ai' : 'rules' };
    const { data, error } = await u.sb.from('daily_plans').upsert(row, { onConflict: 'user_id,date' }).select().single();
    if (error) throw error;
    return json(data);
  } catch (e) {
    console.error(e);
    return json({ error: 'plan_failed' }, 500);
  }
});
