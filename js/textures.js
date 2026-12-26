// 程序生成像素貼圖圖集（全部原創，冇用任何外部素材）
import * as THREE from 'three';

export const TILE = 16, COLS = 8, ROWS = 4;
export const T = {
  GRASS: 0, DIRT: 1, STONE: 2, CLIFF: 3, WOOD: 4, WOOD_DARK: 5, SAND: 6, MOSSY: 7,
  RUIN: 8, LEAF: 9, LEAF_DARK: 10, BARK: 11, DARKSTONE: 12, GRAVEL: 13, CRYSTAL: 14, BONE: 15,
  RED_CLOTH: 16, TEAL: 17, GOLD: 18, PURPLE: 19, SNOW: 20, BRICK: 21, PLANK_END: 22, PATH: 23, PEACH: 24,
};

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function hex(h) { return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; }
function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }

export function buildAtlas() {
  const W = TILE * COLS, H = TILE * ROWS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const px = (tile, x, y, col) => {
    const tx = (tile % COLS) * TILE + x, ty = Math.floor(tile / COLS) * TILE + y;
    const i = (ty * W + tx) * 4;
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
  };
  const noiseFill = (tile, seed, base, alt, density, alt2, d2 = 0) => {
    const r = rng(seed);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = r();
      let c = hex(base);
      if (v < density) c = hex(alt); else if (v > 1 - d2) c = hex(alt2 ?? alt);
      // 輕微明暗變化
      const k = 0.94 + r() * 0.1;
      px(tile, x, y, c.map(q => Math.min(255, Math.round(q * k))));
    }
  };
  // 草地：像素草
  noiseFill(T.GRASS, 11, 0x5fae3c, 0x4c9a31, 0.28, 0x77c44c, 0.18);
  {
    const r = rng(77);
    for (let n = 0; n < 9; n++) { const x = Math.floor(r() * 15), y = Math.floor(r() * 14); px(T.GRASS, x, y, hex(0x8ad45a)); px(T.GRASS, x, y + 1, hex(0x6fbf47)); if (r() > 0.5) px(T.GRASS, x + 1, y + 1, hex(0x3f8a2a)); }
  }
  // 泥土
  noiseFill(T.DIRT, 23, 0x8a5a34, 0x74482a, 0.25, 0x9c6a40, 0.15);
  { const r = rng(5); for (let n = 0; n < 6; n++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 15); px(T.DIRT, x, y, hex(0x5e3a22)); px(T.DIRT, x + 1, y, hex(0x5e3a22)); } }
  // 泥路
  noiseFill(T.PATH, 29, 0xa9794a, 0x96683e, 0.25, 0xbd8a58, 0.2);
  { const r = rng(9); for (let n = 0; n < 7; n++) { px(T.PATH, Math.floor(r() * 16), Math.floor(r() * 16), hex(0x7d5632)); } }
  // 沙
  noiseFill(T.SAND, 31, 0xdcc58a, 0xcdb477, 0.25, 0xead7a0, 0.2);
  // 礫石
  noiseFill(T.GRAVEL, 37, 0x8d8a80, 0x77746c, 0.3, 0xa5a299, 0.2);
  // 石磚（頂）
  {
    const r = rng(41);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = hex(0x9a9c9e);
      const v = r(); if (v < 0.2) c = hex(0x8b8d90); else if (v > 0.85) c = hex(0xa9abae);
      const yy = y % 8, xx = (x + (y >= 8 ? 4 : 0)) % 8;
      if (yy === 0 || xx === 0) c = hex(0x6d6f73);
      if (yy === 1 && xx > 0) c = mix(c, hex(0xb8babe), 0.35);
      px(T.STONE, x, y, c);
    }
  }
  // 崖壁：草皮邊 + 泥層 + 石灰泥
  {
    const r = rng(53);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c;
      const grassEdge = 3 + ((x * 7 + 3) % 3 === 0 ? 1 : 0);
      if (y < grassEdge) { c = hex(y === 0 ? 0x6fbf47 : 0x5aa63a); if (r() < 0.2) c = hex(0x4a8f2e); }
      else if (y < grassEdge + 2) c = hex(0x6b4527);
      else { c = hex(0x8a5a34); const v = r(); if (v < 0.22) c = hex(0x74482a); else if (v > 0.84) c = hex(0x9c6a40); if (v > 0.93) c = hex(0x7d7a72); }
      if (y === TILE - 1) c = mix(c, [0, 0, 0], 0.2);
      px(T.CLIFF, x, y, c);
    }
  }
  // 木板
  {
    const r = rng(61);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = hex(0xa8703a); const v = r(); if (v < 0.2) c = hex(0x98622f); else if (v > 0.85) c = hex(0xb87e44);
      if (y % 4 === 0) c = hex(0x6e4520);
      if (y % 4 === 1) c = mix(c, hex(0xc8905a), 0.3);
      if ((x === 3 || x === 12) && y % 4 === 2) c = hex(0x4a2e16);
      px(T.WOOD, x, y, c);
    }
  }
  noiseFill(T.WOOD_DARK, 67, 0x6b4422, 0x5a381a, 0.3, 0x7c5230, 0.15);
  { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (x % 5 === 0) px(T.WOOD_DARK, x, y, hex(0x452a12)); }
  // 苔石
  noiseFill(T.MOSSY, 71, 0x8b8e88, 0x6f9a4a, 0.3, 0x777a75, 0.2);
  // 遺跡石
  {
    const r = rng(83);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = hex(0xb2ab98); const v = r(); if (v < 0.2) c = hex(0xa0998a); else if (v > 0.85) c = hex(0xc2bba8);
      if (y === 0 || y === 8 || x === 0 || (x === 8 && y < 8) || (x === 5 && y >= 8)) c = hex(0x847d6e);
      if (v > 0.95) c = hex(0x7f9a55);
      px(T.RUIN, x, y, c);
    }
  }
  // 樹葉
  noiseFill(T.LEAF, 97, 0x3f8f2f, 0x2f7524, 0.3, 0x5fb043, 0.25);
  { const r = rng(3); for (let n = 0; n < 6; n++) { const x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(T.LEAF, x, y, hex(0x79c654)); px(T.LEAF, x + 1, y, hex(0x5fb043)); } }
  noiseFill(T.LEAF_DARK, 101, 0x2c6b2a, 0x1f5420, 0.3, 0x3d8536, 0.2);
  // 樹皮
  noiseFill(T.BARK, 103, 0x6e4a2a, 0x5a3a1f, 0.25, 0x80583a, 0.15);
  { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if ((x + (y >> 2)) % 4 === 0) px(T.BARK, x, y, hex(0x4a3018)); }
  // 深灰石（傳送門、崖底）
  noiseFill(T.DARKSTONE, 107, 0x4a4652, 0x3a3642, 0.3, 0x5c5768, 0.2);
  { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (y % 5 === 0 || (x + (y > 8 ? 3 : 0)) % 7 === 0) px(T.DARKSTONE, x, y, hex(0x2c2933)); }
  // 水晶
  noiseFill(T.CRYSTAL, 109, 0x5fe0e8, 0x3fc0d0, 0.3, 0xa8f4f8, 0.25);
  // 骨
  noiseFill(T.BONE, 113, 0xe6e0cc, 0xcfc7b0, 0.25, 0xf4f0e2, 0.2);
  noiseFill(T.RED_CLOTH, 127, 0xb83a3a, 0xa02e2e, 0.25, 0xcc4a48, 0.15);
  noiseFill(T.TEAL, 131, 0x2f8f8a, 0x267a76, 0.25, 0x3fa8a0, 0.2);
  noiseFill(T.GOLD, 137, 0xe0b040, 0xc89830, 0.25, 0xf4d070, 0.2);
  // 紫晶地面
  noiseFill(T.PURPLE, 139, 0x5a3a78, 0x7a4aa0, 0.3, 0x3e2858, 0.2);
  noiseFill(T.SNOW, 149, 0xe8eef4, 0xd0dae6, 0.25, 0xffffff, 0.2);
  // 磚
  {
    const r = rng(151);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = hex(0x8a8a92); const v = r(); if (v < 0.2) c = hex(0x7a7a82);
      const yy = y % 4, xx = (x + (Math.floor(y / 4) % 2) * 4) % 8;
      if (yy === 0 || xx === 0) c = hex(0x5e5e66);
      px(T.BRICK, x, y, c);
    }
  }
  // 木板端面
  noiseFill(T.PLANK_END, 157, 0x8a5a30, 0x74481f, 0.3, 0x9c6a3c, 0.15);
  { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (Math.floor(d) % 3 === 0) px(T.PLANK_END, x, y, hex(0x5e3a1a)); } }
  // 桃花瓣粉紅
  noiseFill(T.PEACH, 163, 0xf2a0b8, 0xe8789c, 0.28, 0xffc8d8, 0.22);
  { const r = rng(171); for (let n = 0; n < 8; n++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 14); px(T.PEACH, x, y, hex(0xffd0e0)); px(T.PEACH, x + 1, y, hex(0xe86890)); } }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return { texture: tex, canvas: cv };
}

// 回傳圖集入面某個 tile 嘅 UV 範圍（留半像素邊避免滲色）
export function tileUV(tile) {
  const c = tile % COLS, r = Math.floor(tile / COLS);
  const u0 = c / COLS, v1 = 1 - r / ROWS, v0 = 1 - (r + 1) / ROWS;
  const e = 0.0;
  return { u0: u0 + e, v0: v0 + e, u1: u0 + 1 / COLS - e, v1: v1 - e };
}
