// 像素圖擠出成立體：每粒不透明像素做有厚度色塊，側面用同色，唔靠貼圖 alpha（避免第九版黑直條）
import * as THREE from 'three';

const geoCache = new Map();
const matCache = new Map();

function srgbToLinear(c) {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

/** 由 ImageBitmap / HTMLImageElement / ImageData 建擠出幾何。heightWorld = 角色總高。 */
export function buildVoxelGeo(img, opts = {}) {
  const maxH = opts.maxPixelsH || 56;
  const depthFrac = opts.depthFrac != null ? opts.depthFrac : 0.42; // 相對高度嘅厚度
  const alphaCut = opts.alphaCut != null ? opts.alphaCut : 100;
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  const scale = Math.min(1, maxH / h0);
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const positions = [];
  const normals = [];
  const colors = [];
  const px = 1 / h;
  const dz = depthFrac / 2;
  const X = (x) => (x - w / 2) * px;
  const Y = (y) => 1 - y * px;

  const A = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    return data[(y * w + x) * 4 + 3];
  };

  const pushQuad = (p, n, r, g, b) => {
    const idx = [0, 1, 2, 0, 2, 3];
    for (const i of idx) {
      positions.push(p[i][0], p[i][1], p[i][2]);
      normals.push(n[0], n[1], n[2]);
      colors.push(r, g, b);
    }
  };
  const lumAt = (x, y) => {
    const i = (y * w + x) * 4;
    return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  };
  const col = (x, y, shade) => {
    // 側面唔好用描邊黑：向內搵較光像素
    let bx = x, by = y, best = lumAt(x, y);
    for (let r = 1; r <= 3; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const xx = x + ox, yy = y + oy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || A(xx, yy) < alphaCut) continue;
      const l = lumAt(xx, yy);
      if (l > best) { best = l; bx = xx; by = yy; }
    }
    const i = (by * w + bx) * 4;
    return [srgbToLinear(data[i]) * shade, srgbToLinear(data[i + 1]) * shade, srgbToLinear(data[i + 2]) * shade];
  };

  let voxels = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (A(x, y) < alphaCut) continue;
    voxels++;
    const x0 = X(x), x1 = X(x + 1);
    const y1 = Y(y), y0 = Y(y + 1); // y0 bottom of pixel, y1 top
    const [cr, cg, cb] = col(x, y, 1);
    // front (+z)
    pushQuad([[x0, y0, dz], [x1, y0, dz], [x1, y1, dz], [x0, y1, dz]], [0, 0, 1], cr, cg, cb);
    // back (-z)
    const [br, bg, bb] = col(x, y, 0.55);
    pushQuad([[x1, y0, -dz], [x0, y0, -dz], [x0, y1, -dz], [x1, y1, -dz]], [0, 0, -1], br, bg, bb);
    // sides only on silhouette edges
    if (A(x - 1, y) < alphaCut) {
      const [r, g, b] = col(x, y, 0.7);
      pushQuad([[x0, y0, -dz], [x0, y0, dz], [x0, y1, dz], [x0, y1, -dz]], [-1, 0, 0], r, g, b);
    }
    if (A(x + 1, y) < alphaCut) {
      const [r, g, b] = col(x, y, 0.7);
      pushQuad([[x1, y0, dz], [x1, y0, -dz], [x1, y1, -dz], [x1, y1, dz]], [1, 0, 0], r, g, b);
    }
    if (A(x, y - 1) < alphaCut) {
      const [r, g, b] = col(x, y, 0.85);
      pushQuad([[x0, y1, dz], [x1, y1, dz], [x1, y1, -dz], [x0, y1, -dz]], [0, 1, 0], r, g, b);
    }
    if (A(x, y + 1) < alphaCut) {
      const [r, g, b] = col(x, y, 0.4);
      pushQuad([[x0, y0, -dz], [x1, y0, -dz], [x1, y0, dz], [x0, y0, dz]], [0, -1, 0], r, g, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.userData.voxels = voxels;
  geo.userData.aspect = w / h; // width/height in pixel space (= world x span at height 1)
  geo.computeBoundingBox();
  return geo;
}

export function voxelMaterial() {
  if (!matCache.has('v')) {
    matCache.set('v', new THREE.MeshLambertMaterial({ vertexColors: true }));
  }
  return matCache.get('v');
}

export async function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export async function getVoxelGeo(url, opts = {}) {
  const key = url + '|' + JSON.stringify(opts);
  if (geoCache.has(key)) return geoCache.get(key);
  const img = await loadImage(url);
  const geo = buildVoxelGeo(img, opts);
  geoCache.set(key, geo);
  return geo;
}

/** 建立一個固定高度嘅立體像素角色 Mesh。唔改闊高比。 */
export async function createVoxelActor(url, heightWorld = 2.2, opts = {}) {
  const geo = await getVoxelGeo(url, opts);
  const mesh = new THREE.Mesh(geo, voxelMaterial());
  mesh.scale.set(heightWorld, heightWorld, heightWorld);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.userData.heightWorld = heightWorld;
  mesh.userData.aspect = geo.userData.aspect;
  return mesh;
}

export function clearVoxelCache() {
  for (const g of geoCache.values()) g.dispose();
  geoCache.clear();
}
