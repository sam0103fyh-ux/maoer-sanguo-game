// 貓耳三國：主角由原本像素圖擠出成立體體素（正面＝原本像素樣，側面有圓潤厚度）
import * as THREE from 'three';
import { loadImage } from './pixelmesh.js';

const heroImgCache = new Map();

function srgbToLinear(c) {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

/**
 * 將一張像素角色圖變成有厚度嘅立體模型。
 * - 正面（+Z）逐粒像素保留原本顏色
 * - 背面（-Z）用左右鏡像，等背面都係角色樣
 * - 厚度按離輪廓距離變化：邊緣薄、中間厚，側面有圓潤體積
 * - 側面顏色：描邊黑會向內搵返角色本身顏色，避免側面變黑直條
 */
export function buildHeroVoxelGeo(img, opts = {}) {
  const alphaCut = 100;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const idx = (x, y) => y * w + x;
  const solid = new Uint8Array(w * h);
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[idx(x, y) * 4 + 3] >= alphaCut) {
      solid[idx(x, y)] = 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  const charH = maxY - minY + 1;
  const cx = (minX + maxX + 1) / 2;

  // 距離變換（到最近透明像素，單位：像素）
  const INF = 1e9;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) dist[i] = solid[i] ? INF : 0;
  const D1 = 1, D2 = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y); if (!solid[i]) continue;
    let d = dist[i];
    const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 0 : dist[idx(xx, yy)];
    d = Math.min(d, g(x - 1, y) + D1, g(x, y - 1) + D1, g(x - 1, y - 1) + D2, g(x + 1, y - 1) + D2);
    dist[i] = d;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = idx(x, y); if (!solid[i]) continue;
    let d = dist[i];
    const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 0 : dist[idx(xx, yy)];
    d = Math.min(d, g(x + 1, y) + D1, g(x, y + 1) + D1, g(x + 1, y + 1) + D2, g(x - 1, y + 1) + D2);
    dist[i] = d;
  }

  // 厚度：以角色高度做單位
  const edgeHalf = (opts.edgeHalf != null ? opts.edgeHalf : 0.045) * charH;   // 輪廓邊緣半厚
  const maxHalf = (opts.maxHalf != null ? opts.maxHalf : 0.13) * charH;      // 中心半厚
  const roundR = (opts.roundR != null ? opts.roundR : 0.11) * charH;        // 幾多像素之內變圓
  const half = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!solid[i]) { half[i] = 0; continue; }
    const t = Math.min(1, Math.max(0, (dist[i] - 0.5) / roundR));
    const s = Math.sqrt(1 - (1 - t) * (1 - t)); // 圓弧剖面
    half[i] = edgeHalf + (maxHalf - edgeHalf) * s;
  }

  const lum = (x, y) => { const k = idx(x, y) * 4; return data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11; };
  const sideSrc = (x, y) => {
    let bx = x, by = y, best = lum(x, y);
    for (let r = 1; r <= 4; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const xx = x + ox, yy = y + oy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || !solid[idx(xx, yy)]) continue;
      const l = lum(xx, yy);
      if (l > best) { best = l; bx = xx; by = yy; }
    }
    return idx(bx, by) * 4;
  };

  const positions = [], normals = [], colors = [];
  const pushQuad = (p, n, k, shade) => {
    const r = srgbToLinear(data[k]) * shade, g = srgbToLinear(data[k + 1]) * shade, b = srgbToLinear(data[k + 2]) * shade;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(p[i][0], p[i][1], p[i][2]);
      normals.push(n[0], n[1], n[2]);
      colors.push(r, g, b);
    }
  };
  // 平滑厚度，減少相鄰像素厚度差造成嘅側面層紋
  for (let pass = 0; pass < 3; pass++) {
    const src = half.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = idx(x, y); if (!solid[i]) continue;
      let sum = src[i] * 2, n = 2;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const xx = x + ox, yy = y + oy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || !solid[idx(xx, yy)]) continue;
        sum += src[idx(xx, yy)]; n++;
      }
      half[i] = Math.max(edgeHalf * 0.8, sum / n);
    }
  }

  // 世界座標：1 像素 = 1/charH，腳底 y=0
  const X = (x) => (x - cx) / charH;
  const Y = (y) => (maxY + 1 - y) / charH;
  const Z = (v) => v / charH;

  let voxels = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (!solid[i]) continue;
    voxels++;
    const x0 = X(x), x1 = X(x + 1), y1 = Y(y), y0 = Y(y + 1);
    const d = half[i];
    const zf = Z(d), zb = -zf;
    const k = i * 4;
    // 正面
    pushQuad([[x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]], [0, 0, 1], k, 1);
    // 背面：鏡像顏色
    const mx = Math.round(2 * cx - 1 - x);
    const mk = (mx >= 0 && mx < w && solid[idx(mx, y)]) ? idx(mx, y) * 4 : k;
    pushQuad([[x1, y0, zb], [x0, y0, zb], [x0, y1, zb], [x1, y1, zb]], [0, 0, -1], mk, 0.72);

    const ks = sideSrc(x, y);
    const nb = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h || !solid[idx(xx, yy)]) ? 0 : half[idx(xx, yy)];
    // 左
    let n = nb(x - 1, y);
    if (n < d - 1e-4) {
      const a = Z(n), b = Z(d);
      pushQuad([[x0, y0, -a], [x0, y0, b], [x0, y1, b], [x0, y1, -a]], [-1, 0, 0], ks, 0.78);
      if (n > 0) pushQuad([[x0, y0, -b], [x0, y0, a], [x0, y1, a], [x0, y1, -b]], [-1, 0, 0], ks, 0.6);
    }
    // 右
    n = nb(x + 1, y);
    if (n < d - 1e-4) {
      const a = Z(n), b = Z(d);
      pushQuad([[x1, y0, b], [x1, y0, -a], [x1, y1, -a], [x1, y1, b]], [1, 0, 0], ks, 0.78);
      if (n > 0) pushQuad([[x1, y0, a], [x1, y0, -b], [x1, y1, -b], [x1, y1, a]], [1, 0, 0], ks, 0.6);
    }
    // 上
    n = nb(x, y - 1);
    if (n < d - 1e-4) {
      const a = Z(n), b = Z(d);
      pushQuad([[x0, y1, b], [x1, y1, b], [x1, y1, -a], [x0, y1, -a]], [0, 1, 0], ks, 0.9);
      if (n > 0) pushQuad([[x0, y1, -b], [x1, y1, -b], [x1, y1, a], [x0, y1, a]], [0, 1, 0], ks, 0.7);
    }
    // 下
    n = nb(x, y + 1);
    if (n < d - 1e-4) {
      const a = Z(n), b = Z(d);
      pushQuad([[x0, y0, -a], [x1, y0, -a], [x1, y0, b], [x0, y0, b]], [0, -1, 0], ks, 0.5);
      if (n > 0) pushQuad([[x0, y0, -b], [x1, y0, -b], [x1, y0, a], [x0, y0, a]], [0, -1, 0], ks, 0.45);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.userData.voxels = voxels;
  geo.userData.charH = charH;
  geo.computeBoundingBox();
  return geo;
}

export async function createHeroVoxelMesh(url, heightWorld, opts = {}) {
  if (!heroImgCache.has(url)) heroImgCache.set(url, loadImage(url));
  const img = await heroImgCache.get(url);
  const geo = buildHeroVoxelGeo(img, opts);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(heightWorld);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return { mesh, mat, geo };
}
