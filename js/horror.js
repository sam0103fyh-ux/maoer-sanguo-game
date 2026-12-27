// 貓耳三國：第一個可玩恐怖區域（用上載 GLB，唔用方塊代替道具）
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../node_modules/three/examples/jsm/utils/SkeletonUtils.js';

export const HORROR_FILES = {
  gate: { url: 'assets/horror/ghost-gate.glb', upload: '20604889a39f3074a0168698862a4c9a0ec2ae15d9ba8a6da8a59a451b6c1acf.glb', name: '三國鬼門' },
  zombieNoRig: { url: 'assets/horror/zombie-noskeleton.glb', upload: 'cc628c6aafdeccdfe3811e1a50b60b302997a686c1b64ae341fdfdbb8eaeff47.glb', name: '冇骨架殭屍兵' },
  zombie: { url: 'assets/horror/zombie-spear.glb', upload: '806d8b8e07056641f1d1654bd90075e59535ba35210f8c7ec384fbd3983fecc5.glb', name: '揸鏽矛殭屍兵' },
  cavalry: { url: 'assets/horror/ghostfire-cavalry.glb', upload: 'a8a0fe5b3ecf22e5e9a8a29466a303c82d69772e7597ca15e42dfcb367925aef.glb', name: '鬼火馬連騎手' },
  altar: { url: 'assets/horror/yellow-turban-altar.glb', upload: 'a27c2f635f269517e0f6923a181090494e20ada758fad66c5009c97fc6144bc8.glb', name: '黃巾祭壇' },
  chest: { url: 'assets/horror/ghostfire-chest.glb', upload: 'f21e2aa48825dfe6e05051ed36ed0bb9f0689cca8025ecdec04c9566a1009746.glb', name: '鬼火寶箱' },
  tree: { url: 'assets/horror/ghostfire-peach-tree.glb', upload: 'c2179a22c94414f7307e104755d9fb945972ff0481d76073d470dc6bb90189db.glb', name: '鬼火桃樹' },
  lion: { url: 'assets/horror/guardian-lion.glb', upload: '834d3c6c6aabc3e5954192ad4b42034b6f66f836c3784a0b469b8af4b7e830c6.glb', name: '石獅' },
  ship: { url: 'assets/horror/ghostfire-warship.glb', upload: 'dcba21b08500bff37640ccda1bb8a46fb4035d7040ad4eb4d6a9dc9374cce863.glb', name: '鬼火戰船' },
  monster: { url: 'assets/horror/horror-monster-opt.glb', upload: '93d6d8efb3b3b2c7f6a77b2c52fc5bf2276ec727876740cbcff8b53c959b2ad5.glb', name: '黑骨恐怖怪' },
};

// 更正：只留一架鬼船，放大到原模型 3 倍；直立擺喺最東邊，船長沿南北（平行東界），西側船舷入口向西對住主路
// 東平台 Y5 向東延伸一塊平地（EAST_APRON），令船西面同東面各有 >=10 米通道
const SHIP = { x: 89.5, y: 5, z: 6, yaw: 0 };
const SHIP_SCALE = 3;
// 入口：西側船舷 local x<0，門口沿 local z -1.15..1.15（闊 6.9 米）
const DOOR = { z0: -1.15, z1: 1.15, xEdge: -3.7 };
const EAST_EDGE = 122;
// 行路修正：東面延伸平地南北伸到地圖邊界，鬼船東側通道南北全程 Y5，唔再有 z=-46／56 以外嘅 -4 隱形牆
const EAST_APRON = { x0: 80, x1: EAST_EDGE, z0: -80, z1: 80, y: 5 };
function onEastApron(x, z) { return x > EAST_APRON.x0 && x <= EAST_APRON.x1 && z >= EAST_APRON.z0 && z <= EAST_APRON.z1; }
// 東平台北面（Z 25..56）原本係 Y0 低地；船頭伸到 Z≈45，西側通道要喺 Y5 繞過船頭，所以將西側通道北段抬到 Y5
const NORTH_SHELF = { x0: 60, x1: 80, z0: 25, z1: 56, y: 5 };
function onNorthShelf(x, z) { return x >= NORTH_SHELF.x0 && x <= NORTH_SHELF.x1 && z > NORTH_SHELF.z0 && z <= NORTH_SHELF.z1; }
// 鬼船兩側通道（世界座標），通道入面唔放裝飾
const SIDE_PATHS = [
  { x0: 60.4, x1: 71.0, z0: -40, z1: 52 },
  { x0: 108.0, x1: EAST_EDGE, z0: -40, z1: 52 },
];
function inSidePath(x, z, pad = 0) {
  return SIDE_PATHS.some(p => x >= p.x0 - pad && x <= p.x1 + pad && z >= p.z0 - pad && z <= p.z1 + pad);
}
const ALTAR = { x: 0, y: 4, z: -15 };
// 祭壇石台西邊：上一輪自定 -30 會蓋住寶箱 (-28,0,-8) 同西樓梯東端 x=-27，收窄到 -26
const ALTAR_PLAT_X0 = -26;
// 新高起石台：西 (-52,6,8) 喺西平台 Y3 上，東 (54,8,-18) 喺東平台 Y5 上，各兩條樓梯
const RAISED = [
  { x: -52, z: 8, top: 6, base: 3, x0: -58, x1: -46, z0: 3, z1: 13 },
  { x: 54, z: -18, top: 8, base: 5, x0: 48, x1: 60, z0: -23, z1: -13 },
];
const RAISED_STAIR_HALF = 2.2;
const RAISED_STAIR_LEN = 6;
// 祭壇石台背面第二條落路：由 (0,4,-25) 向北落到 (0,0,-33)，闊 8
const ALTAR_BACK = { x0: -4, x1: 4, zTop: -25, zBot: -33 };


function shipToWorld(lx, lz) {
  const c = Math.cos(SHIP.yaw), s = Math.sin(SHIP.yaw);
  lx *= SHIP_SCALE; lz *= SHIP_SCALE;
  return [SHIP.x + lx * c + lz * s, SHIP.z - lx * s + lz * c];
}
function shipToLocal(x, z) {
  const c = Math.cos(SHIP.yaw), s = Math.sin(SHIP.yaw);
  const dx = x - SHIP.x, dz = z - SHIP.z;
  return [(dx * c - dz * s) / SHIP_SCALE, (dx * s + dz * c) / SHIP_SCALE];
}


// 新石台同佢嘅樓梯高度；冇就回傳 null
function raisedHeight(x, z) {
  let best = null;
  for (const r of RAISED) {
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) best = Math.max(best ?? -Infinity, r.top);
    if (x >= r.x - RAISED_STAIR_HALF && x <= r.x + RAISED_STAIR_HALF) {
      // 南樓梯：由 z1 (頂) 向南落到 z1+LEN (底)
      if (z > r.z1 && z <= r.z1 + RAISED_STAIR_LEN) {
        const t = (z - r.z1) / RAISED_STAIR_LEN;
        best = Math.max(best ?? -Infinity, r.top + (r.base - r.top) * t);
      }
      // 北樓梯
      if (z < r.z0 && z >= r.z0 - RAISED_STAIR_LEN) {
        const t = (r.z0 - z) / RAISED_STAIR_LEN;
        best = Math.max(best ?? -Infinity, r.top + (r.base - r.top) * t);
      }
    }
  }
  return best;
}
function altarBackHeight(x, z) {
  if (x < ALTAR_BACK.x0 || x > ALTAR_BACK.x1) return null;
  if (z > ALTAR_BACK.zTop || z < ALTAR_BACK.zBot) return null;
  const t = (ALTAR_BACK.zTop - z) / (ALTAR_BACK.zTop - ALTAR_BACK.zBot);
  return 4 * (1 - t);
}


// 主地面起伏：只加喺原本 Y0 嘅開闊地，平台、樓梯、斜坡、寶箱附近保持原本高度
function hillOffset(x, z) {
  const h = 0.62 * Math.sin(x * 0.055) * Math.cos(z * 0.048) + 0.38 * Math.sin((x * 0.7 + z) * 0.041) + 0.22 * Math.cos(x * 0.11 - z * 0.08);
  let mask = 1;
  const fade = (d, inner, outer) => {
    if (d <= inner) return 0;
    if (d >= outer) return 1;
    return (d - inner) / (outer - inner);
  };
  // 平台同連接位附近收平
  if (x <= -33 && x >= -82 && z >= -22 && z <= 47) mask = 0;
  if (x >= 33 && x <= 82 && z >= -47 && z <= 27) mask = 0;
  if (x >= -28 && x <= 32 && z >= -27 && z <= -3) mask = 0;
  const zones = [
    [-31, 35, 8], [-31, -12, 8], [28, 18, 10], [28, -38, 10],
    [0, 2, 8], [0, -29, 8], [-28, -8, 4], [30, -18, 4], [52, 42, 4],
    [0, 55, 6], [42, -42, 7],
  ];
  for (const [cx, cz, r] of zones) mask *= fade(Math.hypot(x - cx, z - cz), r * 0.45, r);
  return h * mask;
}

// ---------- 高度 ----------
// 回傳所有可以企嘅表面高度
function surfaces(x, z, out) {
  out.length = 0;
  const inside = (x >= -80 && x <= 80 && z >= -80 && z <= 80) || onEastApron(x, z) || onNorthShelf(x, z);
  let g = inside ? 0 : -4;
  if (onEastApron(x, z) || onNorthShelf(x, z)) g = EAST_APRON.y;
  // 西平台 Y3：X -80..-35，Z -20..45
  if (x >= -80 && x <= -35 && z >= -20 && z <= 45) g = 3;
  // 東平台 Y5：X 35..80，Z -45..25
  if (x >= 35 && x <= 80 && z >= -45 && z <= 25) g = 5;
  // 連接斜坡／樓梯（闊 8 米）
  // 西斜坡 (-35,0,35)：由 x=-27 (Y0) 升到 x=-35 (Y3)
  if (z >= 31 && z <= 39 && x >= -35 && x <= -27) g = Math.max(g, 3 * (-27 - x) / 8);
  // 西樓梯 (-35,0,-12)
  if (z >= -16 && z < -8 && x >= -35 && x <= -27) g = Math.max(g, 3 * (-27 - x) / 8);
  // 東斜坡 (35,0,18)：由 x=27 (Y0) 升到 x=35 (Y5)，喺平台西邊外側
  if (z >= 14 && z <= 22 && x >= 21 && x <= 35) g = Math.max(g, 5 * (x - 21) / 14);
  // 東樓梯 (35,0,-38)
  if (z >= -42 && z <= -34 && x >= 21 && x <= 35) g = Math.max(g, 5 * (x - 21) / 14);
  // 祭壇石台 Y4：中心 (0,-15)，X -26..30，Z -25..-5
  if (x >= ALTAR_PLAT_X0 && x <= 30 && z >= -25 && z <= -5) g = Math.max(g, 4);
  // 闊樓梯：由 (0,0,8) 向北升到 (0,4,-5)，闊 8 米
  if (x >= -4 && x <= 4 && z >= -5 && z <= 8) g = Math.max(g, 4 * (8 - z) / 13);
  {
    const rb = altarBackHeight(x, z);
    if (rb != null) g = Math.max(g, rb);
    const rh = raisedHeight(x, z);
    if (rh != null) g = Math.max(g, rh);
  }
  if (Math.abs(g) < 0.001) g += hillOffset(x, z);
  // 行路修正：地面起伏低過 0 嘅地方會被當成深水（g<0 唔可以行入），變成大片行唔到嘅隱形牆；
  // 淺凹陷抬到 0，地圖外嘅 -4 虛空保留
  if (g < 0 && g > -3.5) g = 0;
  out.push(g);

  // 祭壇模型：平台頂 local 1.20，前面樓梯 local z 1.85..3.45
  {
    const lx = x - ALTAR.x, lz = z - ALTAR.z;
    if (lx >= -3.5 && lx <= 3.5 && lz >= -2.5 && lz <= 1.85) out.push(ALTAR.y + 1.2);
    if (lx >= -1.5 && lx <= 1.5 && lz > 1.85 && lz <= 3.5) {
      const t = (lz - 1.85) / (3.5 - 1.85);
      out.push(ALTAR.y + 1.2 * (1 - t) + 0.05);
    }
    // 祭壇頂 local 2.45
    if (lx >= -1.7 && lx <= 1.7 && lz >= -1.5 && lz <= 0.45) out.push(ALTAR.y + 2.45);
    // 祭壇模型背面本身有石級：平台 1.20 → 1.47 → 1.81 → 2.35 → 祭壇頂 2.45
    // 模型石級每級只深約 0.05 米，行路每格會跨過而跌返平台，所以碰撞按石級高度做斜面，外形唔改
    if (lx >= -0.6 && lx <= 0.6) {
      if (lz >= -2.55 && lz < -2.24) {
        const t = (lz + 2.55) / (-2.24 + 2.55);
        out.push(ALTAR.y + 1.2 + t * (2.35 - 1.2));
      }
      if (lz >= -2.27 && lz < -1.37) out.push(ALTAR.y + 2.35);
    }
    // 背面左右兩邊都有石級：1.20 → 1.47（|lx| 1.47..1.31）→ 1.81（1.31..1.16）→ 2.35，每級闊約 0.16
    // 側面石級沿 Z 由 lz -2.36 到 -1.36，碰撞按石級高度做斜面，由 |lx| 1.75 升到 1.05
    if (lz >= -2.36 && lz <= -1.36) {
      const ax = Math.abs(lx);
      if (ax >= 1.05 && ax <= 1.75) {
        const t = (1.75 - ax) / (1.75 - 1.05);
        out.push(ALTAR.y + 1.2 + t * (2.35 - 1.2));
      }
      if (ax < 1.05 && ax >= 0.6) out.push(ALTAR.y + 2.35);
    }
  }

  // 鬼船
  {
    const [lx, lz] = shipToLocal(x, z);
    if (lx >= -3.7 && lx <= 3.7 && lz >= -10.8 && lz <= 7.4) out.push(SHIP.y + 4.0 * SHIP_SCALE);
    // 船尾平台 local Y 6.56，z -10.6..-6.7
    if (lx >= -3.2 && lx <= 3.2 && lz >= -10.6 && lz <= -6.7) out.push(SHIP.y + 6.56 * SHIP_SCALE);
    // 船尾樓梯：由 z=-3.0 (Y4) 升到 z=-6.7 (Y6.56)，闊約 3.2
    if (lx >= -1.6 && lx <= 1.6 && lz >= -6.7 && lz <= -3.0) {
      const t = (-3.0 - lz) / 3.7;
      out.push(SHIP.y + 4.0 * SHIP_SCALE + t * 2.56 * SHIP_SCALE);
    }
  }
  // 木斜坡：由 (42,5,-42) 去船甲板
  {
    const r = shipRamp;
    const dx = x - r.x0, dz = z - r.z0;
    const along = dx * r.ux + dz * r.uz;
    const side = -dx * r.uz + dz * r.ux;
    if (along >= -0.5 && along <= r.len + 0.5 && Math.abs(side) <= r.halfW) {
      const t = THREE.MathUtils.clamp(along / r.len, 0, 1);
      out.push(r.y0 + (r.y1 - r.y0) * t);
    }
  }
  return out;
}

// 木斜坡參數：終點揀船甲板靠西邊
const shipRamp = (() => {
  // 斜路終點伸入門口少少，同甲板連成一片
  const [ex, ez] = shipToWorld(-3.45, 0);
  const x0 = ex - 36, z0 = ez, y0 = EAST_APRON.y;
  const y1 = SHIP.y + 4.0 * SHIP_SCALE;
  const len = Math.hypot(ex - x0, ez - z0);
  return { x0, z0, y0, x1: ex, z1: ez, y1, len, ux: (ex - x0) / len, uz: (ez - z0) / len, halfW: 3.3 };
})();

const _s = [];
export function horrorGround(x, z, feetY = Infinity, stepUp = 0.62) {
  surfaces(x, z, _s);
  let best = -Infinity, low = Infinity;
  for (const h of _s) {
    if (h < low) low = h;
    if (h <= feetY + stepUp && h > best) best = h;
  }
  return best === -Infinity ? low : best;
}
export function horrorTerrain(x, z) {
  surfaces(x, z, _s);
  let m = -Infinity;
  for (const h of _s) if (h > m) m = h;
  return m;
}

export function applyHorrorWorld(world) {
  world.horror = true;
  world.groundAt = (x, z, feetY = Infinity, stepUp = 0.62) => horrorGround(x, z, feetY, stepUp);
  world.terrainAt = (x, z) => horrorTerrain(x, z);
  world.onBridge = () => null;
  world.onPlatform = () => null;
  world.isWater = () => false;
  world.pois.spawn = { x: 0, y: 0, z: 55 };
  world.pois.shrines = [];
  world.pois.portals = [];
  world.pois.chests = [
    { x: -28, y: 0, z: -8 },
    { x: 30, y: 4, z: -18 },
    { x: 52, y: 0, z: 42 },
  ];
  world.pois.landmarks = [];
  // 流向場用嘅格高度：取每格中心最高表面
  for (let j = 0; j < 112; j++) for (let i = 0; i < 112; i++) {
    const x = -112 + (i + 0.5) * 2, z = -112 + (j + 0.5) * 2;
    const k = j * 112 + i;
    let h = horrorTerrain(x, z);
    // 船尾樓梯每 2 米格升高約 1.38，超過敵人流向場 1.1 上限，船尾平台會同甲板斷開；
    // 流向場將船尾平台同樓梯當甲板高度，敵人就可以由船尾經樓梯落返甲板再出船（實際行路高度唔變）
    {
      const [lx, lz] = shipToLocal(x, z);
      if (lx >= -3.2 && lx <= 3.2 && lz >= -10.6 && lz <= -3.0 && h > SHIP.y + 4.0 * SHIP_SCALE + 0.05) h = SHIP.y + 4.0 * SHIP_SCALE;
    }
    world.h[k] = h;
    world.land[k] = h >= 0 ? 1 : 0;
  }
  world.ramps = []; world.stairs = []; world.bridges = []; world.platforms = [];
}

// ---------- 材質 ----------
function noiseCanvas(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  if (kind === 'earth') {
    g.fillStyle = '#5a4a3a'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 14000; i++) {
      const v = rnd(48, 110);
      g.fillStyle = 'rgba(' + v + ',' + (v * 0.82) + ',' + (v * 0.62) + ',' + rnd(0.18, 0.45) + ')';
      g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, rnd(1, 5), rnd(1, 3), rnd(0, 3), 0, Math.PI * 2); g.fill();
    }
    g.lineCap = 'round';
    for (let k = 0; k < 70; k++) {
      let x = Math.random() * 512, y = Math.random() * 512;
      g.strokeStyle = 'rgba(28,20,14,' + rnd(0.45, 0.8) + ')';
      g.lineWidth = rnd(0.8, 2.2);
      g.beginPath(); g.moveTo(x, y);
      const n = 5 + Math.floor(Math.random() * 7);
      for (let s = 0; s < n; s++) { x += rnd(-46, 46); y += rnd(-46, 46); g.lineTo(x, y); }
      g.stroke();
      g.strokeStyle = 'rgba(150,128,96,0.22)'; g.lineWidth = 1;
      g.stroke();
    }
    for (let k = 0; k < 180; k++) {
      g.fillStyle = 'rgba(70,78,52,' + rnd(0.15, 0.4) + ')';
      g.fillRect(Math.random() * 512, Math.random() * 512, rnd(2, 8), rnd(1, 3));
    }
  } else if (kind === 'stone' || kind === 'path') {
    g.fillStyle = kind === 'path' ? '#6a6258' : '#5c5852'; g.fillRect(0, 0, 512, 512);
    const rowH = 42;
    for (let y = 0, row = 0; y < 512; y += rowH, row++) {
      let x = (row % 2) * -36;
      while (x < 512) {
        const w = rnd(54, 96);
        const v = rnd(78, 128);
        g.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 14) + ')';
        g.fillRect(x + 2, y + 2, w - 4, rowH - 4);
        g.fillStyle = 'rgba(210,200,180,0.16)';
        g.fillRect(x + 3, y + 3, w - 8, 3);
        g.fillStyle = 'rgba(20,16,14,0.28)';
        g.fillRect(x + 3, y + rowH - 6, w - 6, 3);
        for (let i = 0; i < 18; i++) {
          const pv = rnd(40, 150);
          g.fillStyle = 'rgba(' + pv + ',' + pv + ',' + (pv - 8) + ',0.25)';
          g.fillRect(x + rnd(4, w - 6), y + rnd(4, rowH - 6), rnd(1, 4), rnd(1, 3));
        }
        if (Math.random() < 0.45) {
          g.strokeStyle = 'rgba(24,20,16,0.55)'; g.lineWidth = 1;
          g.beginPath();
          let cx = x + rnd(8, w - 8), cy = y + rnd(6, rowH - 6);
          g.moveTo(cx, cy);
          for (let s = 0; s < 4; s++) { cx += rnd(-12, 12); cy += rnd(-8, 8); g.lineTo(cx, cy); }
          g.stroke();
        }
        x += w;
      }
    }
  } else if (kind === 'west') {
    g.fillStyle = '#4e5854'; g.fillRect(0, 0, 512, 512);
    for (let y = 0, row = 0; y < 512; y += 36, row++) {
      let x = (row % 2) * -28;
      while (x < 512) {
        const w = rnd(48, 84);
        const v = rnd(70, 118);
        g.fillStyle = 'rgb(' + (v - 8) + ',' + v + ',' + (v - 2) + ')';
        g.fillRect(x + 2, y + 2, w - 4, 32);
        g.strokeStyle = 'rgba(18,24,22,0.55)'; g.strokeRect(x + 2, y + 2, w - 4, 32);
        x += w;
      }
    }
  } else if (kind === 'east') {
    g.fillStyle = '#5a4638'; g.fillRect(0, 0, 512, 512);
    for (let y = 0, row = 0; y < 512; y += 48, row++) {
      let x = (row % 2) * -40;
      while (x < 512) {
        const w = rnd(62, 110);
        const v = rnd(86, 140);
        g.fillStyle = 'rgb(' + v + ',' + (v * 0.78) + ',' + (v * 0.58) + ')';
        g.fillRect(x + 2, y + 2, w - 4, 44);
        g.fillStyle = 'rgba(230,200,160,0.12)'; g.fillRect(x + 4, y + 4, w - 10, 4);
        g.strokeStyle = 'rgba(30,18,12,0.5)'; g.strokeRect(x + 2, y + 2, w - 4, 44);
        x += w;
      }
    }
  } else {
    g.fillStyle = '#4a3424'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 28) {
      const v = rnd(70, 110);
      g.fillStyle = 'rgb(' + v + ',' + (v * 0.7) + ',' + (v * 0.46) + ')';
      g.fillRect(0, y + 1, 512, 26);
      g.strokeStyle = 'rgba(24,14,8,0.55)';
      for (let k = 0; k < 8; k++) { g.beginPath(); const yy = y + 4 + Math.random() * 20; g.moveTo(0, yy); g.lineTo(512, yy + rnd(-3, 3)); g.stroke(); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function bumpFrom(map, strength) {
  const src = map.image;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.userData.strength = strength;
  return t;
}

function stoneMat(kind, repeat) {
  const map = noiseCanvas(kind);
  if (repeat) map.repeat.set(repeat, repeat);
  const bump = bumpFrom(map, 0.35);
  if (repeat) bump.repeat.set(repeat, repeat);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.45, roughness: 0.88, metalness: 0.04, color: 0xffffff });
}

function terrainMesh() {
  const step = 1;
  const pos = [], uv = [], col = [], idx = [];
  const n = 160 / step;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -80 + i * step, z = -80 + j * step;
    // 地形本身唔包括船、木斜坡、祭壇模型
    let h = 0;
    if (x >= -80 && x <= -35 && z >= -20 && z <= 45) h = 3;
    if (x >= 35 && x <= 80 && z >= -45 && z <= 25) h = 5;
    if (z >= 31 && z <= 39 && x >= -35 && x <= -27) h = Math.max(h, 3 * (-27 - x) / 8);
    if (z >= -16 && z < -8 && x >= -35 && x <= -27) h = Math.max(h, 3 * (-27 - x) / 8);
    if (z >= 14 && z <= 22 && x >= 21 && x <= 35) h = Math.max(h, 5 * (x - 21) / 14);
    if (z >= -42 && z <= -34 && x >= 21 && x <= 35) h = Math.max(h, 5 * (x - 21) / 14);
    if (x >= ALTAR_PLAT_X0 && x <= 30 && z >= -25 && z <= -5) h = Math.max(h, 4);
    if (x >= -4 && x <= 4 && z >= -5 && z <= 8) h = Math.max(h, 4 * (8 - z) / 13);
    {
      const rb = altarBackHeight(x, z);
      if (rb != null) h = Math.max(h, rb);
      const rh = raisedHeight(x, z);
      if (rh != null) h = Math.max(h, rh);
    }
    if (Math.abs(h) < 0.001) h += hillOffset(x, z);
    if (h < 0 && h > -3.5) h = 0;
    pos.push(x, h, z);
    uv.push(x / 8, z / 8);
    const shade = 0.82 + 0.18 * Math.sin(x * 0.37) * Math.cos(z * 0.29);
    col.push(shade, shade, shade);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const earthMap = noiseCanvas('earth'); earthMap.repeat.set(3, 3);
  const earthBump = bumpFrom(earthMap, 0.4); earthBump.repeat.set(3, 3);
  const mat = new THREE.MeshStandardMaterial({ map: earthMap, bumpMap: earthBump, bumpScale: 0.55, roughness: 0.94, metalness: 0.02, vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// 東平台向東延伸嘅平地：頂面 Y5，四周落到地下，重用地面材質
function eastApronMesh(topMat, sideMat) {
  const a = EAST_APRON;
  const g = new THREE.Group();
  g.name = 'east-apron';
  const apronTopMat = topMat.clone();
  apronTopMat.vertexColors = false;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(a.x1 - a.x0, a.z1 - a.z0), apronTopMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set((a.x0 + a.x1) / 2, a.y, (a.z0 + a.z1) / 2);
  const uv = top.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (a.x1 - a.x0) / 8, uv.getY(i) * (a.z1 - a.z0) / 8);
  top.receiveShadow = true;
  g.add(top);
  const bottom = -4.2;
  g.add(boxMesh(a.x1 - 0.6, a.x1, bottom, a.y, a.z0, a.z1, sideMat));
  g.add(boxMesh(a.x0, a.x1, bottom, a.y, a.z1 - 0.6, a.z1, sideMat));
  g.add(boxMesh(a.x0, a.x1, bottom, a.y, a.z0, a.z0 + 0.6, sideMat));
  // 北面同南面：東平台以外（Z>25 或 Z<-45）原本係 Y0 平地，延伸地側面露出
  g.add(boxMesh(a.x0, a.x0 + 0.6, bottom, a.y, a.z0, -45, sideMat));
  g.add(boxMesh(a.x0, a.x0 + 0.6, bottom, a.y, 25, a.z1, sideMat));
  // 西側通道北段：Y5 平台，西面同北面落到 Y0
  const n = NORTH_SHELF;
  const ntop = new THREE.Mesh(new THREE.PlaneGeometry(n.x1 - n.x0, n.z1 - n.z0), apronTopMat);
  ntop.rotation.x = -Math.PI / 2;
  ntop.position.set((n.x0 + n.x1) / 2, n.y + 0.01, (n.z0 + n.z1) / 2);
  const nuv = ntop.geometry.attributes.uv;
  for (let i = 0; i < nuv.count; i++) nuv.setXY(i, nuv.getX(i) * (n.x1 - n.x0) / 8, nuv.getY(i) * (n.z1 - n.z0) / 8);
  ntop.receiveShadow = true;
  g.add(ntop);
  g.add(boxMesh(n.x0, n.x0 + 0.6, bottom, n.y, n.z0, n.z1, sideMat));
  g.add(boxMesh(n.x0, n.x1, bottom, n.y, n.z1 - 0.6, n.z1, sideMat));
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}

function boxMesh(x0, x1, y0, y1, z0, z1, mat) {
  const sx = Math.max(0.05, x1 - x0), sy = Math.max(0.05, y1 - y0), sz = Math.max(0.05, z1 - z0);
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const uv = geo.attributes.uv;
  // 每面按實際尺寸重複石磚，避免長牆拉成一片平色
  const faceScale = [[sz, sy],[sz, sy],[sx, sz],[sx, sz],[sx, sy],[sx, sy]];
  for (let f = 0; f < 6; f++) {
    const [uS, vS] = faceScale[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * uS / 2.2, uv.getY(k) * vS / 2.2);
    }
  }
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function rampMesh(x0, z0, y0, x1, z1, y1, halfW, mat, axis) {
  // axis 'x'：沿 X 升降，闊度沿 Z；axis 'z'：沿 Z 升降，闊度沿 X
  const geo = new THREE.BufferGeometry();
  const p = [];
  const quad = (a, b, c, d) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); };
  if (axis === 'x') {
    const za = z0 - halfW, zb = z0 + halfW;
    quad([x0, y0, za], [x1, y1, za], [x1, y1, zb], [x0, y0, zb]);
    // 側面
    quad([x0, y0, za], [x0, Math.min(y0, 0) - 0.2, za], [x1, Math.min(y1, 0) - 0.2, za], [x1, y1, za]);
    quad([x1, y1, zb], [x1, Math.min(y1, 0) - 0.2, zb], [x0, Math.min(y0, 0) - 0.2, zb], [x0, y0, zb]);
  } else {
    const xa = x0 - halfW, xb = x0 + halfW;
    quad([xa, y0, z0], [xa, y1, z1], [xb, y1, z1], [xb, y0, z0]);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const uv = [];
  for (let i = 0; i < p.length; i += 3) uv.push(p[i] / 4, p[i + 2] / 4);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

function stairMesh(axis, aStart, aEnd, y0, y1, lat, halfW, steps, mat) {
  const g = new THREE.Group();
  for (let s = 0; s < steps; s++) {
    const t0 = s / steps, t1 = (s + 1) / steps;
    const a0 = aStart + (aEnd - aStart) * t0, a1 = aStart + (aEnd - aStart) * t1;
    const y = y0 + (y1 - y0) * t1;
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    if (axis === 'x') g.add(boxMesh(lo, hi, Math.min(y0, y1) - 0.4, y, lat - halfW, lat + halfW, mat));
    else g.add(boxMesh(lat - halfW, lat + halfW, Math.min(y0, y1) - 0.4, y, lo, hi, mat));
  }
  return g;
}

function woodRampMesh(mat) {
  const r = shipRamp;
  const g = new THREE.Group();
  const len = r.len;
  const geo = new THREE.BoxGeometry(r.halfW * 2, 0.28, len);
  const m = new THREE.Mesh(geo, mat);
  const dx = r.x1 - r.x0, dz = r.z1 - r.z0, dy = r.y1 - r.y0;
  m.position.set((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 - 0.14, (r.z0 + r.z1) / 2);
  m.rotation.y = Math.atan2(dx, dz);
  m.rotateX(-Math.atan2(dy, len));
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return g;
}

// 平台側面（垂直石牆），令高低層睇得清楚
function terraceWalls(stone) {
  const g = new THREE.Group();
  const wall = (x0, x1, z0, z1, h) => g.add(boxMesh(x0, x1, -0.3, h, z0, z1, stone));
  // 西平台東邊，留返兩個接口
  const gapsW = [[31, 39], [-16, -8]];
  let z = -20;
  const segs = [];
  const cuts = gapsW.slice().sort((a, b) => a[0] - b[0]);
  for (const [a, b] of cuts) { if (a > z) segs.push([z, a]); z = Math.max(z, b); }
  if (z < 45) segs.push([z, 45]);
  for (const [a, b] of segs) wall(-35.4, -35, a, b, 3);
  wall(-80, -35, -20.4, -20, 3);
  wall(-80, -35, 45, 45.4, 3);
  // 東平台西邊
  const gapsE = [[14, 22], [-42, -34]];
  z = -45; const segsE = [];
  for (const [a, b] of gapsE.slice().sort((p, q) => p[0] - q[0])) { if (a > z) segsE.push([z, a]); z = Math.max(z, b); }
  if (z < 25) segsE.push([z, 25]);
  for (const [a, b] of segsE) wall(35, 35.4, a, b, 5);
  wall(35, 80, -45.4, -45, 5);
  wall(35, 80, 25, 25.4, 5);
  // 祭壇石台側面，南邊留前面闊樓梯口，北邊留背面樓梯口
  wall(ALTAR_PLAT_X0 - 0.3, ALTAR_PLAT_X0, -25, -5, 4);
  wall(30, 30.3, -25, -5, 4);
  wall(ALTAR_PLAT_X0, -4, -25.3, -25, 4);
  wall(4, 30, -25.3, -25, 4);
  wall(ALTAR_PLAT_X0, -4, -5, -4.7, 4);
  wall(4, 30, -5, -4.7, 4);
  // 兩座新高起石台側面，南北留樓梯口
  for (const r of RAISED) {
    const hw = RAISED_STAIR_HALF;
    wall(r.x0 - 0.35, r.x0, r.z0, r.z1, r.top);
    wall(r.x1, r.x1 + 0.35, r.z0, r.z1, r.top);
    wall(r.x0, r.x - hw, r.z1, r.z1 + 0.35, r.top);
    wall(r.x + hw, r.x1, r.z1, r.z1 + 0.35, r.top);
    wall(r.x0, r.x - hw, r.z0 - 0.35, r.z0, r.top);
    wall(r.x + hw, r.x1, r.z0 - 0.35, r.z0, r.top);
  }
  // 頂緣石條，令擋土牆頂邊清楚
  const coping = stoneMat('stone'); coping.color = new THREE.Color(0xc8bfb0);
  const cap = (x0, x1, z0, z1, top) => g.add(boxMesh(x0 - 0.12, x1 + 0.12, top - 0.05, top + 0.28, z0 - 0.12, z1 + 0.12, coping));
  for (const c of g.children.slice()) {
    const b = new THREE.Box3().setFromObject(c);
    cap(b.min.x, b.max.x, b.min.z, b.max.z, b.max.y);
  }
  return g;
}

// 喺西側船舷開一個闊 6.9 米、高超過 6 米嘅門口：只刪走門口範圍內嘅欄杆三角形，
// 同埋斜路經過嘅外側槳架，其他船身、桅杆、帆都保留
function openShipDoorway(shipObj) {
  let removed = 0;
  shipObj.updateMatrixWorld(true);
  shipObj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const pos = src.attributes.position;
    const keep = [];
    const triCount = pos.count / 3;
    for (let t = 0; t < triCount; t++) {
      let cx = 0, cy = 0, cz = 0, maxy = -Infinity, minx = Infinity, maxx = -Infinity;
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k;
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        cx += x / 3; cy += y / 3; cz += z / 3;
        maxy = Math.max(maxy, y); minx = Math.min(minx, x); maxx = Math.max(maxx, x);
      }
      const inDoorZ = cz > DOOR.z0 && cz < DOOR.z1;
      // 欄杆：門口範圍，西側，高度喺甲板面以上、5.6 以下
      const rail = inDoorZ && maxx < -3.25 && minx > -4.95 && maxy > 4.12 && maxy < 5.6 && cy > 3.95;
      // 外側槳架：斜路通道範圍
      const paddle = inDoorZ && maxx < -4.6 && maxy < 4.6;
      if (rail || paddle) { removed++; continue; }
      keep.push(t);
    }
    const g = new THREE.BufferGeometry();
    for (const name of Object.keys(src.attributes)) {
      const attr = src.attributes[name];
      const arr = new Float32Array(keep.length * 3 * attr.itemSize);
      let n = 0;
      for (const t of keep) for (let k = 0; k < 3; k++) for (let c = 0; c < attr.itemSize; c++) arr[n++] = attr.array[(t * 3 + k) * attr.itemSize + c];
      g.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize));
    }
    o.geometry = g;
  });
  shipObj.userData.doorRemoved = removed;
}

export async function buildHorror(scene, world) {
  const group = new THREE.Group();
  group.name = 'horror-zone';
  scene.add(group);
  const loadReport = [];
  const loader = new GLTFLoader();
  const loaded = {};
  await Promise.all(Object.entries(HORROR_FILES).map(async ([key, info]) => {
    try {
      const gltf = await loader.loadAsync(info.url);
      let meshes = 0;
      gltf.scene.traverse(o => { if (o.isMesh) { meshes++; o.castShadow = true; o.receiveShadow = true; } });
      if (!meshes) throw new Error('載入咗但冇網格');
      loaded[key] = gltf;
      loadReport.push({ key, file: info.url, upload: info.upload, name: info.name, ok: true, animations: gltf.animations.map(a => a.name), meshes });
    } catch (err) {
      loadReport.push({ key, file: info.url, upload: info.upload, name: info.name, ok: false, error: String(err && err.message || err) });
    }
  }));
  world.horrorLoad = loadReport;

  const stone = stoneMat('stone');
  const wood = stoneMat('wood');
  const groundMesh = terrainMesh();
  group.add(groundMesh);
  group.add(eastApronMesh(groundMesh.material, stone));
  group.add(terraceWalls(stone));
  // 斜坡面用石材質鋪喺地形上面少少，避免閃爍
  const rampSkin = (x0, x1, zc, hw, yAtStart, yAtEnd) => {
    const m = rampMesh(x0, zc, yAtStart + 0.02, x1, zc, yAtEnd + 0.02, hw, stone, 'x');
    group.add(m);
  };
  rampSkin(-27, -35, 35, 4, 0, 3);
  rampSkin(21, 35, 18, 4, 0, 5);
  group.add(stairMesh('x', -27, -35, 0, 3, -12, 4, 8, stone));
  group.add(stairMesh('x', 21, 35, 0, 5, -38, 4, 14, stone));
  group.add(stairMesh('z', 8, -5, 0, 4, 0, 4, 16, stone));
  group.add(stairMesh('z', ALTAR_BACK.zTop, ALTAR_BACK.zBot, 4, 0, 0, 4, 12, stone));
  for (const r of RAISED) {
    group.add(stairMesh('z', r.z1, r.z1 + RAISED_STAIR_LEN, r.top, r.base, r.x, RAISED_STAIR_HALF, 8, stone));
    group.add(stairMesh('z', r.z0, r.z0 - RAISED_STAIR_LEN, r.top, r.base, r.x, RAISED_STAIR_HALF, 8, stone));
  }
  group.add(woodRampMesh(wood));

  const place = (key, x, y, z, rotY, scale) => {
    if (!loaded[key]) return null;
    const obj = loaded[key].scene.clone(true);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    group.add(obj);
    return obj;
  };
  // 三度城門：原有北面三國鬼門 + 西高台城門 + 東高台城門（底座貼合 horrorTerrain 高度，中門同左右繞路保持暢通）
  const HORROR_GATES = [
    { name: 'north-gate', x: 0, y: horrorTerrain(0, -55), z: -55, rotY: 0 },
    { name: 'west-gate', x: -52, y: horrorTerrain(-52, 32), z: 32, rotY: Math.PI / 2 },
    { name: 'east-gate', x: 48, y: horrorTerrain(48, 16), z: 16, rotY: 0 },
  ];
  for (const g of HORROR_GATES) {
    const o = place('gate', g.x, g.y, g.z, g.rotY, 1);
    if (o) o.name = g.name;
  }
  // 黑骨恐怖怪改做真正會追擊、可以打死嘅敵人（見 createHorrorEnemies），唔再擺靜止地標
  world.horrorMonsters = [];
  const lionL = place('lion', -14, 0, -48, 0, 1);
  const lionR = place('lion', 14, 0, -48, 0, 1);
  place('altar', ALTAR.x, ALTAR.y, ALTAR.z, 0, 1);
  const trees = [
    [-38, 28, 0.4, 1.0], [36, 22, 1.3, 1.15], [-46, -28, 2.2, 0.9],
    [44, -34, 3.4, 1.25], [-24, -62, 4.5, 1.1], [27, -66, 5.6, 1.3],
  ];
  world.horrorAnim = { trees: [], lions: [], lanterns: [], cloths: [], ships: [], decoChests: [] };
  for (const [x, z, r, s] of trees) { if (inSidePath(x, z, 2)) continue; const o = place('tree', x, horrorTerrain(x, z), z, r, s); if (o) world.horrorAnim.trees.push(o); }
  const shipObj = place('ship', SHIP.x, SHIP.y, SHIP.z, SHIP.yaw, SHIP_SCALE);
  if (shipObj) { shipObj.name = 'ghost-ship'; openShipDoorway(shipObj); }
  for (const o of [shipObj]) if (o) world.horrorAnim.ships.push(o);
  world.horrorAnim.lions.push({ x: -14, z: -48, y: 0, obj: lionL });
  world.horrorAnim.lions.push({ x: 14, z: -48, y: 0, obj: lionR });

  // 寶箱：用上載模型，保留原本開箱流程
  world.chests = [];
  world.pois.chests.forEach((c, idx) => {
    const g = new THREE.Group();
    if (loaded.chest) g.add(loaded.chest.scene.clone(true));
    g.position.set(c.x, c.y, c.z);
    group.add(g);
    const lid = new THREE.Object3D();
    g.add(lid);
    world.chests.push({ ...c, idx, opened: false, group: g, lid, special: false });
  });
  {
    // 特別寶箱放喺船尾平台
    const [sx, sz] = shipToWorld(1.5, -8.7);
    const sy = SHIP.y + 6.56 * SHIP_SCALE;
    const g = new THREE.Group();
    if (loaded.chest) g.add(loaded.chest.scene.clone(true));
    g.position.set(sx, sy, sz);
    g.rotation.y = SHIP.yaw;
    group.add(g);
    const lid = new THREE.Object3D();
    g.add(lid);
    world.chests.push({ x: sx, y: sy, z: sz, idx: world.chests.length, opened: false, group: g, lid, special: true });
  }
  world.shrines = [];
  world.portals = [];

  // 碰撞
  const colliders = [];
  const blockers = [];
  // 三度鬼門：全部採用左右柱同頂樑分開碰撞，中央 5 米門洞完全可通行
  const addGateBlockers = (gx, gy, gz, rotY) => {
    const ew = Math.abs(Math.sin(rotY)) > 0.7;
    if (!ew) {
      blockers.push({ x0: gx - 6.24, x1: gx - 2.5, z0: gz - 2.4, z1: gz + 2.4, base: gy, top: gy + 8.5 });
      blockers.push({ x0: gx + 2.5, x1: gx + 6.24, z0: gz - 2.4, z1: gz + 2.4, base: gy, top: gy + 8.5 });
      blockers.push({ x0: gx - 2.5, x1: gx + 2.5, z0: gz - 2.4, z1: gz + 2.4, base: gy + 5.08, top: gy + 12.3 });
    } else {
      blockers.push({ x0: gx - 2.4, x1: gx + 2.4, z0: gz - 6.24, z1: gz - 2.5, base: gy, top: gy + 8.5 });
      blockers.push({ x0: gx - 2.4, x1: gx + 2.4, z0: gz + 2.5, z1: gz + 6.24, base: gy, top: gy + 8.5 });
      blockers.push({ x0: gx - 2.4, x1: gx + 2.4, z0: gz - 2.5, z1: gz + 2.5, base: gy + 5.08, top: gy + 12.3 });
    }
  };
  for (const g of HORROR_GATES) addGateBlockers(g.x, g.y, g.z, g.rotY);
  // 石獅
  colliders.push({ x: -14, z: -48, r: 1.25, base: 0, top: 3.6 });
  colliders.push({ x: 14, z: -48, r: 1.25, base: 0, top: 3.6 });
  // 桃樹樹幹
  for (const [x, z, r, s] of trees) if (!inSidePath(x, z, 2)) colliders.push({ x, z, r: 0.85 * s, base: 0, top: 9 * s });
  // 寶箱
  for (const c of world.chests) colliders.push({ x: c.x, z: c.z, r: 1.15, base: c.y, top: c.y + 1.6 });
  // 祭壇中央神枱，頂可以企。背面留返模型石級通道（x -0.6..0.6），企到石級 2.35（世界 6.35）就可以行入祭壇頂
  blockers.push({ x0: -1.7, x1: -0.6, z0: -16.5, z1: -14.55, base: 5.2, top: 6.45 });
  blockers.push({ x0: 0.6, x1: 1.7, z0: -16.5, z1: -14.55, base: 5.2, top: 6.45 });
  blockers.push({ x0: -0.6, x1: 0.6, z0: -16.2, z1: -14.55, base: 5.2, top: 6.45 });
  // 鬼船碰撞：船身外側、甲板邊、船尾平台邊、桅杆；門口同斜路留空
  const deckY = SHIP.y + 4 * SHIP_SCALE;
  const sternY = SHIP.y + 6.56 * SHIP_SCALE;
  const MASTS = [[-3.25, -3.56, 0.2], [3.25, -3.56, 0.2], [-3.47, 5.87, 0.55], [3.47, 5.87, 0.55]];
  world.horrorShipMasts = MASTS;
  world.horrorShipBlock = (pos, radius, feetY) => {
    const r = shipRamp;
    const dx = pos.x - r.x0, dz = pos.z - r.z0;
    const along = dx * r.ux + dz * r.uz;
    const side = -dx * r.uz + dz * r.ux;
    const onRamp = along >= -0.5 && along <= r.len + 1.2 && Math.abs(side) <= r.halfW + 0.6;
    let [lx, lz] = shipToLocal(pos.x, pos.z);
    const rr = radius / SHIP_SCALE;
    const setL = (nx, nz) => { const [wx, wz] = shipToWorld(nx, nz); pos.x = wx; pos.z = wz; lx = nx; lz = nz; };
    if (feetY < deckY - 0.45) {
      // 地面：唔可以穿過船身，斜路上除外
      if (onRamp) {
        // 斜路冇欄杆：西側通道可以南北橫過斜路
        return;
      }
      // 船身外側；兩側槳架 local |x| 到 6.16、z -7.7..6.4，都要擋住，唔可以穿過
      const paddleZ = lz > -7.8 - rr && lz < 6.5 + rr;
      const hx = (paddleZ ? 6.25 : 4.75) + rr, hz0 = -11.9 - rr, hz1 = 13.05 + rr;
      if (lx > -hx && lx < hx && lz > hz0 && lz < hz1) {
        const dl = lx + hx, dr = hx - lx, db = lz - hz0, dt = hz1 - lz;
        const m = Math.min(dl, dr, db, dt);
        let nx = lx, nz = lz;
        if (m === dl) nx = -hx; else if (m === dr) nx = hx; else if (m === db) nz = hz0; else nz = hz1;
        setL(nx, nz);
      }
      return;
    }
    // 甲板／斜路頂／船尾平台
    const inDoorZ = lz > DOOR.z0 + rr * 0.5 && lz < DOOR.z1 - rr * 0.5;
    if (onRamp && lx < -3.3) {
      return;
    }
    const onStern = feetY > deckY + 1.2 * SHIP_SCALE;
    if (onStern) {
      // 船尾平台：只可以經中央樓梯落返甲板
      const x0 = -3.2 + rr, x1 = 3.2 - rr, z0 = -10.6 + rr, z1 = -6.7 - rr;
      if (lz < z0) setL(lx, z0);
      if (lx < x0) setL(x0, lz);
      if (lx > x1) setL(x1, lz);
      if (lz > z1 && Math.abs(lx) > 1.6 - rr) setL(lx, z1);
      if (lz > -6.7 && lz < -3.0) {
        if (lx < -1.6 + rr) setL(-1.6 + rr, lz);
        if (lx > 1.6 - rr) setL(1.6 - rr, lz);
      }
      return;
    }
    // 主甲板
    const xw = -3.7 + rr, xe = 3.7 - rr, zs = -10.8 + rr, zb = 7.4 - rr;
    if (lx > xe) setL(xe, lz);
    if (lz < zs) setL(lx, zs);
    if (lz > zb) setL(lx, zb);
    if (lx < xw && !(inDoorZ && onRamp)) {
      // 門口：斜路範圍內可以行出去
      const inDoor = lz > DOOR.z0 + rr && lz < DOOR.z1 - rr;
      if (!inDoor) setL(xw, lz);
      else if (lx < -6.3) setL(-6.3, lz);
    }
    // 船尾樓梯兩側：喺甲板高度行上去只可以經中央樓梯，唔可以繞到船尾平台下面
    if (feetY < sternY - 1.0 && lz < -3.0 && lz > -6.7) {
      if (lx < -1.6 + rr && lx > -3.7) setL(-1.6 + rr, lz);
      if (lx > 1.6 - rr && lx < 3.7) setL(1.6 - rr, lz);
    }
    // 船尾平台下面嘅甲板：甲板高度唔可以行入船尾平台範圍，只可以經樓梯
    // 行路修正：以前會將人彈返樓梯底 lz=-3.0（向後彈）；改為只推返船尾平台前沿 lz=-6.7，唔再向後彈
    if (feetY < sternY - 1.0 && lz <= -6.7 + rr && lz > -10.8 && Math.abs(lx) > 1.6 - rr) {
      setL(lx, -6.7 + rr + 0.02);
    }
    // 桅杆
    for (const [mx, mz, mr] of MASTS) {
      const ddx = lx - mx, ddz = lz - mz, d = Math.hypot(ddx, ddz), lim = mr + rr;
      if (d < lim && d > 1e-4) setL(mx + ddx / d * lim, mz + ddz / d * lim);
    }
  };
  world.colliders = colliders;
  world.blockers = blockers;

  // 燈光：暗青綠月光
  const moon = new THREE.DirectionalLight(0x8fe0d6, 1.7);
  moon.position.set(-40, 70, 30);
  moon.castShadow = true;
  moon.shadow.camera.left = -50; moon.shadow.camera.right = 50; moon.shadow.camera.top = 50; moon.shadow.camera.bottom = -50;
  moon.shadow.camera.far = 220;
  group.add(moon); group.add(moon.target);
  const hemi = new THREE.HemisphereLight(0x6aa8a4, 0x2a2620, 1.15);
  group.add(hemi);
  const fires = [
    [0, 6.2, -53.2], [-4.6, 3.2, -52.4], [4.6, 3.2, -52.4],
    [0, 8.2, -15], [-3.2, 6.4, -16.2], [3.2, 6.4, -16.2],
    [-28, 1.6, -8], [30, 5.6, -18], [52, 1.6, 42],
    [-38, 3.2, 28], [36, 3.2, 22], [-46, 3.2, -28], [44, 3.2, -34], [-24, 3.2, -62], [27, 3.2, -66],
    [-14, 3.2, -47], [14, 3.2, -47],
    [72, 5.2, -58], [70, 6.5, -64],
  ];
  const lights = [];
  for (const [x, y, z] of fires) {
    const pl = new THREE.PointLight(0x3dff9a, 28, 28, 1.4);
    pl.position.set(x, y, z);
    group.add(pl);
    lights.push(pl);
  }
  world.horrorLights = { moon, hemi, lights };
  dressHorror(group, world, loaded, stone, colliders);

  return { group, loadReport, loaded, shipObj, shipRamp };
}

// ---------- 敵人外觀 ----------
export function createHorrorEnemies(scene, loaded) {
  const root = new THREE.Group();
  scene.add(root);
  const pool = { zombie: [], cavalry: [], bonemonster: [] };
  const make = (key) => {
    if (!loaded[key]) return null;
    const obj = cloneSkinned(loaded[key].scene);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(obj);
    const actions = {};
    for (const clip of loaded[key].animations) actions[clip.name] = mixer.clipAction(clip);
    root.add(obj);
    obj.visible = false;
    return { obj, mixer, actions, current: null };
  };
  const play = (v, name, loop = true) => {
    const a = v.actions[name] || v.actions.Walk || v.actions.Gallop;
    if (!a || v.current === a) return;
    if (v.current) v.current.fadeOut(0.12);
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.fadeIn(0.12); a.play();
    v.current = a;
  };
  // 黑骨恐怖怪：冇骨架動畫，用程序動作——追擊時左右擺、上下起伏，近身攻擊時向前撲，受擊閃白，死亡時倒下淡出
  const corpses = [];
  const BONE_SCALE = 1.7;
  const tint = (obj, flash) => {
    obj.traverse(o => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m.emissive) continue;
        if (m.userData.baseEmissive == null) m.userData.baseEmissive = m.emissive.getHex();
        if (flash > 0) m.emissive.setRGB(flash, flash * 0.85, flash * 0.85);
        else m.emissive.setHex(m.userData.baseEmissive);
      }
    });
  };
  const fade = (obj, opacity) => {
    obj.traverse(o => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) { m.transparent = opacity < 1; m.opacity = opacity; m.depthWrite = opacity >= 1; }
    });
  };
  return {
    root,
    noteDeath(e) {
      if (!loaded.monster) return;
      const obj = loaded.monster.scene.clone(true);
      obj.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.castShadow = false; } });
      obj.scale.setScalar(BONE_SCALE);
      obj.position.set(e.x, e.y, e.z);
      obj.rotation.set(0, e.face || 0, 0);
      root.add(obj);
      corpses.push({ obj, t: 0, face: e.face || 0 });
    },
    aliveBones(enemies) { let n = 0; for (const e of enemies) if (e.alive && e.type === 'bonemonster') n++; return n; },
    update(enemies, dt) {
      for (let i = corpses.length - 1; i >= 0; i--) {
        const c = corpses[i];
        c.t += dt;
        const k = Math.min(1, c.t / 0.55);
        c.obj.rotation.x = -k * Math.PI / 2 * 0.95;
        c.obj.position.y += 0; 
        if (c.t > 0.7) fade(c.obj, Math.max(0, 1 - (c.t - 0.7) / 0.8));
        if (c.t > 1.5) { root.remove(c.obj); corpses.splice(i, 1); }
      }
      const used = { zombie: 0, cavalry: 0, bonemonster: 0 };
      for (const e of enemies) {
        if (!e.alive || (e.type !== 'zombie' && e.type !== 'cavalry' && e.type !== 'bonemonster')) continue;
        const key = e.type;
        if (key === 'bonemonster') {
          const i = used[key]++;
          if (!pool[key][i]) {
            if (!loaded.monster) { pool[key][i] = null; }
            else {
              const obj = loaded.monster.scene.clone(true);
              obj.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); o.castShadow = true; o.frustumCulled = false; } });
              root.add(obj);
              pool[key][i] = { obj };
            }
          }
          const v = pool[key][i];
          if (!v) continue;
          v.obj.visible = true;
          const ph = e.phase || 0;
          const stride = Math.abs(Math.sin(ph)) * 0.16;
          const lunge = e.wind > 0 ? (1 - e.wind / 0.48) : 0;
          v.obj.position.set(e.x + Math.sin(e.face || 0) * lunge * 0.55, e.y + stride, e.z + Math.cos(e.face || 0) * lunge * 0.55);
          v.obj.rotation.set(lunge * 0.42 + Math.sin(ph * 2) * 0.04, e.face || 0, Math.sin(ph) * 0.13);
          v.obj.scale.set(BONE_SCALE * (1 + lunge * 0.06), BONE_SCALE * (1 - lunge * 0.05), BONE_SCALE * (1 + lunge * 0.06));
          tint(v.obj, e.flash > 0 ? Math.min(1, e.flash) : 0);
          continue;
        }
        const i = used[key]++;
        if (!pool[key][i]) pool[key][i] = make(key);
        const v = pool[key][i];
        if (!v) continue;
        v.obj.visible = true;
        v.obj.position.set(e.x, e.y, e.z);
        v.obj.rotation.y = e.face;
        // 只改外觀比例：殭屍約為新張角身高 90%，騎兵連馬約 1.55 倍
        v.obj.scale.setScalar(key === 'cavalry' ? 1.21 : 1.08);
        let clip = key === 'cavalry' ? 'Gallop' : 'Walk';
        if (e.wind > 0) clip = key === 'cavalry' ? 'Charge' : 'Attack';
        if (e.flash > 0.2) clip = 'Hurt';
        play(v, clip);
        v.mixer.update(dt);
      }
      for (const key of ['zombie', 'cavalry', 'bonemonster']) {
        for (let i = used[key]; i < pool[key].length; i++) if (pool[key][i]) pool[key][i].obj.visible = false;
      }
    },
  };
}

export const HORROR_SPAWNS = {
  gate: [[0, -49], [-1.5, -50], [1.5, -50]],
  west: [[-58, 12], [-62, 28], [-50, 0]],
  east: [[58, -8], [62, 8], [50, -20]],
  ship: [],
};
export function shipDeckSpawn() {
  return shipToWorld(0, 1.5);
}
export { shipRamp, shipToWorld, shipToLocal };

// ---------- 場景呈現：天空、路徑、邊緣燈、道具（唔改高度同路線） ----------
function dressHorror(group, world, loaded, stone, colliders) {
  const gy = (x, z) => horrorTerrain(x, z);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x06181c) },
      mid: { value: new THREE.Color(0x0d3a40) },
      bot: { value: new THREE.Color(0x1a5558) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} ',
    fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); vec3 c = mix(bot, mid, smoothstep(0.0, 0.28, h)); c = mix(c, top, smoothstep(0.22, 0.85, h)); gl_FragColor = vec4(c, 1.0);} ',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), skyMat);
  sky.name = 'horror-sky';
  sky.frustumCulled = false;
  group.add(sky);
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 28, 20), new THREE.MeshBasicMaterial({ color: 0xf4f1dc, fog: false }));
  moonMesh.position.set(-18, 78, -210);
  group.add(moonMesh);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(34, 24, 16), new THREE.MeshBasicMaterial({ color: 0xdfe8d2, transparent: true, opacity: 0.18, fog: false, depthWrite: false }));
  halo.position.copy(moonMesh.position);
  group.add(halo);

  group.add(new THREE.AmbientLight(0xb7d8d2, 0.85));
  if (world.horrorLights) {
    world.horrorLights.moon.intensity = 3.4;
    world.horrorLights.moon.color.setHex(0xc8f3ea);
    world.horrorLights.hemi.intensity = 2.35;
    world.horrorLights.hemi.color.setHex(0x9fd4cc);
    world.horrorLights.hemi.groundColor.setHex(0x4a4034);
  }
  const altarGlow = new THREE.PointLight(0x7dffb0, 70, 42, 1.2);
  altarGlow.position.set(0, 9.2, -15);
  group.add(altarGlow);
  const altarWarm = new THREE.PointLight(0xffd27a, 36, 28, 1.3);
  altarWarm.position.set(0, 7.4, -13.5);
  group.add(altarWarm);
  const shipSilhouette = new THREE.PointLight(0xb7ffe0, 55, 36, 1.15);
  shipSilhouette.position.set(72, 10, -58);
  group.add(shipSilhouette);

  const westMat = stoneMat('west');
  const eastMat = stoneMat('east');
  group.traverse(o => {
    if (!o.isMesh || !o.geometry || o.geometry.type !== 'BoxGeometry') return;
    const p = o.position;
    if (p.x < -20 && p.x > -82 && o.material === stone) o.material = westMat;
    else if (p.x > 28 && p.x < 82 && o.material === stone) o.material = eastMat;
  });

  const pathMat = stoneMat('path');
  const addPath = (pts, width) => {
    const pos = [], uv = [], idx = [];
    let dist = 0;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const [px, pz] = pts[Math.max(0, i - 1)];
      const [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
      let dx = nx - px, dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const sx = -dz, sz = dx;
      const y = gy(x, z) + 0.045;
      left.push([x + sx * width * 0.5, y, z + sz * width * 0.5]);
      right.push([x - sx * width * 0.5, y, z - sz * width * 0.5]);
      if (i) dist += Math.hypot(x - px, z - pz);
      uv.push(0, dist / 4, 1, dist / 4);
    }
    for (let i = 0; i < pts.length; i++) pos.push(...left[i], ...right[i]);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, pathMat);
    m.receiveShadow = true;
    group.add(m);
  };
  const densify = (pts, step = 1.2) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
      for (let k = 0; k < n; k++) out.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  addPath(densify([[0, 54], [0, 30], [0, 10]]), 3.2);
  addPath(densify([[0, -6], [0, -24], [0, -36], [0, -50]]), 3.0);
  addPath(densify([[0, 42], [-12, 40], [-24, 36], [-31, 35], [-40, 35], [-52, 32], [-62, 24]]), 2.8);
  addPath(densify([[0, 40], [12, 32], [22, 22], [28, 18], [40, 18], [52, 12], [60, 2]]), 2.8);
  addPath(densify([[-46, 20], [-42, 4], [-40, -12], [-32, -12], [-24, -8], [-16, -2], [-6, 2]]), 2.6);
  addPath(densify([[46, 8], [42, -8], [40, -24], [40, -38], [42, -42]]), 2.6);
  addPath(densify([[40, 18], [48, 6], [54, -6], [54, -12]]), 2.4);
  addPath(densify([[-52, 22], [-52, 16]]), 2.2);
  addPath(densify([[8, -40], [16, -38], [22, -38]]), 2.4);
  addPath(densify([[52, -38], [46, -42], [42, -42]]), 2.4);

  const glow = new THREE.MeshStandardMaterial({ color: 0x39ff9a, emissive: 0x2dff88, emissiveIntensity: 2.4, roughness: 0.4 });
  const post = (x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), glow);
    m.position.set(x, y + 0.58, z);
    group.add(m);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glow);
    cap.position.set(x, y + 1.22, z);
    group.add(cap);
  };
  const strip = (x0, y0, z0, x1, y1, z1) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz) || 0.1;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), glow);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.12, (z0 + z1) / 2);
    m.rotation.y = Math.atan2(dx, dz);
    m.rotateX(-Math.atan2(dy, Math.hypot(dx, dz)));
    group.add(m);
  };
  const edgeX = (x0, x1, zc, hw, y0, y1) => {
    for (const side of [-1, 1]) {
      const z = zc + side * (hw + 0.25);
      strip(x0, y0, z, x1, y1, z);
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        post(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z);
      }
    }
  };
  const edgeZ = (z0, z1, xc, hw, y0, y1) => {
    for (const side of [-1, 1]) {
      const x = xc + side * (hw + 0.25);
      strip(x, y0, z0, x, y1, z1);
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        post(x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t);
      }
    }
  };
  edgeX(-27, -35, 35, 4, 0, 3);
  edgeX(21, 35, 18, 4, 0, 5);
  edgeX(-27, -35, -12, 4, 0, 3);
  edgeX(21, 35, -38, 4, 0, 5);
  edgeZ(8, -5, 0, 4, 0, 4);
  edgeZ(-25, -33, 0, 4, 4, 0);
  for (const r of RAISED) {
    edgeZ(r.z1, r.z1 + RAISED_STAIR_LEN, r.x, RAISED_STAIR_HALF, r.top, r.base);
    edgeZ(r.z0, r.z0 - RAISED_STAIR_LEN, r.x, RAISED_STAIR_HALF, r.top, r.base);
  }
  {
    const r = shipRamp;
    const sx = -r.uz, sz = r.ux;
    for (const side of [-1, 1]) {
      const ox = sx * side * (r.halfW + 0.2), oz = sz * side * (r.halfW + 0.2);
      strip(r.x0 + ox, r.y0, r.z0 + oz, r.x1 + ox, r.y1, r.z1 + oz);
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        post(r.x0 + (r.x1 - r.x0) * t + ox, r.y0 + (r.y1 - r.y0) * t, r.z0 + (r.z1 - r.z0) * t + oz);
      }
    }
  }

  const bridge = (x, z, yaw, len, y) => {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, len), stone);
    deck.position.y = 0.1;
    g.add(deck);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, len), stone);
      rail.position.set(s * 1.5, 0.55, 0);
      g.add(rail);
    }
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    group.add(g);
  };
  bridge(-70, 8, Math.PI / 2, 8, 3.02);
  if (!inSidePath(70, -6, 4)) bridge(70, -6, Math.PI / 2, 8, 5.02);
  bridge(-18, 32, 0.4, 10, gy(-18, 32) + 0.02);
  bridge(16, 30, -0.35, 10, gy(16, 30) + 0.02);
  // 窄道：兩邊石脊同斷牆，中間留闊通道
  const ridge = (x, z, yaw, len) => {
    const y = gy(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, len), stone);
    m.position.set(x, y + 1.2, z);
    m.rotation.y = yaw;
    m.castShadow = true;
    group.add(m);
    // 行路修正：8 米長石脊以前只有中間一粒 r1.1 圓碰撞，兩端會穿模、側面會卡住；
    // 改為沿石脊方向排一串圓，碰撞同外形一致
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const n = Math.ceil(len / 0.8);
    for (let k = 0; k <= n; k++) {
      const t = -len / 2 + 0.5 + (len - 1.0) * k / n;
      colliders.push({ x: x + dx * t, z: z + dz * t, r: 0.85, base: y, top: y + 2.4 });
    }
  };
  ridge(-12, 46, 0.15, 8);
  ridge(-4.2, 46, 0.15, 8);
  ridge(8, 44, -0.2, 8);
  ridge(16, 44, -0.2, 8);


  const rubbleMat = stoneMat('stone');
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: 0.7 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3d4a32, roughness: 1 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x8e1e24, roughness: 0.8, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 });
  const talismanMat = new THREE.MeshStandardMaterial({ color: 0xe2c04a, emissive: 0x6a5010, emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide });

  const solid = (x, z, rad, top) => colliders.push({ x, z, r: rad, base: gy(x, z), top: gy(x, z) + top });

  const rubble = (x, z, s = 1) => {
    const y = gy(x, z);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.35 * s, 0.5 * s), rubbleMat);
      m.position.set(x + (i - 1.5) * 0.35 * s, y + 0.18 * s, z + ((i % 2) - 0.5) * 0.4 * s);
      m.rotation.y = i * 0.7;
      m.castShadow = true;
      group.add(m);
    }
  };
  const brokenWall = (x, z, yaw, s = 1) => {
    const y = gy(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.4 * s, 1.6 * s, 0.45 * s), rubbleMat);
    m.position.set(x, y + 0.8 * s, z);
    m.rotation.y = yaw;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    solid(x, z, 1.3 * s, 1.8 * s);
  };
  const grass = (x, z, s = 1) => {
    const y = gy(x, z);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.55 * s, 4), grassMat);
      m.position.set(x + Math.sin(i * 1.7) * 0.45 * s, y + 0.26 * s, z + Math.cos(i * 1.3) * 0.4 * s);
      group.add(m);
    }
  };
  const bones = (x, z) => {
    const y = gy(x, z);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.16), boneMat);
    a.position.set(x, y + 0.08, z); a.rotation.y = 0.6; group.add(a);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), boneMat);
    b.position.set(x + 0.45, y + 0.16, z + 0.15); group.add(b);
  };
  const shrine = (x, z, yaw = 0) => {
    const y = gy(x, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.1), rubbleMat);
    base.position.set(x, y + 0.18, z); base.rotation.y = yaw; group.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.7), rubbleMat);
    body.position.set(x, y + 0.9, z); body.rotation.y = yaw; group.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 1.0), rubbleMat);
    roof.position.set(x, y + 1.52, z); roof.rotation.y = yaw; group.add(roof);
    solid(x, z, 0.8, 1.6);
  };
  const lantern = (x, z) => {
    const y = gy(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 6), poleMat);
    pole.position.set(x, y + 1.1, z); group.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), glow.clone());
    lamp.position.set(x, y + 2.15, z); group.add(lamp);
    world.horrorAnim.lanterns.push({ lamp, light: null, base: 1 });
    const pl = new THREE.PointLight(0x3dff9a, 8, 10, 1.6);
    pl.position.set(x, y + 2.15, z);
    group.add(pl);
    world.horrorAnim.lanterns[world.horrorAnim.lanterns.length - 1].light = pl;
  };
  const banner = (x, z, yaw = 0) => {
    const y = gy(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), poleMat);
    pole.position.set(x, y + 1.7, z); group.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), clothMat);
    cloth.position.set(x + 0.5, y + 2.3, z);
    cloth.rotation.y = yaw;
    group.add(cloth);
    world.horrorAnim.cloths.push(cloth);
  };
  const talisman = (x, z) => {
    const y = gy(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.8, 6), poleMat);
    pole.position.set(x, y + 1.4, z); group.add(pole);
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.7), talismanMat);
      p.position.set(x + 0.18, y + 2.2 - i * 0.55, z);
      group.add(p);
      world.horrorAnim.cloths.push(p);
    }
  };
  // 靜態自發光燈籠：唔加動態點光源，保持流暢並由 horrorperf 合併
  const staticLantern = (x, z) => {
    const y = gy(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 6), poleMat);
    pole.position.set(x, y + 1.1, z); group.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), glow);
    lamp.position.set(x, y + 2.15, z); group.add(lamp);
  };
  const shortWall = (x, z, yaw, len = 2.4, h = 1.25) => {
    const y = gy(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.45), rubbleMat);
    m.position.set(x, y + h * 0.5, z);
    m.rotation.y = yaw;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    solid(x, z, len * 0.42, h + 0.15);
  };

  const spots = [
    [-8, 48], [8, 46], [-10, 36], [11, 34], [-9, 24], [10, 22], [-12, 14], [12, 12],
    [-18, 50], [18, 48], [-20, 32], [20, 30], [-16, 18], [17, 8],
    [-8, -42], [8, -44], [-10, -50], [10, -48], [-18, -40], [18, -42],
    [-22, 8], [16, -2], [22, 6], [-14, -36], [14, -34],
    [-58, 36], [-66, 30], [-70, 18], [-68, 2], [-62, -10], [-48, 40], [-44, -16],
    [-60, 8], [-72, 40], [-55, -16],
    [60, 16], [68, 10], [72, 0], [66, -20], [58, -30], [70, -28], [40, 22], [74, 18],
    [62, -8], [46, -28],
    [-30, 48], [30, 46], [-34, -48], [32, -50], [24, 52], [-24, 54],
    [-6, 60], [7, 62], [40, 40], [-40, 50],
    [-14, 52], [14, 54], [-26, 42], [26, 40], [-6, 34], [6, 32], [-24, 16], [24, 14],
    [-10, -28], [12, -30], [-20, -54], [20, -56], [-36, 8], [36, -6], [-50, 24], [56, 4],
    [-64, 44], [64, 36], [-74, -4], [74, -22], [4, 68], [-4, -68],
  ];
  spots.forEach(([x, z], i) => {
    if (inSidePath(x, z, 2.5)) return;
    const kind = i % 8;
    if (kind === 0) rubble(x, z, 0.9 + (i % 3) * 0.15);
    else if (kind === 1) brokenWall(x, z, (i % 5) * 0.4, 0.85);
    else if (kind === 2) grass(x, z, 1);
    else if (kind === 3) bones(x, z);
    else if (kind === 4) shrine(x, z, i * 0.3);
    else if (kind === 5) lantern(x, z);
    else if (kind === 6) banner(x, z, i * 0.2);
    else talisman(x, z);
    if (i % 3 === 0) grass(x + 1.6, z - 1.2, 0.8);
    if (i % 4 === 1) bones(x - 1.4, z + 1.1);
  });

  const place = (key, x, z, rotY, scale) => {
    if (!loaded[key]) return null;
    const obj = loaded[key].scene.clone(true);
    obj.position.set(x, gy(x, z), z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    group.add(obj);
    return obj;
  };
  const extraTrees = [
    [-70, 34, 0.2, 0.85], [-74, 12, 1.1, 1.2], [-66, -8, 2.0, 0.75], [-58, 42, 0.6, 1.05],
    [-48, -8, 1.7, 0.9], [-72, 22, 2.6, 1.15],
    [72, 16, 0.4, 1.1], [68, -12, 1.4, 0.8], [74, -18, 2.2, 1.25], [74, -32, 0.9, 0.95],
    [50, 8, 1.8, 0.7], [66, 22, 2.8, 1.05],
    [-22, 62, 0.5, 1.0], [22, 60, 1.2, 1.15], [-30, -66, 2.4, 0.85], [32, -62, 0.3, 1.2],
    [-12, -70, 1.6, 1.0], [12, -72, 2.1, 0.9], [58, 40, 0.7, 0.8], [-60, 52, 1.9, 0.95],
  ];
  for (const [x, z, r, s] of extraTrees) {
    if (inSidePath(x, z, 3)) continue;
    const o = place('tree', x, z, r, s);
    if (o) world.horrorAnim.trees.push(o);
    solid(x, z, 0.7 * s, 6 * s);
  }
  const extraLions = [
    [-20, 46, 0.4, 0.75], [20, 44, -0.5, 0.8], [-62, 18, 1.2, 0.7], [64, -4, -1.1, 0.85],
    [-10, -46, 0.2, 0.65], [12, -46, 3.0, 0.7], [-44, 36, 0.8, 0.6], [56, 21, -0.4, 0.85],
  ];
  for (const [x, z, r, s] of extraLions) {
    if (inSidePath(x, z, 2)) continue;
    const o = place('lion', x, z, r, s);
    world.horrorAnim.lions.push({ x, z, y: gy(x, z), obj: o });
    solid(x, z, 1.05 * s, 2.6 * s);
  }
  const decoChests = [
    [-64, 6, 0.5, 0.7], [68, 6, -0.4, 0.75], [-18, 28, 1.1, 0.65], [18, 26, -0.8, 0.7],
    [-56, -12, 0.2, 0.6], [46, 22, 1.5, 0.68], [8, 50, 0.3, 0.62], [-8, -58, 2.2, 0.7],
  ];
  for (const [x, z, r, s] of decoChests) {
    if (inSidePath(x, z, 2)) continue;
    const o = place('chest', x, z, r, s);
    if (o) {
      const g = new THREE.Group();
      // keep placed object; wrap reference
      world.horrorAnim.decoChests.push({ x, y: gy(x, z), z, obj: o });
    }
    solid(x, z, 0.9 * s, 1.2 * s);
  }

  // 三度城門周圍同附近稀疏地帶加密（全部非樹木物件，唔加樹、唔加動態點光源，保持門洞同左右繞路暢通）
  const gateLions = [
    [-45.5, 27.2, Math.PI / 2, 0.85], [-45.5, 36.8, Math.PI / 2, 0.85],
    [40.5, 21.0, 0.35, 0.85],
  ];
  for (const [x, z, r, s] of gateLions) {
    if (inSidePath(x, z, 2)) continue;
    const o = place('lion', x, z, r, s);
    world.horrorAnim.lions.push({ x, z, y: gy(x, z), obj: o });
    solid(x, z, 1.05 * s, 2.6 * s);
  }

  const denseNonTreeProps = [
    // 北城門 (0, -55) 周圍加密（20 件）
    ['brokenWall', -9.5, -55, 0.08, 0.9], ['brokenWall', 9.5, -55, -0.08, 0.9],
    ['shortWall', -16.5, -52, 0.42, 2.6, 1.3], ['shortWall', 16.5, -52, -0.42, 2.6, 1.3],
    ['shortWall', -12.5, -60, -0.25, 2.4, 1.2], ['shortWall', 12.5, -60, 0.25, 2.4, 1.2],
    ['staticLantern', -5.2, -50.2], ['staticLantern', 5.2, -50.2],
    ['staticLantern', -5.2, -59.5], ['staticLantern', 5.2, -59.5],
    ['banner', -7.4, -52.2, 0.2], ['banner', 7.4, -52.2, -0.2],
    ['talisman', -7.2, -57.8], ['talisman', 7.2, -57.8],
    ['shrine', -14.5, -57.5, 0.35], ['shrine', 14.5, -57.5, -0.35],
    ['rubble', -8.5, -50.8, 1.0], ['rubble', 8.5, -50.8, 1.05],
    ['bones', -5.8, -51.5], ['bones', 6.0, -58.5],

    // 西高台城門 (-52, 32) 周圍加密（18 件 + 2 隻門前石獅 = 20 件）
    ['brokenWall', -56.8, 26.8, Math.PI / 2 + 0.15, 0.85], ['brokenWall', -56.8, 37.2, Math.PI / 2 - 0.15, 0.85],
    ['shortWall', -42.5, 26.2, 0.25, 2.4, 1.25], ['shortWall', -42.5, 37.8, -0.25, 2.4, 1.25],
    ['shortWall', -61.5, 28.5, 0.3, 2.3, 1.15],
    ['staticLantern', -47.8, 28.8], ['staticLantern', -47.8, 35.2],
    ['staticLantern', -56.2, 28.8], ['staticLantern', -56.2, 35.2],
    ['banner', -48.5, 26.4, 0.5], ['banner', -48.5, 37.6, -0.5],
    ['talisman', -55.6, 25.8], ['talisman', -55.6, 38.2],
    ['shrine', -60.5, 36.2, 0.8],
    ['rubble', -46.5, 25.4, 0.95], ['rubble', -58.2, 34.8, 0.9],
    ['bones', -47.2, 36.5], ['bones', -57.5, 29.0],

    // 東高台城門 (48, 16) 周圍加密（18 件 + 2 隻門前石獅 = 20 件）
    ['brokenWall', 42.2, 22.8, 0.18, 0.82], ['brokenWall', 54.2, 22.8, -0.18, 0.82],
    ['shortWall', 36.2, 12.0, 0.35, 2.2, 1.2], ['shortWall', 58.5, 11.8, -0.35, 2.2, 1.2],
    ['staticLantern', 44.2, 19.8], ['staticLantern', 51.8, 19.8],
    ['staticLantern', 44.2, 12.2], ['staticLantern', 51.8, 12.2],
    ['banner', 42.5, 19.2, 0.25], ['banner', 53.5, 19.2, -0.25],
    ['talisman', 42.6, 12.4], ['talisman', 53.4, 12.4],
    ['shrine', 38.5, 22.4, 0.45], ['shrine', 57.8, 22.4, -0.45],
    ['rubble', 43.5, 21.2, 0.95], ['rubble', 52.8, 21.2, 0.9],
    ['bones', 44.5, 11.2], ['bones', 52.2, 11.4],

    // 出生點、祭壇同東西高台之間稀疏地帶補強（38 件）
    ['shrine', -14, 56, 0.3], ['shrine', 14, 56, -0.3],
    ['staticLantern', -5.5, 48], ['staticLantern', 5.5, 48],
    ['banner', -6.2, 38, 0.15], ['banner', 6.2, 38, -0.15],
    ['rubble', -15, 39, 1.05], ['rubble', 15, 38, 1.0],
    ['bones', -11, 52], ['bones', 11, 51],
    ['talisman', -16, 44], ['talisman', 16, 43],
    ['shortWall', -16, 24, 0.3, 2.5, 1.25], ['shortWall', 16, 22, -0.3, 2.5, 1.25],
    ['staticLantern', -6.2, 16], ['staticLantern', 6.2, 16],
    ['rubble', -19, 14, 1.0], ['rubble', 19, 12, 0.95],
    ['bones', -14, 10], ['bones', 14, 10],
    ['staticLantern', -5.6, -38], ['staticLantern', 5.6, -38],
    ['banner', -8.5, -45, 0.2], ['banner', 8.5, -45, -0.2],
    ['shortWall', -15, -45, 0.28, 2.5, 1.25], ['shortWall', 15, -45, -0.28, 2.5, 1.25],
    ['talisman', -13, -38], ['talisman', 13, -38],
    ['shrine', -64, 16, 0.5], ['staticLantern', -43, 12], ['rubble', -64, 24, 1.0], ['bones', -43, 4], ['talisman', -64, 2],
    ['shrine', 42, -16, -0.5], ['staticLantern', 44, -6], ['rubble', 42, -26, 1.0], ['bones', 45, -10], ['talisman', 42, -32],
  ];
  for (const item of denseNonTreeProps) {
    const [kind, x, z, a, b, c] = item;
    if (inSidePath(x, z, 2.2)) continue;
    if (kind === 'brokenWall') brokenWall(x, z, a || 0, b || 0.85);
    else if (kind === 'shortWall') shortWall(x, z, a || 0, b || 2.4, c || 1.25);
    else if (kind === 'staticLantern') staticLantern(x, z);
    else if (kind === 'banner') banner(x, z, a || 0);
    else if (kind === 'talisman') talisman(x, z);
    else if (kind === 'shrine') shrine(x, z, a || 0);
    else if (kind === 'rubble') rubble(x, z, a || 1);
    else if (kind === 'bones') bones(x, z);
  }
}
