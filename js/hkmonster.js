// 香港版預覽專用：新上載嘅中式殭屍立體怪物。
// 模型：assets/hk-monster/hk-jiangshi.glb（帶骨架）。
// 追擊用檔內 Hop_with_Arms_Raised；近身攻擊輪流用 Chinese_jiangshi_zombie 同 Chinese_jiangshi_zombie_2。
// 受傷閃色用材質自發光；死亡倒下用模型旋轉，唔係檔內動畫。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../node_modules/three/examples/jsm/utils/SkeletonUtils.js';

export const HK_MONSTER_TYPE = 'hkjiangshi';
export const HK_MONSTER_MAX = 6;

const HOP = 'Hop_with_Arms_Raised';
const ATK_A = 'Chinese_jiangshi_zombie';
const ATK_B = 'Chinese_jiangshi_zombie_2';
const ATTACK_RANGE = 2.35;
const LEAVE_RANGE = 3.4;
const HIT_FRAC = 0.48;

export function registerHongKongMonsterType(ENEMY_TYPES) {
  if (!ENEMY_TYPES[HK_MONSTER_TYPE]) {
    ENEMY_TYPES[HK_MONSTER_TYPE] = { name: '中式殭屍', hp: 46, speed: 2.7, r: 0.58, h: 1.9, dmg: 10, xp: 3, scale: 1.0 };
  }
}

export function createHongKongMonster(opts) {
  const { scene, enemies, ENEMY_TYPES } = opts;
  const root = new THREE.Group();
  root.name = 'hk-jiangshi-monster-root';
  scene.add(root);
  let src = null;
  const clips = {};
  const pool = [];
  const corpses = [];
  const log = [];
  const usedClips = new Set();

  const ready = new GLTFLoader().loadAsync('assets/hk-monster/hk-jiangshi.glb').then(g => {
    src = g.scene;
    for (const a of g.animations) clips[a.name] = a;
    src.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = true;
      }
    });
    return { ok: true, clips: g.animations.map(a => a.name), hasHop: !!clips[HOP], hasAtk: !!clips[ATK_A] };
  }).catch(err => ({ ok: false, error: String(err && err.message || err) }));

  function make() {
    const obj = cloneSkinned(src);
    const mats = [];
    obj.traverse(o => {
      if (o.isMesh) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        const cloned = list.map(m => {
          const c = m.clone();
          if (!c.emissive) c.emissive = new THREE.Color(0x000000);
          else c.emissive = c.emissive.clone();
          mats.push(c);
          return c;
        });
        o.material = Array.isArray(o.material) ? cloned : cloned[0];
        o.castShadow = true;
      }
    });
    const pivot = new THREE.Group();
    pivot.add(obj);
    const holder = new THREE.Group();
    holder.add(pivot);
    root.add(holder);
    const mixer = new THREE.AnimationMixer(obj);
    const actions = {};
    for (const name of [HOP, ATK_A, ATK_B]) {
      if (!clips[name]) continue;
      const act = mixer.clipAction(clips[name]);
      actions[name] = act;
    }
    holder.visible = false;
    return { holder, pivot, obj, mixer, actions, mats, current: null, flashWas: 0 };
  }

  function play(v, name, loop) {
    const next = v.actions[name];
    if (!next) return;
    if (v.current === name && next.isRunning()) return;
    usedClips.add(name);
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.play();
    if (v.current && v.current !== name && v.actions[v.current]) {
      v.actions[v.current].crossFadeTo(next, 0.12, false);
    }
    v.current = name;
  }

  function flashMats(v, f) {
    if (f === v.flashWas) return;
    v.flashWas = f;
    for (const m of v.mats) {
      if (!m.emissive) continue;
      m.emissive.setRGB(f * 0.95, f * 0.9, f * 0.75);
      m.emissiveIntensity = 1;
    }
  }

  const api = {
    ready, log, corpses,
    get loaded() { return !!src; },
    usedClips() { return [...usedClips]; },
    aliveCount() { return enemies.reduce((n, e) => n + (e.alive && e.type === HK_MONSTER_TYPE ? 1 : 0), 0); },

    init(e) {
      e.hkMode = 'chase';
      e.hkT = 0;
      e.hkHit = false;
      e.hkAtk = Math.random() < 0.5 ? ATK_A : ATK_B;
      e.hkHurt = 0;
      e.hkClip = HOP;
    },

    noteDeath(e) {
      corpses.push({ x: e.x, y: e.y, z: e.z, face: e.face, t: 0 });
      if (corpses.length > 6) corpses.shift();
      log.push({ ev: 'death', x: +e.x.toFixed(2), z: +e.z.toFixed(2) });
    },

    step(e, dt, ctx) {
      const { P, world, resolveObstacles, flowDir, tmpD, hurtPlayer, difficulty, contactDamageMul, hash, HASH } = ctx;
      const T0 = ENEMY_TYPES[HK_MONSTER_TYPE];
      const dx = P.x - e.x, dz = P.z - e.z;
      const dist = Math.hypot(dx, dz);
      e.flash = Math.max(0, e.flash - dt * 6);
      if (e.flash > 0.55 && !(e.hkHurt > 0)) e.hkHurt = 0.28;
      e.hkHurt = Math.max(0, (e.hkHurt || 0) - dt);
      e.slow -= dt;

      let mx, mz;
      if (dist < 8 && Math.abs(P.y - e.y) < 2.2) { mx = dx / (dist || 1); mz = dz / (dist || 1); }
      else { flowDir(e.x, e.z, tmpD); mx = tmpD.x; mz = tmpD.z; if (Math.hypot(mx, mz) < 0.05) { mx = dx / (dist || 1); mz = dz / (dist || 1); } }
      if (dist > 0.05 && e.hkMode !== 'attack') e.face = Math.atan2(dx, dz);

      if (e.hkMode === 'chase' && dist < ATTACK_RANGE && Math.abs(P.y - e.y) < 2.2) {
        e.hkMode = 'attack';
        e.hkT = 0;
        e.hkHit = false;
        e.hkAtk = (e.hkAtk === ATK_A) ? ATK_B : ATK_A;
        e.face = Math.atan2(dx, dz);
        log.push({ ev: 'attack', clip: e.hkAtk, dist: +dist.toFixed(2) });
      } else if (e.hkMode === 'attack' && dist > LEAVE_RANGE + 1.2) {
        e.hkMode = 'chase';
      } else if (e.hkMode === 'recover') {
        e.hkT -= dt;
        if (e.hkT <= 0) {
          if (dist < LEAVE_RANGE && Math.abs(P.y - e.y) < 2.2) {
            e.hkMode = 'attack';
            e.hkT = 0;
            e.hkHit = false;
            e.hkAtk = (e.hkAtk === ATK_A) ? ATK_B : ATK_A;
            e.face = Math.atan2(dx, dz);
            log.push({ ev: 'attack', clip: e.hkAtk, dist: +dist.toFixed(2) });
          } else e.hkMode = 'chase';
        }
      }

      const spd = T0.speed * (e.slow > 0 ? 0.5 : 1);
      let advance = 0;
      if (e.hkMode === 'chase') {
        e.hkClip = HOP;
        advance = spd * dt;
      } else if (e.hkMode === 'attack') {
        e.hkClip = e.hkAtk || ATK_A;
        const dur = (clips[e.hkClip] && clips[e.hkClip].duration) || 3;
        e.hkT += dt;
        if (!e.hkHit && e.hkT >= dur * HIT_FRAC) {
          e.hkHit = true;
          if (dist < ATTACK_RANGE + 0.7 && Math.abs(P.y - e.y) < 2.2) {
            hurtPlayer(T0.dmg * (1 + difficulty() * 0.08) * contactDamageMul());
            log.push({ ev: 'hitHero', clip: e.hkClip, dist: +dist.toFixed(2), hp: +P.hp.toFixed(1) });
          }
        }
        if (e.hkT >= dur) { e.hkMode = 'recover'; e.hkT = 0.28; }
        if (dist > 1.35) advance = spd * 0.35 * dt;
      } else {
        e.hkClip = HOP;
      }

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
      const kx = e.kx, kz = e.kz;
      e.kx *= Math.max(0, 1 - dt * 8); e.kz *= Math.max(0, 1 - dt * 8);
      let dirx = mx, dirz = mz;
      if (e.hkMode === 'attack' && dist > 0.05) { dirx = dx / dist; dirz = dz / dist; }
      let nx = e.x + dirx * advance + sx * 6 * dt + kx * dt;
      let nz = e.z + dirz * advance + sz * 6 * dt + kz * dt;
      const pd = Math.hypot(P.x - nx, P.z - nz);
      const minD = T0.r + (P.radius || 0.5);
      if (pd < minD && Math.abs(P.y - e.y) < 2.2) {
        const l = pd || 1;
        nx = P.x - (P.x - nx) / l * minD;
        nz = P.z - (P.z - nz) / l * minD;
      }
      const gh = world.groundAt(nx, nz, e.y + 0.1, 1.1);
      if (gh < 0 || (Math.abs(gh - e.y) > 1.11 && !world.onPlatform(nx, nz))) {
        const g1 = world.groundAt(nx, e.z, e.y + 0.1, 1.1);
        const g2 = world.groundAt(e.x, nz, e.y + 0.1, 1.1);
        if (g1 >= 0 && Math.abs(g1 - e.y) <= 1.11) nz = e.z;
        else if (g2 >= 0 && Math.abs(g2 - e.y) <= 1.11) nx = e.x;
        else { nx = e.x; nz = e.z; }
      }
      const pos = { x: nx, z: nz };
      resolveObstacles(world, pos, T0.r, e.y);
      e.x = pos.x; e.z = pos.z;
      let gy = world.groundAt(e.x, e.z, e.y + 1.1, 1.1);
      if (gy < 0) gy = e.y;
      e.y += (gy - e.y) * Math.min(1, dt * 12);

      e.stuck = (e.stuck || 0) + dt;
      if (e.stuck > 2.5) {
        const moved = Math.hypot(e.x - (e.lx || e.x), e.z - (e.lz || e.z));
        if (moved < 0.8 && dist > 6 && ctx.outsideViewSpawn) {
          const p = ctx.outsideViewSpawn();
          if (p) { e.x = p.x; e.z = p.z; const g = world.groundAt(p.x, p.z, 50); if (g >= 0) e.y = g; }
        }
        e.stuck = 0; e.lx = e.x; e.lz = e.z;
      }
    },

    updateVisual(dt) {
      if (!src) return;
      let used = 0;
      for (const e of enemies) {
        if (!e.alive || e.type !== HK_MONSTER_TYPE) continue;
        if (used >= HK_MONSTER_MAX + 2) break;
        if (!pool[used]) pool[used] = make();
        const v = pool[used++];
        v.holder.visible = true;
        v.holder.position.set(e.x, e.y, e.z);
        v.holder.rotation.set(0, e.face || 0, 0);
        const clip = e.hkClip || HOP;
        play(v, clip, clip === HOP);
        v.mixer.update(dt);
        let lean = 0.04;
        if (e.hkHurt > 0) lean = -0.28 * Math.min(1, e.hkHurt / 0.18);
        v.pivot.rotation.set(lean, 0, 0);
        v.pivot.position.set(0, 0, 0);
        flashMats(v, e.flash > 0 ? Math.min(1, e.flash) : 0);
      }
      for (let i = used; i < pool.length; i++) pool[i].holder.visible = false;

      for (let i = corpses.length - 1; i >= 0; i--) {
        corpses[i].t += dt;
        if (corpses[i].t > 1.5) corpses.splice(i, 1);
      }
      if (!this._cpool) this._cpool = [];
      for (let i = 0; i < corpses.length; i++) {
        const c = corpses[i];
        if (!this._cpool[i]) this._cpool[i] = make();
        const v = this._cpool[i];
        v.holder.visible = true;
        v.holder.position.set(c.x, c.y, c.z);
        v.holder.rotation.set(0, c.face || 0, 0);
        play(v, HOP, false);
        v.mixer.update(0);
        const k = Math.min(1, c.t / 0.5);
        const ease = 1 - (1 - k) * (1 - k);
        v.pivot.rotation.set(-ease * Math.PI * 0.5, 0, ease * 0.2);
        v.pivot.position.set(0, c.t > 1.1 ? -(c.t - 1.1) * 1.4 : 0, 0);
        flashMats(v, c.t < 0.12 ? 1 : 0);
      }
      for (let i = corpses.length; i < this._cpool.length; i++) this._cpool[i].holder.visible = false;
    },

    debug() {
      return enemies.filter(e => e.alive && e.type === HK_MONSTER_TYPE).map(e => ({
        x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2),
        hp: +e.hp.toFixed(1), mode: e.hkMode, clip: e.hkClip, flash: +(e.flash || 0).toFixed(2),
      }));
    },
  };
  return api;
}
