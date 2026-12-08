// AI-sundhedscoach: chat om brugerens egne data.
import { json, preflight, userClient, rateLimited } from '../_shared/http.ts';
import { chat, type Msg } from '../_shared/openai.ts';
import { coachSystemPrompt } from '../_shared/prompts.ts';
import { loadUserData, anonymizedProfile } from '../_shared/loaders.ts';
import { buildAIContext } from '../_shared/analysis.ts';

const EMERGENCY = /(brystsmert|trykken for brystet|chest pain|lammel|numb|talebesvær|slurred|åndenød|shortness of breath|besvim|faint|synsforstyrr|vision loss|kraftig hovedpine|worst headache)/i;

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  if (rateLimited(`coach:${u.userId}`, 20)) return json({ error: 'rate_limited' }, 429);

  try {
    const { message, lang = 'da', tz } = await req.json();
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) return json({ error: 'invalid_message' }, 400);

    const { profile, readings, metrics, meds } = await loadUserData(u.sb);
    const { data: history } = await u.sb.from('chat_messages').select('role,content').order('created_at', { ascending: false }).limit(16);
    const ctx = {
      profile: anonymizedProfile(profile),
      medications: meds.filter((m) => m.active).map((m) => ({ name: m.name, dose: m.dose, times: m.times })),
      ...buildAIContext(readings, metrics, { tz }),
    };

    const messages: Msg[] = [
      { role: 'system', content: coachSystemPrompt(lang) },
      { role: 'system', content: `CONTEXT:\n${JSON.stringify(ctx)}` },
      ...((history ?? []).reverse() as Msg[]),
      { role: 'user', content: message },
    ];
    const safety = EMERGENCY.test(message) ? 'emergency' : null;
    let reply = await chat(messages, { temperature: 0.4 });
    if (safety) {
      const prefix = lang.startsWith('da')
        ? '⚠️ Hvis du har disse symptomer nu, så ring 112 med det samme.\n\n'
        : '⚠️ If you have these symptoms right now, call your local emergency number (112 in Europe) immediately.\n\n';
      reply = prefix + reply;
    }

    await u.sb.from('chat_messages').insert([
      { role: 'user', content: message },
      { role: 'assistant', content: reply },
    ]);
    return json({ reply, safety });
  } catch (e) {
    console.error(e);
    return json({ error: 'ai_failed', detail: String(e).slice(0, 200) }, 500);
  }
});
