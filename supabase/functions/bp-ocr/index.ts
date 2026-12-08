// Aflæsning af blodtryksmålerens display fra foto (vision).
import { json, preflight, userClient, rateLimited } from '../_shared/http.ts';
import { chat, parseJson, VISION_MODEL } from '../_shared/openai.ts';
import { BP_OCR_PROMPT } from '../_shared/prompts.ts';

interface OcrResult { systolic: number | null; diastolic: number | null; pulse: number | null; display_datetime: { a: number | null; b: number | null; hour: number | null; minute: number | null } | null; memory_slot: number | null; brand: string | null; confidence: number; notes: string }

const inRange = (v: unknown, a: number, b: number) => (typeof v === 'number' && v >= a && v <= b ? Math.round(v) : null);

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const u = await userClient(req); if (u instanceof Response) return u;
  if (rateLimited(`ocr:${u.userId}`, 15)) return json({ error: 'rate_limited' }, 429);
  try {
    const { image } = await req.json();
    if (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 8_000_000) return json({ error: 'invalid_image' }, 400);
    const raw = await chat([
      { role: 'system', content: BP_OCR_PROMPT },
      { role: 'user', content: [{ type: 'text', text: 'Aflæs displayet.' }, { type: 'image_url', image_url: { url: image, detail: 'high' } }] },
    ], { json: true, model: VISION_MODEL, temperature: 0 });
    const r = parseJson<OcrResult>(raw);
    const sys = inRange(r.systolic, 60, 260), dia = inRange(r.diastolic, 30, 160);
    const valid = sys != null && dia != null && sys > dia;
    // Billedet gemmes ikke (dataminimering).
    return json({
      systolic: valid ? sys : null,
      diastolic: valid ? dia : null,
      pulse: r.memory_slot != null && r.pulse === r.memory_slot ? null : inRange(r.pulse, 30, 220),
      // Rå dato/tid fra displayet – klienten fortolker den ud fra brugerens lokale tid (år vises ikke på de fleste målere).
      display_datetime: r.display_datetime ? {
        a: inRange(r.display_datetime.a, 1, 31), b: inRange(r.display_datetime.b, 1, 31),
        hour: inRange(r.display_datetime.hour, 0, 23), minute: inRange(r.display_datetime.minute, 0, 59),
      } : null,
      brand: r.brand ? String(r.brand).slice(0, 40) : null,
      confidence: valid ? Math.max(0, Math.min(1, Number(r.confidence) || 0)) : 0,
      notes: String(r.notes ?? '').slice(0, 300),
    });
  } catch (e) {
    console.error(e);
    return json({ error: 'ocr_failed' }, 500);
  }
});
