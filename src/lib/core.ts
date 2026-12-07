// City Shield epidemic engine: an agent-based model of 400 residents.
// The logic and tuned numbers are the same as the original core.js:
// no protection ≈ 90% infected with the hospital overflowing; full shield ≈ 1%.

export const N = 400;
export const BEDS = 12;
export const DAY = 40; // ticks per simulated day
export const R = 1.6; // contact radius
const W2 = 40;
const H2 = 30;

export const HOUSES: [number, number][] = [[-30, 20], [-18, 24], [-6, 20], [8, 22], [20, 18], [32, 24], [10, 6], [30, 4]];
export const HUBS = { school: [-24, -11], market: [-28, 6], hosp: [22, -11], park: [-12, 4] } as const satisfies Record<string, readonly [number, number]>;

export interface Params {
  mask: number; // 0..1 share of residents wearing masks
  vacc: number; // 0..1 share vaccinated
  dist: boolean; // distancing
  vent: boolean; // ventilation
  hyg: boolean; // hand hygiene
}

export interface DayStat { i: number; r: number; h: number; w: number; c: number }

export const PRESETS: Record<'none' | 'mask' | 'full', Params> = {
  none: { mask: 0, vacc: 0, dist: false, vent: false, hyg: false },
  mask: { mask: 0.8, vacc: 0, dist: false, vent: false, hyg: true },
  full: { mask: 0.8, vacc: 0.7, dist: true, vent: true, hyg: true },
};

export function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export class City {
  p: Params; r: () => number; t = 0; n = N;
  x: Float32Array; z: Float32Array; tx: Float32Array; tz: Float32Array;
  dw: Int32Array; st: Uint8Array; home: Int32Array; mask: Uint8Array; vac: Uint8Array;
  it: Int32Array; sev: Uint8Array; hosp: Uint8Array; bed: Int8Array; hub: Uint8Array; beds: Int32Array;
  days: DayStat[] = []; total = 0; peak = 0; overDays = 0; over = 0; peakH = 0;
  cw: number; chh: number; head: Int32Array; nx: Int32Array;
  cur: { i: number; r: number; h: number; w: number } = { i: 0, r: 0, h: 0, w: 0 };

  constructor(p: Params, seed?: number) {
    this.p = p; this.r = rng(seed || 7); const r = this.r;
    this.x = new Float32Array(N); this.z = new Float32Array(N); this.tx = new Float32Array(N); this.tz = new Float32Array(N);
    this.dw = new Int32Array(N); this.st = new Uint8Array(N); this.home = new Int32Array(N);
    this.mask = new Uint8Array(N); this.vac = new Uint8Array(N); this.it = new Int32Array(N); this.sev = new Uint8Array(N);
    this.hosp = new Uint8Array(N); this.bed = new Int8Array(N).fill(-1); this.hub = new Uint8Array(N);
    this.beds = new Int32Array(BEDS).fill(-1);
    for (let i = 0; i < N; i++) {
      const h = i % HOUSES.length; this.home[i] = h;
      this.x[i] = HOUSES[h][0] + (r() - 0.5) * 10; this.z[i] = HOUSES[h][1] + (r() - 0.5) * 8;
      this.pick(i); this.dw[i] = (r() * 60) | 0;
      this.mask[i] = r() < p.mask ? 1 : 0; this.vac[i] = r() < p.vacc ? 1 : 0;
    }
    const seeds = [3, 141, 277];
    for (const s of seeds) this.infect(s);
    this.total = seeds.length;
    this.cw = Math.ceil(80 / R) + 1; this.chh = Math.ceil(60 / R) + 1;
    this.head = new Int32Array(this.cw * this.chh); this.nx = new Int32Array(N);
    this.snap();
  }

  infect(i: number) { this.st[i] = 1; this.it[i] = this.t; this.sev[i] = this.r() < (this.vac[i] ? 0.02 : 0.11) ? 1 : 0; }

  pick(i: number) {
    const r = this.r, p = this.p, u = r(); let t: readonly [number, number]; const closed = p.dist ? 0.45 : 1;
    if (u < 0.35) t = HOUSES[this.home[i]];
    else if (u < 0.35 + 0.25 * closed) t = HUBS.school;
    else if (u < 0.35 + 0.45 * closed) t = HUBS.market;
    else if (u < 0.62) t = HUBS.park;
    else t = [(r() - 0.5) * 74, (r() - 0.5) * 54];
    const busy = t === HUBS.school || t === HUBS.market;
    const sp = busy ? (p.dist ? 7 : 4) : t === HUBS.park ? 6 : 5;
    this.tx[i] = t[0] + (r() - 0.5) * sp * 2; this.tz[i] = t[1] + (r() - 0.5) * sp * 1.4; this.hub[i] = busy ? 1 : 0;
  }

  step() {
    const p = this.p, r = this.r, n = this.n, x = this.x, z = this.z, st = this.st; this.t++;
    const sp = p.dist ? 0.16 : 0.24;
    for (let i = 0; i < n; i++) {
      if (this.hosp[i] === 1) continue;
      if (this.dw[i] > 0) { this.dw[i]--; continue; }
      const dx = this.tx[i] - x[i], dz = this.tz[i] - z[i], d = Math.hypot(dx, dz);
      if (d < sp) { this.dw[i] = (this.hub[i] ? 40 : 15) + ((r() * 80) | 0); this.pick(i); }
      else { x[i] += (dx / d) * sp; z[i] += (dz / d) * sp; }
    }
    const head = this.head.fill(-1), nx = this.nx, cw = this.cw;
    for (let i = 0; i < n; i++) {
      if (this.hosp[i] === 1) { nx[i] = -1; continue; }
      const c = Math.min(this.chh - 1, Math.max(0, ((z[i] + H2) / R) | 0)) * cw + Math.min(cw - 1, Math.max(0, ((x[i] + W2) / R) | 0));
      nx[i] = head[c]; head[c] = i;
    }
    const base = 0.003 * (p.vent ? 0.75 : 1) * (p.hyg ? 0.8 : 1);
    for (let i = 0; i < n; i++) {
      if (this.hosp[i] === 1) continue;
      const cx = Math.min(cw - 1, Math.max(0, ((x[i] + W2) / R) | 0)), cz = Math.min(this.chh - 1, Math.max(0, ((z[i] + H2) / R) | 0));
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const qx = cx + a, qz = cz + b;
        if (qx < 0 || qz < 0 || qx >= cw || qz >= this.chh) continue;
        for (let j = head[qz * cw + qx]; j !== -1; j = nx[j]) {
          if (j <= i) continue;
          const dx = x[j] - x[i], dz = z[j] - z[i], d2 = dx * dx + dz * dz;
          if (d2 > R * R) continue;
          if (p.dist && d2 < 1.2 && d2 > 0.0001) { const d = Math.sqrt(d2), f = ((1.1 - d) * 0.12) / d; x[i] -= dx * f; z[i] -= dz * f; x[j] += dx * f; z[j] += dz * f; }
          let s = -1, t = -1;
          if (st[i] === 1 && st[j] === 0) { s = i; t = j; } else if (st[j] === 1 && st[i] === 0) { s = j; t = i; }
          if (s < 0) continue;
          const indoor = this.hub[s] && this.dw[s] > 0;
          const q = base * (indoor ? (p.vent ? 0.8 : 1.4) : 1) * (this.mask[s] ? 0.45 : 1) * (this.mask[t] ? 0.7 : 1) * (this.vac[t] ? 0.15 : 1);
          if (r() < q) { this.infect(t); this.total++; }
        }
      }
    }
    let used = 0;
    for (let b = 0; b < BEDS; b++) if (this.beds[b] >= 0) used++;
    for (let i = 0; i < n; i++) {
      if (st[i] !== 1) continue;
      const d = (this.t - this.it[i]) / DAY;
      if (d >= (this.sev[i] ? 10 : 7)) {
        st[i] = 2;
        if (this.bed[i] >= 0) { this.beds[this.bed[i]] = -1; this.bed[i] = -1; used--; x[i] = HUBS.hosp[0]; z[i] = HUBS.hosp[1] + 2; this.pick(i); }
        this.hosp[i] = 0; continue;
      }
      if (this.sev[i] && d >= 2 && this.hosp[i] !== 1) {
        if (used < BEDS) { const b = this.beds.indexOf(-1); this.beds[b] = i; this.bed[i] = b; this.hosp[i] = 1; used++; }
        else this.hosp[i] = 2;
      }
    }
    if (this.t % DAY === 0) this.snap();
  }

  snap() {
    let I = 0, Rr = 0, H = 0, Wt = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.st[i] === 1) { I++; if (this.hosp[i] === 1) H++; else if (this.hosp[i] === 2) Wt++; }
      else if (this.st[i] === 2) Rr++;
    }
    this.days.push({ i: I, r: Rr, h: H, w: Wt, c: this.total });
    this.peak = Math.max(this.peak, I); this.peakH = Math.max(this.peakH, H + Wt);
    if (Wt > 0) this.overDays++;
    this.over = Math.max(this.over, Wt);
    this.cur = { i: I, r: Rr, h: H, w: Wt };
  }

  done() { return this.cur.i === 0; }
}

export interface RunSummary { total: number; peak: number; peakH: number; overDays: number; days: DayStat[] }

export function runFast(p: Params, seed: number, maxDays: number): RunSummary {
  const c = new City(p, seed);
  while (!c.done() && c.t < maxDays * DAY) c.step();
  while (c.days.length < maxDays) c.snap();
  return { total: c.total, peak: c.peak, peakH: c.peakH, overDays: c.overDays, days: c.days };
}

export function shieldStrength(p: Params): number {
  return Math.min(1, p.mask * 0.25 + p.vacc * 0.35 + (p.dist ? 0.15 : 0) + (p.vent ? 0.15 : 0) + (p.hyg ? 0.1 : 0));
}
