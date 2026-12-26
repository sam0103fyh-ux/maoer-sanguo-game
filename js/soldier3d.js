// 貓耳三國：新款立體怪物樣辦 —— 士兵、騎兵（只作樣辦，未加入遊戲，唔影響原本島上怪物）
// 全部用立體幾何（球、膠囊、圓柱、圓錐、車床旋轉體、掃掠管），唔係平面紙片。腳底 y=0，面向 +Z。
import * as THREE from 'three';

const C = {
  skin: 0xe8b48c, skinDark: 0xc98e68,
  steel: 0xa8b4c2, steelDark: 0x6a7584, steelLight: 0xc9d2dc,
  red: 0xb3262a, redDark: 0x7a161a, redLight: 0xd8453f,
  blue: 0x2f5aa8, blueDark: 0x1d3a70, blueLight: 0x4a7ad0,
  gold: 0xd9a93a, goldDark: 0x9a7420,
  leather: 0x5a3a22, leatherDark: 0x3a2414,
  wood: 0x8a5a30, cloth: 0x2a2f3a,
  eye: 0x1a1410, white: 0xf4f0e8,
  horse: 0x8a4f28, horseDark: 0x5e3418, mane: 0x2a1a10, hoof: 0x2b2420,
};

const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.62, metalness: opts.metal ?? 0.08, flatShading: !!opts.flat, side: opts.side ?? THREE.FrontSide }));
  return matCache.get(key);
}
const STEEL = { rough: 0.35, metal: 0.55 }, GOLD = { rough: 0.32, metal: 0.6 };

function put(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const cap = (r, l, s = 14) => new THREE.CapsuleGeometry(r, l, 6, s);
const cyl = (rt, rb, h, s = 18) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 14) => new THREE.ConeGeometry(r, h, s);
const torus = (r, t, s = 24) => new THREE.TorusGeometry(r, t, 8, s);

/** 車床旋轉體：pts 係 [半徑, 高度] */
function lathe(pts, seg = 24) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}
/** 沿曲線掃掠嘅管 */
function tube(points, r, seg = 24, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, seg, r, radial, false);
}

/**
 * 砌一個立體士兵。
 * @param {object} o 顏色：armor 主甲色, armorDark, plume 盔纓色
 */
function buildSoldierBody(o = {}) {
  const armor = o.armor ?? C.red, armorDark = o.armorDark ?? C.redDark, plume = o.plume ?? C.red;
  const lam = o.lam ?? armor, lamD = o.lamDark ?? armorDark;
  const g = new THREE.Group();
  const skin = mat(C.skin), steel = mat(C.steel, STEEL), steelD = mat(C.steelDark, STEEL), steelL = mat(C.steelLight, STEEL);
  const arm = mat(armor), armD = mat(armorDark), gold = mat(C.gold, GOLD), leather = mat(C.leather), leatherD = mat(C.leatherDark);

  // ---- 腳 ----
  const standLegs = [];
  for (const s of [-1, 1]) {
    const x = s * 0.17;
    const before = g.children.length;
    // 靴
    put(g, new THREE.BoxGeometry(0.2, 0.12, 0.36, 2, 2, 2), leatherD, x, 0.06, 0.05);
    put(g, sph(0.1), leatherD, x, 0.09, 0.2, 0, 0, 0, 1, 0.8, 1.1); // 圓靴頭
    put(g, cyl(0.115, 0.105, 0.34), leather, x, 0.27, 0.0);
    put(g, torus(0.115, 0.025), gold, x, 0.42, 0, Math.PI / 2); // 靴口金邊
    // 護脛（包住小腿前）
    put(g, cyl(0.125, 0.112, 0.36, 16), steel, x, 0.3, 0.012);
    put(g, new THREE.BoxGeometry(0.03, 0.32, 0.03), steelL, x, 0.3, 0.13); // 脛脊
    // 膝甲
    put(g, sph(0.12, 16, 12), steelL, x, 0.52, 0.04, 0, 0, 0, 1, 0.85, 0.8);
    // 大腿：褲
    put(g, cap(0.115, 0.28), mat(C.cloth), x, 0.74, 0);
    // 腿裙甲片（大腿外側）
    put(g, new THREE.BoxGeometry(0.2, 0.3, 0.06), armD, x + s * 0.07, 0.76, 0.08, 0.05, 0, -s * 0.08);
    standLegs.push(...g.children.slice(before));
  }
  g.userData.standLegs = standLegs;

  // ---- 披風（背面）----
  {
    const cape = new THREE.CylinderGeometry(0.26, 0.42, 0.95, 18, 4, true, Math.PI * 0.62, Math.PI * 0.76);
    const cp = put(g, cape, mat(o.cape ?? armorDark, { rough: 0.9, side: THREE.DoubleSide }), 0, 1.06, -0.04);
    cp.rotation.x = 0.08;
    put(g, torus(0.16, 0.025, 18), gold, 0, 1.55, -0.02, Math.PI / 2); // 披風扣環
  }
  // ---- 裙甲：三層甲片圍腰 ----
  for (let layer = 0; layer < 3; layer++) {
    const y = 0.98 - layer * 0.1, r = 0.29 + layer * 0.03;
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (layer % 2) * (Math.PI / n);
      const px = Math.sin(a) * r, pz = Math.cos(a) * r * 0.82;
      const plate = put(g, new THREE.BoxGeometry(0.14, 0.16, 0.035), (k + layer) % 2 ? arm : armD, px, y, pz, 0.12, a, 0);
      put(plate, sph(0.014, 8, 6), gold, 0, -0.05, 0.02); // 鉚釘
    }
  }
  put(g, cyl(0.27, 0.29, 0.3, 20), mat(C.cloth), 0, 0.98, 0, 0, 0, 0, 1, 1, 0.82);

  // ---- 軀幹 ----
  put(g, cap(0.25, 0.3), mat(C.cloth), 0, 1.3, 0, 0, 0, 0, 1.12, 1, 0.82);
  // 胸甲：前殼（半球壓扁）
  put(g, sph(0.3, 24, 16), steel, 0, 1.32, 0.0, 0, 0, 0, 1.02, 1.0, 0.8);
  put(g, sph(0.3, 24, 16), steelD, 0, 1.32, -0.02, 0, 0, 0, 1.0, 0.98, 0.8);
  // 胸甲兩側同腹部：彩色札甲片，一排排疊
  for (let row = 0; row < 3; row++) {
    const y = 1.2 + row * 0.1;
    for (let k = -3; k <= 3; k++) {
      if (Math.abs(k) <= 0 && row > 0) continue;
      const a = k * 0.27;
      const px = Math.sin(a) * 0.3, pz = Math.cos(a) * 0.245;
      if (Math.abs(k) === 0) continue;
      const pl = put(g, new THREE.BoxGeometry(0.075, 0.11, 0.025), (k + row) % 2 ? mat(lam, {rough:0.55}) : mat(lamD), px, y, pz, -0.1, a, 0);
      put(pl, sph(0.009, 6, 5), gold, 0, 0.035, 0.014);
    }
  }
  // 胸甲前凸脊
  put(g, tube([[0, 1.56, 0.2], [0, 1.4, 0.245], [0, 1.18, 0.2]], 0.018), steelL, 0, 0, 0);
  // 腹甲橫帶
  for (let i = 0; i < 3; i++) put(g, torus(0.285 - i * 0.004, 0.022, 24), i % 2 ? arm : steelL, 0, 1.12 - i * 0.0 + 0, 0, Math.PI / 2, 0, 0, 1.02, 0.82, 1);
  put(g, torus(0.29, 0.024, 24), gold, 0, 1.06, 0, Math.PI / 2, 0, 0, 1.02, 0.82, 1); // 腰帶
  put(g, sph(0.05, 12, 8), gold, 0, 1.06, 0.245, 0, 0, 0, 1.3, 1, 0.6); // 帶扣
  // 胸前護心鏡
  put(g, sph(0.075, 16, 10), gold, 0, 1.4, 0.225, 0, 0, 0, 1, 1, 0.45);
  // 領甲
  put(g, torus(0.15, 0.035, 20), steelL, 0, 1.58, 0, Math.PI / 2);
  put(g, cyl(0.1, 0.11, 0.12), skin, 0, 1.62, 0);

  // ---- 肩甲：三層疊片 ----
  for (const s of [-1, 1]) {
    for (let l = 0; l < 3; l++) {
      const rr = 0.17 - l * 0.012;
      put(g, sph(rr, 18, 10, ), l % 2 ? steelD : steel, s * (0.37 + l * 0.035), 1.55 - l * 0.07, 0, 0, 0, -s * 0.35, 1.05, 0.55, 1.0);
      put(g, torus(rr * 0.95, 0.012, 18), gold, s * (0.37 + l * 0.035), 1.55 - l * 0.07 - 0.02, 0, Math.PI / 2 - 0.0, 0, -s * 0.35, 1.05, 1.0, 1.0);
    }
  }

  // ---- 手臂 ----
  // 右臂（+X 喺角色左邊？面向 +Z 時 +X 係角色左手邊，無所謂）揸槍，手臂向前
  const arms = {};
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(s * 0.4, 1.5, 0);
    g.add(a);
    arms[s] = a;
    put(a, cap(0.085, 0.26), mat(C.cloth), 0, -0.2, 0); // 上臂
    put(a, sph(0.09, 14, 10), skin, 0, -0.4, 0); // 肘
    put(a, cap(0.075, 0.22), steel, 0, -0.56, 0); // 護臂
    put(a, torus(0.08, 0.014), gold, 0, -0.46, 0, Math.PI / 2);
    put(a, sph(0.075, 12, 10), leather, 0, -0.74, 0, 0, 0, 0, 1, 1.1, 0.85); // 手
  }

  // ---- 頭同面部 ----
  const head = new THREE.Group(); head.position.set(0, 1.8, 0); g.add(head);
  put(head, sph(0.19, 24, 18), skin, 0, 0, 0, 0, 0, 0, 0.95, 1.05, 0.98);
  // 眼白、瞳、眉
  for (const s of [-1, 1]) {
    put(head, sph(0.046, 12, 8), mat(C.white), s * 0.072, 0.005, 0.162, 0, 0, 0, 1.15, 0.8, 0.5);
    put(head, sph(0.026, 10, 8), mat(0x3a2418), s * 0.072, 0.002, 0.184, 0, 0, 0, 1, 1.1, 0.5);
    put(head, sph(0.009, 6, 5), mat(C.white), s * 0.08, 0.012, 0.196);
    put(head, new THREE.BoxGeometry(0.085, 0.022, 0.022), mat(C.mane), s * 0.074, 0.052, 0.168, 0, 0, s * 0.18);
  }
  put(head, sph(0.028, 10, 8), mat(C.skinDark), 0, -0.025, 0.188, 0, 0, 0, 0.9, 1.1, 0.9); // 鼻
  put(head, new THREE.BoxGeometry(0.07, 0.014, 0.012), mat(0x8a3a30), 0, -0.085, 0.18); // 嘴
  // 鬍鬚（下巴短鬚）
  put(head, sph(0.1, 14, 10), mat(C.mane), 0, -0.15, 0.1, 0, 0, 0, 1.15, 0.85, 0.62);
  put(head, cone(0.045, 0.12, 8), mat(C.mane), 0, -0.24, 0.12, Math.PI);
  for (const s of [-1, 1]) put(head, sph(0.04, 10, 8), mat(C.mane), s * 0.04, -0.062, 0.172, 0, 0, s * 0.35, 1.3, 0.45, 0.5);
  for (const s of [-1, 1]) put(head, sph(0.04, 10, 8), skin, s * 0.18, -0.005, 0, 0, 0, 0, 0.5, 1, 0.8); // 耳

  // ---- 頭盔：圓頂 + 盔沿 + 護頰 + 護鼻 + 盔纓 ----
  const helm = new THREE.Group(); head.add(helm);
  put(helm, lathe([[0.0, 0.2], [0.1, 0.19], [0.17, 0.15], [0.205, 0.09], [0.215, 0.03], [0.215, 0.0]], 28), steel, 0, 0.0, -0.005, 0, 0, 0, 1, 1, 1.02);
  put(helm, lathe([[0.2, 0.02], [0.225, 0.0], [0.25, -0.015], [0.25, -0.035], [0.22, -0.03]], 28), steelD, 0, 0, -0.005, 0, 0, 0, 1, 1, 1.02); // 盔沿
  // 盔頂金箍同脊
  put(helm, torus(0.205, 0.012, 28), gold, 0, 0.07, -0.005, Math.PI / 2, 0, 0, 1, 1.02, 1);
  put(helm, tube([[0, 0.06, 0.2], [0, 0.19, 0.09], [0, 0.215, 0], [0, 0.19, -0.09], [0, 0.06, -0.2]], 0.012), gold);
  // 鉚釘
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; put(helm, sph(0.012, 8, 6), gold, Math.sin(a) * 0.218, 0.005, Math.cos(a) * 0.222 - 0.005); }
  // 護頰
  for (const s of [-1, 1]) {
    put(helm, sph(0.11, 14, 10), steel, s * 0.165, -0.1, 0.05, 0, s * 0.55, 0, 0.4, 1.45, 1.0);
    put(helm, torus(0.1, 0.008, 16), gold, s * 0.19, -0.1, 0.05, 0, Math.PI / 2 + s * 0.55, 0, 1.0, 1.4, 1);
    put(helm, sph(0.012, 8, 6), gold, s * 0.2, -0.02, 0.08);
  }
  // 護頸（後面）
  put(helm, lathe([[0.2, -0.02], [0.225, -0.08], [0.235, -0.14]], 20), steelD, 0, 0, -0.01, 0, 0, 0, 1, 1, 1).scale.set(1, 1, 1);
  // 只保留後半：用一個後腦殼
  // 護鼻
  put(helm, new THREE.BoxGeometry(0.035, 0.13, 0.03), steelL, 0, -0.05, 0.2, 0.1);
  // 盔纓座 + 紅纓（幾束向外散）
  put(helm, cyl(0.045, 0.06, 0.07, 14), gold, 0, 0.23, -0.01);
  const plumeG = new THREE.Group(); plumeG.position.set(0, 0.26, -0.01); helm.add(plumeG);
  const pm = mat(plume, { rough: 0.9 });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const dx = Math.sin(a), dz = Math.cos(a);
    put(plumeG, tube([[0, 0, 0], [dx * 0.04, 0.16, dz * 0.04 - 0.02], [dx * 0.1, 0.26, dz * 0.1 - 0.08], [dx * 0.13, 0.22, dz * 0.13 - 0.2]], 0.028, 16, 6), pm);
  }
  put(plumeG, sph(0.06, 12, 8), pm, 0, 0.08, -0.02, 0, 0, 0, 1, 1.4, 1);

  return { g, arms, head };
}

/** 長槍：木桿 + 槍頭 + 紅纓 */
function buildSpear(len = 2.9) {
  const s = new THREE.Group();
  put(s, cyl(0.028, 0.032, len, 10), mat(C.wood), 0, 0, 0);
  put(s, cyl(0.036, 0.036, 0.08, 10), mat(C.gold, GOLD), 0, len / 2 - 0.02, 0);
  put(s, lathe([[0.0, 0.42], [0.035, 0.3], [0.07, 0.16], [0.045, 0.06], [0.03, 0.0]], 12), mat(C.steelLight, STEEL), 0, len / 2, 0);
  put(s, sph(0.045, 10, 8), mat(C.red, { rough: 0.9 }), 0, len / 2 - 0.08, 0, 0, 0, 0, 1, 0.7, 1);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; put(s, tube([[Math.sin(a) * 0.02, len / 2 - 0.08, Math.cos(a) * 0.02], [Math.sin(a) * 0.05, len / 2 - 0.2, Math.cos(a) * 0.05], [Math.sin(a) * 0.04, len / 2 - 0.32, Math.cos(a) * 0.04]], 0.012, 8, 5), mat(C.red, { rough: 0.9 })); }
  put(s, cone(0.035, 0.1, 8), mat(C.steelDark, STEEL), 0, -len / 2 - 0.04, 0, Math.PI);
  return s;
}

/** 圓盾 */
function buildShield(color = C.blue) {
  const s = new THREE.Group();
  // 盾面：前面凸、後面平嘅實心圓餅（車床由中心去到邊再返中心，封口）
  put(s, lathe([[0.0, 0.1], [0.12, 0.085], [0.26, 0.05], [0.36, 0.0], [0.37, -0.03], [0.34, -0.045], [0.0, -0.045]], 32), mat(color, { rough: 0.6 }), 0, 0, 0, Math.PI / 2);
  put(s, torus(0.2, 0.012, 28), mat(C.goldDark, GOLD), 0, 0, 0.062);
  put(s, torus(0.355, 0.022, 28), mat(C.gold, GOLD), 0, 0, 0.0);
  put(s, sph(0.09, 16, 10), mat(C.gold, GOLD), 0, 0, 0.09, 0, 0, 0, 1, 1, 0.7);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; put(s, sph(0.016, 8, 6), mat(C.gold, GOLD), Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0.045); }
  return s;
}

/** 新款立體士兵怪 */
export function createSoldier3D() {
  const root = new THREE.Group();
  const { g, arms } = buildSoldierBody({ armor: C.red, armorDark: C.redDark, plume: C.red, lam: C.redLight, lamDark: C.red });
  root.add(g);
  // 右手（-X）揸槍：手臂向前屈
  const spearArm = arms[-1];
  spearArm.rotation.x = -0.55;
  const spear = buildSpear(3.0);
  spear.position.set(0, -0.74, 0.02);
  spearArm.add(spear);
  // 左手（+X）持盾
  const shieldArm = arms[1];
  shieldArm.rotation.x = -0.35; shieldArm.rotation.z = -0.15;
  const shield = buildShield(C.blue);
  shield.position.set(0.06, -0.72, 0.12);
  shieldArm.add(shield);
  root.userData = { name: '新款立體士兵（樣辦）', kind: 'soldier3d', height: 2.45 };
  return root;
}

// ---------------- 馬 ----------------
function buildHorse() {
  const h = new THREE.Group();
  const coat = mat(C.horse, { rough: 0.7 }), coatD = mat(C.horseDark, { rough: 0.75 }), mane = mat(C.mane, { rough: 0.9 }), hoof = mat(C.hoof, { rough: 0.6 });

  // 身：橢圓身體 + 胸 + 臀
  put(h, sph(0.5, 28, 20), coat, 0, 1.42, -0.05, 0, 0, 0, 0.82, 0.86, 1.55);
  put(h, sph(0.42, 22, 16), coat, 0, 1.46, 0.5, 0, 0, 0, 0.8, 0.95, 0.8); // 胸
  put(h, sph(0.44, 22, 16), coat, 0, 1.5, -0.62, 0, 0, 0, 0.82, 0.92, 0.8); // 臀

  // 頸：由胸斜上向前，用膠囊
  const neck = new THREE.Group(); neck.position.set(0, 1.62, 0.62); neck.rotation.x = 0.62; h.add(neck);
  put(neck, cap(0.2, 0.62, 18), coat, 0, 0.38, 0, 0, 0, 0, 0.85, 1, 1.15);
  // 鬃毛：沿頸背一排
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    put(neck, sph(0.075 - t * 0.01, 10, 8), mane, 0, 0.12 + t * 0.62, -0.2 - t * 0.02, 0.3, 0, 0, 0.55, 1.1, 1.3);
  }
  put(neck, tube([[0, 0.05, -0.2], [0, 0.4, -0.23], [0, 0.78, -0.22]], 0.05, 12, 6), mane);

  // 頭
  const head = new THREE.Group(); head.position.set(0, 2.28, 1.08); head.rotation.x = 0.55; h.add(head);
  put(head, sph(0.2, 22, 16), coat, 0, 0.02, 0, 0, 0, 0, 0.85, 0.95, 1.15); // 頭顱
  put(head, cap(0.13, 0.26, 16), coat, 0, -0.2, 0.17, 0.75, 0, 0, 0.9, 1, 1); // 鼻樑
  put(head, sph(0.135, 18, 12), coatD, 0, -0.34, 0.3, 0, 0, 0, 0.95, 0.8, 0.95); // 鼻口
  for (const s of [-1, 1]) {
    put(head, sph(0.022, 8, 6), mat(C.eye), s * 0.07, -0.38, 0.39); // 鼻孔
    put(head, sph(0.042, 12, 8), mat(C.eye), s * 0.155, 0.06, 0.08, 0, 0, 0, 0.7, 1, 1); // 眼
    put(head, sph(0.016, 8, 6), mat(C.white), s * 0.17, 0.075, 0.1);
    // 耳
    const ear = put(head, cone(0.055, 0.2, 10), coat, s * 0.1, 0.27, -0.08, -0.15, 0, -s * 0.2, 1, 1, 0.6);
    put(ear, cone(0.03, 0.13, 8), mat(0xc98e78), 0, -0.01, 0.02, 0, 0, 0, 1, 1, 0.5);
  }
  // 額前鬃
  put(head, sph(0.08, 10, 8), mane, 0, 0.17, 0.04, 0.4, 0, 0, 0.9, 0.8, 1.2);
  // 韁繩／籠頭
  const bridle = mat(C.leatherDark);
  put(head, torus(0.14, 0.014, 20), bridle, 0, -0.31, 0.27, 0.75 + Math.PI / 2, 0, 0, 0.95, 1, 1);
  for (const s of [-1, 1]) put(head, tube([[s * 0.13, -0.3, 0.27], [s * 0.17, -0.1, 0.12], [s * 0.13, 0.1, -0.05]], 0.013, 10, 5), bridle);
  put(head, tube([[-0.12, 0.1, -0.06], [0, 0.14, -0.12], [0.12, 0.1, -0.06]], 0.013, 8, 5), bridle);

  // 尾
  const tail = new THREE.Group(); tail.position.set(0, 1.72, -0.95); h.add(tail);
  for (let k = 0; k < 5; k++) {
    const dx = (k - 2) * 0.025;
    put(tail, tube([[dx, 0, 0], [dx * 1.5, -0.25, -0.14], [dx * 1.8, -0.55, -0.2], [dx * 1.6, -0.85, -0.16]], 0.04 - Math.abs(k - 2) * 0.006, 14, 6), mane);
  }

  // 腿：大腿、膝、小腿、球節、蹄
  const legs = [];
  for (const [sx, z, front] of [[-1, 0.48, true], [1, 0.48, true], [-1, -0.62, false], [1, -0.62, false]]) {
    const L = new THREE.Group(); L.position.set(sx * 0.26, 1.25, z); h.add(L); legs.push(L);
    put(L, cap(0.13, 0.3, 14), coat, 0, -0.18, front ? 0 : -0.02, front ? 0 : -0.15, 0, 0, 1, 1, front ? 1 : 1.2); // 大腿
    put(L, sph(0.1, 12, 10), coat, 0, -0.42, front ? 0 : -0.06); // 膝
    put(L, cyl(0.07, 0.055, 0.42, 12), coat, 0, -0.66, front ? 0 : -0.08, front ? 0 : -0.08); // 小腿
    put(L, sph(0.065, 10, 8), coatD, 0, -0.9, front ? 0 : -0.1); // 球節
    put(L, cyl(0.05, 0.05, 0.12, 10), coatD, 0, -0.98, front ? 0.01 : -0.09, 0.2);
    put(L, cyl(0.085, 0.095, 0.1, 14), hoof, 0, -1.1, front ? 0.02 : -0.08); // 蹄
    put(L, torus(0.085, 0.012, 14), mat(C.steelDark, STEEL), 0, -1.07, front ? 0.02 : -0.08, Math.PI / 2); // 蹄鐵邊
  }

  // 鞍墊（紅布）同鞍
  put(h, sph(0.5, 20, 12), mat(C.red), 0, 1.78, -0.05, 0, 0, 0, 0.95, 0.25, 1.05);
  put(h, lathe([[0.0, 0.06], [0.18, 0.05], [0.32, 0.0], [0.34, -0.04]], 20), mat(C.leather), 0, 1.86, -0.05, 0, 0, 0, 0.95, 1, 1.2);
  put(h, sph(0.07, 10, 8), mat(C.leatherDark), 0, 1.97, 0.3, 0, 0, 0, 0.8, 1.2, 0.8); // 鞍前橋
  put(h, sph(0.1, 12, 8), mat(C.leatherDark), 0, 1.96, -0.38, -0.4, 0, 0, 1.4, 0.9, 0.6); // 鞍後橋
  // 肚帶
  put(h, torus(0.47, 0.03, 28), mat(C.leatherDark), 0, 1.42, 0.08, 0, Math.PI / 2, 0, 1, 0.9, 1);
  // 馬鐙帶同鐙
  for (const s of [-1, 1]) {
    put(h, new THREE.BoxGeometry(0.03, 0.5, 0.05), mat(C.leatherDark), s * 0.44, 1.62, 0.05);
    put(h, torus(0.08, 0.018, 14), mat(C.steelDark, STEEL), s * 0.45, 1.34, 0.05, 0, Math.PI / 2, 0, 1, 1.2, 1);
  }
  // 韁繩：由馬口去到騎兵手
  for (const s of [-1, 1]) put(h, tube([[s * 0.13, 2.0, 1.36], [s * 0.2, 1.95, 1.0], [s * 0.2, 2.05, 0.62]], 0.012, 12, 5), bridle);

  return h;
}

/** 新款立體騎兵怪：馬 + 騎喺上面嘅兵 */
export function createCavalry3D() {
  const root = new THREE.Group();
  const horse = buildHorse();
  root.add(horse);

  const { g: rider, arms } = buildSoldierBody({ armor: C.blue, armorDark: C.blueDark, plume: 0xf0f0f0, lam: C.blueLight, lamDark: C.blue, cape: C.blueDark });
  // 騎兵坐姿：縮細少少，放上鞍
  rider.scale.setScalar(0.92);
  for (const m of rider.userData.standLegs || []) m.visible = false;
  rider.position.set(0, 1.02, -0.05);
  root.add(rider);
  // 腿張開跨坐：將兩腳向外轉並向前
  // （士兵身體入面腳係直接加落 g，搵返腳部網格太煩，改為另外加騎姿腿）
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * 0.2, 1.95, -0.02); root.add(thigh);
    thigh.rotation.z = s * 0.22; thigh.rotation.x = -0.3;
    put(thigh, cap(0.12, 0.36, 14), mat(C.cloth), 0, -0.24, 0);
    put(thigh, new THREE.BoxGeometry(0.2, 0.3, 0.06), mat(C.blueDark), s * 0.08, -0.22, 0.08, 0, 0, 0);
    const shin = new THREE.Group(); shin.position.set(0, -0.48, 0); thigh.add(shin);
    shin.rotation.x = 0.55;
    put(shin, cyl(0.12, 0.105, 0.42, 16), mat(C.steel, STEEL), 0, -0.22, 0.01);
    put(shin, new THREE.BoxGeometry(0.03, 0.36, 0.03), mat(C.steelLight, STEEL), 0, -0.22, 0.12);
    put(shin, sph(0.11, 14, 10), mat(C.steelLight, STEEL), 0, -0.02, 0.04, 0, 0, 0, 1, 0.85, 0.8);
    put(shin, cyl(0.11, 0.1, 0.16, 14), mat(C.leather), 0, -0.46, 0);
    put(shin, new THREE.BoxGeometry(0.19, 0.11, 0.32), mat(C.leatherDark), 0, -0.56, 0.06);
    put(shin, sph(0.095, 12, 8), mat(C.leatherDark), 0, -0.54, 0.2, 0, 0, 0, 1, 0.8, 1.0);
  }
  // 手：右手舉長槍向上斜前，左手揸韁
  const rArm = arms[-1]; rArm.rotation.x = -0.9; rArm.rotation.z = 0.25;
  const spear = buildSpear(3.4);
  spear.position.set(0, -0.2, 0.0);
  spear.rotation.x = 0.9 - 0.35;
  rArm.add(spear);
  const lArm = arms[1]; lArm.rotation.x = -1.0;
  root.userData = { name: '新款立體騎兵（樣辦）', kind: 'cavalry3d', height: 4.6 };
  return root;
}
