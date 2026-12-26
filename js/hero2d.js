// 黃月英：高清二維像素紙片（HD-2D billboard）
// 直接用參考圖切出嚟嘅透明像素格，永遠面向鏡頭，唔擠出、唔體素化、唔加厚。
import * as THREE from 'three';

const BASE = 'assets/heroes/huang2d/';
const loader = new THREE.TextureLoader();
function loadTex(url) {
  return new Promise((res, rej) => loader.load(url, t => {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    res(t);
  }, undefined, rej));
}
let cache = null;
async function loadAssets() {
  if (cache) return cache;
  const meta = await fetch(BASE + 'meta.json').then(r => r.json());
  const [idle, attack] = await Promise.all([loadTex(BASE + 'idle_sheet.png'), loadTex(BASE + 'attack_sheet.png')]);
  for (const [t, m] of [[idle, meta.idle], [attack, meta.attack]]) {
    t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(1 / m.frames, 1);
  }
  cache = { meta, idle, attack };
  return cache;
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.32)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}

export async function buildHuangBillboard(height = 2.35) {
  const A = await loadAssets();
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // 以待機圖角色高度（耳尖到腳底）對應 height
  const mi = A.meta.idle;
  const charPx = mi.footY - mi.topY;
  const pxWorld = height / charPx;

  const mkPlane = (m) => {
    const w = m.cellW * pxWorld, h = m.cellH * pxWorld;
    const geo = new THREE.PlaneGeometry(w, h);
    // 將腳底錨點放喺原點：格仔水平中心係錨點，腳底喺 footY
    const bottomGap = (m.cellH - m.footY) * pxWorld;
    geo.translate(0, h / 2 - bottomGap, 0);
    return geo;
  };
  const matIdle = new THREE.MeshBasicMaterial({ map: A.idle, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, depthWrite: true });
  const matAtk = new THREE.MeshBasicMaterial({ map: A.attack, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, depthWrite: true });
  const pIdle = new THREE.Mesh(mkPlane(mi), matIdle);
  const pAtk = new THREE.Mesh(mkPlane(A.meta.attack), matAtk);
  pIdle.renderOrder = 2; pAtk.renderOrder = 2;
  pAtk.visible = false;
  const sprite = new THREE.Group();
  sprite.add(pIdle, pAtk);
  body.add(sprite);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 1;
  g.add(shadow);

  g.userData = {
    body, mesh: pIdle, mats: [matIdle, matAtk], geos: null,
    heroId: 'huang', name: '黃月英',
    state: 'idle', t: 0, flash: 0, frame: 0, frameT: 0,
    height, placeholder: false, built: 'billboard2d',
    sprite, pIdle, pAtk, shadow, flip: 1, anim: 'idle', animT: 0, lastState: '',
    attackClock: 0, recoil: 0,
  };
  return g;
}

const _camPos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const IDLE_FPS = 7, RUN_FPS = 11, ATK_DUR = 0.62;

export function animateHuangBillboard(hero, dt, state, speed01, ctx) {
  const u = hero.userData;
  u.t += dt;
  const sprite = u.sprite;
  // 面向鏡頭：紙片法線對準鏡頭水平方向，保持垂直，唔會因鏡頭郁而變形
  if (ctx && ctx.camera) {
    ctx.camera.getWorldPosition(_camPos);
    _fwd.set(_camPos.x - hero.position.x, 0, _camPos.z - hero.position.z);
    if (_fwd.lengthSq() > 1e-6) {
      const yaw = Math.atan2(_fwd.x, _fwd.z);
      sprite.rotation.set(0, yaw - hero.rotation.y, 0);
    }
    _right.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion); _right.y = 0; _right.normalize();
  }
  // 左右翻轉：按移動方向喺畫面左右
  if (ctx && ctx.P) {
    const P = ctx.P;
    let dir = null;
    if (state === 'attack' && ctx.aimDir) dir = ctx.aimDir;
    else if (Math.hypot(P.vx, P.vz) > 0.6) dir = { x: P.vx, z: P.vz };
    if (dir) {
      const s = dir.x * _right.x + dir.z * _right.z;
      if (s < -0.15) u.flip = -1; else if (s > 0.15) u.flip = 1;
    }
  }
  if (state !== u.lastState) {
    if (state === 'attack') u.attackClock = 0;
    u.lastState = state;
  }
  // 揀動畫
  let sheet = 'idle', frame = 0;
  const attacking = state === 'attack' || u.attackClock > 0 && u.attackClock < ATK_DUR && state !== 'death';
  if (state === 'attack' || (u.attackClock < ATK_DUR && u.lastAttackActive)) {
    // handled below
  }
  if (state === 'attack') u.lastAttackActive = true;
  if (u.lastAttackActive) {
    u.attackClock += dt;
    if (u.attackClock >= ATK_DUR) { u.lastAttackActive = false; u.attackClock = 0; }
  }
  if (u.lastAttackActive && state !== 'hurt' && state !== 'death') {
    sheet = 'attack';
    frame = Math.min(7, Math.floor(u.attackClock / ATK_DUR * 8));
  } else if (state === 'run') {
    frame = Math.floor(u.t * RUN_FPS) % 8;
  } else if (state === 'jump') {
    frame = 1;
  } else if (state === 'fall') {
    frame = 5;
  } else if (state === 'hurt') {
    frame = Math.floor(u.t * 12) % 8;
  } else if (state === 'death') {
    frame = 7;
  } else {
    frame = Math.floor(u.t * IDLE_FPS) % 8;
  }
  u.frame = frame; u.anim = sheet;
  const useAtk = sheet === 'attack';
  u.pIdle.visible = !useAtk; u.pAtk.visible = useAtk;
  const tex = useAtk ? u.pAtk.material.map : u.pIdle.material.map;
  if (tex) tex.offset.x = frame / 8;

  // 動作反應（只做整體位移／輕微縮放，唔扭曲原圖）
  let oy = 0, sx = 1, sy = 1, rot = 0, back = 0;
  if (state === 'run') oy = Math.abs(Math.sin(u.t * RUN_FPS * Math.PI / 2)) * 0.07;
  else if (state === 'jump') { sy = 1.04; sx = 0.97; }
  else if (state === 'fall') { sy = 1.02; }
  else if (state === 'hurt') { rot = Math.sin(u.t * 40) * 0.06; }
  if (ctx && ctx.P && ctx.P.landT > 0) { const k = ctx.P.landT / 0.18; sy *= 1 - 0.10 * k; sx *= 1 + 0.08 * k; }
  if (useAtk && (frame === 4 || frame === 5)) back = 0.10; // 後座
  if (state === 'death') { rot = -Math.PI / 2 * Math.min(1, (u.deathT = (u.deathT || 0) + dt * 1.6)); }
  else u.deathT = 0;

  sprite.scale.set(sx * u.flip, sy, 1);
  sprite.position.set(0, oy, 0);
  sprite.rotation.z = rot * u.flip;
  if (back && ctx && ctx.camera) {
    _fwd.set(_camPos.x - hero.position.x, 0, _camPos.z - hero.position.z).normalize();
    sprite.position.x -= _fwd.x * back; sprite.position.z -= _fwd.z * back;
  }
  u.body.position.set(0, 0, 0); u.body.rotation.set(0, 0, 0);

  // 影子：跳起時細啲淡啲
  if (u.shadow) {
    const air = ctx && ctx.P ? Math.max(0, ctx.P.y - (ctx.groundY ?? ctx.P.y)) : 0;
    const k = Math.max(0.45, 1 - air * 0.12);
    u.shadow.scale.set(k, k, 1);
    u.shadow.material.opacity = k;
  }
  // 受傷閃紅
  const flashOn = state === 'hurt' || u.flash > 0;
  if (u.flash > 0) u.flash -= dt;
  for (const m of u.mats) m.color.setHex(flashOn ? 0xff7070 : (state === 'death' ? 0x909090 : 0xffffff));
}
