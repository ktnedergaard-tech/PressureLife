// Ugentlig rapport: deterministisk datagrundlag + AI-sammenfatning.
import { json, preflight, userClient } from '../_shared/http.ts';
import { chat } from '../_shared/openai.ts';
import { weeklySummaryPrompt } from '../_shared/prompts.ts';
import { loadUserData, anonymizedProfile } from '../_shared/loaders.ts';
import { buildWeeklyReport } from '../_shared/report.ts';

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  try {
    const { lang = 'da', weekStart } = await req.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) return json({ error: 'invalid_week' }, 400);
    const { profile, readings, metrics, meds } = await loadUserData(u.sb, 200);
    const data = buildWeeklyReport(readings, metrics, weekStart);
    const { last3Days: _omit, ...forAI } = data;
    const summary = await chat([
      { role: 'system', content: weeklySummaryPrompt(lang) },
      { role: 'user', content: `CONTEXT:\n${JSON.stringify({ profile: anonymizedProfile(profile), medications: meds.filter((m) => m.active).map((m) => m.name), report: forAI })}` },
    ], { maxTokens: 700 });
    const { data: row, error } = await u.sb.from('weekly_reports')
      .upsert({ week_start: weekStart, data, ai_summary: summary }, { onConflict: 'user_id,week_start' }).select().single();
    if (error) throw error;
    return json(row);
  } catch (e) {
    console.error(e);
    return json({ error: 'report_failed' }, 500);
  }
});
