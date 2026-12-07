// Open Food Facts search, proxied so the request carries an identifying User-Agent
// (their API policy) and the answer is cut down to what the kitchen needs.
import type { APIRoute } from 'astro';

export const prerender = false;

type N = Record<string, number | string | undefined>;
interface P { product_name?: string; product_name_ar?: string; brands?: string; nutriments?: N; categories_tags?: string[]; code?: string }

// Thresholds per 100 g, roughly the EU "source of" level (15% of the reference intake).
const RULES: [string, string, number][] = [
  ['c', 'vitamin-c_100g', 0.012], ['zinc', 'zinc_100g', 0.0015], ['iron', 'iron_100g', 0.0021],
  ['protein', 'proteins_100g', 5], ['a', 'vitamin-a_100g', 0.00012], ['d', 'vitamin-d_100g', 0.00000075], ['fiber', 'fiber_100g', 3],
];

export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) return Response.json({ items: [] });
  const u = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  Object.entries({ search_terms: q, search_simple: '1', action: 'process', json: '1', page_size: '8', fields: 'code,product_name,product_name_ar,brands,nutriments,categories_tags' })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  try {
    const res = await fetch(u, { headers: { 'user-agent': 'CityShield/1.0 (educational school project)' }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`OFF ${res.status}`);
    const products = ((await res.json()) as { products?: P[] }).products ?? [];
    const items = products.filter((p) => p.nutriments && (p.product_name_ar || p.product_name)).slice(0, 5).map((p) => {
      const n = p.nutriments!;
      const nuts = RULES.filter(([, k, min]) => Number(n[k]) >= min).map(([id]) => id);
      const cats = p.categories_tags ?? [];
      if (cats.some((c) => /yogurt|kefir|laban|fermented-milk/.test(c))) nuts.push('pro');
      return {
        name: p.product_name_ar || p.product_name, brand: p.brands?.split(',')[0]?.trim() ?? '',
        protein: Number(n['proteins_100g']) || 0, fiber: Number(n['fiber_100g']) || 0, kcal: Number(n['energy-kcal_100g']) || 0,
        nuts, url: p.code ? `https://world.openfoodfacts.org/product/${encodeURIComponent(p.code)}` : '',
      };
    });
    return Response.json({ items }, { headers: { 'cache-control': 'public, s-maxage=3600' } });
  } catch {
    return Response.json({ error: 'Open Food Facts غير متاح الآن' }, { status: 502 });
  }
};
