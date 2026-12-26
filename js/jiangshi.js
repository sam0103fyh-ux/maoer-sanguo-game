// 普通跳殭屍（上載 GLB：assets/horror/jiangshi.glb）
// 檔內動畫只有 Running、Walking、Quad_Jump_Up、Regular_Jump。
// 跳同跳擊用檔內 Quad_Jump_Up；停低待機用 Quad_Jump_Up 起跳前嗰格（定格）；
// 受傷後仰同死亡倒下係另外用骨架／模型旋轉做出嚟，唔係檔內動畫。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../node_modules/three/examples/jsm/utils/SkeletonUtils.js';

export const JIANGSHI_MAX = 12; // 同時存在上限
const CLIP = 'Quad_Jump_Up';
const CROUCH_T = 0.12;      // 蹲低、雙手向前嗰格
const AIR_FROM = 0.30;      // 離地
const AIR_TO = 0.86;        // 落地
const HIT_AT = 0.80;        // 跳擊落地前一刻造成傷害
const CHASE_CYCLE = 0.95;   // 追擊每跳秒數
const ATTACK_CYCLE = 0.55;  // 跳擊每跳秒數（快）
const ATTACK_RANGE = 2.5;
const LEAVE_RANGE = 3.6;
const HOP_DIST = 1.15;      // 每跳前進距離

export function registerJiangshiType(ENEMY_TYPES) {
  if (!ENEMY_TYPES.jiangshi) {
    ENEMY_TYPES.jiangshi = { name: '跳殭屍', hp: 80, speed: 3.0, r: 0.62, h: 1.9, dmg: 9, xp: 3, scale: 1.0 };
  }
}

export function createJiangshi(opts) {
  const { scene, enemies, ENEMY_TYPES } = opts;
  const root = new THREE.Group();
  root.name = 'jiangshi-root';
  scene.add(root);
  let src = null, clip = null, clipDur = 1.6667;
  const pool = [];
  const corpses = [];
  const log = [];
  const ready = new GLTFLoader().loadAsync('assets/horror/jiangshi.glb').then(g => {
    src = g.scene;
    clip = g.animations.find(a => a.name === CLIP) || null;
    if (clip) clipDur = clip.duration;
    src.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return { ok: true, clips: g.animations.map(a => a.name) };
  }).catch(err => ({ ok: false, error: String(err && err.message || err) }));

  function make() {
    const obj = cloneSkinned(src);
    const mats = [];
    obj.traverse(o => {
      if (o.isMesh) {
        o.material = o.material.clone(); // 每個殭屍一份，受擊閃色唔會影響其他殭屍；同一隻重用
        o.material.emissive = new THREE.Color(0x000000);
        mats.push(o.material);
      }
    });
    const pivot = new THREE.Group(); // 前傾、後仰、倒下
    pivot.add(obj);
    const holder = new THREE.Group();
    holder.add(pivot);
    root.add(holder);
    const mixer = new THREE.AnimationMixer(obj);
    let action = null;
    if (clip) { action = mixer.clipAction(clip); action.play(); action.paused = true; }
    const bones = {};
    obj.traverse(o => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
    holder.visible = false;
    return { holder, pivot, obj, mixer, action, mats, bones, flashWas: 0 };
  }

  function setClipTime(v, t) {
    if (!v.action) return;
    v.action.time = Math.max(0, Math.min(clipDur - 0.001, t));
    v.mixer.update(0);
  }

  function flashMats(v, f) {
    if (f === v.flashWas) return;
    v.flashWas = f;
    for (const m of v.mats) {
      m.emissive.setRGB(f * 0.95, f * 0.95, f * 0.85);
      m.emissiveIntensity = 1;
    }
  }

  const api = {
    ready, log, corpses,
    get loaded() { return !!src; },
    aliveCount() { return enemies.reduce((n, e) => n + (e.alive && e.type === 'jiangshi' ? 1 : 0), 0); },

    // 由 main 嘅 spawnEnemy 之後呼叫
    init(e) {
      e.jsMode = 'chase';
      e.jsU = Math.random() * 0.2;
      e.jsT = 0;
      e.jsHit = false;
      e.jsHopStartX = e.x; e.jsHopStartZ = e.z;
      e.jHurt = 0;
    },

    noteDeath(e) {
      corpses.push({ x: e.x, y: e.y, z: e.z, face: e.face, t: 0, u: e.jsU || 0 });
      if (corpses.length > 8) corpses.shift();
      log.push({ ev: 'death', x: +e.x.toFixed(2), z: +e.z.toFixed(2) });
    },

    // 每步：跳殭屍自己嘅移動同攻擊。ctx 提供 main 入面嘅函數
    step(e, dt, ctx) {
      const { P, world, resolveObstacles, flowDir, tmpD, hurtPlayer, difficulty, contactDamageMul, hash, HASH, enemiesList } = ctx;
      const T0 = ENEMY_TYPES.jiangshi;
      const dx = P.x - e.x, dz = P.z - e.z;
      const dist = Math.hypot(dx, dz);
      e.flash = Math.max(0, e.flash - dt * 6);
      if (e.flash > 0.55 && !(e.jHurt > 0)) e.jHurt = 0.28;
      e.jHurt = Math.max(0, (e.jHurt || 0) - dt);
      e.slow -= dt;

      // 面向主角
      let mx, mz;
      if (dist < 7 && Math.abs(P.y - e.y) < 1.5) { mx = dx / (dist || 1); mz = dz / (dist || 1); }
      else { flowDir(e.x, e.z, tmpD); mx = tmpD.x; mz = tmpD.z; if (Math.hypot(mx, mz) < 0.05) { mx = dx / (dist || 1); mz = dz / (dist || 1); } }
      if (dist > 0.05 && e.jsMode !== 'attack') e.face = Math.atan2(dx, dz);
      // 祭壇石台南邊有擋土牆，只留中間闊樓梯（x -4..4）。喺台上而主角喺南面時，先跳去樓梯口，唔好頂住牆
      if (e.jsMode === 'chase' && e.y > 3.2 && e.z < -4.6 && e.z > -25.5 && Math.abs(e.x) > 3.4 && P.z > -4.6) {
        const tx = 0, tz = -3.2;
        const l = Math.hypot(tx - e.x, tz - e.z) || 1;
        mx = (tx - e.x) / l; mz = (tz - e.z) / l;
      }

      // 狀態
      if (e.jsMode === 'chase' && dist < ATTACK_RANGE && Math.abs(P.y - e.y) < 2.2) {
        e.jsMode = 'stop'; e.jsT = 0.22; e.jsU = CROUCH_T / clipDur;
        log.push({ ev: 'stop', dist: +dist.toFixed(2) });
      } else if ((e.jsMode === 'stop' || e.jsMode === 'attack' || e.jsMode === 'recover') && dist > LEAVE_RANGE) {
        e.jsMode = 'chase'; e.jsU = 0;
      }
      if (e.jsMode === 'stop') {
        e.jsT -= dt;
        if (e.jsT <= 0) { e.jsMode = 'attack'; e.jsU = 0; e.jsHit = false; e.face = Math.atan2(dx, dz); log.push({ ev: 'attack' }); }
      } else if (e.jsMode === 'recover') {
        e.jsT -= dt;
        e.jsU = CROUCH_T / clipDur;
        if (e.jsT <= 0) {
          if (dist < LEAVE_RANGE) { e.jsMode = 'attack'; e.jsU = 0; e.jsHit = false; e.face = Math.atan2(dx, dz); log.push({ ev: 'attack' }); }
          else { e.jsMode = 'chase'; e.jsU = 0; }
        }
      }

      let advance = 0;
      if (e.jsMode === 'chase' || e.jsMode === 'attack') {
        const cyc = e.jsMode === 'attack' ? ATTACK_CYCLE : CHASE_CYCLE;
        const prev = e.jsU;
        e.jsU += dt / cyc;
        const hopLen = e.jsMode === 'attack' ? 0.45 : HOP_DIST;
        // 只喺離地期間向前移，落地停一停，似一跳一跳
        const a0 = Math.max(prev, AIR_FROM), a1 = Math.min(e.jsU, AIR_TO);
        if (a1 > a0) advance = hopLen * (a1 - a0) / (AIR_TO - AIR_FROM);
        if (e.jsMode === 'attack' && !e.jsHit && e.jsU >= HIT_AT) {
          e.jsHit = true;
          const rr = ATTACK_RANGE + 0.6;
          if (dist < rr && Math.abs(P.y - e.y) < 2.2) {
            hurtPlayer(T0.dmg * (1 + difficulty() * 0.08) * contactDamageMul());
            log.push({ ev: 'hitHero', dist: +dist.toFixed(2), hp: +P.hp.toFixed(1) });
          }
        }
        if (e.jsU >= 1) {
          if (e.jsMode === 'attack') { e.jsMode = 'recover'; e.jsT = 0.25; e.jsU = CROUCH_T / clipDur; }
          else e.jsU -= 1;
        }
      }

      // 分離：唔好同其他敵人重疊
      let sx = 0, sz = 0;
      const cx = Math.floor(e.x / HASH), cz = Math.floor(e.z / HASH);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const arr = hash.get((cx + a + 512) * 1024 + (cz + b + 512));
        if (!arr) continue;
        for (const o of arr) {
          if (o === e || !o.alive) continue;
          const ox = e.x - o.x, oz = e.z - o.z;
          const d2 = ox * ox + oz * oz;
          const rr = (T0.r + (ENEMY_TYPES[o.type] ? ENEMY_TYPES[o.type].r : 0.55)) * 0.95;
          if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); sx += ox / d * (rr - d); sz += oz / d * (rr - d); }
        }
      }
      // 擊退
      const kx = e.kx, kz = e.kz;
      e.kx *= Math.max(0, 1 - dt * 8); e.kz *= Math.max(0, 1 - dt * 8);
      let dirx = mx, dirz = mz;
      if (e.jsMode === 'attack') { const l = dist || 1; dirx = dx / l; dirz = dz / l; if (dist < 1.5) advance = 0; }
      let vx = dirx * advance + sx * 6 * dt + kx * dt;
      let vz = dirz * advance + sz * 6 * dt + kz * dt;
      // 唔好跳入主角身體
      let nx = e.x + vx, nz = e.z + vz;
      const pd = Math.hypot(P.x - nx, P.z - nz);
      const minD = T0.r + (P.radius || 0.5);
      if (pd < minD && Math.abs(P.y - e.y) < 2.2) {
        const l = pd || 1;
        nx = P.x - (P.x - nx) / l * minD; nz = P.z - (P.z - nz) / l * minD;
      }
      const gh = world.groundAt(nx, nz, e.y + 0.1, 0.62);
      if (gh < 0 || (Math.abs(gh - e.y) > 0.63 && !world.onPlatform(nx, nz))) {
        const g1 = world.groundAt(nx, e.z, e.y + 0.1, 0.62);
        const g2 = world.groundAt(e.x, nz, e.y + 0.1, 0.62);
        if (g1 >= 0 && Math.abs(g1 - e.y) <= 0.63) nz = e.z;
        else if (g2 >= 0 && Math.abs(g2 - e.y) <= 0.63) nx = e.x;
        else { nx = e.x; nz = e.z; }
      }
      const pos = { x: nx, z: nz };
      resolveObstacles(world, pos, T0.r, e.y);
      if (world.horrorShipBlock) world.horrorShipBlock(pos, T0.r, e.y);
      e.x = pos.x; e.z = pos.z;
      let gy = world.groundAt(e.x, e.z, e.y + 0.62, 0.62);
      if (gy < 0) gy = e.y;
      e.y += (gy - e.y) * Math.min(1, dt * 12);
    },

    updateVisual(dt) {
      if (!src) return;
      let used = 0;
      for (const e of enemies) {
        if (!e.alive || e.type !== 'jiangshi') continue;
        if (used >= JIANGSHI_MAX + 2) break;
        if (!pool[used]) pool[used] = make();
        const v = pool[used++];
        v.holder.visible = true;
        v.holder.position.set(e.x, e.y, e.z);
        v.holder.rotation.set(0, e.face || 0, 0);
        const u = e.jsU || 0;
        const stopped = e.jsMode === 'stop' || e.jsMode === 'recover';
        setClipTime(v, stopped ? CROUCH_T : u * clipDur);
        // 前傾：身體向前傾
        let lean = 0.16;
        if (e.jsMode === 'attack') lean = 0.26;
        // 受傷：另外做嘅後仰
        if (e.jHurt > 0) lean = -0.35 * Math.min(1, e.jHurt / 0.18);
        v.pivot.rotation.set(lean, 0, 0);
        v.pivot.position.set(0, 0, 0);
        flashMats(v, e.flash > 0 ? Math.min(1, e.flash) : 0);
      }
      for (let i = used; i < pool.length; i++) pool[i].holder.visible = false;

      // 屍體：另外做嘅倒下
      for (let i = corpses.length - 1; i >= 0; i--) {
        const c = corpses[i];
        c.t += dt;
        if (c.t > 1.6) { corpses.splice(i, 1); }
      }
      if (!this._cpool) this._cpool = [];
      for (let i = 0; i < corpses.length; i++) {
        const c = corpses[i];
        if (!this._cpool[i]) this._cpool[i] = make();
        const v = this._cpool[i];
        v.holder.visible = true;
        v.holder.position.set(c.x, c.y, c.z);
        v.holder.rotation.set(0, c.face || 0, 0);
        setClipTime(v, CROUCH_T);
        const k = Math.min(1, c.t / 0.55);
        const ease = 1 - (1 - k) * (1 - k);
        v.pivot.rotation.set(-ease * Math.PI * 0.5, 0, ease * 0.25);
        v.pivot.position.set(0, 0, 0);
        flashMats(v, c.t < 0.12 ? 1 : 0);
        if (c.t > 1.2) {
          // 沉落地下消失
          v.pivot.position.y = -(c.t - 1.2) * 1.2;
        }
      }
      for (let i = corpses.length; i < this._cpool.length; i++) this._cpool[i].holder.visible = false;
    },

    debug() {
      return enemies.filter(e => e.alive && e.type === 'jiangshi').map(e => ({ x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), hp: +e.hp.toFixed(1), mode: e.jsMode, u: +(e.jsU || 0).toFixed(2), flash: +e.flash.toFixed(2) }));
    },
  };
  return api;
}
