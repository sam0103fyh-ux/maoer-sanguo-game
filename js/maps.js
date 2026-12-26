// 地圖：香港。桃園、赤壁已刪除。高度場／斜坡／樓梯／橋全部有碰撞。
import { N, CELL, HALF, SURF, cellCenter } from './world.js';

const WATER = -4;

function ctx(w) {
  const c = {
    w,
    fill(i0, j0, i1, j1, h, surf) {
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (!w.inside(i, j)) continue;
        const k = w.idx(i, j);
        w.h[k] = h; w.land[k] = h > 0 ? 1 : 0;
        if (surf != null) w.surf[k] = surf;
      }
    },
    paint(i0, j0, i1, j1, surf) {
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (w.inside(i, j) && w.h[w.idx(i, j)] > 0) w.surf[w.idx(i, j)] = surf;
    },
    ramp(name, dir, a0, toward, lat0, width, low, steps) {
      const sign = toward;
      const r = { name, dir, sign, low, steps, width, cells: [], risePer: 1, kind: 'ramp' };
      for (let s = 0; s < steps; s++) for (let q = 0; q < width; q++) {
        const a = a0 + toward * s;
        const i = dir === 'x' ? a : lat0 + q, j = dir === 'x' ? lat0 + q : a;
        if (!w.inside(i, j)) continue;
        r.cells.push([i, j, s]);
        w.setH(i, j, low + s); w.land[w.idx(i, j)] = 1; w.surf[w.idx(i, j)] = SURF.STONE;
      }
      w.ramps.push(r);
      return r;
    },
    stairs(name, dir, a0, toward, lat0, width, low, steps) {
      const sign = toward;
      const r = { name, dir, sign, low, steps, width, cells: [], risePer: 0.5, kind: 'stair', stair: true };
      for (let s = 0; s < steps; s++) for (let q = 0; q < width; q++) {
        const a = a0 + toward * s;
        const i = dir === 'x' ? a : lat0 + q, j = dir === 'x' ? lat0 + q : a;
        if (!w.inside(i, j)) continue;
        r.cells.push([i, j, s]);
        w.setH(i, j, low + (s + 1) * 0.5); w.land[w.idx(i, j)] = 1; w.surf[w.idx(i, j)] = SURF.STONE;
      }
      w.stairs.push(r);
      return r;
    },
    bridge(name, axis, a0, a1, lat0, width, deck) {
      const lo = -HALF + lat0 * CELL, hi = -HALF + (lat0 + width) * CELL;
      const s0 = -HALF + Math.min(a0, a1) * CELL, s1 = -HALF + (Math.max(a0, a1) + 1) * CELL;
      const b = axis === 'x'
        ? { name, x0: s0, x1: s1, z0: lo, z1: hi, deck, axis }
        : { name, x0: lo, x1: hi, z0: s0, z1: s1, deck, axis };
      w.bridges.push(b);
      return b;
    },
    at(i, j, y) { const [x, z] = cellCenter(i, j); return { x, z, y: y != null ? y : w.groundAt(x, z, 100) }; },
  };
  return c;
}

function base(w) {
  for (let k = 0; k < N * N; k++) { w.h[k] = WATER; w.land[k] = 0; w.surf[k] = SURF.GRASS; }
  w.pathCells = new Set();
  w.P = { graveS: [-50, -50] };
  w.decor = [];
  w.spawnZones = [];
  w.ships = [];
}

function purplePads(w, pads) {
  for (const [i, j] of pads) {
    for (let jj = j - 5; jj <= j + 5; jj++) for (let ii = i - 5; ii <= i + 5; ii++) {
      if (w.inside(ii, jj) && Math.hypot(ii - i, jj - j) < 5.5 && w.h[w.idx(ii, jj)] > 0) w.surf[w.idx(ii, jj)] = SURF.PURPLE;
    }
  }
}


// ---------------- 香港地圖：方塊地形，高低山坡同山谷，參考現有島嘅像素方塊 ----------------
export function generateHongKong(w) {
  base(w);
  const c = ctx(w);

  // 四周同南面維港係水
  for (let k = 0; k < N * N; k++) { w.h[k] = WATER; w.land[k] = 0; w.surf[k] = SURF.SAND; }
  c.fill(5, 5, 106, 93, 3, SURF.GRASS);

  // 南面海旁大道
  c.fill(5, 86, 106, 93, 3, SURF.STONE);
  c.paint(5, 86, 106, 87, SURF.SAND);
  c.paint(5, 92, 106, 93, SURF.SAND);

  // 中央山谷，由北面山頂落到海旁，比兩旁山低
  c.fill(48, 6, 63, 93, 3, SURF.DIRT);
  c.paint(52, 6, 59, 93, SURF.STONE);

  // 西面山：由南向北逐級升高
  c.fill(7, 74, 46, 85, 5, SURF.GRASS);
  c.fill(7, 52, 45, 73, 8, SURF.GRASS);
  c.fill(8, 30, 43, 51, 11, SURF.GRASS);
  c.fill(10, 6, 41, 29, 14, SURF.GRASS);

  // 東面山：更高，層級同西面錯開
  c.fill(65, 74, 104, 85, 6, SURF.GRASS);
  c.fill(66, 52, 104, 73, 9, SURF.GRASS);
  c.fill(68, 30, 103, 51, 12, SURF.GRASS);
  c.fill(70, 6, 102, 29, 16, SURF.GRASS);

  // 山谷兩側留斜坡位之前，先鋪橫街
  const street = (i0, j0, i1, j1) => c.paint(i0, j0, i1, j1, SURF.STONE);
  street(7, 78, 46, 81);     // 西下層橫街
  street(7, 60, 45, 63);     // 西中層橫街
  street(8, 38, 43, 41);     // 西高層橫街
  street(10, 16, 41, 19);    // 西山頂橫街
  street(65, 78, 104, 81);
  street(66, 60, 104, 63);
  street(68, 38, 103, 41);
  street(70, 16, 102, 19);
  street(5, 88, 106, 91);    // 電車路

  // 西面：海旁 3 → 下層 5 → 中層 8 → 高層 11 → 山頂 14
  c.ramp('西海旁斜路', 'z', 85, -1, 18, 6, 3, 2);
  c.stairs('西海旁石級', 'z', 85, -1, 32, 4, 3, 4);
  c.ramp('西下層斜路', 'z', 73, -1, 16, 6, 5, 3);
  c.stairs('西下層石級', 'z', 73, -1, 34, 4, 5, 6);
  c.ramp('西中層斜路', 'z', 51, -1, 18, 6, 8, 3);
  c.stairs('西中層石級', 'z', 51, -1, 32, 4, 8, 6);
  c.ramp('西高層斜路', 'z', 29, -1, 16, 6, 11, 3);
  c.stairs('西高層石級', 'z', 29, -1, 34, 4, 11, 6);

  // 東面：海旁 3 → 下層 6 → 中層 9 → 高層 12 → 山頂 16
  c.ramp('東海旁斜路', 'z', 85, -1, 78, 6, 3, 3);
  c.stairs('東海旁石級', 'z', 85, -1, 92, 4, 3, 6);
  c.ramp('東下層斜路', 'z', 73, -1, 76, 6, 6, 3);
  c.stairs('東下層石級', 'z', 73, -1, 94, 4, 6, 6);
  c.ramp('東中層斜路', 'z', 51, -1, 80, 6, 9, 3);
  c.stairs('東中層石級', 'z', 51, -1, 94, 4, 9, 6);
  c.ramp('東高層斜路', 'z', 29, -1, 78, 6, 12, 4);
  c.stairs('東高層石級', 'z', 29, -1, 94, 4, 12, 8);

  // 由山谷走上兩旁山腰，多條路線
  c.ramp('山谷西下斜路', 'x', 47, -1, 78, 5, 3, 2);
  c.ramp('山谷東下斜路', 'x', 64, +1, 78, 5, 3, 3);
  c.ramp('山谷西中斜路', 'x', 47, -1, 60, 5, 3, 5);
  c.stairs('山谷西中石級', 'x', 47, -1, 66, 4, 3, 10);
  c.ramp('山谷東中斜路', 'x', 64, +1, 60, 5, 3, 6);
  c.stairs('山谷東中石級', 'x', 64, +1, 68, 4, 3, 12);
  c.ramp('山谷西高斜路', 'x', 47, -1, 38, 5, 3, 8);
  c.ramp('山谷東高斜路', 'x', 64, +1, 38, 5, 3, 9);
  c.stairs('山谷西頂石級', 'x', 47, -1, 18, 4, 3, 22);
  c.ramp('山谷東頂斜路', 'x', 64, +1, 16, 6, 3, 13);

  // 跨谷天橋：上層路線，橋底山谷仍然行得
  c.bridge('中層跨谷天橋', 'x', 44, 68, 61, 4, 8);
  c.bridge('山頂跨谷天橋', 'x', 42, 70, 20, 4, 14);

  // 籃球場平台，放喺西中層
  c.paint(22, 54, 34, 59, SURF.RUIN);

  w.pois = {
    spawn: c.at(56, 90),
    shrines: [],
    portals: [],
    chests: [
      c.at(24, 80), c.at(86, 80), c.at(26, 62), c.at(88, 62),
      c.at(24, 40), c.at(86, 40), c.at(26, 18), c.at(86, 18),
      c.at(56, 48), c.at(18, 90), c.at(94, 90),
    ],
    landmarks: [
      { name: '海旁電車', ...c.at(40, 90) },
      { name: '中央山谷', ...c.at(56, 50) },
      { name: '西山頂', ...c.at(26, 16) },
      { name: '東山頂', ...c.at(86, 16) },
    ],
  };
  // 廢城改造：填走四周平面水邊，外圍改成延續嘅殘破地面，唔再似浮島
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = w.idx(i, j);
    if (w.h[k] > 0) continue;
    const edge = Math.min(i, j, N - 1 - i, N - 1 - j);
    const wobble = Math.sin(i * 0.37 + j * 0.11) + Math.sin(j * 0.29 - i * 0.17);
    let h = 2;
    if (edge < 2) h = 1;
    else if (wobble > 1.15) h = 3;
    else if (wobble < -1.25) h = 1;
    w.h[k] = h; w.land[k] = 1; w.surf[k] = SURF.GRASS;
  }

  // 打破對稱：梯田邊界改成不規則缺口同凸出，斜坡、石級、寶箱格唔郁
  const locked = new Set();
  for (const r of [...w.ramps, ...w.stairs]) for (const [i, j] of r.cells) {
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) locked.add((j + dj) * N + (i + di));
  }
  const chestCells = [[24, 80], [86, 80], [26, 62], [88, 62], [24, 40], [86, 40], [26, 18], [86, 18], [56, 48], [18, 90], [94, 90]];
  for (const [ci, cj] of chestCells) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) locked.add((cj + dj) * N + (ci + di));
  const canEdit = (i, j) => w.inside(i, j) && !locked.has(j * N + i) && w.h[w.idx(i, j)] > 0;
  const setCell = (i, j, h, surf) => {
    if (!canEdit(i, j)) return;
    const k = w.idx(i, j);
    w.h[k] = h; w.land[k] = 1;
    if (surf != null) w.surf[k] = surf;
  };

  // 西面梯田東緣：向山谷凸出或凹入，唔再一條直線
  const westEdge = [
    [74, 85, 46, 5, 3], [52, 73, 45, 8, 5], [30, 51, 43, 11, 8], [6, 29, 41, 14, 11],
  ];
  for (const [j0, j1, edge, high, low] of westEdge) {
    for (let j = j0; j <= j1; j++) {
      const wave = Math.sin(j * 0.55) * 2.2 + Math.sin(j * 0.21 + 1.7) * 1.6;
      const shift = Math.round(wave);
      if (shift > 0) {
        for (let s = 1; s <= shift; s++) setCell(edge + s, j, high, SURF.GRASS);
      } else if (shift < 0) {
        for (let s = 0; s < -shift; s++) setCell(edge - s, j, low, SURF.GRASS);
      }
    }
  }
  // 東面梯田西緣：另一組波形，同西面唔對稱
  const eastEdge = [
    [74, 85, 65, 6, 3], [52, 73, 66, 9, 6], [30, 51, 68, 12, 9], [6, 29, 70, 16, 12],
  ];
  for (const [j0, j1, edge, high, low] of eastEdge) {
    for (let j = j0; j <= j1; j++) {
      const wave = Math.sin(j * 0.41 + 2.2) * 2.4 + Math.cos(j * 0.17) * 1.3;
      const shift = Math.round(wave);
      if (shift > 0) {
        for (let s = 1; s <= shift; s++) setCell(edge - s, j, high, SURF.GRASS);
      } else if (shift < 0) {
        for (let s = 0; s < -shift; s++) setCell(edge + s, j, low, SURF.GRASS);
      }
    }
  }

  // 南北向梯級邊界亦整成參差
  const bands = [
    [7, 46, 74, 5, 3, 1], [7, 45, 52, 8, 5, -1], [8, 43, 30, 11, 8, 1],
    [65, 104, 74, 6, 3, -1], [66, 104, 52, 9, 6, 1], [68, 103, 30, 12, 9, -1],
  ];
  for (const [i0, i1, edge, high, low, dir] of bands) {
    for (let i = i0; i <= i1; i++) {
      const wave = Math.sin(i * 0.63 + edge) * 1.8 + Math.sin(i * 0.27 + dir) * 1.1;
      const shift = Math.round(wave);
      if (shift > 0) {
        for (let s = 1; s <= shift; s++) setCell(i, edge + dir * s, high, SURF.GRASS);
      } else if (shift < 0) {
        for (let s = 0; s < -shift; s++) setCell(i, edge - dir * s, low, SURF.GRASS);
      }
    }
  }

  // 中央山谷兩側再做成唔對稱寬窄
  for (let j = 8; j <= 90; j++) {
    const west = Math.round(Math.sin(j * 0.23) * 3 + Math.sin(j * 0.07 + 1) * 2);
    const east = Math.round(Math.cos(j * 0.19 + 0.6) * 3 + Math.sin(j * 0.11) * 2);
    if (west > 0) for (let s = 0; s < west; s++) setCell(48 + s, j, 3, SURF.DIRT);
    if (west < 0) for (let s = 0; s < -west; s++) {
      const i = 47 - s;
      if (canEdit(i, j)) setCell(i, j, Math.max(w.h[w.idx(i, j)], 5), SURF.GRASS);
    }
    if (east > 0) for (let s = 0; s < east; s++) setCell(63 - s, j, 3, SURF.DIRT);
    if (east < 0) for (let s = 0; s < -east; s++) {
      const i = 64 + s;
      if (canEdit(i, j)) setCell(i, j, Math.max(w.h[w.idx(i, j)], 6), SURF.GRASS);
    }
  }

  // 不規則街道：橫街斷開、錯位，另外加斜向窄巷
  const paintIf = (i, j, surf) => {
    if (!canEdit(i, j)) return;
    w.surf[w.idx(i, j)] = surf;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = w.idx(i, j);
    if (w.surf[k] !== SURF.STONE || w.h[k] <= 0) continue;
    // 原本筆直橫街同電車路：按位置打斷，留低斷續路面
    const gap = Math.sin(i * 0.73 + j * 0.19) + Math.cos(i * 0.31 - j * 0.47);
    if (gap > 1.05 && !(j >= 88 && j <= 91)) w.surf[k] = SURF.DIRT;
  }
  const alley = (pts, width, surf) => {
    for (let n = 0; n < pts.length - 1; n++) {
      const [i0, j0] = pts[n], [i1, j1] = pts[n + 1];
      const steps = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0), 1);
      for (let s = 0; s <= steps; s++) {
        const i = Math.round(i0 + (i1 - i0) * s / steps);
        const j = Math.round(j0 + (j1 - j0) * s / steps);
        for (let q = 0; q < width; q++) paintIf(i + q, j, surf);
      }
    }
  };
  alley([[12, 84], [18, 76], [15, 68], [22, 60], [19, 50], [27, 42], [24, 33], [31, 22]], 2, SURF.STONE);
  alley([[92, 84], [86, 75], [95, 66], [88, 57], [97, 47], [90, 36], [98, 26], [91, 14]], 2, SURF.STONE);
  alley([[40, 82], [46, 74], [42, 66], [47, 56]], 2, SURF.DIRT);
  alley([[72, 80], [67, 70], [73, 61], [68, 50], [74, 40]], 2, SURF.DIRT);
  alley([[8, 44], [14, 40], [11, 34], [17, 28]], 1, SURF.STONE);
  alley([[100, 58], [94, 52], [101, 45], [95, 38]], 1, SURF.STONE);

  // 廣場：唔對稱位置
  const plaza = (i0, j0, i1, j1) => {
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) paintIf(i, j, SURF.RUIN);
  };
  plaza(20, 66, 30, 72);
  plaza(78, 68, 90, 73);
  plaza(50, 44, 61, 52);
  plaza(14, 30, 22, 36);
  plaza(84, 24, 96, 31);

  // 外圍殘破地面加碎路，避免一整圈空白
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = w.idx(i, j);
    const outside = i < 5 || i > 106 || j < 5 || j > 93;
    if (!outside || w.h[k] <= 0) continue;
    const n = Math.sin(i * 0.51 + j * 0.33) + Math.sin(i * 0.13 - j * 0.62);
    if (n > 0.7) w.surf[k] = SURF.STONE;
    else if (n < -0.8) w.surf[k] = SURF.DIRT;
    else w.surf[k] = SURF.GRASS;
  }


  // ===== 重建：天台平台、下沉通道、高行人路 =====
  const H = (i, j) => w.h[w.idx(i, j)];
  const reserved = new Set();
  for (const r of [...w.ramps, ...w.stairs]) for (const [i, j] of r.cells) {
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) reserved.add((j + dj) * N + (i + di));
  }
  for (const b of w.bridges) {
    const i0 = Math.floor((b.x0 + 112) / 2) - 1, i1 = Math.ceil((b.x1 + 112) / 2) + 1;
    const j0 = Math.floor((b.z0 + 112) / 2) - 1, j1 = Math.ceil((b.z1 + 112) / 2) + 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) reserved.add(j * N + i);
  }
  const reserve = (i0, j0, i1, j1) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) reserved.add(j * N + i); };
  const flatRect = (i0, j0, i1, j1) => {
    let h0 = null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!w.inside(i, j) || reserved.has(j * N + i) || H(i, j) <= 0) return null;
      if (h0 == null) h0 = H(i, j);
      else if (Math.abs(H(i, j) - h0) > 0.01) return null;
    }
    return h0;
  };
  const addRamp = (name, dir, a0, toward, lat0, width, low, steps, risePer) => {
    const r = { name, dir, sign: toward, low, steps, width, cells: [], risePer, kind: 'ramp' };
    for (let s = 0; s < steps; s++) for (let q = 0; q < width; q++) {
      const a = a0 + toward * s;
      const i = dir === 'x' ? a : lat0 + q, j = dir === 'x' ? lat0 + q : a;
      if (!w.inside(i, j)) continue;
      r.cells.push([i, j, s]);
      w.setH(i, j, low + s * risePer);
      w.surf[w.idx(i, j)] = SURF.STONE;
    }
    w.ramps.push(r);
    return r;
  };
  const roofs = [];
  const roof = (name, i0, j0, i1, j1, rise, axis) => {
    const steps = Math.round(rise);
    let st1, st2;
    if (axis === 'z') { st1 = [i0, j1 + 1, i1, j1 + steps]; st2 = [i0, j0 - steps, i1, j0 - 1]; }
    else { st1 = [i1 + 1, j0, i1 + steps, j1]; st2 = [i0 - steps, j0, i0 - 1, j1]; }
    const g = flatRect(i0, j0, i1, j1);
    const g1 = flatRect(st1[0], st1[1], st1[2], st1[3]);
    const g2 = flatRect(st2[0], st2[1], st2[2], st2[3]);
    if (g == null || g1 == null || g2 == null || g1 !== g || g2 !== g) return null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = w.idx(i, j); w.h[k] = g + rise; w.surf[k] = SURF.RUIN; }
    const width = axis === 'z' ? i1 - i0 + 1 : j1 - j0 + 1;
    if (axis === 'z') {
      addRamp(name + '南斜路', 'z', j1 + steps, -1, i0, width, g, steps, 1);
      addRamp(name + '北斜路', 'z', j0 - steps, +1, i0, width, g, steps, 1);
    } else {
      addRamp(name + '東斜路', 'x', i1 + steps, -1, j0, width, g, steps, 1);
      addRamp(name + '西斜路', 'x', i0 - steps, +1, j0, width, g, steps, 1);
    }
    reserve(Math.min(i0, st1[0], st2[0]) - 1, Math.min(j0, st1[1], st2[1]) - 1, Math.max(i1, st1[2], st2[2]) + 1, Math.max(j1, st1[3], st2[3]) + 1);
    const r = { name, ok: true, i0, j0, i1, j1, top: g + rise, ground: g };
    roofs.push(r);
    return r;
  };
  const roofPlan = [
    ['西南天台', 12, 76, 16, 80, 4, 'z'],
    ['東南天台', 95, 76, 99, 80, 4, 'z'],
    ['西中天台', 24, 55, 28, 59, 4, 'z'],
    ['東中天台', 80, 55, 84, 59, 4, 'z'],
    ['西高天台', 12, 34, 16, 38, 4, 'z'],
    ['東高天台', 95, 34, 99, 38, 4, 'z'],
    ['西北天台', 14, 8, 18, 12, 4, 'z'],
    ['東北天台', 92, 15, 96, 19, 4, 'x'],
    ['南灣西天台', 20, 97, 24, 101, 3, 'x'],
    ['南灣東天台', 84, 97, 88, 101, 3, 'x'],
    ['山谷北天台', 53, 32, 57, 36, 3, 'z'],
    ['西南天台', 26, 76, 30, 80, 3, 'x'],
    ['東南天台', 82, 76, 86, 80, 3, 'x'],
  ];
  for (const rp of roofPlan) {
    let done = roof(...rp);
    if (!done) {
      const [, i0, j0, i1, j1, rise, axis] = rp;
      outer: for (let rad = 1; rad <= 8; rad++) for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const t2 = roof(rp[0], i0 + di, j0 + dj, i1 + di, j1 + dj, rise, axis);
        if (t2) { done = t2; break outer; }
      }
    }
    if (!done) roofs.push({ name: rp[0], ok: false });
  }

  const sunk = [];
  const sunken = (name, i0, j0, i1, j1, depth) => {
    const horiz = (i1 - i0) >= (j1 - j0);
    const all = horiz ? [i0 - depth, j0, i1 + depth, j1] : [i0, j0 - depth, i1, j1 + depth];
    const g = flatRect(all[0], all[1], all[2], all[3]);
    if (g == null) { sunk.push({ name, ok: false }); return; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = w.idx(i, j); w.h[k] = g - depth; w.surf[k] = SURF.STONE; }
    if (horiz) {
      addRamp(name + '西斜路', 'x', i0 - 1, -1, j0, j1 - j0 + 1, g - depth, depth, 1);
      addRamp(name + '東斜路', 'x', i1 + 1, +1, j0, j1 - j0 + 1, g - depth, depth, 1);
    } else {
      addRamp(name + '北斜路', 'z', j0 - 1, -1, i0, i1 - i0 + 1, g - depth, depth, 1);
      addRamp(name + '南斜路', 'z', j1 + 1, +1, i0, i1 - i0 + 1, g - depth, depth, 1);
    }
    reserve(all[0] - 1, all[1] - 1, all[2] + 1, all[3] + 1);
    sunk.push({ name, ok: true, g, depth, i0, j0, i1, j1 });
  };
  const trySunken = (name, i0, j0, i1, j1, depth) => {
    for (let rad = 0; rad <= 10; rad++) for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
      const before = sunk.length;
      sunken(name, i0 + di, j0 + dj, i1 + di, j1 + dj, depth);
      if (sunk[sunk.length - 1].ok) return;
      sunk.length = before;
    }
    sunk.push({ name, ok: false });
  };
  trySunken('西下沉通道', 20, 64, 23, 70, 2);
  trySunken('東下沉通道', 88, 44, 91, 49, 2);
  trySunken('南灣下沉通道', 34, 104, 46, 106, 1);
  sunken('北面下沉通道', 56, 8, 59, 13, 1);

  const walks = [];
  const raisedWalk = (name, i0, j0, i1, j1) => {
    const horiz = (i1 - i0) >= (j1 - j0);
    const all = horiz ? [i0 - 1, j0, i1 + 1, j1] : [i0, j0 - 1, i1, j1 + 1];
    const g = flatRect(all[0], all[1], all[2], all[3]);
    if (g == null) { walks.push({ name, ok: false }); return; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = w.idx(i, j); w.h[k] = g + 1; w.surf[k] = SURF.STONE; }
    if (horiz) {
      addRamp(name + '西斜', 'x', i0 - 1, +1, j0, j1 - j0 + 1, g, 1, 1);
      addRamp(name + '東斜', 'x', i1 + 1, -1, j0, j1 - j0 + 1, g, 1, 1);
    } else {
      addRamp(name + '北斜', 'z', j0 - 1, +1, i0, i1 - i0 + 1, g, 1, 1);
      addRamp(name + '南斜', 'z', j1 + 1, -1, i0, i1 - i0 + 1, g, 1, 1);
    }
    reserve(all[0] - 1, all[1] - 1, all[2] + 1, all[3] + 1);
    walks.push({ name, ok: true, g, i0, j0, i1, j1 });
  };
  const tryWalk = (name, i0, j0, i1, j1) => {
    for (let rad = 0; rad <= 8; rad++) for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
      const before = walks.length;
      raisedWalk(name, i0 + di, j0 + dj, i1 + di, j1 + dj);
      if (walks[walks.length - 1].ok) return;
      walks.length = before;
    }
    walks.push({ name, ok: false });
  };
  tryWalk('西下層高行人路', 14, 82, 22, 83);
  tryWalk('東下層高行人路', 90, 82, 98, 83);
  raisedWalk('西中層高行人路', 36, 56, 38, 62);
  raisedWalk('東中層高行人路', 72, 56, 74, 62);
  tryWalk('南灣高行人路', 60, 105, 72, 106);

  w.hkRoofs = roofs;
  w.hkSunk = sunk;
  w.hkWalks = walks;

  const okRoofs = roofs.filter(r => r.ok);
  w.pois.chests = okRoofs.map(r => {
    const i = Math.floor((r.i0 + r.i1) / 2), j = Math.floor((r.j0 + r.j1) / 2);
    const x = -112 + (i + 0.5) * 2, z = -112 + (j + 0.5) * 2;
    return { x, z, y: w.groundAt(x, z) };
  });
  // 左上一帶西面山靠山谷有個凹坑：坑底 8，南面同東南出口係 11，相差 3，跳唔返出。
  // 坑底升高到 9，仍然凹入，但南面同東南相差 2，跳得返出，有兩條出路。
  for (let j = 28; j <= 30; j++) for (let i = 39; i <= 41; i++) {
    const k = w.idx(i, j);
    if (w.h[k] === 8) w.h[k] = 9;
  }

  w.theme = 'hongkong';
  w.decor = [];
}
