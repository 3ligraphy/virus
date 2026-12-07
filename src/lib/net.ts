// Small fetch helpers shared by the client scripts.

export async function getJSON<T>(url: string, ms = 12000, init?: RequestInit): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return (await res.json()) as T;
  } finally { clearTimeout(t); }
}

export function postJSON<T>(url: string, body: unknown, ms = 30000): Promise<T> {
  return getJSON<T>(url, ms, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
}

export const fmt = (n: number) => new Intl.NumberFormat('ar-EG-u-nu-latn').format(Math.round(n));

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Only https links from outside data are turned into anchors. */
export const safeUrl = (u: unknown) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
