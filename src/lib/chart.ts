// SVG chart for the simulator: daily infected (top) and hospital demand vs 12 beds (bottom).
import { BEDS, N, type DayStat } from './core';

export function drawChart(svg: SVGSVGElement, live: DayStat[], base: DayStat[] | null) {
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H) return;
  const narrow = W < 520;
  const L = 40, Rm = 12, T = 14, B = 26, gap = 22;
  const days = Math.max(60, live.length, base ? Math.min(base.length, 90) : 0);
  const h1 = (H - T - B - gap) * 0.68, h2 = H - T - B - gap - h1;
  const y2top = T + h1 + gap;
  const yMax = Math.max(20, ...live.map((d) => d.i), ...(base ?? []).map((d) => d.i));
  const top = Math.ceil(yMax / 50) * 50;
  const hMax = Math.max(BEDS + 4, ...live.map((d) => d.h + d.w), ...(base ?? []).map((d) => d.h + d.w));
  const hTop = Math.ceil(hMax / 10) * 10;
  const X = (d: number) => L + (d / (days - 1)) * (W - L - Rm);
  const Y = (v: number) => T + h1 - (v / top) * h1;
  const Y2 = (v: number) => y2top + h2 - (v / hTop) * h2;
  const line = (arr: DayStat[], f: (d: DayStat) => number, yf: (v: number) => number) =>
    arr.slice(0, days).map((d, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${yf(f(d)).toFixed(1)}`).join('');
  let s = '';
  // gridlines and labels
  for (let k = 0; k <= 4; k++) {
    if (narrow && k % 2) continue;
    const v = (top / 4) * k, y = Y(v);
    s += `<line x1="${L}" x2="${W - Rm}" y1="${y}" y2="${y}" stroke="#d8d0bf"/>`;
    s += `<text x="${L - 6}" y="${y + 4}" text-anchor="end">${Math.round(v)}</text>`;
  }
  const step = narrow ? 30 : 10;
  for (let d = 0; d < days; d += step) s += `<text x="${X(d)}" y="${H - 6}" text-anchor="middle">${d}</text>`;
  s += `<text x="${W - Rm}" y="${H - 6}" text-anchor="end">يوم</text>`;
  // infected
  if (base) s += `<path d="${line(base, (d) => d.i, Y)}" fill="none" stroke="#8a8578" stroke-width="2" stroke-dasharray="6 5"/>`;
  if (live.length > 1) {
    const p = line(live, (d) => d.i, Y);
    s += `<path d="${p}L${X(Math.min(live.length, days) - 1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="rgba(215,38,61,.1)"/>`;
    s += `<path d="${p}" fill="none" stroke="#1b1b1b" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  s += `<text x="${L + 6}" y="${T + 12}" text-anchor="start" style="fill:#1b1b1b">مصابون الآن من ${N}</text>`;
  // hospital panel
  s += `<line x1="${L}" x2="${W - Rm}" y1="${Y2(0)}" y2="${Y2(0)}" stroke="#1b1b1b"/>`;
  s += `<line x1="${L}" x2="${W - Rm}" y1="${Y2(BEDS)}" y2="${Y2(BEDS)}" stroke="#d7263d" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  s += `<text x="${L - 6}" y="${Y2(BEDS) + 4}" text-anchor="end" style="fill:#d7263d">${BEDS}</text>`;
  if (base) s += `<path d="${line(base, (d) => d.h + d.w, Y2)}" fill="none" stroke="#8a8578" stroke-width="1.5" stroke-dasharray="6 5"/>`;
  if (live.length > 1) s += `<path d="${line(live, (d) => d.h + d.w, Y2)}" fill="none" stroke="#8a6200" stroke-width="2.5"/>`;
  s += `<text x="${L + 6}" y="${y2top + 4}" text-anchor="start" style="fill:#1b1b1b">يحتاجون سريرًا · الخط الأحمر المتقطع = ${BEDS} سريرًا</text>`;
  s += `<line x1="${L}" x2="${L}" y1="${T}" y2="${T + h1}" stroke="#1b1b1b"/><line x1="${L}" x2="${W - Rm}" y1="${T + h1}" y2="${T + h1}" stroke="#1b1b1b"/>`;
  svg.innerHTML = s;
}
