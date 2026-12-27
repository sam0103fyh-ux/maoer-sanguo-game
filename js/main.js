import * as THREE from 'three';
import { buildAtlas } from './textures.js';
import { World, N, CELL, HALF, cellOf, cellCenter, BOTTOM } from './world.js';
import { buildTerrainMeshes } from './terrainmesh.js';
import { buildProps, resolveObstacles } from './props.js';
import { buildHongKongProps } from './hkprops.js';
import { makeHongKongAtlas, applyHongKongDaylight, hideHongKongWaterAndPeaks } from './hklook.js';
import { createZhangJiaoCombat } from './zjcombat.js';
import { createHuangBow } from './huangbow.js';
import { applyHorrorWorld, buildHorror, createHorrorEnemies } from './horror.js';
import { createHorrorFx } from './horrorfx.js';
import { optimizeHorror } from './horrorperf.js';
import { createJiangshi, registerJiangshiType, JIANGSHI_MAX } from './jiangshi.js';
import { createMageCombat } from './magecombat.js';
import { createHongKongMonster, registerHongKongMonsterType, HK_MONSTER_TYPE, HK_MONSTER_MAX } from './hkmonster.js';
import { createSnakeBoss, registerSnakeBossType, SNAKE_BOSS_TYPE, SNAKE_BOSS_AT } from './snakeboss.js';
import { createHero, animateHero, ENEMY_TYPES, createEnemyMeshes, createEnemyMeshesAsync, loadHeroInto, HEROES } from './actors.js';

const params = new URLSearchParams(location.search);
const TEST = params.get('test') === '1';
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);

// ---------- 設定 ----------
const SETTINGS_KEY = '貓耳三國設定';
const settings = Object.assign(
  { quality: 'medium', shadows: true, particles: 1, sensitivity: 1, enemyMul: 1, music: 0.5, sfx: 0.7, hero: 'huang', horrorTrack: 'whispers' },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('孤燈島設定') || '{}')
);
if (settings.horrorTrack !== 'catacombs') settings.horrorTrack = 'whispers';
// 主角換做黃月英平面像素紙片：舊設定揀咗關銀屏都用黃月英
settings.hero = 'zhangjiao';
function applySettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  try { localStorage.setItem('孤燈島設定', JSON.stringify(settings)); } catch (e) {}
  const q = settings.quality;
  const scale = q === 'low' ? 0.6 : q === 'medium' ? 0.85 : 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * scale);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = settings.shadows && q !== 'low';
  sun.castShadow = renderer.shadowMap.enabled;
  const sh = q === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  scene.fog.density = HORROR ? (q === 'low' ? 0.0026 : 0.0032) : (q === 'low' ? 0.004 : 0.0055);
}
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applySettings(); }

// ---------- 世界 ----------
const atlas = buildAtlas();
// 桃園、赤壁已刪除：網址參數 map=peach / map=chibi 一律返去現有島，並由網址移除
if (params.get('map') === 'peach' || params.get('map') === 'chibi') {
  const u = new URL(location.href); u.searchParams.delete('map');
  history.replaceState(null, '', u.toString());
  params.delete('map');
}
const MAP_ID = ['horror', 'hongkong'].includes(params.get('map')) ? params.get('map') : 'island';
const HORROR = MAP_ID === 'horror';
registerJiangshiType(ENEMY_TYPES);
let jiangshi = null;
let hkMonster = null;
let snakeBoss = null;
let snakeBossSpawned = false;
if (MAP_ID === 'hongkong') registerHongKongMonsterType(ENEMY_TYPES);
if (HORROR) registerSnakeBossType(ENEMY_TYPES);
const world = new World(20261224, MAP_ID);
if (HORROR) applyHorrorWorld(world);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
sun.castShadow = true;
sun.shadow.camera.left = -45; sun.shadow.camera.right = 45; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.6;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xd8ecff, 0x4a3a28, 1.5);
scene.add(hemi);
scene.fog = new THREE.FogExp2(HORROR ? 0x14383c : 0xbcd8ee, HORROR ? 0.0032 : 0.0055);
scene.background = new THREE.Color(HORROR ? 0x0d3338 : 0x8fc4ee);

if (MAP_ID === 'hongkong') atlas.texture = makeHongKongAtlas(atlas.canvas);
const terrainBuilt = HORROR ? { group: new THREE.Group() } : buildTerrainMeshes(world, atlas.texture);
const terrainGroup = terrainBuilt.group;
scene.add(terrainGroup);
const props = HORROR ? { group: new THREE.Group(), animated: [] } : buildProps(world, atlas.texture);
scene.add(props.group);
if (MAP_ID === 'hongkong') {
  try { await buildHongKongProps(scene, world); }
  catch (err) { console.error('hongkong props failed', err); window.__hkReport = { ok: false, error: String(err && err.message || err) }; }
}
if (HORROR) { world.chests = []; world.shrines = []; world.portals = []; world.colliders = []; world.blockers = []; }

// 海面
const waterMat = new THREE.MeshLambertMaterial({ color: 0x2b7fc0, transparent: true, opacity: 0.86 });
const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), waterMat);
water.rotation.x = -Math.PI / 2; water.position.y = -2.2; scene.add(water);
// 海床：大平面，避免見到格網邊
const seabed = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: 0x1d4f78 }));
seabed.rotation.x = -Math.PI / 2; seabed.position.y = -6.2; scene.add(seabed);

// 遠山
{
  const mb = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x6f86a8, flatShading: true });
  const mat2 = new THREE.MeshLambertMaterial({ color: 0xe8eef6, flatShading: true });
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + 0.2, d = 330 + (k * 37 % 90);
    const h = 50 + (k * 53 % 70), r = 40 + (k * 29 % 40);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5 + k % 3), mat);
    cone.position.set(Math.cos(a) * d, h / 2 - 8, Math.sin(a) * d);
    cone.rotation.y = k;
    mb.add(cone);
    if (h > 80) { const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, h * 0.3, 5 + k % 3), mat2); cap.position.set(cone.position.x, h - 8 - h * 0.15, cone.position.z); cap.rotation.y = k; mb.add(cap); }
  }
  scene.add(mb);
}
// 雲
const clouds = new THREE.Group();
{
  const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  for (let k = 0; k < 22; k++) {
    const g = new THREE.Group();
    const n = 3 + k % 3;
    for (let q = 0; q < n; q++) { const b = new THREE.Mesh(new THREE.BoxGeometry(14 + (q * 7 % 12), 4 + q % 3, 10 + (q * 5 % 8)), cm); b.position.set(q * 10 - n * 5, (q % 2) * 2, (q % 3) * 3); g.add(b); }
    const a = k * 2.4, d = 60 + (k * 41 % 260);
    g.position.set(Math.cos(a) * d, 70 + (k * 13 % 30), Math.sin(a) * d);
    clouds.add(g);
  }
  scene.add(clouds);
}
// 天空圓頂
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x3f86d8) }, bot: { value: new THREE.Color(0xcfe8f8) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} ',
  fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bot; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h, 0.6)), 1.0);} ',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 16, 12), skyMat);
scene.add(sky);
if (HORROR) { water.visible = false; seabed.visible = false; sky.visible = false; clouds.visible = false; for (const ch of scene.children) if (ch !== terrainGroup && ch !== props.group && ch.type === 'Group' && ch !== clouds) ch.visible = false; sun.visible = false; hemi.visible = false; }
if (MAP_ID === 'hongkong') hideHongKongWaterAndPeaks(scene, water, seabed);

// ---------- 主角 ----------
const hero = createHero(atlas.texture);
scene.add(hero);
let heroAim = null;
const P = {
  x: world.pois.spawn.x, y: world.pois.spawn.y, z: world.pois.spawn.z,
  vx: 0, vz: 0, vy: 0, grounded: true, facing: Math.PI, radius: 0.45,
  hp: 100, maxHp: 100, level: 1, xp: 0, xpNext: 6,
  invuln: 0, hurtT: 0, attackT: 0, dead: false, state: 'idle', coyote: 0, jumpBuf: 0, landT: 0,
};
hero.position.set(P.x, P.y, P.z);

// ---------- 輸入 ----------
const keys = {};
const input = { mx: 0, mz: 0, sprint: false, jump: false };
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  audio.start();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'Space') input.jump = true;
  if (state === 'levelup') { const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) chooseUpgrade(n); }
  if ((state === 'gameover' || state === 'victory') && e.code === 'KeyR') restart();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', e => { audio.start(); if (e.button === 0) canvas.requestPointerLock && canvas.requestPointerLock(); });
addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas && state === 'play') {
    cam.yaw -= e.movementX * 0.0026 * settings.sensitivity;
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + e.movementY * 0.0022 * settings.sensitivity, 0.08, 1.2);
  }
});
// 觸控：左邊虛擬搖桿，右邊拖動轉鏡頭，跳躍掣
const touch = { joyId: null, joyOX: 0, joyOY: 0, lookId: null, lookX: 0, lookY: 0, active: false };
const ui = document.getElementById('ui');
function setupTouchUI() {
  ui.insertAdjacentHTML('beforeend', `
  <div id="joy" class="touchOnly"><div id="joyKnob"></div></div>
  <div id="btnJump" class="touchOnly">跳</div>
  <div id="btnSprint" class="touchOnly">跑</div>
  <div id="btnPause" class="">❚❚</div>`);
}
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || params.get('mobile') === '1';
setupTouchUI();
if (isTouch) document.body.classList.add('touch');
canvas.addEventListener('touchstart', e => {
  audio.start(); touch.active = true; document.body.classList.add('touch');
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.45 && touch.joyId === null) { touch.joyId = t.identifier; touch.joyOX = t.clientX; touch.joyOY = t.clientY; const j = document.getElementById('joy'); j.style.left = (t.clientX - 60) + 'px'; j.style.top = (t.clientY - 60) + 'px'; j.style.bottom = 'auto'; j.classList.add('show'); }
    else if (touch.lookId === null) { touch.lookId = t.identifier; touch.lookX = t.clientX; touch.lookY = t.clientY; }
  }
}, { passive: true });
canvas.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === touch.joyId) {
      let dx = (t.clientX - touch.joyOX) / 50, dy = (t.clientY - touch.joyOY) / 50;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      input.mx = dx; input.mz = dy;
      document.getElementById('joyKnob').style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
    } else if (t.identifier === touch.lookId) {
      cam.yaw -= (t.clientX - touch.lookX) * 0.006 * settings.sensitivity;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + (t.clientY - touch.lookY) * 0.005 * settings.sensitivity, 0.08, 1.2);
      touch.lookX = t.clientX; touch.lookY = t.clientY;
    }
  }
}, { passive: true });
const touchEnd = e => { for (const t of e.changedTouches) { if (t.identifier === touch.joyId) { touch.joyId = null; input.mx = 0; input.mz = 0; document.getElementById('joyKnob').style.transform = ''; document.getElementById('joy').classList.remove('show'); } if (t.identifier === touch.lookId) touch.lookId = null; } };
canvas.addEventListener('touchend', touchEnd); canvas.addEventListener('touchcancel', touchEnd);
ui.addEventListener('touchstart', e => {
  const id = e.target.id;
  if (id === 'btnJump') { input.jump = true; e.preventDefault(); }
  if (id === 'btnSprint') { input.sprint = !input.sprint; e.target.classList.toggle('on', input.sprint); e.preventDefault(); }
}, { passive: false });
ui.addEventListener('click', e => { if (e.target.id === 'btnPause') togglePause(); });

// 手掣
const pad = { mx: 0, mz: 0, jump: false, sprint: false, prevJump: false, prevPause: false };
function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = [...gps].find(g => g);
  pad.mx = 0; pad.mz = 0; pad.jump = false; pad.sprint = false;
  if (!gp) return;
  const dz = v => Math.abs(v) < 0.18 ? 0 : v;
  pad.mx = dz(gp.axes[0] || 0); pad.mz = dz(gp.axes[1] || 0);
  cam.yaw -= dz(gp.axes[2] || 0) * 0.04 * settings.sensitivity;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + dz(gp.axes[3] || 0) * 0.03, 0.08, 1.2);
  const jump = !!(gp.buttons[0] && gp.buttons[0].pressed);
  if (jump && !pad.prevJump) input.jump = true;
  pad.prevJump = jump;
  pad.sprint = !!(gp.buttons[7] && gp.buttons[7].pressed) || !!(gp.buttons[5] && gp.buttons[5].pressed);
  const pause = !!(gp.buttons[9] && gp.buttons[9].pressed);
  if (pause && !pad.prevPause) togglePause();
  pad.prevPause = pause;
}

// ---------- 鏡頭 ----------
const cam = { yaw: 0, pitch: HORROR ? 0.40 : 0.48, dist: HORROR ? 11.6 : 9.2, shake: 0, x: 0, y: 0, z: 0 };
function updateCamera(dt) {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const dx = Math.sin(cam.yaw) * cp, dz = Math.cos(cam.yaw) * cp;
  const tx = P.x, ty = P.y + 2.4, tz = P.z;
  let dist = cam.dist;
  for (let d = 1.5; d <= cam.dist; d += 0.45) {
    const cx = tx + dx * d, cy = ty + sp * d, cz = tz + dz * d;
    const g = world.groundAt(cx, cz, cy + 5);
    if (cy < g + 1.0) { dist = Math.max(2.8, d - 0.9); break; }
    let hit = false;
    if (world.colliders) for (const c of world.colliders) {
      const top = c.camTop != null ? c.camTop : c.top + 2.5;
      if (cy > top || cy + 1 < c.base) continue;
      if (Math.hypot(cx - c.x, cz - c.z) < (c.r + 0.9)) { hit = true; break; }
    }
    if (hit) { dist = Math.max(2.8, d - 0.7); break; }
  }
  let cx = tx + dx * dist, cy = ty + sp * dist + 0.6, cz = tz + dz * dist;
  const k = 1 - Math.exp(-dt * 14);
  cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k; cam.z += (cz - cam.z) * k;
  const sh = cam.shake;
  camera.position.set(cam.x + (Math.random() - 0.5) * sh, cam.y + (Math.random() - 0.5) * sh, cam.z + (Math.random() - 0.5) * sh);
  camera.lookAt(tx - dx * 2, ty + 0.6, tz - dz * 2);
  cam.shake = Math.max(0, cam.shake - dt * 2.5);
  sky.position.copy(camera.position);
}

// ---------- 主角物理 ----------
const GRAV = 26, JUMP_V = 10.2;
function moveHero(dt) {
  if (P.dead) { P.vy -= GRAV * dt; P.y += P.vy * dt; const g = world.groundAt(P.x, P.z, P.y); if (P.y < g) { P.y = g; P.vy = 0; } P.state = 'death'; hero.position.set(P.x, P.y, P.z); animateHero(hero, dt, 'death', 0, { camera, P }); return; }
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz -= 1;
  if (keys.KeyS || keys.ArrowDown) iz += 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  ix += input.mx + pad.mx; iz += input.mz + pad.mz;
  if (window.__autoMove) { ix = window.__autoMove.x; iz = window.__autoMove.z; if (window.__autoMove.jump) { input.jump = true; window.__autoMove.jump = false; } }
  const il = Math.hypot(ix, iz);
  if (il > 1) { ix /= il; iz /= il; }
  // 鏡頭相對方向
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let wx = fx * -iz + rx * ix, wz = fz * -iz + rz * ix;
  const sprint = keys.ShiftLeft || keys.ShiftRight || input.sprint || pad.sprint;
  const maxSpeed = (sprint ? 11.5 : 7.2) * stats.speed;
  const accel = P.grounded ? 40 : 18;
  if (il > 0.05) {
    P.vx += wx * accel * dt; P.vz += wz * accel * dt;
    const sp = Math.hypot(P.vx, P.vz);
    if (sp > maxSpeed * Math.min(1, il)) { P.vx *= maxSpeed * Math.min(1, il) / sp; P.vz *= maxSpeed * Math.min(1, il) / sp; }
    const target = Math.atan2(wx, wz);
    let d = target - P.facing; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    P.facing += d * Math.min(1, dt * 14);
  } else {
    const fr = P.grounded ? 30 : 4;
    const sp = Math.hypot(P.vx, P.vz);
    const ns = Math.max(0, sp - fr * dt);
    if (sp > 0) { P.vx *= ns / sp; P.vz *= ns / sp; }
  }
  // 跳躍
  if (P.grounded) P.coyote = 0.12; else P.coyote -= dt;
  if (input.jump) { P.jumpBuf = 0.15; input.jump = false; } else P.jumpBuf -= dt;
  if (P.jumpBuf > 0 && P.coyote > 0) { P.vy = JUMP_V; P.grounded = false; P.coyote = 0; P.jumpBuf = 0; audio.sfx('jump'); }
  P.vy -= GRAV * dt;

  const stepUp = 0.62;
  const tryMove = (nx, nz) => {
    const g = world.groundAt(nx, nz, P.y, stepUp);
    if (g < 0) return false; // 水：唔可以行入深水
    if (P.grounded && g > P.y + stepUp) return false;
    if (!P.grounded && g > P.y + 0.05 && P.vy > 0 && false) return false;
    if (!P.grounded && g > P.y + stepUp) return false;
    return true;
  };
  const ox = P.x, oz = P.z;
  let nx = P.x + P.vx * dt;
  if (tryMove(nx, P.z)) P.x = nx; else { // 嘗試滑行
    P.vx = 0; }
  let nz = P.z + P.vz * dt;
  if (tryMove(P.x, nz)) P.z = nz; else P.vz = 0;
  const before = { x: P.x, z: P.z };
  resolveObstacles(world, P, P.radius, P.y);
  if (world.horrorShipBlock) world.horrorShipBlock(P, P.radius, P.y);
  // 如果被推出到水，退返
  if (world.groundAt(P.x, P.z, P.y) < 0) { P.x = ox; P.z = oz; }
  // 邊界
  P.x = THREE.MathUtils.clamp(P.x, HORROR ? -79 : -HALF + 1, HORROR ? 121 : HALF - 1); P.z = THREE.MathUtils.clamp(P.z, HORROR ? -79 : -HALF + 1, HORROR ? 79 : HALF - 1);

  const wasGround = P.grounded;
  P.y += P.vy * dt;
  const g = world.groundAt(P.x, P.z, Math.max(P.y, P.y - P.vy * dt) + 0.01, stepUp);
  if (P.y <= g + 0.001) {
    if (!wasGround && P.vy < -6) { P.landT = 0.18; cam.shake = Math.max(cam.shake, Math.min(0.35, -P.vy * 0.02)); particles.burst(P.x, g + 0.1, P.z, 8, 0xc8b890, 3); audio.sfx('land'); }
    P.y = g; P.vy = 0; P.grounded = true;
  } else if (P.grounded && P.y - g < stepUp && P.vy <= 0) {
    // 行落斜坡／樓梯：貼地
    P.y = g; P.vy = 0;
  } else P.grounded = false;
  if (P.y < -12) { P.x = world.pois.spawn.x; P.z = world.pois.spawn.z; P.y = world.pois.spawn.y; stats_fell++; }

  // 狀態
  const sp = Math.hypot(P.vx, P.vz);
  let st = 'idle';
  if (!P.grounded) st = P.vy > 0.5 ? 'jump' : 'fall';
  else if (sp > 0.6) st = 'run';
  if (P.hurtT > 0) { st = 'hurt'; P.hurtT -= dt; }
  if (P.attackT > 0) { P.attackT -= dt; if (P.grounded && st !== 'hurt') st = 'attack'; }
  P.state = st;
  hero.position.set(P.x, P.y, P.z);
  // 立體主角面向移動方向
  if (hero.userData.built === 'zhangjiao3d' || hero.userData.built === 'heroglb') hero.rotation.y = P.facing;
  else hero.rotation.y = hero.userData.built === 'billboard2d' ? 0 : cam.yaw + 0.28;
  P.landT = Math.max(0, P.landT - dt);
  animateHero(hero, dt, st, Math.min(1, sp / 11), { camera, P, aimDir: heroAim });
}
let stats_fell = 0;

// ================= 屬性、武器、被動 =================
const stats = {
  maxHp: 100, armor: 0, speed: 1, luck: 0, magnet: 4.5, regen: 0, crit: 0.05, critMul: 2,
  area: 1, damage: 1, cooldown: 1, projSpeed: 1, duration: 1, xpMul: 1, attackRange: 1,
};
// 攻擊距離：所有武器同防禦技能嘅距離／半徑倍率（範圍 × 攻擊距離）
const reachMul = () => (stats.area || 1) * (stats.attackRange || 1);
const WEAPONS = {
  lantern:  { name: '桃木劍弧',   desc: '揮桃木劍掃出闊弧，弧內敵人落藍白雷', max: 6, kind: 'weapon' },
  orbit:    { name: '綠色火焰',   desc: '綠色火焰繞身旋轉，碰到嘅敵人受傷', max: 6, kind: 'weapon' },
  chain:    { name: '連鎖電弧', desc: '閃電喺敵人之間跳躍', max: 6, kind: 'weapon' },
  nova:     { name: '扇形符陣',   desc: '向前擲出扇形黃符，貼地後爆出雷柱', max: 6, kind: 'weapon' },
  summon:   { name: '天雷法陣',   desc: '大雷暴：身邊落符、連環落雷、擊退', max: 6, kind: 'weapon' },
  turban:   { name: '召喚黃巾兵', desc: '召喚黃巾兵並肩作戰，追擊附近敵人', max: 6, kind: 'weapon' },
  blade:    { name: '桃木劍氣',   desc: '劍弧更闊，擊退更遠', max: 6, kind: 'weapon' },
};
const EVOLVED = {
  lantern: { name: '桃木天劍', need: 'might' },
  orbit:   { name: '黃符法輪', need: 'area' },
  chain:   { name: '九霄落雷', need: 'haste' },
  nova:    { name: '五雷符陣', need: 'armor' },
  summon:  { name: '雷部天威', need: 'magnet' },
  turban:  { name: '黃巾天軍', need: 'luck' },
  blade:   { name: '萬符劍氣', need: 'speed' },
};
const PASSIVES = {
  vitality: { name: '生命', desc: '最大生命 +20，並回復 20', max: 5 },
  armor:    { name: '護甲', desc: '每次受傷減少 1.5', max: 5 },
  speed:    { name: '速度', desc: '移動速度 +8%', max: 5 },
  luck:     { name: '幸運', desc: '幸運 +10%，較易出稀有', max: 5 },
  magnet:   { name: '磁力', desc: '拾取範圍 +30%', max: 5 },
  regen:    { name: '回復', desc: '每秒回復 0.4 生命', max: 5 },
  crit:     { name: '暴擊', desc: '暴擊率 +6%', max: 5 },
  area:     { name: '範圍', desc: '武器範圍 +12%', max: 5 },
  might:    { name: '力量', desc: '所有傷害 +12%', max: 5 },
  haste:    { name: '急速', desc: '武器冷卻 -8%', max: 5 },
  attackRange: { name: '攻擊距離', desc: '全武器與防禦範圍 +20%', max: 5 },
};
const owned = { weapons: { lantern: 1 }, passives: {}, evolved: {} };

const HERO_BASE_STATS = {
  zhangjiao: { hp: 100, dmg: 1.00, armor: 1.0, speed: 1.00 },
  huang:     { hp: 95,  dmg: 1.05, armor: 0.0, speed: 1.22 },
  guan:      { hp: 120, dmg: 1.20, armor: 3.0, speed: 0.92 },
  mage:      { hp: 90,  dmg: 1.28, armor: 0.0, speed: 1.00 },
};
function recomputeStats() {
  const p = owned.passives;
  const hb = HERO_BASE_STATS[settings.hero] || HERO_BASE_STATS.zhangjiao;
  stats.maxHp = hb.hp + 20 * (p.vitality || 0);
  stats.armor = hb.armor + 1.5 * (p.armor || 0);
  stats.speed = hb.speed * (1 + 0.08 * (p.speed || 0));
  stats.luck = 0.1 * (p.luck || 0);
  stats.magnet = 4.5 * (1 + 0.3 * (p.magnet || 0));
  stats.regen = 0.4 * (p.regen || 0);
  stats.crit = 0.05 + 0.06 * (p.crit || 0);
  stats.area = 1 + 0.12 * (p.area || 0);
  stats.attackRange = 1 + 0.20 * (p.attackRange || 0);
  stats.damage = hb.dmg * (1 + 0.12 * (p.might || 0));
  stats.cooldown = Math.pow(0.92, p.haste || 0);
  P.maxHp = stats.maxHp;
}

// ================= 敵人 =================
const MAXE = 700;
const enemies = [];
for (let i = 0; i < MAXE; i++) enemies.push({ alive: false, type: 'crawler', x: 0, y: 0, z: 0, hp: 1, maxHp: 1, kx: 0, kz: 0, flash: 0, slow: 0, atkCd: 0, face: 0, phase: Math.random() * 6, stuck: 0, lx: 0, lz: 0, shootCd: 2, scale: 1, idx: i, wind: 0 });
const enemyMeshes = createEnemyMeshes(atlas.texture, MAXE);
for (const k in enemyMeshes) scene.add(enemyMeshes[k]);
let aliveCount = 0;

function spawnEnemy(type, x, z, opt = {}) {
  const e = enemies.find(q => !q.alive);
  if (!e) return null;
  const T0 = ENEMY_TYPES[type];
  const g = world.groundAt(x, z, 50);
  if (g < 0) return null;
  Object.assign(e, { alive: true, type, x, z, y: g, kx: 0, kz: 0, flash: 0, slow: 0, atkCd: 0, stuck: 0, lx: x, lz: z, shootCd: 1 + Math.random() * 2, wind: 0 });
  const minute = gameTime / 60;
  const hpMul = 1 + minute * 0.35;
  e.maxHp = e.hp = T0.hp * hpMul * (opt.hpMul || 1);
  e.scale = T0.scale;
  if (type === 'jiangshi' && jiangshi) jiangshi.init(e);
  if (type === HK_MONSTER_TYPE && hkMonster) hkMonster.init(e);
  aliveCount++;
  return e;
}

// ---------- 流向場（敵人沿地形搵路，跨高低） ----------
const FLOW_STEP = 1.1; // 敵人可以爬上 1 格高
const flow = { dist: new Float32Array(N * N), pi: -1, pj: -1, timer: 0, queue: new Int32Array(N * N) };
const walkableCell = new Uint8Array(N * N);
const bridgeCell = new Int16Array(N * N).fill(-1);
function buildNav() {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, z] = cellCenter(i, j);
    const k = j * N + i;
    let g = world.terrainAt(x, z);
    const b = world.onBridge(x, z);
    if (b) { bridgeCell[k] = world.bridges.indexOf(b); g = b.deck; }
    const p = world.onPlatform(x, z);
    walkableCell[k] = (g >= 0 && !p) ? 1 : 0;
    if (p) {
      // 平台頂可以企，但只可以經樓梯上：平台格當唔可行（敵人唔需要上平台），除非玩家喺平台上
      walkableCell[k] = 0;
    }
  }
}
buildNav();
function navHeight(k) { const b = bridgeCell[k]; if (b >= 0) return world.bridges[b].deck; return world.h[k]; }
function computeFlow() {
  const [pi, pj] = cellOf(P.x, P.z);
  flow.dist.fill(1e9);
  let start = pj * N + pi;
  // 如果玩家喺平台或者唔可行格，揀最近可行格
  if (!walkableCell[start]) {
    let best = -1, bd = 1e9;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = pi + di, j = pj + dj; if (!world.inside(i, j)) continue; const k = j * N + i; if (walkableCell[k]) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = k; } } }
    if (best >= 0) start = best;
  }
  const Q = flow.queue; let qh = 0, qt = 0;
  flow.dist[start] = 0; Q[qt++] = start;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  while (qh < qt) {
    const k = Q[qh++];
    const i = k % N, j = (k - i) / N;
    const hk = navHeight(k);
    for (const [di, dj, c] of DIRS) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const nk = nj * N + ni;
      if (!walkableCell[nk]) continue;
      const dh = Math.abs(navHeight(nk) - hk);
      if (dh > FLOW_STEP) continue;
      if (di && dj) { // 對角唔可以穿過角
        const a = j * N + ni, b = nj * N + i;
        if (!walkableCell[a] || !walkableCell[b]) continue;
      }
      const nd = flow.dist[k] + c * (1 + dh * 0.3);
      if (nd < flow.dist[nk]) { flow.dist[nk] = nd; Q[qt++] = nk; }
    }
  }
  flow.pi = pi; flow.pj = pj;
}
function flowDir(x, z, out) {
  const [i, j] = cellOf(x, z);
  const k = j * N + i;
  let best = flow.dist[k] ?? 1e9, bi = 0, bj = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    if (!di && !dj) continue;
    const ni = i + di, nj = j + dj;
    if (!world.inside(ni, nj)) continue;
    const nk = nj * N + ni;
    if (flow.dist[nk] < best - 0.001) { best = flow.dist[nk]; bi = di; bj = dj; }
  }
  if (!bi && !bj) { out.x = P.x - x; out.z = P.z - z; }
  else { const [cx, cz] = cellCenter(i + bi, j + bj); out.x = cx - x; out.z = cz - z; }
  const l = Math.hypot(out.x, out.z) || 1; out.x /= l; out.z /= l;
}

// 空間哈希（敵人分離）
const HASH = 3;
const hash = new Map();
const hkey = (x, z) => (Math.floor(x / HASH) + 512) * 1024 + (Math.floor(z / HASH) + 512);
function rebuildHash() {
  hash.clear();
  for (const e of enemies) if (e.alive) { const k = hkey(e.x, e.z); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push(e); }
}

const tmpD = { x: 0, z: 0 };
let spawnTimer = 0, eliteTimer = 45, miniTimer = 200, bossSpawned = false;
const events = [];
function difficulty() { return gameTime / 60; }

function outsideViewSpawn() {
  for (let t = 0; t < 20; t++) {
    const a = Math.random() * Math.PI * 2;
    const d = 34 + Math.random() * 16;
    const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
    if (x < -HALF + 2 || z < -HALF + 2 || x > HALF - 2 || z > HALF - 2) continue;
    const g = world.terrainAt(x, z);
    if (g < 0.5) continue;
    const [i, j] = cellOf(x, z);
    if (!walkableCell[j * N + i] && !world.onBridge(x, z)) continue;
    if (flow.dist[j * N + i] > 1e8) continue;
    return { x, z };
  }
  return null;
}

function pickType() {
  const m = difficulty();
  const r = Math.random();
  if (m < 1) return r < 0.75 ? 'crawler' : 'runner';
  if (m < 2) return r < 0.5 ? 'crawler' : r < 0.8 ? 'runner' : 'bone';
  if (m < 3.5) return r < 0.35 ? 'crawler' : r < 0.6 ? 'runner' : r < 0.82 ? 'bone' : 'spitter';
  if (m < 5) return r < 0.25 ? 'crawler' : r < 0.5 ? 'runner' : r < 0.7 ? 'bone' : r < 0.88 ? 'spitter' : 'brute';
  return r < 0.2 ? 'crawler' : r < 0.42 ? 'runner' : r < 0.62 ? 'bone' : r < 0.8 ? 'spitter' : 'brute';
}

let horrorWave = 0, horrorWaveT = 2.5;
const horrorWaveLog = [];
function horrorSpawnWave() {
  horrorWave++;
  const spots = [
    { src: '城門', x: 0, z: -49 },
    { src: '西平台', x: -58, z: 12 },
    { src: '東平台', x: 58, z: -8 },
  ];
  const deck = horrorBuild ? horrorBuild.shipDeckSpawn : null;
  if (deck) spots.push({ src: '鬼船甲板', x: deck[0], z: deck[1] });
  const n = 3 + Math.min(6, horrorWave);
  for (let k = 0; k < n; k++) {
    const sp = spots[k % spots.length];
    const e = spawnEnemy('zombie', sp.x + (Math.random() - 0.5) * 2.2, sp.z + (Math.random() - 0.5) * 2.2);
    if (e) horrorWaveLog.push({ wave: horrorWave, type: 'zombie', src: sp.src });
  }
  if (horrorEnemies && horrorEnemies.aliveBones) {
    const sp = spots[horrorWave % spots.length];
    for (let k = 0; k < 2 && horrorEnemies.aliveBones(enemies) < 4; k++) {
      const e = spawnEnemy('bonemonster', sp.x + (k - 0.5) * 2.4, sp.z + 1.5);
      if (e) horrorWaveLog.push({ wave: horrorWave, type: 'bonemonster', src: sp.src });
    }
  }
  if (horrorWave % 3 === 0) {
    for (let k = 0; k < 2; k++) {
      const e = spawnEnemy('cavalry', (k - 0.5) * 1.6, -48.5);
      if (e) horrorWaveLog.push({ wave: horrorWave, type: 'cavalry', src: '城門' });
    }
    announce('第 ' + horrorWave + ' 波：鬼火騎兵由城門衝出');
  } else announce('第 ' + horrorWave + ' 波殭屍兵');
  // 普通跳殭屍：由城門同祭壇附近成組出現，同時存在數量有上限
  if (jiangshi && jiangshi.loaded) {
    const groups = [
      { src: '城門', pts: [[-1.6, -48.2], [0, -49.2], [1.6, -48.2]] },
      { src: '祭壇', pts: [[-6.5, -6.5], [6.5, -6.5], [0, -3.8]] },
    ];
    for (const g of groups) {
      for (const [x, z] of g.pts) {
        if (jiangshi.aliveCount() >= JIANGSHI_MAX) break;
        const e = spawnEnemy('jiangshi', x, z);
        if (e) horrorWaveLog.push({ wave: horrorWave, type: 'jiangshi', src: g.src });
      }
    }
  }
}
// 恐怖地圖補怪種類：以殭屍兵為主，一段時間後混入少量鬼火騎兵；
// 普通跳殭屍按時間慢慢增加目標，同時存在唔超過 JIANGSHI_MAX，唔會一次過爆出嚟
function pickHorrorType() {
  if (jiangshi && jiangshi.loaded) {
    const want = Math.min(JIANGSHI_MAX, 2 + Math.floor(gameTime / 25));
    if (jiangshi.aliveCount() < want && Math.random() < 0.35) return 'jiangshi';
  }
  // 黑骨恐怖怪:同時最多 4 隻,混入補怪
  if (horrorEnemies && horrorEnemies.aliveBones && horrorEnemies.aliveBones(enemies) < 4 && Math.random() < 0.16) return 'bonemonster';
  if (difficulty() >= 0.5 && Math.random() < 0.12) return 'cavalry';
  return 'zombie';
}
function spawnSnakeBossNow() {
  if (!HORROR) return null;
  const existing = enemies.find(q => q.alive && q.type === SNAKE_BOSS_TYPE);
  if (existing) { snakeBossSpawned = true; return existing; }
  snakeBossSpawned = true;
  const fx = Math.sin(P.facing || Math.PI), fz = Math.cos(P.facing || Math.PI);
  let placed = null;
  for (const d of [20, 24, 16, 28, 12]) {
    const x = P.x + fx * d, z = P.z + fz * d;
    const g = world.groundAt(x, z, 50);
    if (g >= 0) { placed = { x, z }; break; }
  }
  if (!placed) placed = outsideViewSpawn() || { x: P.x, z: P.z - 20 };
  const e = spawnEnemy(SNAKE_BOSS_TYPE, placed.x, placed.z);
  if (e) {
    announce('蛇女小青出現！');
    audio.sfx('boss');
    audio.updateHorrorBgm(0, true);
  } else {
    snakeBossSpawned = false;
  }
  return e;
}
function updateSpawns(dt) {
  // 恐怖地圖改用同第一個地圖一樣：按場上存活數補到目標，唔再每 14 秒一波
  const m = difficulty();
  // 頭三分鐘敵人較疏；之後慢慢加返，避免三分鐘一過突然爆量
  let early = 1;
  if (gameTime < 180) early = 0.46 + 0.16 * (gameTime / 180);
  else if (gameTime < 420) early = 0.62 + 0.26 * ((gameTime - 180) / 240);
  else early = Math.min(1, 0.88 + 0.12 * ((gameTime - 420) / 180));
  // 第一關同恐怖地圖都用十二月二十五日朝早之前嘅目標數量
  const target = Math.min(MAXE - 20, Math.floor((30 + gameTime * 0.95) * settings.enemyMul));
  spawnTimer -= dt;
  if (spawnTimer <= 0 && aliveCount < target) {
    spawnTimer = Math.max(0.04, 0.5 - m * 0.05);
    const n = Math.min(1 + Math.floor(m * 1.5), target - aliveCount);
    for (let k = 0; k < n; k++) {
      const p = outsideViewSpawn();
      if (!p) continue;
      let typ = HORROR ? pickHorrorType() : pickType();
      if (MAP_ID === 'hongkong' && hkMonster && hkMonster.loaded) {
        const want = Math.min(HK_MONSTER_MAX, 2 + Math.floor(gameTime / 18));
        if (hkMonster.aliveCount() < want && Math.random() < 0.34) typ = HK_MONSTER_TYPE;
      }
      spawnEnemy(typ, p.x, p.z);
    }
  }
  if (HORROR) {
    // 恐怖地圖唔加第一個地圖嘅精英、小首領、首領同限時事件；只加蛇女小青（九分鐘登場）
    if (!snakeBossSpawned && snakeBoss && snakeBoss.loaded && gameTime >= SNAKE_BOSS_AT) {
      spawnSnakeBossNow();
    }
    return;
  }
  eliteTimer -= dt;
  if (eliteTimer <= 0) { eliteTimer = 50; const p = outsideViewSpawn(); if (p) { spawnEnemy('elite', p.x, p.z); announce('精英・赤目出現！'); } }
  miniTimer -= dt;
  if (miniTimer <= 0) { miniTimer = 150; const p = outsideViewSpawn(); if (p) { spawnEnemy('miniboss', p.x, p.z); announce('小首領・岩角 降臨！'); audio.sfx('boss'); } }
  if (!bossSpawned && gameTime >= WIN_TIME - 60) { bossSpawned = true; const p = outsideViewSpawn() || { x: P.x + 30, z: P.z }; spawnEnemy('boss', p.x, p.z); announce('最終首領・虛空守門者 降臨！'); audio.sfx('boss'); }
  // 限時事件
  for (const ev of EVENT_LIST) if (!ev.done && gameTime >= ev.t) { ev.done = true; ev.run(); }
}
const EVENT_LIST = [
  { t: 90, run() { announce('限時事件：疾影潮！'); for (let k = 0; k < 40; k++) { const p = outsideViewSpawn(); if (p) spawnEnemy('runner', p.x, p.z); } } },
  { t: 210, run() { announce('限時事件：石甲巨獸群！'); for (let k = 0; k < 10; k++) { const p = outsideViewSpawn(); if (p) spawnEnemy('brute', p.x, p.z); } } },
  { t: 330, run() { announce('限時事件：枯骨夜行！'); for (let k = 0; k < 40; k++) { const p = outsideViewSpawn(); if (p) spawnEnemy('bone', p.x, p.z); } } },
  { t: 450, run() { announce('限時事件：精英圍獵！'); for (let k = 0; k < 3; k++) { const p = outsideViewSpawn(); if (p) spawnEnemy('elite', p.x, p.z); } } },
];
const WIN_TIME = 600;

function contactDamageMul() {
  const t = gameTime;
  if (t < 180) return 0.42;
  if (t < 420) return 0.42 + 0.26 * ((t - 180) / 240);
  return Math.min(0.92, 0.68 + 0.24 * ((t - 420) / 180));
}
function hurtPlayer(dmg) {
  if (P.invuln > 0 || P.dead || GOD) return;
  const d = Math.max(1, dmg - stats.armor);
  P.hp -= d; P.invuln = 0.72; P.hurtT = 0.25; cam.shake = Math.max(cam.shake, 0.25);
  // 受傷時推開貼身敵人，等張角可以走甩，唔係無敵
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx = e.x - P.x, dz = e.z - P.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.4 && Math.abs(e.y - P.y) < 3) {
      const push = 11 * (1 - dist / 4.4);
      e.kx += (dx / (dist || 1)) * push;
      e.kz += (dz / (dist || 1)) * push;
    }
  }
  audio.sfx('hurt');
  dmgNumbers.add(P.x, P.y + 2.6, P.z, Math.round(d), '#ff6060');
  flashScreen();
  if (P.hp <= 0) { P.hp = 0; P.dead = true; gameOver(false); }
}
let GOD = params.get('god') === '1';

function updateEnemies(dt) {
  rebuildHash();
  const px = P.x, pz = P.z;
  for (const e of enemies) {
    if (!e.alive) continue;
    if (e.type === 'jiangshi' && jiangshi) {
      jiangshi.step(e, dt, { P, world, resolveObstacles, flowDir, tmpD, hurtPlayer, difficulty, contactDamageMul, hash, HASH });
      continue;
    }
    if (e.type === HK_MONSTER_TYPE && hkMonster) {
      hkMonster.step(e, dt, { P, world, resolveObstacles, flowDir, tmpD, hurtPlayer, difficulty, contactDamageMul, hash, HASH, outsideViewSpawn });
      continue;
    }
    const T0 = ENEMY_TYPES[e.type];
    const dx = px - e.x, dz = pz - e.z;
    const dist = Math.hypot(dx, dz);
    let mx, mz;
    if (dist < 7 && Math.abs(P.y - e.y) < 1.5) { mx = dx / (dist || 1); mz = dz / (dist || 1); }
    else { flowDir(e.x, e.z, tmpD); mx = tmpD.x; mz = tmpD.z; }
    // 遠程：保持距離
    if (T0.ranged && dist < 12 && dist > 0.1) { mx = -dx / dist; mz = -dz / dist; if (dist > 9) { mx = 0; mz = 0; } }
    // 分離
    let sx = 0, sz = 0;
    const cx = Math.floor(e.x / HASH), cz = Math.floor(e.z / HASH);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const arr = hash.get((cx + a + 512) * 1024 + (cz + b + 512));
      if (!arr) continue;
      for (const o of arr) {
        if (o === e) continue;
        const ox = e.x - o.x, oz = e.z - o.z;
        const d2 = ox * ox + oz * oz;
        const rr = (T0.r + ENEMY_TYPES[o.type].r) * 0.9;
        if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); sx += ox / d * (rr - d); sz += oz / d * (rr - d); }
      }
    }
    const spd = T0.speed * (e.slow > 0 ? 0.5 : 1) * (1 + Math.min(0.3, difficulty() * 0.03));
    let vx = mx * spd + sx * 6 + e.kx, vz = mz * spd + sz * 6 + e.kz;
    e.kx *= Math.max(0, 1 - dt * 8); e.kz *= Math.max(0, 1 - dt * 8);
    if (e.bounceT > 0) {
      e.bounceT -= dt;
      if (e.bounceT <= 0) { e.kx += (e.bx || 0) * 3.4; e.kz += (e.bz || 0) * 3.4; }
    }
    e.slow -= dt;
    let nx = e.x + vx * dt, nz = e.z + vz * dt;
    // 地形：唔可以入水；高度差太大就滑開
    const gh = world.groundAt(nx, nz, e.y + 0.1, FLOW_STEP);
    if (gh < 0 || Math.abs(gh - e.y) > FLOW_STEP + 0.01 && !(world.onPlatform(nx, nz))) {
      // 嘗試沿軸滑
      const g1 = world.groundAt(nx, e.z, e.y + 0.1, FLOW_STEP);
      const g2 = world.groundAt(e.x, nz, e.y + 0.1, FLOW_STEP);
      if (g1 >= 0 && Math.abs(g1 - e.y) <= FLOW_STEP) nz = e.z;
      else if (g2 >= 0 && Math.abs(g2 - e.y) <= FLOW_STEP) nx = e.x;
      else { nx = e.x; nz = e.z; }
    }
    const pos = { x: nx, z: nz };
    resolveObstacles(world, pos, T0.r * 0.8, e.y);
    if (world.horrorShipBlock) world.horrorShipBlock(pos, T0.r * 0.8, e.y);
    e.x = pos.x; e.z = pos.z;
    // 高度跟隨（平滑）
    let gy = world.groundAt(e.x, e.z, e.y + FLOW_STEP, FLOW_STEP);
    if (world.onPlatform(e.x, e.z) && P.y >= world.onPlatform(e.x, e.z).top - 0.5) gy = world.onPlatform(e.x, e.z).top;
    if (gy < 0) gy = e.y;
    e.y += (gy - e.y) * Math.min(1, dt * 12);
    if (Math.hypot(mx, mz) > 0.1) e.face = Math.atan2(mx, mz);
    e.flash = Math.max(0, e.flash - dt * 6);
    e.phase += dt * spd * 2.2;
    // 卡住偵測
    e.stuck += dt;
    if (e.stuck > 2.5) {
      const moved = Math.hypot(e.x - e.lx, e.z - e.lz);
      if (moved < 0.8 && dist > 6) {
        // 重新放置到玩家視線外
        const p = outsideViewSpawn();
        if (p) { e.x = p.x; e.z = p.z; e.y = world.groundAt(p.x, p.z, 50); }
      }
      e.stuck = 0; e.lx = e.x; e.lz = e.z;
    }
    // 接觸傷害
    e.atkCd -= dt;
    const rr = T0.r * e.scale / T0.scale * 1.0 + P.radius + 0.2;
    const inReach = dist < rr * (T0.boss ? 1.2 : 1) && Math.abs(P.y - e.y) < 2.2;
    if (e.wind > 0) {
      e.wind -= dt;
      if (e.wind <= 0) {
        if (inReach || dist < rr * 1.35) hurtPlayer(T0.dmg * (1 + difficulty() * 0.08) * contactDamageMul());
        e.atkCd = 0.9;
      }
    } else if (inReach && e.atkCd <= 0) {
      e.wind = 0.48; // 先亮起預警，之後先造成傷害
    }
    if (!inReach && e.wind > 0 && dist > rr * 1.6) e.wind = 0;
    // 遠程射擊
    if (T0.ranged || e.type === 'boss') {
      e.shootCd -= dt;
      if (e.shootCd <= 0 && dist < 26) { e.shootCd = e.type === 'boss' ? 1.6 : 3.2; enemyShots.fire(e, T0.dmg * 0.8); }
    }
    if (e.type === 'boss' || e.type === 'miniboss') {
      e.slam = (e.slam || 4) - dt;
      if (e.slam <= 0) { e.slam = 5; if (dist < 9) { hurtPlayer(T0.dmg * 0.7); } particles.ring(e.x, e.y + 0.2, e.z, 9, 0xff8040); cam.shake = Math.max(cam.shake, 0.4); }
    }
  }
}

function killEnemy(e) {
  if (!e.alive) return;
  if (e.type === 'jiangshi' && jiangshi) jiangshi.noteDeath(e);
  if (e.type === HK_MONSTER_TYPE && hkMonster) hkMonster.noteDeath(e);
  if (e.type === 'bonemonster' && horrorEnemies && horrorEnemies.noteDeath) horrorEnemies.noteDeath(e);
  e.alive = false; aliveCount--; kills++;
  const T0 = ENEMY_TYPES[e.type];
  gems.drop(e.x, e.y + 0.5, e.z, T0.xp);
  particles.burst(e.x, e.y + 0.8, e.z, T0.boss ? 60 : 8, T0.elite ? 0xff5050 : 0xa0ff80, 5);
  audio.sfx('kill');
  if (Math.random() < 0.015 + stats.luck * 0.02) pickups.drop(e.x, e.y, e.z, 'heal');
  if (T0.boss) { pickups.drop(e.x, e.y, e.z, 'chest'); cam.shake = 1; }
  if (e.type === 'boss') { bossKilled = true; }
}
let bossKilled = false;

function hitFlash() {
  const f = $('hitflash');
  if (!f) return;
  f.style.opacity = 0.28;
  clearTimeout(hitFlash._t);
  hitFlash._t = setTimeout(() => { f.style.opacity = 0; }, 70);
}
function damageEnemy(e, dmg, kx = 0, kz = 0, forceCrit = false) {
  if (!e.alive) return;
  let crit = forceCrit || Math.random() < stats.crit;
  let d = dmg * stats.damage * (crit ? stats.critMul : 1);
  e.hp -= d; e.flash = 1;
  const T0 = ENEMY_TYPES[e.type];
  cam.shake = Math.max(cam.shake, crit ? 0.22 : 0.12);
  hitFlash();
  audio.sfx('hit');
  if (!T0.boss) {
    let dx = kx, dz = kz;
    if (Math.hypot(dx, dz) < 0.01) { dx = e.x - P.x; dz = e.z - P.z; }
    const len = Math.hypot(dx, dz) || 1;
    e.kx += dx / len * 4.2;
    e.kz += dz / len * 4.2;
    e.bx = -dx / len;
    e.bz = -dz / len;
    e.bounceT = 0.11;
  }
  dmgNumbers.add(e.x, e.y + T0.h * e.scale + 0.4, e.z, Math.round(d), crit ? '#ffd040' : '#ffffff', crit);
  if (e.hp <= 0) killEnemy(e);
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color(), _eu = new THREE.Euler();

const teleRings = (() => {
  const MAX = 240;
  const im = new THREE.InstancedMesh(new THREE.RingGeometry(0.55, 0.85, 20), new THREE.MeshBasicMaterial({ color: 0xff5030, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), MAX);
  im.frustumCulled = false; im.count = 0; scene.add(im);
  return {
    update() {
      let n = 0;
      for (const e of enemies) {
        if (!e.alive || !(e.wind > 0) || n >= MAX) continue;
        const k = 1 - e.wind / 0.48;
        const r = 0.7 + k * 0.9;
        _p.set(e.x, e.y + 0.08, e.z); _eu.set(-Math.PI / 2, 0, 0); _q.setFromEuler(_eu); _s.set(r * e.scale, r * e.scale, 1);
        _m4.compose(_p, _q, _s); im.setMatrixAt(n, _m4);
        _c.setRGB(1, 0.25 + (1 - k) * 0.5, 0.1); im.setColorAt(n, _c);
        n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  };
})();

function renderEnemies() {
  const counts = {};
  for (const k in enemyMeshes) counts[k] = 0;
  for (const e of enemies) {
    if (!e.alive) continue;
    const im = enemyMeshes[e.type];
    if (!im) continue;
    const n = counts[e.type]++;
    if (n >= MAXE) continue;
    const bob = Math.abs(Math.sin(e.phase)) * 0.12;
    const squash = 1 + Math.sin(e.phase * 2) * 0.04;
    _p.set(e.x, e.y + bob, e.z);
    _eu.set(0, e.face, Math.sin(e.phase) * 0.06);
    _q.setFromEuler(_eu);
    _s.set(e.scale, e.scale * squash, e.scale);
    _m4.compose(_p, _q, _s);
    im.setMatrixAt(n, _m4);
    if (e.flash > 0) _c.setRGB(1 + e.flash * 3, 1 + e.flash * 3, 1 + e.flash * 3); else _c.setRGB(1, 1, 1);
    im.setColorAt(n, _c);
  }
  for (const k in enemyMeshes) { const im = enemyMeshes[k]; im.count = counts[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
}

function nearestEnemy(x, z, maxD = 40, exclude = null) {
  let best = null, bd = maxD * maxD;
  for (const e of enemies) {
    if (!e.alive || (exclude && exclude.has(e))) continue;
    const d = (e.x - x) ** 2 + (e.z - z) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function enemiesInRadius(x, z, r, cb) {
  const r2 = r * r;
  for (const e of enemies) if (e.alive && (e.x - x) ** 2 + (e.z - z) ** 2 < r2) cb(e);
}

// ================= 粒子（上限） =================
const particles = (() => {
  const MAX = 900;
  const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), MAX);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3);
  im.frustumCulled = false; im.count = 0;
  scene.add(im);
  const ps = [];
  for (let i = 0; i < MAX; i++) ps.push({ life: 0 });
  let cur = 0;
  function spawn(x, y, z, vx, vy, vz, life, color, size = 1, grav = 9) {
    const cap = Math.floor(MAX * settings.particles);
    if (cap <= 0) return;
    const p = ps[cur % cap]; cur++;
    Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, color, size, grav });
  }

  // ---- 像素綠鬼火：貼圖來自揀角色火盆，少量大火舌 billboard ----
  const FLAME_MAX = 64;
  const FLAME_FRAMES = 6;
  const flameTex = [];
  for (let f = 0; f < FLAME_FRAMES; f++) {
    const t = new THREE.TextureLoader().load('assets/fx/ghost-flame-' + f + '.png');
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    flameTex.push(t);
  }
  const flameMat = new THREE.MeshBasicMaterial({
    map: flameTex[0],
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    opacity: 1,
    alphaTest: 0.45,
    color: 0xffffff,
  });
  const flamePool = [];
  for (let i = 0; i < FLAME_MAX; i++) {
    // 單條火舌大到遊戲鏡頭都認得出係火，唔係小方塊
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), flameMat.clone());
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 4;
    scene.add(m);
    flamePool.push({ m, life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, frame: 0, phaseT: 0 });
  }
  let flameCur = 0;
  function spawnFlame(x, y, z, vx, vy, vz, life, size = 1) {
    const cap = Math.floor(FLAME_MAX * settings.particles);
    if (cap <= 0) return;
    const p = flamePool[flameCur % cap]; flameCur++;
    p.life = life; p.max = life;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.size = size;
    p.frame = Math.floor(Math.random() * FLAME_FRAMES);
    p.phaseT = Math.random() * 10;
    p.m.visible = true;
    p.m.material.map = flameTex[p.frame];
    p.m.material.opacity = 1;
    p.m.material.needsUpdate = true;
  }

  return {
    spawn,
    burst(x, y, z, n, color, speed = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; spawn(x, y, z, Math.cos(a) * speed * Math.random(), 2 + Math.random() * speed, Math.sin(a) * speed * Math.random(), 0.4 + Math.random() * 0.4, color, 0.6 + Math.random()); } },
    // 綠鬼火爆發：少量分開嘅大火舌，貼圖=火盆像素火
    flameBurst(x, y, z, n = 7, speed = 1.3) {
      const count = Math.max(3, Math.min(6, n | 0));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
        const r = 0.95 + (i % 2) * 0.45 + Math.random() * 0.08;
        const life = 1.05 + Math.random() * 0.35;
        const size = 0.78 + Math.random() * 0.16;
        spawnFlame(
          x + Math.cos(a) * r,
          y + Math.random() * 0.1,
          z + Math.sin(a) * r,
          Math.cos(a) * 0.02,
          0.18 + Math.random() * 0.14,
          Math.sin(a) * 0.02,
          life,
          size
        );
      }
    },
    ring(x, y, z, r, color) { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; spawn(x + Math.cos(a) * r * 0.3, y, z + Math.sin(a) * r * 0.3, Math.cos(a) * r * 1.6, 1.5, Math.sin(a) * r * 1.6, 0.6, color, 1.2, 2); } },
    update(dt) {
      let n = 0;
      const cap = Math.floor(MAX * settings.particles);
      for (let i = 0; i < cap; i++) {
        const p = ps[i]; if (p.life <= 0) continue;
        p.life -= dt; if (p.life <= 0) continue;
        p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const s = p.size * (p.life / p.max);
        _p.set(p.x, p.y, p.z); _q.identity(); _s.set(s, s, s); _m4.compose(_p, _q, _s);
        im.setMatrixAt(n, _m4); _c.set(p.color); im.setColorAt(n, _c); n++;
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;

      // 鬼火 billboard：向上燒、換幀、面向鏡頭；opacity 永遠 1 + alphaTest，唔叠白
      const fcap = Math.floor(FLAME_MAX * settings.particles);
      for (let i = 0; i < fcap; i++) {
        const p = flamePool[i];
        if (p.life <= 0) { if (p.m.visible) p.m.visible = false; continue; }
        p.life -= dt;
        if (p.life <= 0) { p.m.visible = false; continue; }
        p.phaseT += dt;
        p.vx *= Math.max(0, 1 - dt * 2.2);
        p.vz *= Math.max(0, 1 - dt * 2.2);
        p.vy *= Math.max(0, 1 - dt * 0.55);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const lifeK = p.life / p.max;
        const flicker = 1 + Math.sin(p.phaseT * 11 + i) * 0.06;
        const sx = p.size * (0.95 + 0.08 * lifeK) * flicker;
        const sy = p.size * (1.05 + 0.12 * lifeK) * (1 + Math.sin(p.phaseT * 9 + i) * 0.08);
        p.m.position.set(p.x, p.y + 0.4 * sy, p.z);
        p.m.scale.set(sx, sy, 1);
        p.m.material.opacity = 1;
        const fr = (p.frame + Math.floor(p.phaseT * 9)) % FLAME_FRAMES;
        if (p.m.material.map !== flameTex[fr]) {
          p.m.material.map = flameTex[fr];
          p.m.material.needsUpdate = true;
        }
        if (camera) p.m.quaternion.copy(camera.quaternion);
        p.m.visible = true;
      }
    }
  };
})();

// 環境粒子：螢火、落葉；天氣：雨
const ambient = (() => {
  const N_A = 260;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.9 }), N_A);
  im.frustumCulled = false; scene.add(im);
  const arr = [];
  for (let i = 0; i < N_A; i++) arr.push({ x: (Math.random() - 0.5) * 120, y: Math.random() * 12, z: (Math.random() - 0.5) * 120, p: Math.random() * 6 });
  const RN = 700;
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), new THREE.MeshBasicMaterial({ color: 0xa8c8f0, transparent: true, opacity: 0.6 }), RN);
  rain.frustumCulled = false; rain.count = 0; scene.add(rain);
  const rd = []; for (let i = 0; i < RN; i++) rd.push({ x: (Math.random() - 0.5) * 80, y: Math.random() * 30, z: (Math.random() - 0.5) * 80 });
  return {
    weather: 0, weatherT: 60,
    update(dt, night) {
      for (let i = 0; i < N_A; i++) {
        const a = arr[i]; a.p += dt;
        _p.set(P.x + a.x + Math.sin(a.p * 0.7) * 1.5, P.y + a.y + Math.sin(a.p) * 0.5, P.z + a.z + Math.cos(a.p * 0.5) * 1.5);
        const s = (0.6 + Math.sin(a.p * 3) * 0.4) * (0.3 + night * 1.2) * settings.particles;
        _s.set(s, s, s); _q.identity(); _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
      }
      im.instanceMatrix.needsUpdate = true;
      this.weatherT -= dt;
      if (this.weatherT <= 0) { this.weatherT = 70 + Math.random() * 60; this.weather = this.weather > 0 ? 0 : 1; if (this.weather) announce('落雨了'); }
      const target = this.weather ? RN * settings.particles : 0;
      rain.count = Math.floor(target);
      for (let i = 0; i < rain.count; i++) { const r = rd[i]; r.y -= dt * 28; if (r.y < -2) { r.y = 28; r.x = (Math.random() - 0.5) * 80; r.z = (Math.random() - 0.5) * 80; } _p.set(P.x + r.x, P.y + r.y, P.z + r.z); _q.identity(); _s.set(1, 1, 1); _m4.compose(_p, _q, _s); rain.setMatrixAt(i, _m4); }
      rain.instanceMatrix.needsUpdate = true;
    }
  };
})();

// ================= 傷害數字 =================
const dmgNumbers = (() => {
  const pool = [];
  return {
    add(x, y, z, v, color, crit = false) {
      if (pool.filter(p => p.life > 0).length > 60) return;
      let el = pool.find(p => p.life <= 0);
      if (!el) { if (pool.length > 80) return; const d = document.createElement('div'); d.className = 'dmg'; ui.appendChild(d); el = { d, life: 0 }; pool.push(el); }
      Object.assign(el, { x: x + (Math.random() - 0.5), y, z: z + (Math.random() - 0.5), life: 0.8, vy: 2.5 });
      el.d.textContent = v; el.d.style.color = color; el.d.style.fontSize = crit ? '26px' : '18px'; el.d.style.display = 'block';
    },
    update(dt) {
      const w = innerWidth, h = innerHeight;
      for (const p of pool) {
        if (p.life <= 0) continue;
        p.life -= dt; p.y += p.vy * dt; p.vy -= dt * 2;
        if (p.life <= 0) { p.d.style.display = 'none'; continue; }
        _p.set(p.x, p.y, p.z).project(camera);
        if (_p.z > 1) { p.d.style.display = 'none'; continue; }
        p.d.style.display = 'block';
        p.d.style.transform = `translate(${(_p.x * 0.5 + 0.5) * w}px, ${(-_p.y * 0.5 + 0.5) * h}px)`;
        p.d.style.opacity = Math.min(1, p.life * 2.5);
      }
    }
  };
})();

// ================= 經驗寶石同拾取物 =================
const gems = (() => {
  const MAX = 600;
  const im = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshLambertMaterial({ color: 0x40e0ff, emissive: 0x1888aa }), MAX);
  im.frustumCulled = false; im.count = 0; scene.add(im);
  const arr = []; for (let i = 0; i < MAX; i++) arr.push({ on: false });
  return {
    arr,
    drop(x, y, z, v) {
      let g = arr.find(a => !a.on);
      if (!g) { // 合併到最近
        let best = null, bd = 1e9; for (const a of arr) { const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = a; } }
        if (best) best.v += v; return;
      }
      Object.assign(g, { on: true, x, y, z, v, pull: false, t: Math.random() * 6 });
    },
    attractAll() { for (const g of arr) if (g.on) g.pull = true; },
    update(dt) {
      let n = 0;
      for (const g of arr) {
        if (!g.on) continue;
        g.t += dt;
        const dx = P.x - g.x, dz = P.z - g.z, dy = P.y + 1 - g.y;
        const d = Math.hypot(dx, dz);
        if (d < stats.magnet) g.pull = true;
        if (g.pull) { const l = Math.hypot(dx, dy, dz) || 1; const sp = 14 + (20 - Math.min(20, l)); g.x += dx / l * sp * dt; g.y += dy / l * sp * dt; g.z += dz / l * sp * dt; }
        else { const gy = world.groundAt(g.x, g.z, g.y + 1); if (g.y > gy + 0.35) g.y -= dt * 6; }
        if (d < 1.0 && Math.abs(dy) < 2.5) { g.on = false; gainXP(g.v); audio.sfx('gem'); continue; }
        _p.set(g.x, g.y + Math.sin(g.t * 3) * 0.1, g.z); _eu.set(0, g.t * 2, 0); _q.setFromEuler(_eu);
        const s = g.v >= 20 ? 2 : g.v >= 5 ? 1.5 : 1; _s.set(s, s * 1.3, s);
        _m4.compose(_p, _q, _s); im.setMatrixAt(n++, _m4);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
  };
})();

const pickups = (() => {
  const arr = [];
  const geoH = new THREE.BoxGeometry(0.6, 0.6, 0.6);
  return {
    drop(x, y, z, kind) {
      const m = new THREE.Mesh(kind === 'heal' ? geoH : new THREE.BoxGeometry(1.2, 0.9, 0.9), new THREE.MeshLambertMaterial({ color: kind === 'heal' ? 0xff5070 : 0xe0a030, emissive: kind === 'heal' ? 0x601020 : 0x503000 }));
      m.position.set(x, y + 0.6, z); scene.add(m);
      arr.push({ x, y, z, kind, m });
    },
    update(dt) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i]; p.m.rotation.y += dt * 2;
        if (Math.hypot(p.x - P.x, p.z - P.z) < 1.6 && Math.abs(p.y - P.y) < 2.5) {
          if (p.kind === 'heal') { P.hp = Math.min(P.maxHp, P.hp + 25); dmgNumbers.add(P.x, P.y + 2.5, P.z, '+25', '#70ff70'); }
          else openChest('rare');
          scene.remove(p.m); arr.splice(i, 1);
        }
      }
    }
  };
})();

function gainXP(v) {
  P.xp += v * stats.xpMul;
  while (P.xp >= P.xpNext) { P.xp -= P.xpNext; P.level++; P.xpNext = Math.round(5 + P.level * 2.6 + P.level * P.level * 0.2); pendingLevels++; }
  if (pendingLevels > 0 && state === 'play') showLevelUp();
}
let pendingLevels = 0;

// ================= 投射物 =================
const projectiles = (() => {
  const MAX = 300;
  // 弩箭：幼木桿 + 金屬箭頭 + 尾羽（頂點色），取代之前一嚿淺黃色長方條
  const boltGeo = (() => {
    const parts = [];
    const add = (g, col) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count; const c = new Float32Array(n * 3); const cc = new THREE.Color(col); for (let i = 0; i < n; i++) { c[i*3] = cc.r; c[i*3+1] = cc.g; c[i*3+2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); parts.push(g); };
    const shaft = new THREE.BoxGeometry(0.045, 0.045, 0.95); add(shaft, 0x8a5a2b);
    const tip = new THREE.ConeGeometry(0.075, 0.26, 4); tip.rotateX(Math.PI / 2); tip.rotateZ(Math.PI / 4); tip.translate(0, 0, 0.60); add(tip, 0xd8dde6);
    for (const r of [0, Math.PI / 2]) { const f = new THREE.BoxGeometry(0.012, 0.13, 0.2); f.rotateZ(r + Math.PI / 4); f.translate(0, 0, -0.40); add(f, 0x2f9c8f); }
    const nock = new THREE.BoxGeometry(0.06, 0.06, 0.05); nock.translate(0, 0, -0.49); add(nock, 0xd8b040);
    const pos = [], col = [];
    for (const g of parts) { pos.push(...g.attributes.position.array); col.push(...g.attributes.color.array); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  })();
  const im = new THREE.InstancedMesh(boltGeo, new THREE.MeshBasicMaterial({ vertexColors: true }), MAX);
  im.frustumCulled = false; im.count = 0; scene.add(im);
  const arr = []; for (let i = 0; i < MAX; i++) arr.push({ on: false });
  return {
    arr,
    fire(x, y, z, dx, dz, o) {
      const p = arr.find(a => !a.on); if (!p) return;
      Object.assign(p, { on: true, x, y, z, dx, dz, speed: o.speed, dmg: o.dmg, life: o.life || 2.5, pierce: o.pierce || 1, hit: new Set(), kind: o.kind || 'bolt', t: 0, ret: false, ox: x, oz: z, ang: Math.atan2(dx, dz), spin: 0 });
    },
    update(dt) {
      let n = 0;
      for (const p of arr) {
        if (!p.on) continue;
        p.life -= dt; p.t += dt;
        if (p.kind === 'blade') {
          p.spin += dt * 20;
          if (!p.ret && p.t > 0.7 * stats.duration) { p.ret = true; p.hit.clear(); }
          if (p.ret) { const dx = P.x - p.x, dz = P.z - p.z, l = Math.hypot(dx, dz) || 1; p.dx = dx / l; p.dz = dz / l; if (l < 1) { p.on = false; continue; } }
        }
        p.x += p.dx * p.speed * dt; p.z += p.dz * p.speed * dt;
        p.y += ((world.groundAt(p.x, p.z, p.y + 2) + 1.1) - p.y) * Math.min(1, dt * 6);
        if (p.life <= 0) { p.on = false; continue; }
        const rad = (p.kind === 'blade' ? 1.1 : 0.6) * stats.area;
        for (const e of enemies) {
          if (!e.alive || p.hit.has(e)) continue;
          const rr = rad + ENEMY_TYPES[e.type].r * 0.8;
          if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 < rr * rr && Math.abs(e.y - p.y) < 3) {
            p.hit.add(e);
            damageEnemy(e, p.dmg, p.dx * 4, p.dz * 4);
            particles.burst(p.x, p.y, p.z, 3, 0xffe0a0, 3);
            if (p.kind !== 'blade') { p.pierce--; if (p.pierce <= 0) { p.on = false; break; } }
          }
        }
        if (!p.on) continue;
        _p.set(p.x, p.y, p.z);
        if (p.kind === 'blade') { _eu.set(Math.PI / 2, p.spin, 0); _s.set(2.2 * stats.area, 0.4, 0.6 * stats.area); } else { _eu.set(0, p.ang, 0); _s.set(1, 1, 1); }
        _q.setFromEuler(_eu); _m4.compose(_p, _q, _s); im.setMatrixAt(n++, _m4);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
  };
})();

const enemyShots = (() => {
  const MAX = 80;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 5), new THREE.MeshBasicMaterial({ color: 0xc060ff }), MAX);
  im.frustumCulled = false; im.count = 0; scene.add(im);
  const arr = []; for (let i = 0; i < MAX; i++) arr.push({ on: false });
  return {
    fire(e, dmg) {
      const s = arr.find(a => !a.on); if (!s) return;
      const dx = P.x - e.x, dz = P.z - e.z, l = Math.hypot(dx, dz) || 1;
      Object.assign(s, { on: true, x: e.x, y: e.y + 1.2, z: e.z, dx: dx / l, dz: dz / l, dmg, life: 4 });
    },
    update(dt) {
      let n = 0;
      for (const s of arr) {
        if (!s.on) continue;
        s.life -= dt; s.x += s.dx * 9 * dt; s.z += s.dz * 9 * dt;
        if (s.life <= 0) { s.on = false; continue; }
        if (Math.hypot(s.x - P.x, s.z - P.z) < 0.9 && Math.abs(s.y - P.y - 1) < 2) { hurtPlayer(s.dmg); s.on = false; continue; }
        _p.set(s.x, s.y, s.z); _q.identity(); _s.set(1, 1, 1); _m4.compose(_p, _q, _s); im.setMatrixAt(n++, _m4);
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
  };
})();

// 環繞武器
const orbiters = (() => {
  const MAX = 12;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0xff8030 }), MAX);
  im.frustumCulled = false; im.count = 0; scene.add(im);
  const hitCd = new Map();
  let ang = 0;
  return {
    update(dt) {
      const lv = owned.weapons.orbit || 0;
      if (!lv) { im.count = 0; return; }
      const evo = !!owned.evolved.orbit;
      const count = Math.min(MAX, 1 + lv + (evo ? 3 : 0));
      const R = (2.6 + lv * 0.25) * stats.area * (evo ? 1.3 : 1);
      ang += dt * (2.2 + (evo ? 1.2 : 0));
      for (const [k, v] of hitCd) { if (v - dt <= 0) hitCd.delete(k); else hitCd.set(k, v - dt); }
      for (let i = 0; i < count; i++) {
        const a = ang + i / count * Math.PI * 2;
        const x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R, y = P.y + 1.0;
        _p.set(x, y, z); _eu.set(ang * 2, ang * 3, 0); _q.setFromEuler(_eu); const s = (evo ? 1.5 : 1) * stats.area; _s.set(s, s, s); _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
        for (const e of enemies) {
          if (!e.alive || hitCd.has(e)) continue;
          const rr = 0.7 * s + ENEMY_TYPES[e.type].r;
          if ((e.x - x) ** 2 + (e.z - z) ** 2 < rr * rr) { damageEnemy(e, (10 + lv * 4) * (evo ? 2 : 1), (e.x - P.x) * 0.8, (e.z - P.z) * 0.8); hitCd.set(e, 0.45); }
        }
      }
      im.count = count; im.instanceMatrix.needsUpdate = true;
    }
  };
})();

// 召喚同伴
const allies = (() => {
  const arr = [];
  const geo = new THREE.OctahedronGeometry(0.45, 0);
  return {
    update(dt) {
      const lv = owned.weapons.summon || 0;
      const want = lv ? Math.min(6, 1 + Math.floor(lv / 2) + (owned.evolved.summon ? 3 : 0)) : 0;
      while (arr.length < want) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x80ffe0 })); scene.add(m); arr.push({ m, x: P.x, y: P.y + 2, z: P.z, cd: 0, target: null, ph: Math.random() * 6 }); }
      while (arr.length > want) { scene.remove(arr.pop().m); }
      arr.forEach((a, i) => {
        a.ph += dt;
        const t = nearestEnemy(a.x, a.z, 22 * (stats.area || 1));
        let tx, tz, ty;
        if (t) { tx = t.x; tz = t.z; ty = t.y + 1.2; } else { const an = a.ph * 0.8 + i * 2; tx = P.x + Math.cos(an) * 3; tz = P.z + Math.sin(an) * 3; ty = P.y + 2.2; }
        const dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, l = Math.hypot(dx, dy, dz) || 1;
        const sp = 9; a.x += dx / l * sp * dt; a.y += dy / l * sp * dt; a.z += dz / l * sp * dt;
        a.m.position.set(a.x, a.y + Math.sin(a.ph * 4) * 0.15, a.z); a.m.rotation.y += dt * 3;
        a.cd -= dt;
        if (t && a.cd <= 0 && Math.hypot(t.x - a.x, t.z - a.z) < 1.6 * (stats.area || 1)) { a.cd = 0.6 * stats.cooldown; damageEnemy(t, (8 + lv * 3) * (owned.evolved.summon ? 2 : 1)); particles.burst(a.x, a.y, a.z, 3, 0x80ffe0, 2); }
      });
    }
  };
})();

// 閃電線
const lightning = (() => {
  const MAX = 60;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 2 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xa0d8ff, linewidth: 2 }));
  lines.frustumCulled = false; scene.add(lines);
  let segs = [];
  return {
    add(x1, y1, z1, x2, y2, z2) { segs.push([x1, y1, z1, x2, y2, z2, 0.18]); },
    update(dt) {
      let n = 0;
      segs = segs.filter(s => (s[6] -= dt) > 0);
      for (const s of segs) { if (n >= MAX) break; pos.set(s.slice(0, 6), n * 6); n++; }
      geo.setDrawRange(0, n * 2); geo.attributes.position.needsUpdate = true;
    }
  };
})();

// 震波環
const novas = [];
const novaGeo = new THREE.RingGeometry(0.85, 1, 32);
function spawnNova(r, dmg, color = 0xffc060) {
  const m = new THREE.Mesh(novaGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(P.x, P.y + 0.15, P.z);
  scene.add(m);
  novas.push({ m, r: 0.5, max: r, dmg, hit: new Set() });
}
function updateNovas(dt) {
  for (let i = novas.length - 1; i >= 0; i--) {
    const n = novas[i];
    n.r += dt * 14;
    n.m.scale.setScalar(n.r);
    n.m.material.opacity = 0.8 * (1 - n.r / n.max);
    for (const e of enemies) {
      if (!e.alive || n.hit.has(e)) continue;
      const d = Math.hypot(e.x - n.m.position.x, e.z - n.m.position.z);
      if (Math.abs(d - n.r) < 1.2) { n.hit.add(e); const dx = (e.x - n.m.position.x) / (d || 1), dz = (e.z - n.m.position.z) / (d || 1); damageEnemy(e, n.dmg, dx * 8, dz * 8); }
    }
    if (n.r >= n.max) { scene.remove(n.m); n.m.material.dispose(); novas.splice(i, 1); }
  }
}

// ================= 武器更新 =================
const wcd = { lantern: 0.5, chain: 2, nova: 3, blade: 2 };
let zjCombat = null;
let huangBow = null;
function huangBowActive() { return !!(hero.userData && hero.userData.heroId === 'huang'); }
function mageActive() { return !!(hero.userData && hero.userData.heroId === 'mage'); }
function guanBladeActive() { return !!(hero.userData && hero.userData.heroId === 'guan'); }
let mageCombat = null;
let horrorEnemies = null;
let horrorFx = null;
let horrorBuild = null;

// 共用連鎖電弧：任何角色升級揀到都會自己定時放出，閃電喺敵人之間跳躍
function updateSharedChain(dt) {
  const W = owned.weapons;
  if (!W.chain || P.dead) return;
  wcd.chain -= dt;
  if (wcd.chain > 0) return;
  const lv = W.chain, evo = !!owned.evolved.chain;
  const cd = stats.cooldown;
  wcd.chain = Math.max(0.6, 2.6 - lv * 0.25) * cd;
  let from = { x: P.x, y: P.y + 1.5, z: P.z };
  const hit = new Set();
  const jumps = 2 + lv + (evo ? 5 : 0);
  for (let j = 0; j < jumps; j++) {
    const t = nearestEnemy(from.x, from.z, (j === 0 ? 24 : 10) * reachMul(), hit);
    if (!t) break;
    hit.add(t);
    lightning.add(from.x, from.y, from.z, t.x, t.y + 1, t.z);
    damageEnemy(t, (12 + lv * 5) * (evo ? 2 : 1));
    if (evo) particles.burst(t.x, t.y + 1, t.z, 4, 0xa0d8ff, 3);
    from = { x: t.x, y: t.y + 1, z: t.z };
  }
  if (hit.size) audio.sfx('zap');
}

function updateWeapons(dt) {
  if (!zjCombat) zjCombat = createZhangJiaoCombat({ scene, world, P, enemies, ENEMY_TYPES, damageEnemy, particles, audio, cam, camera, stats, owned, flashScreen, skipBasicMelee: () => huangBowActive() || mageActive() });
  zjCombat.update(dt);
  if (huangBowActive()) {
    if (!huangBow) huangBow = createHuangBow({ scene, world, P, enemies, ENEMY_TYPES, damageEnemy, particles, audio, stats, owned, hero });
    huangBow.update(dt);
  }
  if (mageActive() && !mageCombat) { mageCombat = createMageCombat({ scene, world, P, enemies, damageEnemy, stats, hero, owned }); mageCombat.ready.then(r => { window.__mageFxLoad = r; }); }
  if (mageCombat) mageCombat.update(dt);
  updateSkillHud();
  updateSharedChain(dt);
  return;
  const cd = stats.cooldown;
  const W = owned.weapons;
  if (W.lantern) {
    wcd.lantern -= dt;
    if (wcd.lantern <= 0) {
      const lv = W.lantern, evo = !!owned.evolved.lantern;
      wcd.lantern = Math.max(0.18, (1.1 - lv * 0.1)) * cd;
      const t = nearestEnemy(P.x, P.z, 34);
      if (t) {
        const shots = 1 + Math.floor((lv - 1) / 2) + (evo ? 3 : 0);
        const base = Math.atan2(t.x - P.x, t.z - P.z);
        for (let s = 0; s < shots; s++) {
          const a = base + (s - (shots - 1) / 2) * 0.16;
          projectiles.fire(P.x, P.y + 1.2, P.z, Math.sin(a), Math.cos(a), { speed: 22 * stats.projSpeed, dmg: (9 + lv * 3) * (evo ? 1.8 : 1), pierce: 1 + Math.floor(lv / 3) + (evo ? 3 : 0), life: 2 });
        }
        P.attackT = hero.userData.built === 'billboard2d' ? 0.62 : 0.25;
        heroAim = { x: t.x - P.x, z: t.z - P.z };
        audio.sfx('shoot');
      }
    }
  }
  if (W.chain) {
    wcd.chain -= dt;
    if (wcd.chain <= 0) {
      const lv = W.chain, evo = !!owned.evolved.chain;
      wcd.chain = Math.max(0.6, 2.6 - lv * 0.25) * cd;
      let from = { x: P.x, y: P.y + 1.5, z: P.z };
      const hit = new Set();
      const jumps = 2 + lv + (evo ? 5 : 0);
      for (let j = 0; j < jumps; j++) {
        const t = nearestEnemy(from.x, from.z, (j === 0 ? 24 : 10) * reachMul(), hit);
        if (!t) break;
        hit.add(t);
        lightning.add(from.x, from.y, from.z, t.x, t.y + 1, t.z);
        damageEnemy(t, (12 + lv * 5) * (evo ? 2 : 1));
        if (evo) particles.burst(t.x, t.y + 1, t.z, 4, 0xa0d8ff, 3);
        from = { x: t.x, y: t.y + 1, z: t.z };
      }
      if (hit.size) audio.sfx('zap');
    }
  }
  if (W.nova) {
    wcd.nova -= dt;
    if (wcd.nova <= 0) {
      const lv = W.nova, evo = !!owned.evolved.nova;
      wcd.nova = Math.max(1.2, 4 - lv * 0.35) * cd;
      spawnNova((6 + lv * 0.8) * stats.area * (evo ? 1.5 : 1), (14 + lv * 6) * (evo ? 2 : 1), evo ? 0xff6030 : 0xffc060);
      audio.sfx('nova');
    }
  }
  if (W.blade) {
    wcd.blade -= dt;
    if (wcd.blade <= 0) {
      const lv = W.blade, evo = !!owned.evolved.blade;
      wcd.blade = Math.max(0.5, 2.4 - lv * 0.25) * cd;
      const n = 1 + Math.floor(lv / 2) + (evo ? 2 : 0);
      for (let s = 0; s < n; s++) {
        const a = P.facing + (s - (n - 1) / 2) * 0.5 + (evo ? s * 1.0 : 0);
        projectiles.fire(P.x, P.y + 1.1, P.z, Math.sin(a), Math.cos(a), { speed: 16, dmg: (12 + lv * 4) * (evo ? 1.8 : 1), life: 3, kind: 'blade' });
      }
    }
  }
  orbiters.update(dt);
  allies.update(dt);
}

// ================= 聲音（程式生成） =================
const audio = (() => {
  let ctx = null, master, musicG, sfxG, started = false, musicTimer = null, step = 0;
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.gain.value = settings.music * 0.5; musicG.connect(master);
    sfxG = ctx.createGain(); sfxG.gain.value = settings.sfx; sfxG.connect(master);
  }
  function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, dest = null) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(); o.stop(ctx.currentTime + dur + 0.02);
  }
  function noise(dur, vol = 0.3, freq = 1200) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(sfxG); src.start();
  }
  let lastSfx = {};
  const SFX = {
    shoot() { tone(660, 0.12, 'triangle', 0.12, -300); },
    gem() { tone(1200 + Math.random() * 300, 0.08, 'sine', 0.08, 400); },
    hit() { tone(72, 0.11, 'sine', 0.34, -28); noise(0.06, 0.16, 280); },
    kill() { noise(0.12, 0.12, 900); },
    hurt() { tone(160, 0.25, 'sawtooth', 0.25, -80); },
    jump() { tone(300, 0.15, 'square', 0.08, 250); },
    land() { noise(0.1, 0.15, 400); },
    level() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.2), i * 80)); },
    chest() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.22), i * 90)); },
    shrine() { [300, 450, 600].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.2), i * 150)); },
    zap() { noise(0.18, 0.18, 4000); tone(1800, 0.1, 'sawtooth', 0.06, -1200); },
    nova() { tone(90, 0.4, 'sine', 0.3, -40); noise(0.3, 0.12, 600); },
    boss() { tone(60, 1.2, 'sawtooth', 0.35, -20); },
    click() { tone(800, 0.06, 'square', 0.08); },
  };
  // 背景音樂：五聲音階琶音 + 低音
  const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
  const bass = [110, 110, 87.3, 98];
  function musicStep() {
    if (!ctx) return;
    const s = step % 16;
    if (s % 4 === 0) tone(bass[Math.floor(step / 4) % 4], 0.6, 'triangle', 0.25, 0, musicG);
    if (s % 2 === 0 || Math.random() < 0.3) {
      const n = scale[(s * 3 + Math.floor(step / 16) * 2) % scale.length];
      tone(n * (s % 8 >= 4 ? 2 : 1), 0.35, 'sine', 0.12, 0, musicG);
    }
    if (s === 0 && Math.floor(step / 16) % 2 === 1) tone(scale[4] / 2, 1.2, 'sine', 0.08, 0, musicG);
    step++;
  }
  // 恐怖區域專用配樂（僅限恐怖地圖，現有島同香港地圖維持原有配樂）
  const HORROR_TRACKS = {
    whispers:  { id: 'whispers',  name: '異界低語', url: 'assets/horror/audio/horror-whispers.mp3' },
    catacombs: { id: 'catacombs', name: '地下墓穴', url: 'assets/horror/audio/horror-catacombs.mp3' },
    witch:     { id: 'witch',     name: '女巫巢穴', url: 'assets/horror/audio/horror-witch.mp3' },
  };
  const horrorEls = {};
  let activeHorrorId = settings.horrorTrack === 'catacombs' ? 'catacombs' : 'whispers';
  let fadingOutId = null;
  let horrorBossOverride = false;
  let horrorFadeT = 1;

  function horrorTargetVol() {
    return Math.max(0, Math.min(1, settings.music * 0.75));
  }
  function getHorrorEl(id) {
    if (!HORROR_TRACKS[id]) return null;
    if (!horrorEls[id]) {
      const el = new Audio(HORROR_TRACKS[id].url);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      horrorEls[id] = el;
    }
    return horrorEls[id];
  }
  function syncHorrorHud() {
    const btn = document.getElementById('horrorBgmBtn');
    if (!btn) return;
    if (!HORROR) { btn.style.display = 'none'; return; }
    btn.style.display = 'block';
    const cur = HORROR_TRACKS[activeHorrorId] || HORROR_TRACKS.whispers;
    btn.textContent = horrorBossOverride ? ('首領樂：' + cur.name) : ('音樂：' + cur.name + ' ⇄');
    btn.classList.toggle('boss', horrorBossOverride);
    btn.title = horrorBossOverride ? '蛇女小青登場中，撳掣可預先切換一般配樂' : '撳掣切換恐怖關配樂（異界低語／地下墓穴）';
  }
  function switchHorrorTrack(nextId, immediate = false) {
    if (!HORROR || !HORROR_TRACKS[nextId]) return;
    const prevId = activeHorrorId;
    activeHorrorId = nextId;
    const nextEl = getHorrorEl(nextId);
    const vol = horrorTargetVol();
    if (prevId !== nextId && horrorEls[prevId] && !immediate) {
      fadingOutId = prevId;
      horrorFadeT = 0;
      if (nextEl) {
        nextEl.volume = 0;
        if (started) nextEl.play().catch(() => {});
      }
    } else {
      for (const k in horrorEls) {
        if (k !== nextId) { horrorEls[k].pause(); horrorEls[k].volume = 0; }
      }
      fadingOutId = null;
      horrorFadeT = 1;
      if (nextEl) {
        nextEl.volume = vol;
        if (started) nextEl.play().catch(() => {});
      }
    }
    syncHorrorHud();
  }
  function updateHorrorBgm(dt, snakeAlive) {
    if (!HORROR) return;
    const wantBoss = !!snakeAlive;
    const normalId = settings.horrorTrack === 'catacombs' ? 'catacombs' : 'whispers';
    const desiredId = wantBoss ? 'witch' : normalId;
    if (wantBoss !== horrorBossOverride || desiredId !== activeHorrorId) {
      horrorBossOverride = wantBoss;
      switchHorrorTrack(desiredId, dt <= 0);
    }
    const vol = horrorTargetVol();
    if (horrorFadeT < 1 && dt > 0) {
      horrorFadeT = Math.min(1, horrorFadeT + dt * 1.4);
      const curEl = horrorEls[activeHorrorId];
      if (curEl) curEl.volume = vol * horrorFadeT;
      if (fadingOutId && horrorEls[fadingOutId]) {
        horrorEls[fadingOutId].volume = vol * (1 - horrorFadeT);
        if (horrorFadeT >= 1) {
          horrorEls[fadingOutId].pause();
          horrorEls[fadingOutId].volume = 0;
          fadingOutId = null;
        }
      }
    } else {
      const curEl = horrorEls[activeHorrorId];
      if (curEl) curEl.volume = vol;
    }
  }
  function setHorrorTrack(id) {
    const clean = id === 'catacombs' ? 'catacombs' : 'whispers';
    settings.horrorTrack = clean;
    applySettings();
    if (HORROR) {
      if (!horrorBossOverride) switchHorrorTrack(clean, false);
      else syncHorrorHud();
    }
    return getHorrorBgm();
  }
  function getHorrorBgm() {
    if (!HORROR) return null;
    const cur = HORROR_TRACKS[activeHorrorId] || HORROR_TRACKS.whispers;
    const sel = HORROR_TRACKS[settings.horrorTrack === 'catacombs' ? 'catacombs' : 'whispers'];
    const el = horrorEls[activeHorrorId];
    return {
      track: cur.id,
      name: cur.name,
      url: cur.url,
      selectedTrack: sel.id,
      selectedName: sel.name,
      bossOverride: horrorBossOverride,
      volume: horrorTargetVol(),
      playing: !!(el && !el.paused),
    };
  }

  return {
    start() {
      init();
      if (ctx.state === 'suspended') ctx.resume();
      if (!started) {
        started = true;
        if (HORROR) {
          const desired = horrorBossOverride ? 'witch' : (settings.horrorTrack === 'catacombs' ? 'catacombs' : 'whispers');
          switchHorrorTrack(desired, true);
        } else {
          musicTimer = setInterval(musicStep, 190);
        }
      } else if (HORROR) {
        const curEl = getHorrorEl(activeHorrorId);
        if (curEl && curEl.paused) curEl.play().catch(() => {});
      }
    },
    sfx(name) { if (!ctx) return; const now = performance.now(); if (lastSfx[name] && now - lastSfx[name] < 45) return; lastSfx[name] = now; SFX[name] && SFX[name](); },
    apply() {
      if (ctx) {
        musicG.gain.value = settings.music * 0.5;
        sfxG.gain.value = settings.sfx;
      }
      if (HORROR) {
        const desired = horrorBossOverride ? 'witch' : (settings.horrorTrack === 'catacombs' ? 'catacombs' : 'whispers');
        if (desired !== activeHorrorId) switchHorrorTrack(desired, false);
        else {
          const curEl = horrorEls[activeHorrorId];
          if (curEl) curEl.volume = horrorTargetVol();
          syncHorrorHud();
        }
      }
    },
    updateHorrorBgm,
    setHorrorTrack,
    getHorrorBgm,
    syncHorrorHud,
    get ctx() { return ctx; }
  };
})();

// ================= 介面 =================
ui.insertAdjacentHTML('beforeend', `
<div class="hud">
  <div class="bar"><div id="hpFill"></div><span id="hpTxt"></span></div>
  <div class="bar xpbar"><div id="xpFill"></div><span id="xpTxt"></span></div>
  <div class="stats"><span id="killTxt">擊殺 0</span><span id="lvTxt">等級 1</span><span id="fpsTxt"></span></div>
</div>
<div class="timer" id="timerTxt">00:00</div>
<button id="horrorBgmBtn" class="horror-bgm-btn" type="button" style="display:none"></button>
<canvas id="minimap" width="150" height="150"></canvas>
<div class="weapons" id="weaponList"></div>
<div class="zjskills" id="zjSkills">
  <div class="zjskill" id="fanSkill" style="display:none"><span>扇形黃符</span><div class="zjbar"><div id="fanFill"></div></div><b id="fanTxt"></b></div>
  <div class="zjskill" id="stormSkill" style="display:none"><span>大雷暴</span><div class="zjbar"><div id="stormFill"></div></div><b id="stormTxt"></b></div>
</div>

<div class="announce" id="announce"></div>
<div class="prompt" id="prompt"></div>
<div class="bossbar" id="bossbar"><div style="text-align:center;font-weight:bold;text-shadow:0 2px 2px #000" id="bossName"></div><div class="bar"><div id="bossFill" style="background:#a030d0"></div></div></div>
<div id="flash"></div>
<div id="hitflash"></div>
<div id="overlayRoot"></div>
`);
const $ = id => document.getElementById(id);
if (HORROR && $('horrorBgmBtn')) {
  audio.syncHorrorHud();
  $('horrorBgmBtn').onclick = () => {
    audio.start();
    const next = settings.horrorTrack === 'catacombs' ? 'whispers' : 'catacombs';
    const info = audio.setHorrorTrack(next);
    if (info && info.bossOverride) {
      announce('一般配樂已轉：' + info.selectedName);
    } else if (info) {
      announce('背景音樂：' + info.name);
    }
  };
}
let announceT = 0;
function announce(txt) { const a = $('announce'); a.textContent = txt; a.classList.add('show'); announceT = 3; }
function flashScreen() { const f = $('flash'); f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 120); }

let state = 'title';
let gameTime = 0, kills = 0;
const overlay = $('overlayRoot');
function closeOverlay() { overlay.innerHTML = ''; }

function showTitle() {
  state = 'title';
  const hid = 'zhangjiao';
  const pg = hid === 'guan' ? 'picked' : '';
  const ph = hid === 'huang' ? 'picked' : '';
  overlay.innerHTML = "<div class='overlay'><h1>貓耳三國</h1><div class='hint'>喺立體荒島上以貓耳三國英雌對抗湧至嘅魏軍像素兵同妖魔。<br>行、跳、執經驗、升級揀強化，撐住十分鐘並擊敗最終首領。</div>"
    + "<div class='hint' style='margin:10px 0'>揀角色</div>"
    + "<div class='cards' id='heroPick'>"
    + "<button class='btn hero-card picked' data-h='zhangjiao' type='button'>張角<br><span class='hint'>桃木劍・黃符・雷法</span></button>"
    + "</div>"
    + "<div class='hint' style='margin:10px 0'>揀地圖</div>"
    + "<div class='cards' id='mapPick'>"
    + [['island', '現有島', '不規則立體荒島'], ['hongkong', '香港', '山坡、山谷、海旁'], ['horror', '恐怖區域', '鬼門、祭壇、鬼船']].map(([m, n, d]) => "<button class='btn hero-card " + (m === MAP_ID ? 'picked' : '') + "' data-m='" + m + "' type='button'>" + n + "<br><span class='hint'>" + d + "</span></button>").join('')
    + "</div>"
    + "<button class='btn' id='startBtn'>開始</button><button class='btn' id='setBtn0'>設定</button>"
    + "<div class='hint'>鍵盤：ＷＡＳＤ 移動｜滑鼠 轉鏡頭｜Ｓｈｉｆｔ 跑｜空白鍵 跳｜Ｅｓｃ 暫停<br>手機：左半邊拖動係搖桿，右半邊拖動轉鏡頭，右下有跳同跑掣｜手掣都支援</div></div>";
  overlay.querySelectorAll('#heroPick [data-h]').forEach(btn => btn.onclick = async () => {
    settings.hero = btn.getAttribute('data-h');
    applySettings();
    overlay.querySelectorAll('#heroPick [data-h]').forEach(b => b.classList.toggle('picked', b === btn));
    await loadHeroInto(hero, settings.hero);
    announce(HEROES[settings.hero].name + ' 就緒');
  });
  overlay.querySelectorAll('#mapPick [data-m]').forEach(btn => btn.onclick = () => {
    const m = btn.getAttribute('data-m');
    if (m === MAP_ID) return;
    const u = new URL(location.href); if (m === 'island') u.searchParams.delete('map'); else u.searchParams.set('map', m);
    location.href = u.toString();
  });
  $('startBtn').onclick = () => { audio.start(); startGame(); };
  $('setBtn0').onclick = () => showSettings(showTitle);
}
function startGame() { if (window.__frontApply) window.__frontApply(); closeOverlay(); state = 'play'; announce((HEROES[settings.hero] || HEROES.guan).name + '・生存開始'); }
const frontApi = { startGame, showTitle, closeOverlay, setState(v) { state = v; }, audioStart() { audio.start(); } };

function togglePause() {
  if (state === 'play') { state = 'pause'; showPause(); }
  else if (state === 'pause') { closeOverlay(); state = 'play'; }
}
function showPause() {
  overlay.innerHTML = `<div class="overlay"><h2>暫停</h2><div class="cards" id="ownedCards"></div><button class="btn" id="resumeBtn">繼續</button><button class="btn" id="setBtn">設定</button><button class="btn" id="restartBtn">重新開始</button></div>`;
  $('ownedCards').innerHTML = ownedListHTML();
  $('resumeBtn').onclick = () => togglePause();
  $('setBtn').onclick = () => showSettings(showPause);
  $('restartBtn').onclick = restart;
}
function hudIcon(src, label, lv) {
  const num = (lv === undefined || lv === null) ? '' : ` <b>${lv}</b>`;
  return `<img class="hudicon" src="${src}" alt="${label}" title="${label}">${num}`;
}
function ownedListHTML() {
  let h = '';
  for (const k in owned.weapons) {
    let nm = owned.evolved[k] ? EVOLVED[k].name : WEAPONS[k].name;
    if (k === 'lantern' && huangBowActive()) nm = owned.evolved[k] ? '連珠箭雨' : '射箭';
    if (k === 'lantern' && guanBladeActive()) nm = '關刀';
    if (k === 'lantern' && mageActive()) nm = '幽火彈';
    if (k === 'orbit') nm = owned.evolved[k] ? '黃符法輪' : '綠色火焰';
    if (k === 'lantern' && mageActive()) continue; // 下面魔法列表已顯示幽火彈
    let src = 'assets/icons/' + (owned.evolved[k] ? 'evo_' + k : k) + '.png';
    if (k === 'orbit') src = 'assets/hud-icons/greenflame.png';
    if (k === 'lantern' && huangBowActive()) src = 'assets/hud-icons/bow.png';
    if (k === 'lantern' && guanBladeActive()) src = 'assets/hud-icons/guandao.png';
    if (k === 'lantern' && mageActive()) src = 'assets/hud-icons/ghostbolt.png';
    h += `<div class="slot ${owned.evolved[k] ? 'evo' : ''}">${hudIcon(src, nm, owned.weapons[k])}</div>`;
  }
  for (const k in owned.passives) h += `<div class="slot">${hudIcon('assets/icons/' + k + '.png', PASSIVES[k].name, owned.passives[k])}</div>`;
  return h;
}
function showSettings(back) {
  const sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  overlay.innerHTML = `<div class="overlay"><div class="menu"><h2>設定</h2>
  <label>畫質 ${sel('sQuality', [['low', '低'], ['medium', '中'], ['high', '高']], settings.quality)}</label>
  <label>陰影 ${sel('sShadow', [['true', '開'], ['false', '關']], settings.shadows)}</label>
  <label>粒子 ${sel('sPart', [['0', '關'], ['0.5', '少'], ['1', '正常']], settings.particles)}</label>
  <label>鏡頭靈敏度 <input type="range" id="sSens" min="0.3" max="2.5" step="0.1" value="${settings.sensitivity}"></label>
  <label>敵人數量 ${sel('sEnemy', [['0.5', '少'], ['1', '正常'], ['1.5', '多']], settings.enemyMul)}</label>
  ${HORROR ? `<label>恐怖關音樂 ${sel('sHorrorTrack', [['whispers', '異界低語'], ['catacombs', '地下墓穴']], settings.horrorTrack)}</label>` : ''}
  <label>音樂 <input type="range" id="sMusic" min="0" max="1" step="0.05" value="${settings.music}"></label>
  <label>音效 <input type="range" id="sSfx" min="0" max="1" step="0.05" value="${settings.sfx}"></label>
  <div style="text-align:center;margin-top:14px"><button class="btn" id="backBtn">返回</button></div></div></div>`;
  const upd = () => {
    settings.quality = $('sQuality').value; settings.shadows = $('sShadow').value === 'true'; settings.particles = parseFloat($('sPart').value);
    settings.sensitivity = parseFloat($('sSens').value); settings.enemyMul = parseFloat($('sEnemy').value);
    if ($('sHorrorTrack')) settings.horrorTrack = $('sHorrorTrack').value;
    settings.music = parseFloat($('sMusic').value); settings.sfx = parseFloat($('sSfx').value);
    applySettings(); audio.apply();
  };
  overlay.querySelectorAll('select,input').forEach(el => { el.onchange = upd; if (el.type === 'range') el.oninput = upd; });
  $('backBtn').onclick = () => back();
}
function restart() { location.reload(); }

function gameOver(win) {
  state = win ? 'victory' : 'gameover';
  const mm = String(Math.floor(gameTime / 60)).padStart(2, '0'), ss = String(Math.floor(gameTime % 60)).padStart(2, '0');
  overlay.innerHTML = `<div class="overlay"><h1>${win ? '勝利' : '失敗'}</h1><div class="hint">生存時間 ${mm}:${ss}｜擊殺 ${kills}｜等級 ${P.level}</div><div class="cards">${ownedListHTML()}</div><button class="btn" id="restartBtn2">重新開始</button><div class="hint">撳 Ｒ 都可以重新開始</div></div>`;
  $('restartBtn2').onclick = restart;
}

// ---------- 升級選擇 ----------
let currentChoices = [];
function skillAllowed(k) {
  // 已擁有（包括裝備欄裝咗嘅綠色火焰／符）一律可以升級；未擁有就跟角色原本規則，
  // 但綠色火焰（orbit）同扇形符陣（nova）四個角色都有得揀。
  if ((owned.weapons[k] || 0) > 0) return true;
  if (k === 'chain' || k === 'orbit' || k === 'nova') return true;
  if (mageActive()) return k === 'lantern'; // 魔法師：幽火彈
  if (huangBowActive() || guanBladeActive()) return k === 'lantern';
  return true;
}
function skillLabel(k) {
  if (k === 'lantern' && huangBowActive()) return { name: '射箭', desc: '每次射箭多一支，射得更快，每升一級加強' };
  if (k === 'lantern' && guanBladeActive()) return { name: '關刀', desc: WEAPONS[k].desc };
  if (k === 'lantern' && mageActive()) return { name: '幽火彈', desc: '每次多射一發幽火彈，多發時扇形擴散射出' };
  if (k === 'orbit') return { name: '綠色火焰', desc: '繞身保護嘅綠色火焰多一團，保護半徑更大；同時多一張飛行黃符，扇形擴散射出' };
  if (k === 'nova') return { name: WEAPONS[k].name, desc: '向前扇形擲出更多黃符，範圍更大' };
  return { name: WEAPONS[k].name, desc: WEAPONS[k].desc };
}
function buildChoicePool() {
  const pool = [];
  const wcount = Object.keys(owned.weapons).length;
  for (const k in WEAPONS) {
    const lv = owned.weapons[k] || 0;
    if (lv >= WEAPONS[k].max) continue;
    if (lv === 0 && wcount >= 6) continue;
    if (!skillAllowed(k)) continue;
    const lab = skillLabel(k);
    pool.push({ kind: 'weapon', key: k, name: lab.name, desc: lab.desc, lv, isNew: lv === 0 });
  }
  for (const k in PASSIVES) {
    const lv = owned.passives[k] || 0;
    if (lv >= PASSIVES[k].max) continue;
    pool.push({ kind: 'passive', key: k, name: PASSIVES[k].name, desc: PASSIVES[k].desc, lv, isNew: lv === 0 });
  }
  // 進化選項：已擁有嘅武器先可以進化
  for (const k in owned.weapons) if (owned.weapons[k] > 0 && !(mageActive() && k === 'lantern') && !owned.evolved[k] && owned.weapons[k] >= 6 && (owned.passives[EVOLVED[k].need] || 0) >= 1) pool.push({ kind: 'evolve', key: k, name: (huangBowActive() && k === 'lantern') ? '連珠箭雨' : EVOLVED[k].name, desc: `${(huangBowActive() && k === 'lantern') ? '射箭' : WEAPONS[k].name} 進化！`, lv: 6 });
  return pool;
}
function buildChoices(n = 3) {
  const pool = buildChoicePool();
  const out = [];
  while (out.length < n && pool.length) {
    const i = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  if (!out.length) out.push({ kind: 'heal', name: '燈油', desc: '回復 40 生命', lv: 0 });
  return out;
}
function applyChoice(c) {
  if (c.kind === 'weapon') owned.weapons[c.key] = (owned.weapons[c.key] || 0) + 1;
  else if (c.kind === 'passive') { owned.passives[c.key] = (owned.passives[c.key] || 0) + 1; if (c.key === 'vitality') P.hp = Math.min(stats.maxHp + 20, P.hp + 20); recomputeStats(); }
  else if (c.kind === 'evolve') { owned.evolved[c.key] = true; announce(`武器進化：${EVOLVED[c.key].name}`); }
  else if (c.kind === 'heal') P.hp = Math.min(P.maxHp, P.hp + 40);
  upgradeLog.push(c.name);
}
const upgradeLog = [];
function showLevelUp() {
  state = 'levelup';
  currentChoices = buildChoices(3 + (stats.luck >= 0.3 && Math.random() < 0.5 ? 1 : 0));
  audio.sfx('level');
  overlay.innerHTML = `<div class="overlay"><h2>升級！等級 ${P.level}</h2><div class="cards">${currentChoices.map((c, i) => `<div class="card ${c.isNew ? 'new' : ''} ${c.kind === 'evolve' ? 'evolve' : ''}" data-i="${i}"><div class="ic"><img class="pixicon" src="${c.key === 'orbit' ? 'assets/hud-icons/greenflame.png' : (c.key === 'lantern' && mageActive() ? 'assets/hud-icons/ghostbolt.png' : (c.key === 'lantern' && huangBowActive() ? 'assets/hud-icons/bow.png' : (c.key === 'lantern' && guanBladeActive() ? 'assets/hud-icons/guandao.png' : 'assets/icons/' + (c.kind === 'evolve' ? 'evo_' : '') + (c.key || 'heal') + '.png')))}" alt="" draggable="false"></div><div class="nm">${c.name}</div><div class="ds">${c.desc}</div><div class="lv">${c.kind === 'evolve' ? '進化' : c.isNew ? '新！' : '等級 ' + (c.lv + 1)}</div><div class="lv">[${i + 1}]</div></div>`).join('')}</div></div>`;
  overlay.querySelectorAll('.card').forEach(el => el.onclick = () => chooseUpgrade(+el.dataset.i));
}
function chooseUpgrade(i) {
  if (state !== 'levelup' || !currentChoices[i]) return;
  applyChoice(currentChoices[i]);
  audio.sfx('click');
  pendingLevels--;
  closeOverlay();
  if (pendingLevels > 0) showLevelUp(); else state = 'play';
}

// ---------- 寶箱 ----------
const RARITY = [
  { name: '普通', color: '#dddddd', ups: 1, w: 60 },
  { name: '稀有', color: '#60b0ff', ups: 2, w: 28 },
  { name: '史詩', color: '#c070ff', ups: 3, w: 10 },
  { name: '傳說', color: '#ffc030', ups: 5, w: 2 },
];
function rollRarity(boost = 0) {
  const luck = stats.luck + boost;
  const ws = RARITY.map((r, i) => r.w * (i === 0 ? 1 : 1 + luck * i * 1.5));
  let t = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ws.length; i++) { t -= ws[i]; if (t <= 0) return i; }
  return 0;
}
function openChest(force) {
  let ri = force === 'rare' ? Math.max(1, rollRarity()) : rollRarity();
  const R = RARITY[ri];
  const ups = [];
  for (let k = 0; k < R.ups; k++) { const c = buildChoices(1)[0]; applyChoice(c); ups.push(c.name); }
  chestLog.push({ rarity: R.name, ups });
  audio.sfx('chest');
  state = 'chest';
  particles.burst(P.x, P.y + 1, P.z, 40, new THREE.Color(R.color).getHex(), 6);
  overlay.innerHTML = `<div class="overlay"><h2>打開寶箱</h2><div class="rarity" style="color:${R.color}">${R.name}</div><div class="cards">${ups.map(u => `<div class="card"><div class="nm">${u}</div></div>`).join('')}</div><button class="btn" id="chestOk">收下</button></div>`;
  $('chestOk').onclick = () => { closeOverlay(); state = 'play'; if (pendingLevels > 0) showLevelUp(); };
}
const chestLog = [];

// ---------- 神壇 ----------
function useShrine(s) {
  s.used = true;
  shrineLog.push(s.name);
  audio.sfx('shrine');
  state = 'shrine';
  overlay.innerHTML = `<div class="overlay"><h2>${s.name}</h2><div class="hint">神壇提出交換：接受風險，換取回報。</div><div class="cards">
  <div class="card" data-c="0"><div class="nm">血之契約</div><div class="ds">失去 30% 現有生命，換取一次寶箱獎勵同 30 秒傷害 +50%</div></div>
  <div class="card" data-c="1"><div class="nm">貪婪試煉</div><div class="ds">召喚一隻精英，擊敗後掉寶箱；立即獲得 2 次升級</div></div>
  <div class="card" data-c="2"><div class="nm">靜心祈願</div><div class="ds">冇風險：回復全部生命，但冇額外回報</div></div>
  <div class="card" data-c="3"><div class="nm">離開</div><div class="ds">唔用神壇</div></div></div></div>`;
  overlay.querySelectorAll('.card').forEach(el => el.onclick = () => shrineChoice(+el.dataset.c, s));
}
function shrineChoice(c, s) {
  closeOverlay(); state = 'play';
  if (c === 0) { P.hp = Math.max(1, P.hp * 0.7); bloodPactT = 30; openChest('rare'); shrineLog.push('血之契約'); }
  else if (c === 1) { const p = outsideViewSpawn() || { x: P.x + 20, z: P.z }; spawnEnemy('elite', p.x, p.z, { hpMul: 1.5 }); pendingLevels += 2; announce('貪婪試煉：精英出現！'); shrineLog.push('貪婪試煉'); if (pendingLevels > 0) showLevelUp(); }
  else if (c === 2) { P.hp = P.maxHp; shrineLog.push('靜心祈願'); }
  else { s.used = false; }
}
const shrineLog = [];
let bloodPactT = 0;

// ---------- 互動 ----------
function checkInteract(dt) {
  let prompt = '';
  for (const c of world.chests) {
    if (c.opened) continue;
    if (!HORROR && Math.hypot(c.x - P.x, c.z - P.z) < 2.0 && Math.abs(c.y - P.y) < 2.5) {
      c.opened = true; c.lid.rotation.x = -1.2; c.lid.position.z = -0.3;
      openChest(); return;
    }
  }
  for (const s of world.shrines) {
    const d = Math.hypot(s.x - P.x, s.z - P.z);
    if (!s.used && d < 7) prompt = s.name + '（行近就會觸發）';
    if (!s.used && d < 3.2 && Math.abs(s.y - P.y) < 3) { useShrine(s); return; }
  }
  const pr = $('prompt'); pr.textContent = prompt; pr.style.display = prompt ? 'block' : 'none';
}

// ---------- 小地圖 ----------
const mm = $('minimap'), mctx = mm.getContext('2d');
const mmBase = document.createElement('canvas'); mmBase.width = N; mmBase.height = N;
{
  const c = mmBase.getContext('2d');
  const img = c.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = world.h[j * N + i];
    const k = (j * N + i) * 4;
    let col;
    if (h < 0) col = [30, 80, 140];
    else { const s = world.surf[j * N + i]; const b = 0.65 + h / 22; col = s === 1 ? [170, 125, 75] : s === 2 ? [160, 160, 165] : s === 3 ? [215, 195, 135] : s === 4 ? [140, 135, 125] : s === 5 ? [110, 70, 140] : [90, 160, 60]; col = col.map(v => Math.min(255, v * b)); }
    img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}
function drawMinimap() {
  const S = mm.width;
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, S, S);
  mctx.drawImage(mmBase, 0, 0, S, S);
  const toM = (x, z) => [(x + HALF) / (HALF * 2) * S, (z + HALF) / (HALF * 2) * S];
  const dot = (x, z, col, r) => { const [a, b] = toM(x, z); mctx.fillStyle = col; mctx.fillRect(a - r, b - r, r * 2, r * 2); };
  for (const b of world.bridges) dot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, '#c89050', 2);
  for (const c of world.chests) if (!c.opened) dot(c.x, c.z, '#ffd040', 2.5);
  for (const s of world.shrines) if (!s.used) dot(s.x, s.z, '#60f0ff', 2.5);
  for (const p of world.portals) dot(p.x, p.z, '#d060ff', 3);
  for (const e of enemies) if (e.alive && ENEMY_TYPES[e.type].boss) dot(e.x, e.z, '#ff3030', 3.5);
  const [hx, hz] = toM(P.x, P.z);
  mctx.save(); mctx.translate(hx, hz); mctx.rotate(-P.facing + Math.PI);
  mctx.fillStyle = '#ffffff'; mctx.beginPath(); mctx.moveTo(0, -5); mctx.lineTo(4, 4); mctx.lineTo(-4, 4); mctx.fill();
  mctx.restore();
}

// ---------- 日夜 ----------
const dayCol = { top: new THREE.Color(0x3f86d8), bot: new THREE.Color(0xcfe8f8), sun: new THREE.Color(0xfff0d0) };
if (MAP_ID === 'hongkong') applyHongKongDaylight(scene, sun, hemi, skyMat, dayCol);
const duskCol = { top: new THREE.Color(0x3a3a78), bot: new THREE.Color(0xf0a070) };
const nightCol = { top: new THREE.Color(0x05081a), bot: new THREE.Color(0x1a2448) };
function updateDayNight() {
  const t = Math.min(1, gameTime / WIN_TIME); // 0 日 -> 1 夜
  const top = new THREE.Color(), bot = new THREE.Color();
  if (t < 0.55) { const k = t / 0.55; top.copy(dayCol.top).lerp(duskCol.top, k); bot.copy(dayCol.bot).lerp(duskCol.bot, k * 0.6); }
  else { const k = (t - 0.55) / 0.45; top.copy(duskCol.top).lerp(nightCol.top, k); bot.copy(duskCol.bot).lerp(nightCol.bot, k); }
  skyMat.uniforms.top.value.copy(top); skyMat.uniforms.bot.value.copy(bot);
  scene.fog.color.copy(bot);
  const ang = Math.PI * (0.15 + t * 0.7);
  sun.position.set(P.x + Math.cos(ang) * 90, 40 + Math.sin(ang) * 110, P.z + 50);
  sun.target.position.set(P.x, P.y, P.z);
  sun.intensity = 2.2 - t * 1.5;
  hemi.intensity = 1.5 - t * 0.8;
  sun.color.copy(dayCol.sun).lerp(new THREE.Color(0xa0b0ff), Math.max(0, t - 0.5) * 2);
  return t;
}

// ================= 主循環 =================
let last = performance.now();
let fps = 60, fpsAcc = 0, fpsN = 0, fpsTimer = 0;
const fpsSamples = [];
let hudTimer = 0, timeScale = parseFloat(params.get('speed') || '1');
let frameCount = 0, maxFrameMs = 0, longFrames = 0;

function updateSkillHud() {
  if (!zjCombat || !$('fanFill')) return;
  const fanOn = (owned.weapons.nova || 0) > 0;
  const stormOn = (owned.weapons.summon || 0) > 0;
  if ($('fanSkill')) $('fanSkill').style.display = fanOn ? '' : 'none';
  if ($('stormSkill')) $('stormSkill').style.display = stormOn ? '' : 'none';
  if (!fanOn && !stormOn) return;
  const h = zjCombat.hud();
  const fk = 1 - h.fanLeft / h.fanMax, sk = 1 - h.stormLeft / h.stormMax;
  $('fanFill').style.width = (Math.max(0, Math.min(1, fk)) * 100) + '%';
  $('stormFill').style.width = (Math.max(0, Math.min(1, sk)) * 100) + '%';
  $('fanTxt').textContent = h.fanLeft <= 0.05 ? '就緒' : h.fanLeft.toFixed(1) + '秒';
  $('stormTxt').textContent = h.stormLeft <= 0.05 ? '就緒' : h.stormLeft.toFixed(1) + '秒';
}
function updateHUD(dt) {
  const _hc = updateHUD._c || (updateHUD._c = {});
  const _hpW = (P.hp / P.maxHp * 100).toFixed(1) + '%';
  if (_hc.hpW !== _hpW) { _hc.hpW = _hpW; $('hpFill').style.width = _hpW; }
  const _hpT = `${Math.ceil(P.hp)} / ${P.maxHp}`;
  if (_hc.hpT !== _hpT) { _hc.hpT = _hpT; $('hpTxt').textContent = _hpT; }
  const _xpW = (P.xp / P.xpNext * 100).toFixed(1) + '%';
  if (_hc.xpW !== _xpW) { _hc.xpW = _xpW; $('xpFill').style.width = _xpW; }
  const _xpT = `經驗 ${Math.floor(P.xp)} / ${P.xpNext}`;
  if (_hc.xpT !== _xpT) { _hc.xpT = _xpT; $('xpTxt').textContent = _xpT; }
  if (_hc.kills !== kills) { _hc.kills = kills; $('killTxt').textContent = `擊殺 ${kills}`; }
  if (_hc.lv !== P.level) { _hc.lv = P.level; $('lvTxt').textContent = `等級 ${P.level}`; }
  const _fpsI = fps.toFixed(0);
  if (_hc.fpsI !== _fpsI) { _hc.fpsI = _fpsI; $('fpsTxt').textContent = `${_fpsI} 格/秒`; }
  const _gtSec = Math.floor(gameTime);
  if (_hc.gtSec !== _gtSec) {
    _hc.gtSec = _gtSec;
    const mm_ = String(Math.floor(_gtSec / 60)).padStart(2, '0'), ss = String(_gtSec % 60).padStart(2, '0');
    $('timerTxt').textContent = `${mm_}:${ss}`;
  }
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.5;
    $('weaponList').innerHTML = ownedListHTML() + (mageActive() ? [['幽火彈','assets/hud-icons/ghostbolt.png'],['陰風漩渦','assets/hud-icons/vortex.png'],['寒霜咒','assets/hud-icons/frost.png'],['魂燈','assets/hud-icons/soullamp.png'],['咒印爆','assets/hud-icons/sigil.png']].map(([n,src]) => src ? `<div class="slot">${hudIcon(src, n)}</div>` : `<div class="slot">${n}</div>`).join('') : '');
    drawMinimap();
  }
  const boss = enemies.find(e => e.alive && (e.type === 'boss' || e.type === 'miniboss' || e.type === 'snakeboss'));
  const bb = $('bossbar');
  if (boss) { bb.style.display = 'block'; $('bossName').textContent = ENEMY_TYPES[boss.type].name; $('bossFill').style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%'; } else bb.style.display = 'none';
  if (announceT > 0) { announceT -= dt; if (announceT <= 0) $('announce').classList.remove('show'); }
}

function updatePropsAnim(t) {
  for (const a of props.animated) {
    if (a.kind === 'flame') { const s = 1 + Math.sin(t * 12 + a.phase) * 0.15; a.mesh.scale.set(s, 1 + Math.sin(t * 9 + a.phase) * 0.25, s); }
    else if (a.kind === 'crystal') { a.mesh.rotation.y = t * 1.2; a.mesh.position.y += Math.sin(t * 2 + a.phase) * 0.003; }
    else if (a.kind === 'portal') { a.mesh.rotation.z = t * 0.8; a.mesh.material.opacity = 0.7 + Math.sin(t * 3) * 0.15; }
    else if (a.kind === 'portal2') { a.mesh.rotation.z = -t * 1.4; }
  }
  clouds.position.x = Math.sin(t * 0.01) * 30;
  water.position.y = -2.2 + Math.sin(t * 0.8) * 0.08;
}

const _frontRootEl = document.getElementById('frontRoot');
// ---- attack range circle under the player ----
const attackRangeCircle = (() => {
  const g = new THREE.Group();
  g.name = 'attack-range-circle';
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64),
    new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.085, depthWrite: false, side: THREE.DoubleSide })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.965, 1.0, 72),
    new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })
  );
  for (const m of [fill, ring]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); }
  g.visible = false;
  scene.add(g);
  return g;
})();
function primaryAttackRange() {
  const id = hero.userData && hero.userData.heroId;
  const area = reachMul();
  // huangbow.js: nearest(RANGE * reach), RANGE = 15（開局由 30 減半）
  if (id === 'huang') return 15 * area;
  // magecombat.js: ghostbolt nearest 15 * reach（開局由 30 減半）
  if (id === 'mage') return 15 * area;
  // zjcombat.js basicAttack (zhangjiao and guan)
  const lv = Math.max(1, owned.weapons.lantern || 0);
  const strong = Math.max(0, lv - 1) + (owned.weapons.blade || 0);
  return (3.3 + Math.min(1.6, strong * 0.35)) * area * (owned.evolved.lantern ? 1.25 : 1);
}
function updateAttackRangeCircle() {
  const show = state === 'play' && !P.dead && hero && hero.visible !== false;
  attackRangeCircle.visible = !!show;
  if (!show) return;
  const r = primaryAttackRange();
  attackRangeCircle.scale.set(r, 1, r);
  let gy = world.groundAt(P.x, P.z, P.y + 0.5, 3);
  if (!(gy >= 0)) gy = P.y;
  // keep it on the ground under the feet even while jumping
  if (P.grounded) gy = Math.min(gy, P.y);
  attackRangeCircle.position.set(P.x, gy + 0.08, P.z);
  attackRangeCircle.userData.radius = r;
}

function frame(now) {
  requestAnimationFrame(frame);
  // 封面同揀角色畫面係全不透明遮蓋層，期間暫停背景隱藏三維場景繪製，節省效能
  if (state !== 'play' && _frontRootEl && _frontRootEl.style.display !== 'none' && _frontRootEl.firstElementChild) {
    last = performance.now();
    return;
  }
  // rAF 時間戳係嗰格開始時間，可能早過模組初始化時記低嘅 last，第一格會得出負 dt，
  // 令 gameTime 變負（計時顯示 -1:-1）同埋 hudTimer 變大（小地圖頭幾秒全黑）。
  // 用而家時間計，並限制喺 0 至 0.05 秒。
  const nowMs = performance.now();
  let dt = Math.max(0, Math.min(0.05, (nowMs - last) / 1000)); last = nowMs;
  const frameMs = dt * 1000;
  fpsAcc += dt; fpsN++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; fpsTimer = 0; if (state === 'play') fpsSamples.push(fps); }
  frameCount++;
  pollGamepad();
  const t = now / 1000;
  if (state === 'play') {
    const sdt = dt * timeScale;
    // 加速測試時分步
    const steps = Math.max(1, Math.ceil(sdt / 0.05));
    for (let s = 0; s < steps; s++) {
      const h = sdt / steps;
      gameTime += h;
      if (bloodPactT > 0) { bloodPactT -= h; }
      stats.damage = (1 + 0.12 * (owned.passives.might || 0)) * (bloodPactT > 0 ? 1.5 : 1);
      P.invuln -= h;
      P.hp = Math.min(P.maxHp, P.hp + stats.regen * h);
      moveHero(h);
      flow.timer -= h;
      if (flow.timer <= 0) { computeFlow(); flow.timer = 0.4; }
      updateSpawns(h);
      updateEnemies(h);
      updateWeapons(h);
      projectiles.update(h);
      enemyShots.update(h);
      updateNovas(h);
      gems.update(h);
      pickups.update(h);
      checkInteract(h);
      if (gameTime >= WIN_TIME && bossKilled) { gameOver(true); }
      else if (gameTime >= WIN_TIME && !enemies.some(e => e.alive && e.type === 'boss') && bossSpawned) { bossKilled = true; gameOver(true); }
      if (window.__autoPilot) window.__autoPilot(h);
    }
  } else if (state === 'title') {
    // 標題畫面：鏡頭慢慢轉
    cam.yaw += dt * 0.05;
    hero.position.set(P.x, P.y, P.z); animateHero(hero, dt, P.dead ? 'death' : 'idle', 0, { camera, P, aimDir: heroAim });
  } else if ((state === 'gameover' || state === 'victory') && P.dead) {
    // 失敗畫面期間都繼續播死亡動作
    P.state = 'death';
    hero.position.set(P.x, P.y, P.z);
    animateHero(hero, dt, 'death', 0, { camera, P, aimDir: heroAim });
  }
  const night = HORROR ? 1 : updateDayNight();
  if (HORROR) {
    scene.fog.color.setHex(0x14383c);
    scene.background.setHex(0x0d3338);
    if (horrorEnemies) horrorEnemies.update(enemies, dt);
    if (jiangshi) jiangshi.updateVisual(dt);
    if (snakeBoss) snakeBoss.updateVisual(enemies, dt, P);
    audio.updateHorrorBgm(dt, enemies.some(e => e.alive && e.type === SNAKE_BOSS_TYPE));
  }
  if (hkMonster) hkMonster.updateVisual(dt);
  if (HORROR) {
    if (horrorFx) horrorFx.update(dt);
    if (world.horrorLights) {
      const t = performance.now() / 1000;
      world.horrorLights.lights.forEach((pl, i) => { pl.intensity = 34 + Math.sin(t * 3 + i) * 6; });
    }
  }
  updateCamera(dt);
  renderEnemies();
  teleRings.update();
  particles.update(dt);
  ambient.update(dt, night);
  lightning.update(dt);
  updatePropsAnim(t);
  dmgNumbers.update(dt);

  updateAttackRangeCircle();
  updateHUD(dt);
  renderer.render(scene, camera);
}

addEventListener('resize', resize);
resize();
cam.x = P.x; cam.y = P.y + 8; cam.z = P.z + 12;
computeFlow();

async function bootAssets() {
  try {
    const hid = 'zhangjiao';
    await loadHeroInto(hero, hid);
  } catch (err) {
    console.error('hero boot failed', err);
  }
  if (HORROR) {
    try {
      horrorBuild = await buildHorror(scene, world);
      horrorEnemies = createHorrorEnemies(scene, horrorBuild.loaded);
      jiangshi = createJiangshi({ scene, enemies, ENEMY_TYPES });
      window.__jiangshiLoad = await jiangshi.ready;
      snakeBoss = createSnakeBoss({ scene });
      window.__snakeBossLoad = await snakeBoss.ready;
      horrorBuild.shipDeckSpawn = (await import('./horror.js')).shipDeckSpawn();
      horrorFx = createHorrorFx({
        scene, world, P, hero, enemies, camera, stats, owned,
        state: () => state,
        damageEnemy,
        showLevelUp,
        addXp(v) { P.xp += v * stats.xpMul; while (P.xp >= P.xpNext) { P.xp -= P.xpNext; P.level++; P.xpNext = Math.round(5 + P.level * 2.6 + P.level * P.level * 0.2); pendingLevels++; } },
        grantWeapon() {
          const keys = Object.keys(WEAPONS || {});
          const missing = keys.filter(k => !owned.weapons[k]);
          const key = missing[0] || keys[0];
          if (key) owned.weapons[key] = (owned.weapons[key] || 0) + 1;
          return (WEAPONS && WEAPONS[key] && WEAPONS[key].name) || key || '武器';
        },
        upgradeWeapon() {
          const keys = Object.keys(owned.weapons);
          const key = keys[0];
          if (key) owned.weapons[key] = (owned.weapons[key] || 0) + 1;
          return (WEAPONS && WEAPONS[key] && WEAPONS[key].name) || key || '武器';
        },
      });
      for (const k in enemyMeshes) enemyMeshes[k].visible = false;
      P.facing = Math.PI;
      hero.scale.setScalar(0.923);
      try { window.__horrorPerf = optimizeHorror(scene, world, renderer); } catch (err) { console.error('horror perf failed', err); }
      window.__horrorLoad = horrorBuild.loadReport;
      const failed = horrorBuild.loadReport.filter(r => !r.ok);
      if (failed.length) {
        const msg = failed.map(r => r.upload + '：' + r.error).join('；');
        console.error('horror glb failed', msg);
        announce('模型載入失敗：' + msg);
      }
    } catch (err) {
      console.error('horror build failed', err);
      window.__horrorLoad = [{ ok: false, error: String(err && err.message || err) }];
    }
  }
  // 封面係第一個畫面；autostart 測試照舊直接開始
  if (MAP_ID === 'hongkong') {
    try {
      hkMonster = createHongKongMonster({ scene, enemies, ENEMY_TYPES });
      window.__hkMonsterLoad = await hkMonster.ready;
      if (enemyMeshes[HK_MONSTER_TYPE]) enemyMeshes[HK_MONSTER_TYPE].visible = false;
      if (hkMonster.loaded && params.get('autostart') === '1') {
        const spots = [[7.5, 4.5], [-7.2, 5.2], [5.5, -7.4], [-6.4, -6.2]];
        for (const [ox, oz] of spots) {
          if (hkMonster.aliveCount() >= HK_MONSTER_MAX) break;
          spawnEnemy(HK_MONSTER_TYPE, P.x + ox, P.z + oz);
        }
      }
    } catch (err) {
      console.error('hongkong monster failed', err);
      window.__hkMonsterLoad = { ok: false, error: String(err && err.message || err) };
    }
  }
  if (params.get('autostart') === '1') { showTitle(); startGame(); }
  else {
    try { const fm = await import('./front.js'); fm.installFront(frontApi); }
    catch (err) { console.error('front menu failed', err); showTitle(); }
  }
  window.__ready = true;
}
bootAssets();
requestAnimationFrame(frame);

// 測試接口
window.G = {
  P, world, enemies, owned, stats, cam, settings, hero, HEROES, ENEMY_TYPES,
  particles,
  get state() { return state; }, set state(v) { state = v; },
  get gameTime() { return gameTime; }, set gameTime(v) { gameTime = v; },
  get kills() { return kills; }, get aliveCount() { return aliveCount; }, get fps() { return fps; },
  fpsSamples, chestLog, shrineLog, upgradeLog,
  get fell() { return stats_fell; },
  teleport(x, z) { P.x = x; P.z = z; P.y = world.groundAt(x, z, 100) + 0.05; P.vy = 0; P.vx = P.vz = 0; },
  spawnEnemy, chooseUpgrade, get choices() { return currentChoices; }, openChest,
  setGod(v) { GOD = v; },
  loadHero: (id) => loadHeroInto(hero, id),
  renderer, scene, camera,
  get combat() { return zjCombat; },
  get huangBow() { return huangBow; },
  get combatStats() { return zjCombat ? zjCombat.statsCount : null; },
  keys, input,
  flow,
  pendingLevels: () => pendingLevels,
  get horrorLoad() { return window.__horrorLoad || null; },
  get horrorWave() { return horrorWave; },
  horrorWaveLog,
  horrorSpawnWave,
  get jiangshi() { return jiangshi; },
  get snakeBoss() { return snakeBoss; },
  snakeBossInfo() { return snakeBoss ? snakeBoss.info(enemies) : null; },
  spawnSnakeBoss() { return spawnSnakeBossNow(); },
  setSnakePose(name) { return snakeBoss ? snakeBoss.setPose(name) : null; },
  get horrorBgm() { return audio.getHorrorBgm(); },
  setHorrorTrack(id) { return audio.setHorrorTrack(id); },
  get hkMonster() { return hkMonster; },
  get mageCombat() { return mageCombat; },
  get huangBow() { return huangBow; },
  MAP_ID,
  get hkMonsterLoad() { return window.__hkMonsterLoad || null; },
  attackRange() { return { visible: attackRangeCircle.visible, radius: attackRangeCircle.userData.radius || 0, x: attackRangeCircle.position.x, y: attackRangeCircle.position.y, z: attackRangeCircle.position.z }; },
  damageEnemy,
};
