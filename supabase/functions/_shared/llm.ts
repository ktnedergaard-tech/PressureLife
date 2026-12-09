// Claude-kald (Anthropic) foretages KUN server-side. Nøglen ligger som Supabase secret (ANTHROPIC_API_KEY).
import Anthropic from 'npm:@anthropic-ai/sdk';

export const MODEL = Deno.env.get('CLAUDE_MODEL') ?? 'claude-opus-5-5';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail?: string } };
export interface Msg { role: 'system' | 'user' | 'assistant'; content: string | Part[] }

let client: Anthropic | null = null;
const getClient = () => {
  if (!Deno.env.get('ANTHROPIC_API_KEY')) throw new Error('ANTHROPIC_API_KEY is not configured');
  return (client ??= new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') }));
};

/** Data-URL (data:image/jpeg;base64,...) → Claude image-blok. */
function toBlock(p: Part) {
  if (p.type === 'text') return { type: 'text', text: p.text };
  const m = p.image_url.url.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) throw new Error('unsupported_image');
  return { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } };
}

/**
 * Ét kald til Claude. System-beskeder samles i `system`; resten sendes som samtale.
 * effort styrer tænkedybde (Opus 5.5 tænker altid adaptivt): low til korte tekster, medium som standard.
 */
export async function chat(messages: Msg[], opts: { json?: boolean; effort?: 'low' | 'medium' | 'high'; schema?: Record<string, unknown> } = {}) {
  const system = messages.filter((m) => m.role === 'system').map((m) => String(m.content)).join('\n\n')
    + (opts.json ? '\n\nSvar KUN med ét gyldigt JSON-objekt – ingen forklarende tekst før eller efter.' : '');
  const convo = messages.filter((m) => m.role !== 'system').map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: typeof m.content === 'string' ? m.content : m.content.map(toBlock),
  }));
  // Server-side fallback: afviser sikkerhedsfiltret anmodningen, kører API'et den igen på en passende model.
  const res: any = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system,
    messages: convo,
    output_config: { effort: opts.effort ?? 'medium', ...(opts.schema ? { format: { type: 'json_schema', schema: opts.schema } } : {}) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  } as any);
  if (res.stop_reason === 'max_tokens') throw new Error('max_tokens: svaret blev afkortet');
  if (res.stop_reason === 'refusal') throw new Error(`refusal: ${res.stop_details?.category ?? 'unknown'}`);
  return res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim() as string;
}

export function parseJson<T>(s: string): T {
  const m = s.match(/\{[\s\S]*\}/);
  try {
    return JSON.parse(m ? m[0] : s) as T;
  } catch (e) {
    console.error(`parseJson: ${s.length} tegn, slutter med: ${s.slice(-200)}`);
    throw e;
  }
}
