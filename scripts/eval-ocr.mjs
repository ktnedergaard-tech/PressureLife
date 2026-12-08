// Evaluerer blodtryksaflæsningen mod rigtige fotos i tests/fixtures/ocr (billede + forventet .json).
// Kør: ANTHROPIC_API_KEY=... node scripts/eval-ocr.mjs   (valgfrit CLAUDE_MODEL)
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();
const dir = 'tests/fixtures/ocr';
const src = readFileSync('supabase/functions/_shared/prompts.ts', 'utf8');
const prompt = src.match(/BP_OCR_PROMPT = `([\s\S]*?)`;/)[1];
const model = process.env.CLAUDE_MODEL ?? 'claude-opus-5-5';
let pass = 0, total = 0;
for (const f of readdirSync(dir).filter((x) => /\.(jpe?g|png)$/i.test(x))) {
  const exp = JSON.parse(readFileSync(join(dir, f.replace(/\.\w+$/, '.json')), 'utf8'));
  const res = await client.messages.create({
    model, max_tokens: 16000, output_config: { effort: 'medium' },
    system: prompt + '\n\nSvar KUN med ét gyldigt JSON-objekt.',
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(join(dir, f)).toString('base64') } },
      { type: 'text', text: 'Aflæs displayet.' },
    ] }],
  });
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const got = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
  const ok = ['systolic', 'diastolic', 'pulse'].every((k) => got[k] === exp[k]);
  total++; if (ok) pass++;
  console.log(`${ok ? '✓' : '✗'} ${f}: ${got.systolic}/${got.diastolic} puls ${got.pulse} (forventet ${exp.systolic}/${exp.diastolic} puls ${exp.pulse}) dato ${JSON.stringify(got.display_datetime)} conf ${got.confidence}`);
}
console.log(`\n${pass}/${total} korrekte`);
