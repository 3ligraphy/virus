// WHO Global Health Observatory: latest immunization coverage for one country.
// Proxied on the server because the GHO API does not reliably send CORS headers.
import type { APIRoute } from 'astro';

export const prerender = false;

const GHO = 'https://ghoapi.azureedge.net/api';
const IND = { mcv1: 'WHS8_110', dtp3: 'WHS4_100' } as const;

interface GhoRow { SpatialDim: string; TimeDim: number; NumericValue: number | null; Dim1?: string | null }

async function latest(code: string, iso: string) {
  const url = `${GHO}/${code}?$filter=${encodeURIComponent(`SpatialDim eq '${iso}'`)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`GHO ${res.status}`);
  const rows = ((await res.json()) as { value?: GhoRow[] }).value ?? [];
  const ok = rows.filter((r) => typeof r.NumericValue === 'number').sort((a, b) => b.TimeDim - a.TimeDim);
  return ok[0] ? { value: ok[0].NumericValue as number, year: ok[0].TimeDim } : null;
}

export const GET: APIRoute = async ({ url }) => {
  const iso = (url.searchParams.get('iso') ?? '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(iso)) return Response.json({ error: 'رمز دولة غير صالح' }, { status: 400 });
  try {
    const [mcv1, dtp3] = await Promise.all([latest(IND.mcv1, iso), latest(IND.dtp3, iso)]);
    return Response.json({ mcv1, dtp3 }, { headers: { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' } });
  } catch {
    return Response.json({ error: 'بيانات منظمة الصحة العالمية غير متاحة الآن' }, { status: 502 });
  }
};
