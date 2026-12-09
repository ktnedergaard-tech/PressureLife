// AI-analyse af måltidsbilleder: genkendelse, portionsestimering med skala-referencer, makroer og kalorier.
import { json, preflight, userClient, rateLimited } from '../_shared/http.ts';
import { chat, parseJson } from '../_shared/llm.ts';
import { MEAL_PROMPT } from '../_shared/prompts.ts';
import type { MealItem } from '../_shared/types.ts';

// Struktureret output: API'et garanterer gyldig JSON i dette format.
const NUM = { type: 'number' };
const MEAL_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['title', 'items', 'scale_reference', 'confidence', 'bp_friendly_score', 'notes'],
  properties: {
    title: { type: 'string' },
    items: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['name', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'potassium_mg'],
      properties: { name: { type: 'string' }, grams: NUM, kcal: NUM, protein_g: NUM, carbs_g: NUM, fat_g: NUM, fiber_g: NUM, sodium_mg: NUM, potassium_mg: NUM },
    } },
    scale_reference: { type: 'string' }, confidence: NUM, bp_friendly_score: NUM, notes: { type: 'string' },
  },
};

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  if (rateLimited(`meal:${u.userId}`, 15)) return json({ error: 'rate_limited' }, 429);
  try {
    const { image, lang = 'da', reference, depth, hint } = await req.json();
    if (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 8_000_000) return json({ error: 'invalid_image' }, 400);
    const context = { lang, user_reference: reference ?? null, lidar_depth: depth ?? null, user_hint: hint ?? null };
    const raw = await chat([
      { role: 'system', content: MEAL_PROMPT },
      { role: 'user', content: [
        { type: 'text', text: `CONTEXT: ${JSON.stringify(context)}` },
        { type: 'image_url', image_url: { url: image, detail: 'high' } },
      ] },
    ], { json: true, effort: 'low', schema: MEAL_SCHEMA });
    const r = parseJson<{ title: string; items: MealItem[]; scale_reference: string; confidence: number; bp_friendly_score: number; notes: string }>(raw);
    const num = (x: unknown) => Math.max(0, Math.round((Number(x) || 0) * 10) / 10);
    const items = (r.items ?? []).slice(0, 20).map((i) => ({
      name: String(i.name).slice(0, 80), grams: num(i.grams), kcal: num(i.kcal), protein_g: num(i.protein_g),
      carbs_g: num(i.carbs_g), fat_g: num(i.fat_g), fiber_g: num(i.fiber_g), sodium_mg: num(i.sodium_mg), potassium_mg: num(i.potassium_mg),
    }));
    return json({
      title: String(r.title ?? '').slice(0, 100), items,
      scale_reference: String(r.scale_reference ?? '').slice(0, 200),
      confidence: Math.max(0, Math.min(1, Number(r.confidence) || 0)),
      bp_friendly_score: Math.max(1, Math.min(10, Math.round(Number(r.bp_friendly_score) || 5))),
      notes: String(r.notes ?? '').slice(0, 600),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'meal_failed' }, 500);
  }
});
