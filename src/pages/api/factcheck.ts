// Google Fact Check Tools: up to 3 published fact-checks that match a claim.
import type { APIRoute } from 'astro';
import { FACTCHECK_API_KEY } from 'astro:env/server';
import { json, limited } from '../../lib/server/gemini';

export const prerender = false;

interface Review { publisher?: { name?: string; site?: string }; url?: string; title?: string; textualRating?: string; reviewDate?: string }
interface Claim { text?: string; claimant?: string; claimReview?: Review[] }

async function search(q: string, lang?: string): Promise<Claim[]> {
  const u = new URL('https://factchecktools.googleapis.com/v1alpha1/claims:search');
  u.searchParams.set('query', q); u.searchParams.set('pageSize', '5'); u.searchParams.set('key', FACTCHECK_API_KEY!);
  if (lang) u.searchParams.set('languageCode', lang);
  const res = await fetch(u, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`FactCheck ${res.status}`);
  return ((await res.json()) as { claims?: Claim[] }).claims ?? [];
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!FACTCHECK_API_KEY) return json({ error: 'unavailable' }, 503);
  let claim = '';
  try { claim = String(((await request.json()) as { claim?: unknown }).claim ?? '').trim().slice(0, 200); } catch { /* bad body */ }
  if (claim.length < 4) return json({ claims: [] });
  if (limited(`fc:${clientAddress ?? 'anon'}`, 15)) return json({ error: 'طلبات كثيرة، انتظر دقيقة.' }, 429);
  try {
    let found = await search(claim, 'ar');
    if (!found.length) found = await search(claim);
    const claims = found.flatMap((c) => {
      const r = c.claimReview?.[0];
      if (!r?.url?.startsWith('https://')) return [];
      return [{ text: c.text ?? r.title ?? '', claimant: c.claimant, publisher: r.publisher?.name ?? r.publisher?.site ?? '', rating: r.textualRating ?? '', url: r.url, date: r.reviewDate }];
    }).slice(0, 3);
    return json({ claims });
  } catch (e) {
    console.error(e);
    return json({ error: 'تعذّر البحث الآن.' }, 502);
  }
};
