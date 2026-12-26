// 橋、平台、樹木、石、火把、柱、路障、神壇、寶箱、傳送門：全部真正三維幾何，並登記碰撞
import * as THREE from 'three';
import { T } from './textures.js';
import { MB } from './terrainmesh.js';
import { CELL, HALF, N, cellOf } from './world.js';

// 將一個長方體加入 MB，可選每面貼圖；支援繞 Y 旋轉
// 香港地圖：長方塊拆成每格一段，令貼圖重複留喺同一格圖集入面，唔會重複到隔籬綠色圖塊
let HK_TILE_SPLIT = false;
export function box(mb, cx, cy, cz, sx, sy, sz, tiles, shade = 1, rotY = 0) {
  if (HK_TILE_SPLIT && rotY === 0 && Math.max(sx, sy, sz) > 2.001) {
    const nx = Math.max(1, Math.ceil(sx / 2 - 0.001)), ny = Math.max(1, Math.ceil(sy / 2 - 0.001)), nz = Math.max(1, Math.ceil(sz / 2 - 0.001));
    if (nx * ny * nz > 1) {
      const px = sx / nx, py = sy / ny, pz = sz / nz;
      for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) for (let c = 0; c < nz; c++) {
        box(mb, cx - sx / 2 + (a + 0.5) * px, cy - sy / 2 + (b + 0.5) * py, cz - sz / 2 + (c + 0.5) * pz, px, py, pz, tiles, shade, 0);
      }
      return;
    }
  }
  const t = typeof tiles === 'number' ? { top: tiles, side: tiles, bottom: tiles } : tiles;
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
  const x0 = -hx, x1 = hx, y0 = -hy, y1 = hy, z0 = -hz, z1 = hz;
  mb.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), t.top, shade);           // +y
  mb.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), t.bottom, shade * 0.5);   // -y
  mb.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), t.side, shade * 0.92);    // +z
  mb.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), t.side, shade * 0.72);    // -z
  mb.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), t.side, shade * 0.84);    // +x
  mb.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), t.side, shade * 0.76);    // -x
}

function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function buildProps(world, atlasTex) {
  HK_TILE_SPLIT = world.map === 'hongkong';
  const rnd = mulberry(777);
  const mb = new MB();
  const colliders = [];  // 圓柱障礙 {x,z,r,base,top}
  const blockers = [];   // 長方形障礙（欄杆等）{x0,x1,z0,z1,base,top}
  const animated = [];   // 需要動畫嘅物件
  const lights = [];

  // ---------- 橋 ----------
  for (const b of world.bridges) {
    const th = 0.6;
    const y = b.deck;
    box(mb, (b.x0 + b.x1) / 2, y - th / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, th, b.z1 - b.z0, { top: T.WOOD, side: T.WOOD_DARK, bottom: T.WOOD_DARK });
    // 橫樑
    const along = b.axis === 'x';
    const len = along ? b.x1 - b.x0 : b.z1 - b.z0;
    const n = Math.max(2, Math.floor(len / 4));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (along) box(mb, b.x0 + len * t, y - th - 0.25, (b.z0 + b.z1) / 2, 0.5, 0.5, b.z1 - b.z0 + 0.4, T.WOOD_DARK);
      else box(mb, (b.x0 + b.x1) / 2, y - th - 0.25, b.z0 + len * t, b.x1 - b.x0 + 0.4, 0.5, 0.5, T.WOOD_DARK);
    }
    // 欄杆 + 柱
    const railH = 1.3;
    const posts = Math.max(2, Math.round(len / 3));
    for (let k = 0; k <= posts; k++) {
      const t = k / posts;
      if (along) {
        const x = b.x0 + len * t;
        box(mb, x, y + railH / 2, b.z0 + 0.2, 0.35, railH, 0.35, T.WOOD_DARK);
        box(mb, x, y + railH / 2, b.z1 - 0.2, 0.35, railH, 0.35, T.WOOD_DARK);
      } else {
        const z = b.z0 + len * t;
        box(mb, b.x0 + 0.2, y + railH / 2, z, 0.35, railH, 0.35, T.WOOD_DARK);
        box(mb, b.x1 - 0.2, y + railH / 2, z, 0.35, railH, 0.35, T.WOOD_DARK);
      }
    }
    if (along) {
      box(mb, (b.x0 + b.x1) / 2, y + railH, b.z0 + 0.2, len, 0.25, 0.3, T.WOOD);
      box(mb, (b.x0 + b.x1) / 2, y + railH * 0.55, b.z0 + 0.2, len, 0.18, 0.2, T.WOOD);
      box(mb, (b.x0 + b.x1) / 2, y + railH, b.z1 - 0.2, len, 0.25, 0.3, T.WOOD);
      box(mb, (b.x0 + b.x1) / 2, y + railH * 0.55, b.z1 - 0.2, len, 0.18, 0.2, T.WOOD);
      blockers.push({ x0: b.x0, x1: b.x1, z0: b.z0 - 0.1, z1: b.z0 + 0.45, base: y - 1, top: y + railH });
      blockers.push({ x0: b.x0, x1: b.x1, z0: b.z1 - 0.45, z1: b.z1 + 0.1, base: y - 1, top: y + railH });
    } else {
      box(mb, b.x0 + 0.2, y + railH, (b.z0 + b.z1) / 2, 0.3, 0.25, len, T.WOOD);
      box(mb, b.x0 + 0.2, y + railH * 0.55, (b.z0 + b.z1) / 2, 0.2, 0.18, len, T.WOOD);
      box(mb, b.x1 - 0.2, y + railH, (b.z0 + b.z1) / 2, 0.3, 0.25, len, T.WOOD);
      box(mb, b.x1 - 0.2, y + railH * 0.55, (b.z0 + b.z1) / 2, 0.2, 0.18, len, T.WOOD);
      blockers.push({ x0: b.x0 - 0.1, x1: b.x0 + 0.45, z0: b.z0, z1: b.z1, base: y - 1, top: y + railH });
      blockers.push({ x0: b.x1 - 0.45, x1: b.x1 + 0.1, z0: b.z0, z1: b.z1, base: y - 1, top: y + railH });
    }
    // 橋躉：由橋底落到谷底
    const mid = along ? (b.x0 + b.x1) / 2 : (b.z0 + b.z1) / 2;
    const bottom = -4;
    if (along) for (const zz of [b.z0 + 0.6, b.z1 - 0.6]) box(mb, mid, (y - th + bottom) / 2, zz, 0.7, y - th - bottom, 0.7, T.WOOD_DARK);
    else for (const xx of [b.x0 + 0.6, b.x1 - 0.6]) box(mb, xx, (y - th + bottom) / 2, mid, 0.7, y - th - bottom, 0.7, T.WOOD_DARK);
  }

  // ---------- 平台 ----------
  for (const p of world.platforms) {
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    const hgt = p.top - p.base;
    box(mb, cx, p.base + hgt / 2 - 0.0, cz, p.x1 - p.x0, hgt, p.z1 - p.z0, { top: T.RUIN, side: T.BRICK, bottom: T.STONE });
    // 頂部邊框
    const w = p.x1 - p.x0, d = p.z1 - p.z0;
    box(mb, cx, p.top + 0.15, p.z0 + 0.25, w, 0.3, 0.5, T.STONE, 1.05);
    box(mb, cx, p.top + 0.15, p.z1 - 0.25, w, 0.3, 0.5, T.STONE, 1.05);
    box(mb, p.x0 + 0.25, p.top + 0.15, cz, 0.5, 0.3, d, T.STONE, 1.05);
    box(mb, p.x1 - 0.25, p.top + 0.15, cz, 0.5, 0.3, d, T.STONE, 1.05);
    // 平台側面實心；頂面可企。登記障礙時略縮入，樓梯入口唔封死
    const inset = 0.15;
    blockers.push({ x0: p.x0 + inset, x1: p.x1 - inset, z0: p.z0 + inset, z1: p.z1 - inset, base: p.base - 1, top: p.top - 0.05, platform: p });
  }

  // ---------- 地標物件 ----------
  const poi = world.pois;
  const occupied = [];
  const occupy = (x, z, r) => occupied.push({ x, z, r });
  const free = (x, z, r) => {
    for (const o of occupied) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
    if (world.onBridge(x, z) || world.onPlatform(x, z)) return false;
    for (const b of world.bridges) if (x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3) return false;
    for (const p of world.platforms) if (x > p.x0 - 8 && x < p.x1 + 8 && z > p.z0 - 8 && z < p.z1 + 8) return false;
    const [i, j] = cellOf(x, z);
    for (const rr of [...world.ramps, ...world.stairs]) for (const [ci, cj] of rr.cells) if (Math.abs(ci - i) <= 1 && Math.abs(cj - j) <= 1) return false;
    if (world.pathCells.has(j * N + i)) return false;
    return true;
  };

  // 神壇
  world.shrines = [];
  poi.shrines.forEach((s, idx) => {
    const y = s.y;
    box(mb, s.x, y + 0.25, s.z, 6, 0.5, 6, { top: T.RUIN, side: T.STONE, bottom: T.STONE });
    box(mb, s.x, y + 0.7, s.z, 4.2, 0.4, 4.2, { top: T.STONE, side: T.RUIN, bottom: T.STONE });
    box(mb, s.x, y + 2.2, s.z, 1.6, 2.6, 1.6, T.RUIN);
    box(mb, s.x, y + 3.7, s.z, 2.2, 0.4, 2.2, T.STONE);
    for (const [dx, dz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) {
      box(mb, s.x + dx, y + 1.6, s.z + dz, 0.7, 2.4, 0.7, T.RUIN);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.35), new THREE.MeshBasicMaterial({ color: 0x7ffcff }));
      fl.position.set(s.x + dx, y + 3.1, s.z + dz); animated.push({ mesh: fl, kind: 'flame', phase: rnd() * 6 });
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0x66f0ff }));
    crystal.position.set(s.x, y + 4.8, s.z);
    animated.push({ mesh: crystal, kind: 'crystal', phase: idx });
    colliders.push({ x: s.x, z: s.z, r: 1.1, base: y, top: y + 4 });
    occupy(s.x, z0(s.z), 5);
    world.shrines.push({ ...s, idx, used: false, crystal });
  });
  function z0(z) { return z; }

  // 傳送門
  world.portals = [];
  poi.portals.forEach((p, idx) => {
    const y = p.y;
    const R = 3.2;
    // 石環
    const seg = 14;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const px = p.x + Math.cos(a) * R, py = y + R + 0.6 + Math.sin(a) * R;
      box(mb, px, py, p.z, 1.3, 1.3, 1.6, T.DARKSTONE, 0.9 + (k % 3) * 0.08, 0);
    }
    for (let k = 0; k < 8; k++) box(mb, p.x - 3 + rnd() * 6, y + 0.4, p.z - 1 + rnd() * 3, 1 + rnd(), 0.8, 1 + rnd(), T.DARKSTONE, 0.9, rnd());
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R - 0.3, 24), new THREE.MeshBasicMaterial({ color: 0xb040ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    disc.position.set(p.x, y + R + 0.6, p.z + 0.05);
    const disc2 = new THREE.Mesh(new THREE.CircleGeometry(R * 0.55, 20), new THREE.MeshBasicMaterial({ color: 0xf0a0ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    disc2.position.set(p.x, y + R + 0.6, p.z + 0.1);
    animated.push({ mesh: disc, kind: 'portal', phase: idx }); animated.push({ mesh: disc2, kind: 'portal2', phase: idx });
    world.portals.push({ ...p, idx });
    occupy(p.x, p.z, 6);
  });

  // 寶箱
  world.chests = [];
  poi.chests.forEach((c, idx) => {
    const g = new THREE.Group();
    const cm = new MB();
    box(cm, 0, 0.55, 0, 1.8, 1.1, 1.2, { top: T.WOOD, side: T.WOOD, bottom: T.WOOD_DARK });
    box(cm, 0, 0.55, 0.61, 0.35, 0.45, 0.08, T.GOLD);
    box(cm, -0.6, 0.55, 0, 0.15, 1.12, 1.22, T.GOLD);
    box(cm, 0.6, 0.55, 0, 0.15, 1.12, 1.22, T.GOLD);
    const base = new THREE.Mesh(cm.geo(), new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true }));
    const lm = new MB();
    box(lm, 0, 0.2, -0.6, 1.84, 0.4, 1.24, { top: T.WOOD, side: T.WOOD_DARK, bottom: T.WOOD });
    box(lm, 0, 0.1, 0.02, 0.36, 0.3, 0.06, T.GOLD);
    const lid = new THREE.Mesh(lm.geo(), base.material);
    lid.position.set(0, 1.1, 0);
    g.add(base); g.add(lid);
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = rnd() * 6.28;
    g.castShadow = true;
    world.chests.push({ ...c, idx, opened: false, group: g, lid });
    occupy(c.x, c.z, 2.5);
    colliders.push({ x: c.x, z: c.z, r: 0.9, base: c.y, top: c.y + 1.4 });
  });

  // ---------- 散佈物件 ----------
  const trees = [];
  const tryPlace = (count, r, fn, margin = 0) => {
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 30) {
      tries++;
      const x = (rnd() * 2 - 1) * (HALF - 4), z = (rnd() * 2 - 1) * (HALF - 4);
      const [i, j] = cellOf(x, z);
      if (!world.inside(i, j) || !world.land[j * N + i]) continue;
      const h = world.terrainAt(x, z);
      if (h < 1.5) continue;
      // 太平或者太斜唔放：檢查附近高度
      let ok = true;
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (Math.abs(world.terrainAt(x + dx, z + dz) - h) > 0.6) ok = false;
      if (!ok || !free(x, z, r + margin)) continue;
      fn(x, h, z); occupy(x, z, r); placed++;
    }
    return placed;
  };

  const treeCount = world.theme ? 0 : tryPlace(150, 1.3, (x, h, z) => {
    const pine = rnd() < 0.45;
    const s = 0.8 + rnd() * 0.6;
    if (pine) {
      box(mb, x, h + 1.5 * s, z, 0.7 * s, 3 * s, 0.7 * s, T.BARK);
      box(mb, x, h + 3.2 * s, z, 3.6 * s, 1.4 * s, 3.6 * s, T.LEAF_DARK);
      box(mb, x, h + 4.5 * s, z, 2.7 * s, 1.3 * s, 2.7 * s, T.LEAF_DARK);
      box(mb, x, h + 5.7 * s, z, 1.7 * s, 1.3 * s, 1.7 * s, T.LEAF);
      box(mb, x, h + 6.7 * s, z, 0.8 * s, 0.9 * s, 0.8 * s, T.LEAF);
    } else {
      box(mb, x, h + 1.8 * s, z, 0.9 * s, 3.6 * s, 0.9 * s, T.BARK);
      box(mb, x, h + 4.4 * s, z, 4.2 * s, 2.2 * s, 4.2 * s, T.LEAF);
      box(mb, x + 0.9 * s, h + 5.6 * s, z - 0.5 * s, 2.6 * s, 1.4 * s, 2.6 * s, T.LEAF);
      box(mb, x - 1.2 * s, h + 4.6 * s, z + 0.8 * s, 2.0 * s, 1.6 * s, 2.0 * s, T.LEAF_DARK);
    }
    colliders.push({ x, z, r: 0.55 * s, base: h, top: h + 4, camTop: h + 7.5 * s });
    trees.push({ x, z });
  });
  if (!world.theme) tryPlace(70, 1.2, (x, h, z) => {
    const s = 0.6 + rnd() * 1.1;
    box(mb, x, h + 0.45 * s, z, 1.8 * s, 0.9 * s, 1.5 * s, T.STONE, 0.95, rnd() * 3);
    if (rnd() < 0.5) box(mb, x + 0.4, h + 1.0 * s, z - 0.2, 1.0 * s, 0.7 * s, 0.9 * s, T.MOSSY, 1, rnd() * 3);
    colliders.push({ x, z, r: 0.9 * s, base: h, top: h + 1.2 * s });
  });
  // 石柱／遺跡柱
  if (!world.theme) tryPlace(26, 1.0, (x, h, z) => {
    const hh = 2.5 + rnd() * 3;
    box(mb, x, h + 0.3, z, 1.8, 0.6, 1.8, T.RUIN);
    box(mb, x, h + hh / 2 + 0.4, z, 1.1, hh, 1.1, T.RUIN, 1, rnd() < 0.3 ? 0.2 : 0);
    if (rnd() < 0.6) box(mb, x, h + hh + 0.6, z, 1.5, 0.4, 1.5, T.STONE);
    colliders.push({ x, z, r: 0.8, base: h, top: h + hh });
  });
  // 木欄路障
  if (!world.theme) tryPlace(22, 2.2, (x, h, z) => {
    const rot = rnd() < 0.5 ? 0 : Math.PI / 2;
    for (const o of [-1.6, 1.6]) box(mb, x + (rot ? 0 : o), h + 0.8, z + (rot ? o : 0), 0.3, 1.6, 0.3, T.WOOD_DARK);
    box(mb, x, h + 1.2, z, rot ? 0.2 : 3.8, 0.25, rot ? 3.8 : 0.2, T.WOOD);
    box(mb, x, h + 0.6, z, rot ? 0.2 : 3.8, 0.25, rot ? 3.8 : 0.2, T.WOOD);
    if (rot) blockers.push({ x0: x - 0.25, x1: x + 0.25, z0: z - 1.9, z1: z + 1.9, base: h, top: h + 1.5 });
    else blockers.push({ x0: x - 1.9, x1: x + 1.9, z0: z - 0.25, z1: z + 0.25, base: h, top: h + 1.5 });
  });
  // 火把
  const torches = [];
  const torchAt = (x, z) => {
    const h = world.terrainAt(x, z);
    if (h < 1) return;
    box(mb, x, h + 1.1, z, 0.3, 2.2, 0.3, T.WOOD_DARK);
    box(mb, x, h + 2.3, z, 0.6, 0.35, 0.6, T.DARKSTONE);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshBasicMaterial({ color: 0xffa030 }));
    fl.position.set(x, h + 2.75, z);
    animated.push({ mesh: fl, kind: 'flame', phase: rnd() * 6 });
    torches.push({ x, y: h + 2.7, z });
    colliders.push({ x, z, r: 0.25, base: h, top: h + 2.2 });
  };
  for (const s of poi.shrines) { torchAt(s.x - 4.2, s.z + 3.6); torchAt(s.x + 4.2, s.z + 3.6); }
  for (const b of world.bridges) {
    if (b.axis === 'x') { torchAt(b.x0 - 1.2, b.z0 - 1.2); torchAt(b.x1 + 1.2, b.z1 + 1.2); }
    else { torchAt(b.x0 - 1.2, b.z0 - 1.2); torchAt(b.x1 + 1.2, b.z1 + 1.2); }
  }
  torchAt(poi.spawn.x - 5, poi.spawn.z - 4); torchAt(poi.spawn.x + 5, poi.spawn.z - 4);
  // 墓碑（南塚）
  const gs = world.P.graveS;
  for (let k = 0; k < 40; k++) {
    const i = gs[0] - 8 + Math.floor(rnd() * 16), j = gs[1] - 7 + Math.floor(rnd() * 14);
    const x = -HALF + (i + 0.5) * CELL, z = -HALF + (j + 0.5) * CELL;
    const h = world.terrainAt(x, z);
    if (h < 1 || !free(x, z, 0.8)) continue;
    box(mb, x, h + 0.7, z, 1.0, 1.4, 0.35, T.GRAVEL, 0.95, (rnd() - 0.5) * 0.4);
    box(mb, x, h + 1.45, z, 0.6, 0.3, 0.36, T.GRAVEL);
    occupy(x, z, 1.0);
  }
  // 花草
  if (!world.theme) tryPlace(160, 0.4, (x, h, z) => {
    const col = [T.LEAF, T.LEAF_DARK][Math.floor(rnd() * 2)];
    box(mb, x, h + 0.25, z, 0.5, 0.5, 0.5, col, 1.1, rnd());
  });

  // ---------- 新地圖主題裝飾（桃園 / 赤壁） ----------
  if (world.theme) {
    const lamp = (x, z, tall = 1) => {
      const h = world.terrainAt(x, z); if (h < 0.5) return;
      box(mb, x, h + 0.2, z, 1.1, 0.4, 1.1, T.STONE);
      box(mb, x, h + 1.1 * tall, z, 0.45, 1.6 * tall, 0.45, T.STONE, 0.95);
      box(mb, x, h + 2.05 * tall, z, 1.0, 0.7, 1.0, T.STONE, 1.05);
      box(mb, x, h + 2.5 * tall, z, 1.4, 0.25, 1.4, T.DARKSTONE);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), new THREE.MeshBasicMaterial({ color: 0xffc060 }));
      fl.position.set(x, h + 2.05 * tall, z); animated.push({ mesh: fl, kind: 'flame', phase: rnd() * 6 });
      colliders.push({ x, z, r: 0.55, base: h, top: h + 2.6 });
    };
    const flag = (x, z, col = T.RED_CLOTH, hh = 6) => {
      const h = world.groundAt(x, z, 100); if (h < 0.5) return;
      box(mb, x, h + hh / 2, z, 0.3, hh, 0.3, T.WOOD_DARK);
      box(mb, x + 0.95, h + hh - 1.1, z, 1.7, 1.6, 0.08, col, 1.1);
      box(mb, x, h + hh + 0.15, z, 0.45, 0.3, 0.45, T.GOLD);
      colliders.push({ x, z, r: 0.25, base: h, top: h + hh });
    };
    const peach = (x, z) => {
      const h = world.terrainAt(x, z); const s = 0.85 + rnd() * 0.4;
      box(mb, x, h + 1.3 * s, z, 0.7 * s, 2.6 * s, 0.7 * s, T.BARK);
      box(mb, x, h + 3.3 * s, z, 3.8 * s, 1.8 * s, 3.8 * s, T.PEACH, 1.2);
      box(mb, x + 0.8 * s, h + 4.4 * s, z - 0.4 * s, 2.4 * s, 1.1 * s, 2.4 * s, T.PEACH, 1.3);
      box(mb, x - 1.0 * s, h + 3.6 * s, z + 0.7 * s, 1.8 * s, 1.0 * s, 1.8 * s, T.PEACH, 1.1);
      box(mb, x + 0.2 * s, h + 2.6 * s, z + 1.2 * s, 1.2 * s, 0.6 * s, 1.0 * s, T.LEAF, 1.0);
      colliders.push({ x, z, r: 0.5 * s, base: h, top: h + 3, camTop: h + 5.5 * s });
    };
    const bamboo = (x, z) => {
      const h = world.terrainAt(x, z);
      for (let k = 0; k < 4; k++) {
        const ox = (rnd() - 0.5) * 1.6, oz = (rnd() - 0.5) * 1.6, hh = 6 + rnd() * 3;
        box(mb, x + ox, h + hh / 2, z + oz, 0.28, hh, 0.28, T.LEAF, 1.15);
        box(mb, x + ox, h + hh * 0.45, z + oz, 0.34, 0.15, 0.34, T.LEAF_DARK);
        box(mb, x + ox + 0.5, h + hh - 0.6, z + oz, 1.2, 0.25, 0.5, T.LEAF, 1.2);
      }
      colliders.push({ x, z, r: 0.7, base: h, top: h + 6, camTop: h + 9 });
    };
    const pavilion = (x, z, small) => {
      const h = world.groundAt(x, z, 100); const s = small ? 0.75 : 1;
      box(mb, x, h + 0.3, z, 9 * s, 0.6, 9 * s, { top: T.STONE, side: T.RUIN, bottom: T.STONE });
      for (const [dx, dz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) {
        box(mb, x + dx * s, h + 0.6 + 2.4 * s, z + dz * s, 0.6, 4.8 * s, 0.6, T.WOOD_DARK, 0.95);
        colliders.push({ x: x + dx * s, z: z + dz * s, r: 0.4, base: h, top: h + 5 });
      }
      box(mb, x, h + 0.6 + 4.9 * s, z, 10.5 * s, 0.5, 10.5 * s, T.RED_CLOTH, 0.95);
      box(mb, x, h + 1.1 + 5.6 * s, z, 7.5 * s, 0.9, 7.5 * s, T.RED_CLOTH, 1.05);
      box(mb, x, h + 1.6 + 6.3 * s, z, 4.2 * s, 0.8, 4.2 * s, T.DARKSTONE, 1.1);
      box(mb, x, h + 2.2 + 6.8 * s, z, 0.8, 0.9, 0.8, T.GOLD, 1.2);
    };
    const mast = (x, z, sail, big) => {
      const h = world.groundAt(x, z, 100); if (h < 0.5) return;
      const hh = big ? 22 : 15;
      const cloth = sail === 'red' ? T.RED_CLOTH : T.SAND;
      box(mb, x, h + hh / 2, z, 1.0, hh, 1.0, T.WOOD_DARK);
      const sw = big ? 12 : 8.5, sh = big ? 14 : 10;
      box(mb, x, h + hh - 1.0, z, sw + 1.5, 0.5, 0.5, T.WOOD_DARK);
      // 主帆正面（厚啲先睇得到）
      box(mb, x + 0.4, h + hh - 2 - sh / 2, z, sw, sh, 0.55, cloth, 1.2);
      box(mb, x - sw * 0.15, h + hh - 3 - sh * 0.35, z + 0.4, sw * 0.55, sh * 0.65, 0.4, cloth, 1.05);
      box(mb, x, h + hh - 2 - sh / 2, z + 0.1, sw * 0.28, sh * 0.28, 0.35, T.GOLD, 0.95);
      box(mb, x, h + hh + 0.9, z, 2.4, 1.4, 0.12, T.RED_CLOTH, 1.3);
      colliders.push({ x, z, r: 0.7, base: h, top: h + hh, camTop: h + hh });
    };
    const house = (x, z, wide) => {
      const h = world.terrainAt(x, z); if (h < 0.5) return;
      const sx = wide ? 7.2 : 5.6, sz = wide ? 6.0 : 5.0;
      // 牆身留中間門口空位——用兩側牆 + 後牆，正面開闊方便走位
      box(mb, x, h + 1.6, z - sz * 0.15, sx, 3.2, sz * 0.7, { top: T.WOOD, side: T.WOOD, bottom: T.WOOD_DARK }, 0.95);
      box(mb, x, h + 3.5, z, sx + 1.4, 0.7, sz + 1.2, T.DARKSTONE, 1.05);
      box(mb, x, h + 4.2, z, sx * 0.7, 0.8, sz * 0.55, T.DARKSTONE, 1.1);
      box(mb, x, h + 1.4, z + sz * 0.42, 1.4, 2.4, 0.2, T.WOOD_DARK);
      box(mb, x + sx * 0.28, h + 2.2, z - sz * 0.05, 0.9, 0.9, 0.15, T.TEAL, 1.1);
      colliders.push({ x, z: z - sz * 0.1, r: Math.min(sx, sz) * 0.38, base: h, top: h + 4.2 });
    };
    const tower = (x, z) => {
      const h = world.groundAt(x, z, 100);
      box(mb, x, h + 2, z, 7, 4, 6, { top: T.WOOD, side: T.RED_CLOTH, bottom: T.WOOD_DARK }, 0.9);
      box(mb, x, h + 4.3, z, 8.4, 0.6, 7.4, T.DARKSTONE);
      box(mb, x, h + 6, z, 5.6, 3, 4.8, { top: T.WOOD, side: T.RED_CLOTH, bottom: T.WOOD_DARK }, 0.95);
      box(mb, x, h + 7.8, z, 7.2, 0.6, 6.4, T.DARKSTONE);
      box(mb, x, h + 8.8, z, 0.5, 1.6, 0.5, T.GOLD);
      colliders.push({ x, z, r: 3.6, base: h, top: h + 8 });
    };
    const camp = (x, z) => {
      const h = world.terrainAt(x, z);
      box(mb, x, h + 1.8, z, 8, 3.6, 6, { top: T.DARKSTONE, side: T.WOOD, bottom: T.WOOD_DARK });
      box(mb, x, h + 4.0, z, 9.6, 0.8, 7.6, T.DARKSTONE, 1.05);
      box(mb, x, h + 4.8, z, 6, 0.8, 4.4, T.DARKSTONE);
      box(mb, x, h + 1.4, z + 3.05, 1.6, 2.6, 0.1, T.WOOD_DARK);
      colliders.push({ x, z, r: 4.2, base: h, top: h + 5 });
    };
    const wall = (i0, i1, j) => {
      for (let i = i0; i <= i1; i++) {
        const x = -HALF + (i + 0.5) * CELL, z = -HALF + (j + 0.5) * CELL;
        const h = world.terrainAt(x, z); if (h < 0.5) continue;
        box(mb, x, h + 1.2, z, CELL, 2.4, 1.4, T.STONE, 0.95);
        if (i % 2 === 0) box(mb, x, h + 2.8, z, 1.0, 0.9, 1.5, T.STONE, 1.05);
      }
      blockers.push({ x0: -HALF + i0 * CELL, x1: -HALF + (i1 + 1) * CELL, z0: -HALF + j * CELL + 0.3, z1: -HALF + (j + 1) * CELL - 0.3, base: 0, top: 99 });
    };
    const cc = (i, j) => [-HALF + (i + 0.5) * CELL, -HALF + (j + 0.5) * CELL];
    for (const d of world.decor || []) {
      if (d.kind === 'pavilion') { const [x, z] = cc(d.i, d.j); pavilion(x, z, d.small); }
      else if (d.kind === 'mast') { const [x, z] = cc(d.i, d.j); mast(x, z, d.sail, d.big); }
      else if (d.kind === 'house') { const [x, z] = cc(d.i, d.j); house(x, z, d.wide); }
      else if (d.kind === 'tower') { const [x, z] = cc(d.i, d.j); tower(x, z); }
      else if (d.kind === 'camp') { const [x, z] = cc(d.i, d.j); camp(x, z); }
      else if (d.kind === 'wall') wall(d.i0, d.i1, d.j);
      else if (d.kind === 'torii') {
        const [x, z] = cc(d.i, d.j); const h = world.terrainAt(x, z);
        for (const dx of [-3.2, 3.2]) { box(mb, x + dx, h + 2.6, z, 0.6, 5.2, 0.6, T.RED_CLOTH, 0.85); colliders.push({ x: x + dx, z, r: 0.4, base: h, top: h + 5 }); }
        box(mb, x, h + 5.3, z, 8.4, 0.6, 0.9, T.RED_CLOTH, 0.8);
        box(mb, x, h + 4.3, z, 7.2, 0.4, 0.6, T.RED_CLOTH, 0.9);
      }
    }
    if (world.theme === 'peach') {
      tryPlace(70, 1.6, (x, h, z) => peach(x, z));
      tryPlace(60, 1.2, (x, h, z) => bamboo(x, z));
      tryPlace(34, 0.8, (x, h, z) => lamp(x, z));
      tryPlace(16, 0.6, (x, h, z) => flag(x, z));
      tryPlace(40, 1.0, (x, h, z) => { const s = 0.6 + rnd() * 0.8; box(mb, x, h + 0.4 * s, z, 1.6 * s, 0.8 * s, 1.4 * s, T.STONE, 0.95, rnd() * 3); colliders.push({ x, z, r: 0.8 * s, base: h, top: h + 1.0 * s }); });
    } else if (world.theme === 'chibi') {
      // 船身側面輪廓：整塊深色舷側包住高度場崖面 + 尖船頭 + 船尾樓
      for (const sh of world.ships || []) {
        const { i0, j0, i1, j1, deck, bow } = sh;
        const x0 = -HALF + i0 * CELL, x1 = -HALF + (i1 + 1) * CELL;
        const z0 = -HALF + j0 * CELL, z1 = -HALF + (j1 + 1) * CELL;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        const sx = x1 - x0, sz = z1 - z0;
        const waterLine = -1.6;
        const hullBottom = waterLine;
        const hullH = deck - hullBottom + 1.2;
        const yMid = (deck + hullBottom) / 2;
        // 龍骨（水下）
        box(mb, cx, hullBottom + 0.6, cz, Math.max(5, sx * 0.4), 1.2, sz * 0.9, T.WOOD_DARK, 0.55);
        // 分段舷側：貼住船緣外側，由水底拉到甲板以上
        const segs = 12;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs, t1 = (s + 1) / segs;
          const t = (t0 + t1) / 2;
          let scale = 1;
          if (bow === 's') {
            if (t > 0.75) scale = 1 - (t - 0.75) / 0.25 * 0.55;
            else if (t < 0.14) scale = 0.8 + t / 0.14 * 0.2;
          } else {
            if (t < 0.25) scale = 1 - (0.25 - t) / 0.25 * 0.55;
            else if (t > 0.86) scale = 0.8 + (1 - t) / 0.14 * 0.2;
          }
          const segZ0 = z0 + sz * t0, segZ1 = z0 + sz * t1;
          const segCz = (segZ0 + segZ1) / 2, segSz = Math.max(1.6, segZ1 - segZ0 + 0.2);
          const half = (sx / 2) * scale;
          // 主舷側（深色，外凸蓋住崖面）
          box(mb, cx - half - 2.0, yMid, segCz, 3.0, hullH, segSz, { top: T.WOOD_DARK, side: T.WOOD_DARK, bottom: T.WOOD_DARK }, 0.48);
          box(mb, cx + half + 2.0, yMid, segCz, 3.0, hullH, segSz, { top: T.WOOD_DARK, side: T.WOOD_DARK, bottom: T.WOOD_DARK }, 0.5);
          // 水線金帶
          box(mb, cx - half - 2.1, deck - 0.15, segCz, 3.2, 0.7, segSz, T.SAND, 1.15);
          box(mb, cx + half + 2.1, deck - 0.15, segCz, 3.2, 0.7, segSz, T.SAND, 1.15);
          // 舷牆（甲板以上）
          box(mb, cx - half - 0.4, deck + 2.0, segCz, 1.2, 3.8, segSz, T.WOOD, 1.1);
          box(mb, cx + half + 0.4, deck + 2.0, segCz, 1.2, 3.8, segSz, T.WOOD, 1.1);
        }
        // 尖船頭（層層收尖，側面輪廓要似船頭）
        const bowZ = bow === 's' ? z1 + 5.0 : z0 - 5.0;
        const sternZ = bow === 's' ? z0 + 2.8 : z1 - 2.8;
        box(mb, cx, yMid + 0.2, bowZ, Math.max(5.0, sx * 0.42), hullH * 1.1, 8.0, { top: T.WOOD_DARK, side: T.WOOD_DARK, bottom: T.WOOD_DARK }, 0.85);
        box(mb, cx, yMid + 0.8, bowZ + (bow === 's' ? 3.2 : -3.2), Math.max(3.0, sx * 0.22), hullH * 0.9, 5.0, T.WOOD_DARK, 0.95);
        box(mb, cx, deck + 3.5, bowZ, Math.max(3.2, sx * 0.2), 6.5, 5.0, T.WOOD_DARK, 1.05);
        box(mb, cx, deck + 7.0, bowZ, Math.max(2.0, sx * 0.12), 2.0, 2.8, T.RED_CLOTH, 1.2);
        // 船尾樓（高過甲板兩截以上）
        box(mb, cx, deck + 3.5, sternZ, Math.max(8.0, sx * 0.78), 7.0, 6.0, { top: T.WOOD, side: T.WOOD_DARK, bottom: T.WOOD_DARK }, 0.88);
        box(mb, cx, deck + 7.5, sternZ, Math.max(9.0, sx * 0.85), 1.2, 6.5, T.DARKSTONE, 1.05);
        box(mb, cx, deck + 9.0, sternZ, 0.55, 3.5, 0.55, T.WOOD_DARK);
        box(mb, cx + 1.8, deck + 10.4, sternZ, 3.6, 2.4, 0.2, T.RED_CLOTH, 1.25);
        box(mb, cx - 1.8, deck + 10.4, sternZ, 3.6, 2.4, 0.2, T.RED_CLOTH, 1.25);
        // 甲板中央紅毯
        box(mb, cx, deck + 0.12, cz, Math.min(5.0, sx * 0.3), 0.16, sz * 0.62, T.RED_CLOTH, 1.15);
      }
      tryPlace(40, 0.8, (x, h, z) => lamp(x, z, 0.9));
      tryPlace(30, 0.6, (x, h, z) => flag(x, z));
      tryPlace(40, 0.9, (x, h, z) => {
        box(mb, x, h + 0.6, z, 1.1, 1.2, 1.1, T.WOOD, 0.95, rnd());
        box(mb, x, h + 0.6, z, 1.16, 0.2, 1.16, T.DARKSTONE, 0.8);
        colliders.push({ x, z, r: 0.65, base: h, top: h + 1.2 });
      });
    }
  }

  const mat = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true });
  const mesh = new THREE.Mesh(mb.geo(), mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  for (const a of animated) group.add(a.mesh);
  for (const c of world.chests) group.add(c.group);

  world.colliders = colliders;
  world.blockers = blockers;
  return { group, animated, treeCount, torches };
}

// 碰撞：將圓形角色推出障礙物。feetY 高過障礙頂就可以跨過。
export function resolveObstacles(world, pos, radius, feetY) {
  for (const c of world.colliders) {
    if (feetY >= c.top - 0.3 || feetY + 2 < c.base) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const d = Math.hypot(dx, dz), rr = c.r + radius;
    if (d < rr && d > 1e-5) { pos.x = c.x + dx / d * rr; pos.z = c.z + dz / d * rr; }
  }
  for (const b of world.blockers) {
    if (feetY >= b.top - 0.3 || feetY + 2 < b.base) continue;
    if (b.platform) {
      // 平台：如果企喺平台頂就唔推
      const p = b.platform;
      if (feetY >= p.top - 0.6) continue;
    }
    const x0 = b.x0 - radius, x1 = b.x1 + radius, z0 = b.z0 - radius, z1 = b.z1 + radius;
    if (pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1) {
      const dl = pos.x - x0, dr = x1 - pos.x, db = pos.z - z0, dt = z1 - pos.z;
      const m = Math.min(dl, dr, db, dt);
      if (m === dl) pos.x = x0; else if (m === dr) pos.x = x1; else if (m === db) pos.z = z0; else pos.z = z1;
    }
  }
}
