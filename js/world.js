// 真正三維方塊地形：高度場 + 斜坡 + 樓梯 + 橋 + 平台，全部有碰撞資料
import { T, tileUV } from './textures.js';
import { generateHongKong } from './maps.js';

export const CELL = 2;
export const N = 112;            // 每邊格數
export const HALF = N * CELL / 2;
export const WATER_Y = -2.2;
export const BOTTOM = -16;

export const SURF = { GRASS: 0, DIRT: 1, STONE: 2, SAND: 3, GRAVE: 4, PURPLE: 5, WOOD: 6, RUIN: 7 };

function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s = 0) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s) { return vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export function cellOf(x, z) { return [Math.floor((x + HALF) / CELL), Math.floor((z + HALF) / CELL)]; }
export function cellCenter(i, j) { return [-HALF + (i + 0.5) * CELL, -HALF + (j + 0.5) * CELL]; }

export class World {
  constructor(seed = 20261224, map = 'island') {
    this.map = map;
    this.seed = seed;
    this.h = new Float32Array(N * N).fill(BOTTOM);
    this.surf = new Uint8Array(N * N);
    this.land = new Uint8Array(N * N);
    this.ramps = [];      // {i0,j0,i1,j1, dir:'x'|'z', from, to, low, high}
    this.bridges = [];    // {x0,x1,z0,z1, deck, axis}
    this.platforms = [];
    this.stairs = [];
    this.props = [];      // 靜態障礙 {x,z,r,h,kind}
    this.pois = {};
    if (map === 'horror') { this.generate(); }
    else if (map === 'hongkong') generateHongKong(this);
    else this.generate();
  }

  idx(i, j) { return j * N + i; }
  inside(i, j) { return i >= 0 && j >= 0 && i < N && j < N; }
  H(i, j) { return this.inside(i, j) ? this.h[j * N + i] : BOTTOM; }
  setH(i, j, v) { if (this.inside(i, j)) this.h[j * N + i] = v; }

  generate() {
    const rnd = mulberry(this.seed);
    // ---------- 1. 不規則島形 ----------
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i - N / 2) / (N / 2), z = (j - N / 2) / (N / 2);
      const ang = Math.atan2(z, x);
      const wob = 0.09 * Math.sin(ang * 3 + 0.7) + 0.06 * Math.sin(ang * 5 - 1.9) + 0.045 * Math.sin(ang * 8 + 2.3) + 0.03 * Math.cos(ang * 2 + 0.4);
      const d = Math.hypot(x * 1.02, z * 0.98);
      const edge = 0.86 + wob + (fbm(i * 0.08, j * 0.08, 5) - 0.5) * 0.08;
      const k = this.idx(i, j);
      if (d < edge) {
        this.land[k] = 1;
        const inland = smooth(edge, edge - 0.16, d);
        let h = 2 + inland * 1.5 + fbm(i * 0.045, j * 0.045, 11) * 4.5 + fbm(i * 0.12, j * 0.12, 17) * 1.2;
        if (d > edge - 0.05) h = Math.min(h, 1); // 岸邊沙灘
        this.h[k] = h;
      } else {
        this.h[k] = d < edge + 0.05 ? -3.5 : -6;
      }
    }
    // 方塊化：取整
    for (let k = 0; k < N * N; k++) if (this.land[k]) this.h[k] = Math.max(1, Math.round(this.h[k]));

    // ---------- 2. 高原、山谷（唔對稱） ----------
    const plateau = (ci, cj, r, level, rough = 0.25) => {
      for (let j = cj - r - 3; j <= cj + r + 3; j++) for (let i = ci - r - 3; i <= ci + r + 3; i++) {
        if (!this.inside(i, j) || !this.land[this.idx(i, j)]) continue;
        const ang = Math.atan2(j - cj, i - ci);
        const rr = r * (1 + rough * Math.sin(ang * 3 + ci) + rough * 0.6 * Math.cos(ang * 5 - cj));
        const d = Math.hypot(i - ci, j - cj);
        if (d < rr) this.setH(i, j, level);
        else if (d < rr + 1.2 && this.H(i, j) > level) this.setH(i, j, level + 1);
      }
    };
    const valley = (ci, cj, r, level) => {
      for (let j = cj - r - 2; j <= cj + r + 2; j++) for (let i = ci - r - 2; i <= ci + r + 2; i++) {
        if (!this.inside(i, j) || !this.land[this.idx(i, j)]) continue;
        const d = Math.hypot((i - ci) * 1.0, (j - cj) * 1.25);
        if (d < r) this.setH(i, j, level);
      }
    };
    // 地標位置（格座標）
    const P = {
      spawn: [50, 66],
      shrineNW: [28, 24],
      portalNE: [82, 22],
      ruinE: [86, 58],
      graveS: [58, 90],
      shrineW: [20, 58],
      chestHill: [64, 42],
      lake: [46, 46],
    };
    this.P = P;
    plateau(P.shrineNW[0], P.shrineNW[1], 9, 10);
    plateau(P.portalNE[0], P.portalNE[1], 8, 8);
    plateau(P.ruinE[0], P.ruinE[1], 8, 9);
    plateau(P.chestHill[0], P.chestHill[1], 6, 9, 0.3);
    plateau(P.graveS[0], P.graveS[1], 9, 2, 0.3);
    plateau(P.spawn[0], P.spawn[1], 7, 4, 0.2);
    plateau(P.shrineW[0], P.shrineW[1], 6, 8, 0.2);
    valley(P.lake[0], P.lake[1], 7, 1);

    // ---------- 3. 彎曲河谷：由湖流向西南海邊 ----------
    const ravine = [];
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const i = 44 - t * 30 + Math.sin(t * 6.0) * 4;
      const j = 50 + t * 44 + Math.sin(t * 3.1) * 3;
      ravine.push([i, j]);
    }
    for (const [ci, cj] of ravine) {
      for (let j = Math.floor(cj - 4); j <= cj + 4; j++) for (let i = Math.floor(ci - 4); i <= ci + 4; i++) {
        if (!this.inside(i, j)) continue;
        const d = Math.hypot(i - ci, j - cj);
        const k = this.idx(i, j);
        if (d < 2.3) { this.h[k] = -3; }
        else if (d < 3.4 && this.land[k]) this.h[k] = Math.min(this.h[k], 1);
      }
    }
    this.ravine = ravine;
    // 湖水
    for (let j = P.lake[1] - 6; j <= P.lake[1] + 6; j++) for (let i = P.lake[0] - 6; i <= P.lake[0] + 6; i++) {
      if (this.inside(i, j) && Math.hypot((i - P.lake[0]), (j - P.lake[1]) * 1.2) < 4.2) this.h[this.idx(i, j)] = -3;
    }

    // ---------- 4. 限制相鄰高度差，令地形有可走斜面（保留懸崖做地標） ----------
    // 先唔強制，後面靠斜坡樓梯連接；但確保高原邊緣有懸崖：已由 plateau 處理。

    // ---------- 5. 路、斜坡、樓梯、橋 ----------
    this.paths = [];
    const pathCells = new Set();
    const road = (a, b, bend = 0.18) => {
      const pts = [];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      const nx = -dz / len, nz = dx / len;
      const wob = (rnd() - 0.5) * 2 * bend * len;
      for (let t = 0; t <= 1.0001; t += 0.5 / len) {
        const s = Math.sin(t * Math.PI) * wob;
        pts.push([a[0] + dx * t + nx * s, a[1] + dz * t + nz * s]);
      }
      this.paths.push(pts);
      for (const [ci, cj] of pts) for (let j = Math.floor(cj - 1.6); j <= cj + 1.6; j++) for (let i = Math.floor(ci - 1.6); i <= ci + 1.6; i++) {
        if (this.inside(i, j) && Math.hypot(i - ci, j - cj) < 1.7 && this.land[this.idx(i, j)] && this.h[this.idx(i, j)] > 0) pathCells.add(this.idx(i, j));
      }
      return pts;
    };
    road(P.spawn, P.shrineW, 0.12);
    road(P.spawn, P.graveS, 0.1);
    road(P.spawn, P.ruinE, 0.14);
    road(P.shrineW, P.shrineNW, 0.15);
    road(P.shrineNW, P.portalNE, 0.12);
    road(P.portalNE, P.ruinE, 0.12);
    road(P.chestHill, P.spawn, 0.1);
    road(P.graveS, [30, 86], 0.1);
    this.pathCells = pathCells;

    // 斜坡：由低到高，沿方向逐格升 1
    const addRamp = (name, i0, j0, dir, sign, low, steps, width = 3) => {
      // dir 'x' 或 'z'；sign +1/-1 表示向住高處嘅方向
      const r = { name, dir, sign, low, steps, width, cells: [] };
      for (let s = 0; s < steps; s++) {
        for (let w = 0; w < width; w++) {
          let i, j;
          if (dir === 'x') { i = i0 + sign * s; j = j0 + w; } else { j = j0 + sign * s; i = i0 + w; }
          r.cells.push([i, j, s]);
        }
      }
      r.i0 = i0; r.j0 = j0;
      this.ramps.push(r);
      return r;
    };
    // 樓梯：每級高 0.5，兩格一級 => 每格 0.25? 用每級一格、高 0.5
    const addStairs = (name, i0, j0, dir, sign, low, steps, width = 3) => {
      const r = { name, dir, sign, low, steps, width, cells: [], stair: true };
      for (let s = 0; s < steps; s++) for (let w = 0; w < width; w++) {
        let i, j;
        if (dir === 'x') { i = i0 + sign * s; j = j0 + w; } else { j = j0 + sign * s; i = i0 + w; }
        r.cells.push([i, j, s]);
      }
      r.i0 = i0; r.j0 = j0;
      this.stairs.push(r);
      return r;
    };
    this.addRamp = addRamp; this.addStairs = addStairs;

    // 之後喺 buildConnectors 根據實際高度放置
    this.buildConnectors();

    // ---------- 6. 表面材質 ----------
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = this.idx(i, j);
      let s = SURF.GRASS;
      if (this.h[k] <= 1 && this.land[k]) s = SURF.SAND;
      if (pathCells.has(k)) s = SURF.DIRT;
      this.surf[k] = s;
    }
    const paint = (ci, cj, r, s) => { for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) if (this.inside(i, j) && Math.hypot(i - ci, j - cj) < r && this.h[this.idx(i, j)] > 0) this.surf[this.idx(i, j)] = s; };
    paint(P.graveS[0], P.graveS[1], 8, SURF.GRAVE);
    paint(P.portalNE[0], P.portalNE[1], 6, SURF.PURPLE);
    paint(P.shrineNW[0], P.shrineNW[1], 4, SURF.STONE);
    paint(P.ruinE[0], P.ruinE[1], 5, SURF.RUIN);
    paint(P.spawn[0], P.spawn[1], 3, SURF.STONE);

    this.connectRegions();
    this.buildPOIs();
  }

  // 自動連接：搵出由出生點行唔到（每步高度差 > 1）嘅陸地，喺交界處開斜坡
  // auto-connect land cliffs; bottoms must be land
  connectRegions() {
    const walkH = (i, j) => {
      const [x, z] = cellCenter(i, j);
      let g = this.terrainAt(x, z);
      const b = this.onBridge(x, z); if (b) g = Math.max(g, b.deck);
      const p = this.onPlatform(x, z); if (p) g = Math.max(g, p.top);
      return g;
    };
    const isWalk = (i, j) => this.inside(i, j) && walkH(i, j) >= 0.5;
    const reach = () => {
      const seen = new Uint8Array(N * N);
      const [sx, sz] = cellCenter(this.P.spawn[0], this.P.spawn[1]);
      const [si, sj] = cellOf(sx, sz);
      const q = [sj * N + si]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) {
        const k = q[h], i = k % N, j = (k - i) / N;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di, nj = j + dj;
          if (!isWalk(ni, nj)) continue;
          const nk = nj * N + ni;
          if (seen[nk]) continue;
          if (Math.abs(walkH(ni, nj) - walkH(i, j)) > 1.01) continue;
          seen[nk] = 1; q.push(nk);
        }
      }
      return seen;
    };
    const rampCells = new Set();
    for (const r of [...this.ramps, ...this.stairs]) for (const [i, j] of r.cells) rampCells.add(j * N + i);
    this.autoRamps = [];
    for (let iter = 0; iter < 40; iter++) {
      const seen = reach();
      let best = null;
      for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
        const k = j * N + i;
        if (!isWalk(i, j) || !seen[k] || rampCells.has(k)) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di, nj = j + dj;
          if (!isWalk(ni, nj) || seen[nj * N + ni]) continue;
          const hA = walkH(i, j), hB = walkH(ni, nj);
          const diff = Math.abs(hA - hB);
          if (diff <= 1.01 || diff > 10) continue;
          if (hA < 1 || hB < 1) continue;
          if (!best || diff < best.score) best = { i, j, di, dj, score: diff, hA, hB };
        }
      }
      if (!best) break;
      const { i, j, di, dj, hA, hB } = best;
      const highIsA = hA > hB;
      const dir = di !== 0 ? 'x' : 'z';
      const sign = di !== 0 ? di : dj;
      let hi, hj, outSign;
      if (highIsA) { hi = i; hj = j; outSign = sign; } else { hi = i + di; hj = j + dj; outSign = -sign; }
      const top = Math.round(Math.max(hA, hB));
      const low = Math.round(Math.min(hA, hB));
      const steps = top - low;
      if (steps < 1) break;
      const lat0 = (dir === 'x' ? hj : hi) - 1;
      const obj = { name: '岸邊斜坡' + (this.autoRamps.length + 1), dir, sign: outSign, kind: 'ramp', low, top, width: 3, cells: [], risePer: 1 };
      let ok = true;
      for (let s = 0; s < steps; s++) {
        const a = (dir === 'x' ? hi : hj) + outSign * (s + 1);
        for (let q = 0; q < 3; q++) {
          const ci = dir === 'x' ? a : lat0 + q, cj = dir === 'x' ? lat0 + q : a;
          if (!this.inside(ci, cj)) { ok = false; continue; }
          // 水面格：填成斜坡陸地（短連接用）
          if (this.H(ci, cj) < 0) this.land[this.idx(ci, cj)] = 1;
          obj.cells.push([ci, cj, steps - 1 - s]);
        }
      }
      if (!ok || obj.cells.length < steps * 3) {
        // 呢條交界開唔到（有水面），列入已試，換下一條
        rampCells.add(j * N + i);
        rampCells.add((j + dj) * N + (i + di));
        continue;
      }
      obj.cells.forEach(([ci, cj, sb]) => { this.setH(ci, cj, low + sb); rampCells.add(cj * N + ci); });
      const bottomA = (dir === 'x' ? hi : hj) + outSign * steps;
      for (let d = 1; d <= 2; d++) for (let q = 0; q < 3; q++) {
        const ci = dir === 'x' ? bottomA + outSign * d : lat0 + q;
        const cj = dir === 'x' ? lat0 + q : bottomA + outSign * d;
        if (!this.inside(ci, cj)) continue;
        const cur = this.H(ci, cj);
        if (cur > 0 && cur < low) this.setH(ci, cj, low);
      }
      this.ramps.push(obj);
      this.autoRamps.push(obj);
    }
  }


  // 搵高原邊緣：由高原中心向外行，搵高度跌落嘅位置
  findEdge(ci, cj, dir, sign) {
    let i = ci, j = cj;
    const top = this.H(ci, cj);
    for (let s = 0; s < 30; s++) {
      const ni = dir === 'x' ? i + sign : i, nj = dir === 'z' ? j + sign : j;
      if (!this.inside(ni, nj)) break;
      if (this.H(ni, nj) < top - 0.01) return { i, j, top, outer: this.H(ni, nj) };
      i = ni; j = nj;
    }
    return null;
  }

  buildConnectors() {
    const latCells = (dir, a, lat0, w) => { const out = []; for (let q = 0; q < w; q++) out.push(dir === 'x' ? [a, lat0 + q] : [lat0 + q, a]); return out; };
    const colMin = (dir, a, lat0, w) => Math.min(...latCells(dir, a, lat0, w).map(([i, j]) => this.inside(i, j) ? this.H(i, j) : 99));
    const colMax = (dir, a, lat0, w) => Math.max(...latCells(dir, a, lat0, w).map(([i, j]) => this.inside(i, j) ? this.H(i, j) : -99));

    const connector = (kind, name, ci, cj, dir, sign, w = 3, minDrop = 3) => {
      const top = this.H(ci, cj);
      const lat0 = (dir === 'x' ? cj : ci) - Math.floor(w / 2);
      let a = dir === 'x' ? ci : cj;
      let guard = 0;
      while (guard++ < 40) {
        const na = a + sign;
        if (dir === 'x' ? !this.inside(na, lat0) : !this.inside(lat0, na)) break;
        if (colMin(dir, na, lat0, w) < top - 0.01) break;
        a = na;
      }
      const risePer = kind === 'stair' ? 0.5 : 1;
      let naturalLow = top;
      for (let d = 1; d <= 14; d++) {
        const aa = a + sign * d;
        const h = colMax(dir, aa, lat0, w);
        if (h > 0 && h < naturalLow) naturalLow = h;
      }
      let targetLow = Math.min(top - minDrop, Math.max(1, Math.floor(naturalLow)));
      if (targetLow >= top) targetLow = Math.max(1, top - minDrop);
      const steps = Math.max(1, Math.round((top - targetLow) / risePer));
      const cells = [];
      for (let s = 0; s < steps; s++) cells.push({ a: a + sign * (s + 1), level: top - (s + 1) * risePer });
      const low = top - steps * risePer;
      const obj = { name, dir, sign, kind, stair: kind === 'stair', low, top, width: w, cells: [], risePer, lat0 };
      cells.forEach((c, k) => {
        const sb = steps - 1 - k;
        for (const [i, j] of latCells(dir, c.a, lat0, w)) {
          if (!this.inside(i, j)) continue;
          obj.cells.push([i, j, sb]);
          if (kind === 'ramp') this.setH(i, j, low + sb);
          else this.setH(i, j, c.level);
          this.land[this.idx(i, j)] = 1;
        }
      });
      const bottomA = cells[cells.length - 1].a;
      for (let d = 1; d <= 3; d++) for (const [i, j] of latCells(dir, bottomA + sign * d, lat0, w)) {
        if (!this.inside(i, j)) continue;
        if (this.H(i, j) < low) this.setH(i, j, Math.max(low, 1));
        this.land[this.idx(i, j)] = 1;
      }
      if (kind === 'stair') this.stairs.push(obj); else this.ramps.push(obj);
      obj.bottomA = bottomA;
      return obj;
    };

    const P = this.P;
    connector('stair', '西北神壇石梯', P.shrineNW[0], P.shrineNW[1], 'z', +1, 3, 4);
    connector('ramp', '西北神壇東斜坡', P.shrineNW[0], P.shrineNW[1] - 1, 'x', +1, 3, 5);
    connector('ramp', '傳送門西斜坡', P.portalNE[0], P.portalNE[1], 'x', -1, 3, 3);
    connector('stair', '傳送門南石梯', P.portalNE[0] + 1, P.portalNE[1], 'z', +1, 3, 3);
    connector('stair', '遺跡西石梯', P.ruinE[0], P.ruinE[1], 'x', -1, 3, 3);
    connector('ramp', '遺跡南斜坡', P.ruinE[0] - 1, P.ruinE[1], 'z', +1, 3, 3);
    connector('ramp', '寶箱山南斜坡', P.chestHill[0], P.chestHill[1], 'z', +1, 3, 3);
    connector('stair', '寶箱山西石梯', P.chestHill[0], P.chestHill[1] + 1, 'x', -1, 3, 3);
    connector('ramp', '西神壇東斜坡', P.shrineW[0], P.shrineW[1], 'x', +1, 3, 3);
    connector('stair', '西神壇南石梯', P.shrineW[0] - 1, P.shrineW[1], 'z', +1, 3, 3);

    const addBridge = (name, ci, cj, axis) => {
      const at = (s) => axis === 'x' ? this.H(ci + s, cj) : this.H(ci, cj + s);
      let a = 0, b = 0;
      while (at(a) <= 0 && a > -14) a--;
      while (at(b) <= 0 && b < 14) b++;
      if (at(a) <= 0 || at(b) <= 0) { console.warn('bridge fail', name); return null; }
      const deck = Math.max(3, Math.round(Math.max(at(a), at(b))));
      for (const [s, out] of [[a, -1], [b, +1]]) for (let d = 0; d < 5; d++) for (let wq = -2; wq <= 2; wq++) {
        const ss = s + out * d;
        const i = axis === 'x' ? ci + ss : ci + wq, j = axis === 'x' ? cj + wq : cj + ss;
        if (this.inside(i, j) && this.H(i, j) > -1) { this.setH(i, j, deck); this.land[this.idx(i, j)] = 1; }
      }
      const [wx, wz] = cellCenter(ci, cj);
      let br;
      if (axis === 'x') br = { name, x0: -HALF + (ci + a) * CELL, x1: -HALF + (ci + b + 1) * CELL, z0: wz - 2.6, z1: wz + 2.6, deck, axis };
      else br = { name, x0: wx - 2.6, x1: wx + 2.6, z0: -HALF + (cj + a) * CELL, z1: -HALF + (cj + b + 1) * CELL, deck, axis };
      br.ci = ci; br.cj = cj; br.a = a; br.b = b;
      this.bridges.push(br);
      const approach = (out) => {
        const end = out < 0 ? a : b;
        const edgeI = axis === 'x' ? ci + end + out * 8 : ci;
        const edgeJ = axis === 'x' ? cj : cj + end + out * 8;
        if (edgeI < 6 || edgeI > N - 7 || edgeJ < 6 || edgeJ > N - 7) return;
        let high = deck, highDist = 0;
        for (let d = 3; d <= 7; d++) {
          let mx = -Infinity, landish = 0;
          for (let wq = -1; wq <= 1; wq++) {
            const i = axis === 'x' ? ci + end + out * d : ci + wq;
            const j = axis === 'x' ? cj + wq : cj + end + out * d;
            if (!this.inside(i, j)) continue;
            const h = this.H(i, j);
            if (h > 0) landish++;
            mx = Math.max(mx, h);
          }
          if (landish < 2) continue;
          if (mx > high + 0.5) { high = mx; highDist = d; }
        }
        if (highDist < 3 || high <= deck + 0.5) return;
        const drop = Math.min(6, Math.round(high - deck));
        if (drop < 1) return;
        const rampSign = -out;
        const start = end + out * highDist;
        const lat0 = (axis === 'x' ? cj : ci) - 1;
        const obj = { name: name + '引道', dir: axis, sign: rampSign, kind: 'ramp', low: deck, top: deck + drop, width: 3, cells: [], risePer: 1 };
        for (let s = 0; s < drop; s++) {
          const aa = start + rampSign * (s + 1);
          for (let q = 0; q < 3; q++) {
            const i = axis === 'x' ? aa : lat0 + q, j = axis === 'x' ? lat0 + q : aa;
            if (!this.inside(i, j) || i < 4 || i > N - 5 || j < 4 || j > N - 5) continue;
            const sb = drop - 1 - s;
            obj.cells.push([i, j, sb]);
            this.setH(i, j, deck + sb);
            this.land[this.idx(i, j)] = 1;
          }
        }
        if (obj.cells.length >= drop) this.ramps.push(obj);
      };
      /* approach disabled: was placing ramps at map edge */
      return br;
    };
    const riverAt = (j) => {
      const xs = [];
      for (let i = 5; i < N - 5; i++) {
        if (this.H(i, j) < 0 && this.H(i - 1, j) > 0) {
          let e = i; while (e < N - 5 && this.H(e, j) < 0) e++;
          if (e < N - 6 && this.H(e, j) > 0) xs.push(Math.round((i + e - 1) / 2));
        }
      }
      return xs;
    };
    for (const j of [56, 70, 80]) {
      const xs = riverAt(j);
      if (xs.length) addBridge({ 56: '北木橋', 70: '中木橋', 80: '南木橋' }[j], xs[0], j, 'x');
    }
    { const xs = riverAt(P.lake[1]); if (xs.length) addBridge('湖心橋', xs[0], P.lake[1], 'x'); }

    const addPlatform = (name, ci, cj, w, d, rise, stairDir) => {
      let base = -Infinity;
      for (let j = cj - 1; j < cj + d + 1; j++) for (let i = ci - 1; i < ci + w + 1; i++) {
        if (this.inside(i, j)) base = Math.max(base, this.H(i, j));
      }
      if (!Number.isFinite(base) || base < 1) base = 3;
      for (let j = cj - 1; j < cj + d + 1; j++) for (let i = ci - 1; i < ci + w + 1; i++) {
        if (this.inside(i, j) && this.H(i, j) > -1) { this.setH(i, j, base); this.land[this.idx(i, j)] = 1; }
      }
      const x0 = -HALF + ci * CELL, x1 = x0 + w * CELL, z0 = -HALF + cj * CELL, z1 = z0 + d * CELL;
      const top = base + rise;
      const pf = { name, x0, x1, z0, z1, top, base, ci, cj, w, d };
      this.platforms.push(pf);
      const steps = Math.max(2, Math.round(rise / 0.5));
      const st = { name: name + '樓梯', platform: pf, steps, dir: stairDir, kind: 'stair', stair: true, cells: [], base, top, low: base, risePer: 0.5, width: 2 };
      for (let s = 0; s < steps; s++) {
        // s=0 bottom furthest from platform; s=steps-1 top next to platform
        const dist = steps - 1 - s;
        for (let q = 0; q < 2; q++) {
          let i, j;
          if (stairDir === '+x') { i = ci + w + dist; j = cj + 1 + q; }
          else if (stairDir === '-x') { i = ci - 1 - dist; j = cj + 1 + q; }
          else if (stairDir === '+z') { j = cj + d + dist; i = ci + 1 + q; }
          else { j = cj - 1 - dist; i = ci + 1 + q; }
          st.cells.push([i, j, s]);
          if (this.inside(i, j)) { this.setH(i, j, base + (s + 1) * 0.5); this.land[this.idx(i, j)] = 1; }
        }
      }
      for (let dlt = 1; dlt <= 2; dlt++) for (let q = 0; q < 2; q++) {
        let i, j;
        if (stairDir === '+x') { i = ci + w + (steps - 1) + dlt; j = cj + 1 + q; }
        else if (stairDir === '-x') { i = ci - steps - dlt; j = cj + 1 + q; }
        else if (stairDir === '+z') { j = cj + d + (steps - 1) + dlt; i = ci + 1 + q; }
        else { j = cj - steps - dlt; i = ci + 1 + q; }
        if (this.inside(i, j) && this.H(i, j) < base) { this.setH(i, j, base); this.land[this.idx(i, j)] = 1; }
      }
      this.stairs.push(st);
      pf.stair = st;
      return pf;
    };
    addPlatform('湖畔高台', 48, 50, 4, 4, 3, '+x');
    addPlatform('南岸高台', 36, 92, 4, 3, 2.5, '-z');
    addPlatform('東岸高台', 95, 76, 3, 4, 3, '-x');
  }


  buildPOIs() {
    const P = this.P;
    const at = (c) => { const [x, z] = cellCenter(c[0], c[1]); return { x, z, y: this.groundAt(x, z) }; };
    this.pois.spawn = at(P.spawn);
    this.pois.shrines = [
      { name: '西北星輝神壇', ...at(P.shrineNW) },
      { name: '西林神壇', ...at(P.shrineW) },
      { name: '湖畔高台神壇', x: (this.platforms[0].x0 + this.platforms[0].x1) / 2 - 2.2, z: (this.platforms[0].z0 + this.platforms[0].z1) / 2 + 2.2, y: this.platforms[0].top },
    ];
    this.pois.portals = [
      { name: '東北虛空門', ...at(P.portalNE) },
      { name: '南塚虛空門', ...at([P.graveS[0] + 5, P.graveS[1] - 3]) },
      { name: '西岸虛空門', ...at([14, 76]) },
    ];
    this.pois.chests = [
      { ...at([P.chestHill[0] + 1, P.chestHill[1] - 1]) },
      { ...at([P.ruinE[0] - 2, P.ruinE[1] + 2]) },
      { ...at([P.graveS[0] - 4, P.graveS[1] + 2]) },
      { ...at([34, 30]) },
      { ...at([70, 70]) },
      { ...at([24, 44]) },
      { x: (this.platforms[2].x0 + this.platforms[2].x1) / 2, z: (this.platforms[2].z0 + this.platforms[2].z1) / 2, y: this.platforms[2].top },
      { ...at([P.portalNE[0] + 3, P.portalNE[1] + 3]) },
    ];
    this.pois.landmarks = [
      { name: '西北神壇', ...at(P.shrineNW) }, { name: '虛空門', ...at(P.portalNE) }, { name: '遺跡', ...at(P.ruinE) },
      { name: '南塚', ...at(P.graveS) }, { name: '湖泊', ...at([P.lake[0] + 6, P.lake[1]]) },
    ];
  }

  // ---------------- 碰撞查詢 ----------------
  // 地形表面高度（包括斜坡、樓梯），唔包括橋同平台
  terrainAt(x, z) {
    const [i, j] = cellOf(x, z);
    if (!this.inside(i, j)) return BOTTOM;
    for (const r of this.ramps) {
      for (const c of r.cells) if (c[0] === i && c[1] === j) {
        const s = c[2];
        const fx = (x + HALF) / CELL - i, fz = (z + HALF) / CELL - j;
        let t = r.dir === 'x' ? fx : fz;
        if (r.sign < 0) t = 1 - t;
        const rise = r.risePer || 1;
        return r.low + s * rise + t * rise;
      }
    }
    for (const r of this.stairs) {
      for (const c of r.cells) if (c[0] === i && c[1] === j) {
        if (r.platform) return this.h[j * N + i];
        const s = c[2];
        const rise = r.risePer || 0.5;
        const fx = (x + HALF) / CELL - i, fz = (z + HALF) / CELL - j;
        let t = r.dir === 'x' ? fx : fz;
        if (r.sign < 0) t = 1 - t;
        const base = r.low != null ? r.low : this.h[j * N + i] - s * rise;
        return base + s * rise + t * rise;
      }
    }
    return this.h[j * N + i];
  }


  onBridge(x, z) {
    for (const b of this.bridges) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return b;
    return null;
  }
  onPlatform(x, z) {
    for (const p of this.platforms) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return p;
    return null;
  }

  // 角色可以站立嘅最高表面（考慮角色腳底高度 feetY，可以行入橋底）
  groundAt(x, z, feetY = Infinity, stepUp = 0.6) {
    let g = this.terrainAt(x, z);
    const b = this.onBridge(x, z);
    if (b && feetY >= b.deck - stepUp && b.deck > g) g = b.deck;
    const p = this.onPlatform(x, z);
    if (p && feetY >= p.top - stepUp && p.top > g) g = p.top;
    if (this.walkSurfaces) {
      for (const s of this.walkSurfaces) {
        const ix = Math.floor((x - s.x0) / s.step), iz = Math.floor((z - s.z0) / s.step);
        if (ix < 0 || iz < 0 || ix >= s.nx || iz >= s.nz) continue;
        const h = s.hs[iz * s.nx + ix];
        if (h === h && h > g && feetY >= h - stepUp) g = h;
      }
    }
    return g;
  }

  isWater(x, z) { return this.terrainAt(x, z) < 0 && !this.onBridge(x, z); }
}
