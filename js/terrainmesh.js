// 將高度場砌成方塊網格（頂面 + 側面），斜坡用斜面，橋同平台另外砌
import * as THREE from 'three';
import { T, tileUV } from './textures.js';
import { N, CELL, HALF, BOTTOM, SURF, cellOf } from './world.js';

class MB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  // quad: 4 點，順序逆時針（由正面睇）
  quad(a, b, c, d, tile, shade = 1, shadeB = null) {
    const nrm = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
      .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize();
    const { u0, v0, u1, v1 } = tileUV(tile);
    // 按面尺寸決定 UV 重複
    const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const wu = Math.max(1, Math.round(len(a, b) / CELL)) , wv = Math.max(1, Math.round(len(a, d) / CELL));
    const U = [[u0, v0], [u0 + (u1 - u0) * wu, v0], [u0 + (u1 - u0) * wu, v0 + (v1 - v0) * wv], [u0, v0 + (v1 - v0) * wv]];
    const s2 = shadeB ?? shade;
    const S = [shade, shade, s2, s2];
    const V = [a, b, c, d];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...V[k]); this.n.push(nrm.x, nrm.y, nrm.z); this.uv.push(...U[k]); this.c.push(S[k], S[k], S[k]);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const topTile = (s) => s === SURF.DIRT ? T.PATH : s === SURF.STONE ? T.STONE : s === SURF.SAND ? T.SAND : s === SURF.GRAVE ? T.GRAVEL : s === SURF.PURPLE ? T.PURPLE : s === SURF.RUIN ? T.RUIN : s === SURF.WOOD ? T.WOOD : T.GRASS;
const sideTile = (world, k, top, isRamp) => {
  if (top < 0) return T.DARKSTONE;
  if (isRamp) return T.STONE;
  if (world.surf[k] === SURF.WOOD) return T.WOOD_DARK;
  if (world.land[k] && top > 0) return T.CLIFF;
  return T.STONE;
};

export function buildTerrainMeshes(world, atlas) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const rampMap = new Map();
  for (const r of world.ramps) for (const [i, j, s] of r.cells) rampMap.set(j * N + i, { r, s });

  // 每格四角高度（斜坡格會傾斜）
  const cornerH = (i, j) => {
    const rm = rampMap.get(j * N + i);
    const h = world.H(i, j);
    if (!rm) return [h, h, h, h]; // [x0z0, x1z0, x1z1, x0z1]
    const { r, s } = rm;
    const lo = r.low + s, hi = lo + 1;
    // 上升方向 = -sign
    if (r.dir === 'x') {
      if (r.sign > 0) return [hi, lo, lo, hi]; // 向 +x 向下
      return [lo, hi, hi, lo];
    } else {
      if (r.sign > 0) return [hi, hi, lo, lo];
      return [lo, lo, hi, hi];
    }
  };

  const CH = 16; // 分塊，方便視錐剔除
  for (let cj = 0; cj < N; cj += CH) for (let ci = 0; ci < N; ci += CH) {
    const mb = new MB();
    for (let j = cj; j < Math.min(N, cj + CH); j++) for (let i = ci; i < Math.min(N, ci + CH); i++) {
      const x0 = -HALF + i * CELL, x1 = x0 + CELL, z0 = -HALF + j * CELL, z1 = z0 + CELL;
      const k = j * N + i;
      const [h00, h10, h11, h01] = cornerH(i, j);
      const top = Math.max(h00, h10, h11, h01);
      const isRamp = rampMap.has(k);
      if (top <= BOTTOM + 0.01) continue;
      let tt = topTile(world.surf[k]);
      if (top < 0) tt = T.GRAVEL;
      else if (isRamp) tt = T.STONE;
      // 頂面
      const shadeTop = top < 0 ? 0.55 : 1;
      mb.quad([x0, h00, z1], [x1, h10, z1], [x1, h11, z0], [x0, h01, z0], tt, shadeTop);
      // 側面：同鄰居比較
      const side = (nb, quadFn, edgeTopA, edgeTopB) => {
        const nh = nb;
        if (nh >= Math.min(edgeTopA, edgeTopB) - 0.001 && !isRamp) return;
        if (isRamp && nh >= Math.max(edgeTopA, edgeTopB) - 0.001) return;
        const base = Math.min(nh, edgeTopA, edgeTopB) - 0.0;
        const st = top < 0 ? T.DARKSTONE : (Math.min(edgeTopA, edgeTopB) > 0 && world.land[k] ? T.CLIFF : T.STONE);
        quadFn(Math.min(base, nh), st);
      };
      // +x 鄰居
      {
        const ni = i + 1;
        const nc = ni < N ? cornerH(ni, j) : [BOTTOM, BOTTOM, BOTTOM, BOTTOM];
        const nbTop = Math.max(nc[0], nc[3]);
        if (nbTop < Math.max(h10, h11) - 0.001) {
          mb.quad([x1, nbTop, z1], [x1, nbTop, z0], [x1, h11, z0], [x1, h10, z1], sideTile(world, k, top, isRamp), 0.82);
        }
      }
      // -x
      {
        const ni = i - 1;
        const nc = ni >= 0 ? cornerH(ni, j) : [BOTTOM, BOTTOM, BOTTOM, BOTTOM];
        const nbTop = Math.max(nc[1], nc[2]);
        if (nbTop < Math.max(h00, h01) - 0.001) {
          mb.quad([x0, nbTop, z0], [x0, nbTop, z1], [x0, h00, z1], [x0, h01, z0], sideTile(world, k, top, isRamp), 0.78);
        }
      }
      // +z
      {
        const nj = j + 1;
        const nc = nj < N ? cornerH(i, nj) : [BOTTOM, BOTTOM, BOTTOM, BOTTOM];
        const nbTop = Math.max(nc[0], nc[1]);
        if (nbTop < Math.max(h00, h10) - 0.001) {
          mb.quad([x0, nbTop, z1], [x1, nbTop, z1], [x1, h10, z1], [x0, h00, z1], sideTile(world, k, top, isRamp), 0.9);
        }
      }
      // -z
      {
        const nj = j - 1;
        const nc = nj >= 0 ? cornerH(i, nj) : [BOTTOM, BOTTOM, BOTTOM, BOTTOM];
        const nbTop = Math.max(nc[2], nc[3]);
        if (nbTop < Math.max(h01, h11) - 0.001) {
          mb.quad([x1, nbTop, z0], [x0, nbTop, z0], [x0, h01, z0], [x1, h11, z0], sideTile(world, k, top, isRamp), 0.7);
        }
      }
    }
    const mesh = new THREE.Mesh(mb.geo(), mat);
    mesh.receiveShadow = true; mesh.castShadow = true;
    group.add(mesh);
  }

  // 樓梯：畫出每級前面嘅石級邊（高度已喺高度場）
  return { group, mat, MB };
}

export { MB };
