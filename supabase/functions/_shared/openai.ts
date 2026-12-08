// OpenAI-kald foretages KUN server-side. Nøglen ligger som Supabase secret (OPENAI_API_KEY).
const API = 'https://api.openai.com/v1/chat/completions';

export const MODEL = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o';
export const VISION_MODEL = Deno.env.get('OPENAI_VISION_MODEL') ?? MODEL;

type Content = string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail?: 'high' | 'low' | 'auto' } }>;
export interface Msg { role: 'system' | 'user' | 'assistant'; content: Content }

export async function chat(messages: Msg[], opts: { json?: boolean; model?: string; temperature?: number; maxTokens?: number } = {}) {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) throw new Error('OPENAI_API_KEY is not configured');
  const res = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model ?? MODEL,
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 900,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.choices?.[0]?.message?.content ?? '') as string;
}

export function parseJson<T>(s: string): T {
  const m = s.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : s) as T;
}
