// 香港廢城預覽外觀：只喺 hongkong 地圖使用，唔改其他地圖
import * as THREE from 'three';
import { TILE, COLS, T } from './textures.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function makeHongKongAtlas(srcCanvas) {
  const cv = document.createElement('canvas');
  cv.width = srcCanvas.width; cv.height = srcCanvas.height;
  const ctx = cv.getContext('2d');
  ctx.drawImage(srcCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, cv.width, cv.height);
  const W = cv.width;
  const px = (tile, x, y, col) => {
    const tx = (tile % COLS) * TILE + x, ty = Math.floor(tile / COLS) * TILE + y;
    const i = (ty * W + tx) * 4;
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
  };
  const fill = (tile, seed, base, alt, density, alt2, d2, crack) => {
    const r = rng(seed);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const v = r();
      let c = base;
      if (v < density) c = alt; else if (v > 1 - d2) c = alt2;
      const k = 0.92 + r() * 0.12;
      px(tile, x, y, c.map(q => Math.min(255, Math.round(q * k))));
    }
    if (crack) {
      const r2 = rng(seed + 9);
      for (let n = 0; n < crack; n++) {
        let x = Math.floor(r2() * TILE), y = Math.floor(r2() * TILE);
        const len = 4 + Math.floor(r2() * 8);
        for (let s = 0; s < len; s++) {
          px(tile, (x + TILE) % TILE, (y + TILE) % TILE, [62, 60, 54]);
          if (r2() > 0.45) x += r2() > 0.5 ? 1 : -1; else y += r2() > 0.5 ? 1 : -1;
        }
      }
    }
  };
  // 灰綠裂開石屎，取代鮮綠草地
  fill(T.GRASS, 211, [108, 112, 96], [92, 96, 82], 0.28, [124, 122, 104], 0.16, 5);
  {
    const r = rng(301);
    for (let n = 0; n < 7; n++) {
      const x = Math.floor(r() * 15), y = Math.floor(r() * 14);
      px(T.GRASS, x, y, [86, 92, 70]);
      px(T.GRASS, x, y + 1, [74, 80, 60]);
    }
  }
  // 崖壁：冇草皮邊，改污糟石屎
  {
    const r = rng(313);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = [112, 108, 98];
      const v = r();
      if (v < 0.22) c = [96, 94, 86]; else if (v > 0.84) c = [128, 122, 108];
      if (y % 5 === 0) c = [78, 74, 68];
      if ((x + y) % 11 === 0) c = [70, 68, 62];
      px(T.CLIFF, x, y, c);
    }
  }
  // 沙地改塵土爛磚
  fill(T.SAND, 317, [132, 124, 108], [116, 110, 96], 0.26, [146, 136, 116], 0.16, 4);
  // 泥路改裂開路面
  fill(T.DIRT, 331, [118, 110, 96], [100, 94, 82], 0.28, [132, 122, 104], 0.14, 6);
  fill(T.PATH, 337, [112, 106, 94], [96, 92, 82], 0.24, [126, 118, 102], 0.16, 5);
  // 石路：爛磚、裂縫
  {
    const r = rng(347);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      let c = [124, 120, 110];
      const v = r();
      if (v < 0.2) c = [108, 106, 98]; else if (v > 0.86) c = [138, 132, 118];
      const yy = y % 8, xx = (x + (y >= 8 ? 4 : 0)) % 8;
      if (yy === 0 || xx === 0) c = [78, 76, 70];
      if ((x * 3 + y * 5) % 17 === 0) c = [64, 62, 56];
      px(T.STONE, x, y, c);
    }
  }
  // 廣場遺跡石：污糟
  fill(T.RUIN, 353, [130, 122, 106], [112, 106, 92], 0.24, [142, 132, 112], 0.14, 4);
  // 橋面木板改做污糟灰啡石屎，唔再偏綠
  fill(T.WOOD, 401, [112, 104, 92], [96, 90, 80], 0.25, [126, 116, 100], 0.14, 4);
  fill(T.WOOD_DARK, 409, [78, 72, 64], [66, 62, 56], 0.28, [90, 84, 74], 0.12, 3);
  // 橋面貼圖重複時會跨到圖集其他格，將鮮綠、青綠格改成灰石屎色
  for (const tile of [T.LEAF, T.LEAF_DARK, T.CRYSTAL, T.TEAL, T.MOSSY]) {
    fill(tile, 500 + tile, [116, 110, 98], [100, 96, 86], 0.26, [130, 122, 106], 0.14, 4);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function applyHongKongDaylight(scene, sun, hemi, skyMat, dayCol) {
  dayCol.top.setHex(0xb7a48c);
  dayCol.bot.setHex(0xd8cbb4);
  dayCol.sun.setHex(0xffe2b8);
  skyMat.uniforms.top.value.setHex(0xb7a48c);
  skyMat.uniforms.bot.value.setHex(0xd8cbb4);
  scene.fog.color.setHex(0xd2c4ae);
  scene.fog.density = 0.0042;
  scene.background = new THREE.Color(0xd2c4ae);
  sun.color.setHex(0xffe2b8);
  sun.intensity = 2.05;
  hemi.color.setHex(0xf0e2cc);
  hemi.groundColor.setHex(0x6a5c48);
  hemi.intensity = 1.45;
}

export function hideHongKongWaterAndPeaks(scene, water, seabed) {
  water.visible = false;
  seabed.visible = false;
  for (const ch of scene.children) {
    if (!ch.isGroup) continue;
    let cones = 0, meshes = 0;
    ch.traverse(o => {
      if (!o.isMesh) return;
      meshes++;
      if (o.geometry && o.geometry.type === 'ConeGeometry') cones++;
    });
    if (cones >= 10 && cones === meshes) ch.visible = false;
  }
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshLambertMaterial({ color: 0x8d8778 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.6;
  ground.name = 'hongkong-dust-surround';
  ground.receiveShadow = true;
  scene.add(ground);
}

function pixelateImage(image, factor, starFix) {
  const w = image.width, h = image.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(image, 0, 0);
  if (starFix) {
    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;
    const x0 = 470, y0 = 3090, x1 = 820, y1 = 3430;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 60 && r > g * 1.12 && r > b * 1.08) {
        // 用附近石屎色蓋走蘇聯星同鎚仔鐮刀
        d[i] = 132; d[i + 1] = 128; d[i + 2] = 120;
      }
    }
    ctx.putImageData(data, 0, 0);
  }
  const sw = Math.max(24, Math.round(w / factor));
  const sh = Math.max(24, Math.round(h / factor));
  const small = document.createElement('canvas');
  small.width = sw; small.height = sh;
  const sctx = small.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(c, 0, 0, sw, sh);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const y = 0.3 * r + 0.59 * g + 0.11 * b;
    const sat = 1.0;
    let nr = y + (r - y) * sat;
    let ng = y + (g - y) * sat;
    let nb = y + (b - y) * sat;
    nr = nr * 0.99 + 4;
    ng = ng * 0.99 + 3;
    nb = nb * 0.97;
    d[i] = Math.max(0, Math.min(255, nr));
    d[i + 1] = Math.max(0, Math.min(255, ng));
    d[i + 2] = Math.max(0, Math.min(255, nb));
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

const BUILDINGS = new Set([2, 3, 5, 11]);

export function stylizeHongKongModel(root, id) {
  const building = BUILDINGS.has(Number(id));
  const factor = building ? 42 : 16;
  const seen = new Map();
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m.map || !m.map.image) continue;
      if (!seen.has(m.map)) {
        const canvas = pixelateImage(m.map.image, factor, Number(id) === 11);
        const tex = new THREE.CanvasTexture(canvas);
        tex.flipY = m.map.flipY;
        tex.colorSpace = m.map.colorSpace;
        tex.wrapS = m.map.wrapS;
        tex.wrapT = m.map.wrapT;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        seen.set(m.map, tex);
      }
      m.map = seen.get(m.map);
      if (building) {
        m.normalMap = null;
        m.roughness = 1;
        m.metalness = 0;
      }
      m.needsUpdate = true;
    }
    if (!building) {
      o.castShadow = false;
    }
  });
}
