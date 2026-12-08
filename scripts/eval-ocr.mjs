// Evaluerer blodtryksaflæsningen mod rigtige fotos i tests/fixtures/ocr (billede + forventet .json).
// Kør: OPENAI_API_KEY=... node scripts/eval-ocr.mjs   (valgfrit OPENAI_VISION_MODEL)
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'tests/fixtures/ocr';
const src = readFileSync('supabase/functions/_shared/prompts.ts', 'utf8');
const prompt = src.match(/BP_OCR_PROMPT = `([\s\S]*?)`;/)[1];
const model = process.env.OPENAI_VISION_MODEL ?? process.env.OPENAI_MODEL ?? 'gpt-4o';
let pass = 0, total = 0;
for (const f of readdirSync(dir).filter((x) => /\.(jpe?g|png)$/i.test(x))) {
  const exp = JSON.parse(readFileSync(join(dir, f.replace(/\.\w+$/, '.json')), 'utf8'));
  const img = `data:image/jpeg;base64,${readFileSync(join(dir, f)).toString('base64')}`;
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: [{ type: 'text', text: 'Aflæs displayet.' }, { type: 'image_url', image_url: { url: img, detail: 'high' } }] }] }),
  });
  const got = JSON.parse((await res.json()).choices[0].message.content);
  const ok = ['systolic', 'diastolic', 'pulse'].every((k) => got[k] === exp[k]);
  total++; if (ok) pass++;
  console.log(`${ok ? '✓' : '✗'} ${f}: ${got.systolic}/${got.diastolic} puls ${got.pulse} (forventet ${exp.systolic}/${exp.diastolic} puls ${exp.pulse}) dato ${JSON.stringify(got.display_datetime)} conf ${got.confidence}`);
}
console.log(`\n${pass}/${total} korrekte`);
