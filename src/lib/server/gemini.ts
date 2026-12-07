// Server-only helper for the Google Gemini API. The key never reaches the browser.
import { GEMINI_API_KEY, GEMINI_MODEL } from 'astro:env/server';

export class Unavailable extends Error {}

export const hasGemini = () => Boolean(GEMINI_API_KEY);

/** Calls Gemini and returns the first candidate's text. Throws Unavailable when no key is set. */
export async function gemini(prompt: string, opts: { json?: object; maxTokens?: number } = {}): Promise<string> {
  if (!GEMINI_API_KEY) throw new Unavailable('GEMINI_API_KEY is not set');
  const model = GEMINI_MODEL || 'gemini-2.5-flash';
  const generationConfig: Record<string, unknown> = { temperature: 0.2, maxOutputTokens: opts.maxTokens ?? 500 };
  if (opts.json) { generationConfig.responseMimeType = 'application/json'; generationConfig.responseSchema = opts.json; }
  // 2.5 Flash spends output tokens on thinking unless told not to; short answers don't need it.
  if (model.includes('2.5-flash')) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Gemini returned no text');
  return text;
}

// Best-effort limit per client so a public page can't burn the free quota quickly.
const hits = new Map<string, number[]>();
export function limited(ip: string, max = 8, windowMs = 60_000) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
