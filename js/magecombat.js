// 魔法師：五招魔法。只喺揀咗魔法師時運作。
// 特效模型：
//   幽火彈   assets/mage-fx/ghostfire.glb        （骷髏鬼火・減面）
//   陰風漩渦 assets/mage-fx/red-vortex.glb       （紅色火焰漩渦・減面）
//   寒霜咒   assets/mage-fx/blue-fireball.glb    （藍色火焰球・減面）
//   咒印爆   assets/mage-fx/gold-star-burst.glb  （金色星形爆炸）
//   魂燈     未有合適特效模型：只做招式邏輯，冇畫面特效。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

export const MAGE_SPELLS = [
  { id: 'ghostbolt', name: '幽火彈', fx: 'assets/mage-fx/ghostfire.glb' },
  { id: 'vortex', name: '陰風漩渦', fx: 'assets/mage-fx/red-vortex.glb' },
  { id: 'frost', name: '寒霜咒', fx: 'assets/mage-fx/blue-fireball.glb' },
  { id: 'soulLamp', name: '魂燈', fx: null },
  { id: 'sigil', name: '咒印爆', fx: 'assets/mage-fx/gold-star-burst.glb' },
];

// 載入後只做一次正規化（最大邊 = 1，置中），避免每次施法重算包圍盒同重複 clone
function makeTemplate(scene) {
  const root = new THREE.Group();
  const inner = scene;
  root.add(inner);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const m = Math.max(size.x, size.y, size.z) || 1;
  const s = 1 / m;
  inner.scale.setScalar(s);
  inner.position.set(-center.x * s, -center.y * s, -center.z * s);
  inner.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true; } });
  return root;
}

export function createMageCombat(ctx) {
  const { scene, P, enemies, damageEnemy, stats, hero } = ctx;
  const owned = ctx.owned || { weapons: {} };
  // 攻擊距離：範圍 × 攻擊距離；開局索敵距離由 30 米減半到 15 米
  const reach = () => (stats.area || 1) * (stats.attackRange || 1);
  const FAN_STEP = 0.21;
  // 幽火彈數量跟「幽火彈」升級（owned.weapons.lantern）
  const boltCount = () => Math.max(1, Math.min(6, owned.weapons.lantern || 1));
  const boltLevel = () => Math.max(1, owned.weapons.lantern || 1);
  const loader = new GLTFLoader();
  const templates = {};
  const pools = { ghostbolt: [], vortex: [], frost: [], sigil: [] };
  const load = {};
  const ready = Promise.all(MAGE_SPELLS.filter(s => s.fx).map(async s => {
    try {
      const g = await loader.loadAsync(s.fx);
      let tris = 0;
      g.scene.traverse(o => { if (o.isMesh && o.geometry) { const c = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; tris += c / 3; } });
      templates[s.id] = makeTemplate(g.scene);
      load[s.id] = { ok: true, url: s.fx, tris };
    } catch (err) {
      load[s.id] = { ok: false, url: s.fx, error: String(err && err.message || err) };
    }
  })).then(() => load);
  load.soulLamp = { ok: true, url: null, note: '未有合適特效模型，只有招式邏輯' };

  function acquire(id, targetSize) {
    const tpl = templates[id];
    if (!tpl) return null;
    const pool = pools[id];
    let obj = pool && pool.length ? pool.pop() : null;
    if (!obj) {
      obj = tpl.clone(true);
      scene.add(obj);
    }
    obj.visible = true;
    obj.rotation.set(0, 0, 0);
    obj.scale.setScalar(targetSize);
    return obj;
  }
  function release(id, obj) {
    if (!obj) return;
    obj.visible = false;
    const pool = pools[id];
    if (pool) pool.push(obj);
  }

  const cd = { ghostbolt: 0.8, vortex: 3.5, frost: 2.6, soulLamp: 4.5, sigil: 6 };
  const casts = { ghostbolt: 0, vortex: 0, frost: 0, soulLamp: 0, sigil: 0 };
  const hits = { ghostbolt: 0, vortex: 0, frost: 0, soulLamp: 0, sigil: 0 };
  const bolts = [];    // 幽火彈、寒霜咒飛行中
  const zones = [];    // 陰風漩渦、咒印爆、魂燈

  function active() { return !!(hero.userData && hero.userData.heroId === 'mage'); }
  function nearest(x, z, maxD) {
    let best = null, bd2 = maxD * maxD;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dx = e.x - x, dz = e.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bd2) { bd2 = d2; best = e; }
    }
    return best;
  }
  function groundY(x, z) { return ctx.world.groundAt(x, z, 100); }

  function castGhostbolt() {
    const t = nearest(P.x, P.z, 15 * reach());
    if (!t || !templates.ghostbolt) return false;
    const dx = t.x - P.x, dz = t.z - P.z;
    const aim = Math.atan2(dx, dz);
    const n = boltCount();
    const lv = boltLevel();
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * FAN_STEP;
      const m = acquire('ghostbolt', 1.6 * (stats.area || 1));
      m.position.set(P.x, P.y + 1.3, P.z);
      bolts.push({ kind: 'ghostbolt', m, x: P.x, z: P.z, y: P.y + 1.3, dx: Math.sin(a), dz: Math.cos(a), speed: 18, life: 2.2, dmg: 12 + (lv - 1) * 2, r: 0.9 * reach(), hit: new Set() });
    }
    casts.ghostbolt++;
    P.attackT = 0.4;
    return true;
  }
  function castFrost() {
    const t = nearest(P.x, P.z, 14 * reach());
    if (!t || !templates.frost) return false;
    const aim = Math.atan2(t.x - P.x, t.z - P.z);
    const n = boltCount();
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * FAN_STEP;
      const m = acquire('frost', 1.4 * (stats.area || 1));
      m.position.set(P.x, P.y + 1.3, P.z);
      bolts.push({ kind: 'frost', m, x: P.x, z: P.z, y: P.y + 1.3, dx: Math.sin(a), dz: Math.cos(a), speed: 15, life: 2.4, dmg: 9, r: 0.9 * reach(), hit: new Set(), tx: t.x, tz: t.z });
    }
    casts.frost++;
    P.attackT = 0.4;
    return true;
  }
  function castVortex() {
    const t = nearest(P.x, P.z, 11 * reach());
    if (!t || !templates.vortex) return false;
    const m = acquire('vortex', 5.5 * reach());
    const gy = groundY(t.x, t.z);
    m.position.set(t.x, (gy > -5 ? gy : t.y) + 2.2, t.z);
    zones.push({ kind: 'vortex', m, x: t.x, z: t.z, r: 3.2 * reach(), life: 3.2, max: 3.2, tick: 0, dmg: 5 });
    casts.vortex++;
    return true;
  }
  function castSigil() {
    if (!templates.sigil) return false;
    const baseScale = 7 * reach();
    const m = acquire('sigil', baseScale * 0.6);
    m.position.set(P.x, P.y + 1.2, P.z);
    const r = 5.5 * reach();
    const r2 = r * r;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dx = e.x - P.x, dz = e.z - P.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= r2) {
        const d = Math.sqrt(d2) || 1;
        damageEnemy(e, 22, dx / d * 4, dz / d * 4);
        hits.sigil++;
      }
    }
    zones.push({ kind: 'sigil', m, baseScale, x: P.x, z: P.z, r, life: 0.9, max: 0.9, tick: 99, dmg: 0 });
    casts.sigil++;
    return true;
  }
  function castSoulLamp() {
    // 魂燈：喺身邊放一盞魂燈，範圍內敵人持續受傷。未有合適特效模型，所以冇畫面。
    zones.push({ kind: 'soulLamp', m: null, x: P.x, z: P.z, r: 4.2 * reach(), life: 5, max: 5, tick: 0, dmg: 4 });
    casts.soulLamp++;
    return true;
  }
  const CAST = { ghostbolt: castGhostbolt, vortex: castVortex, frost: castFrost, soulLamp: castSoulLamp, sigil: castSigil };

  function update(dt) {
    if (active() && !P.dead) {
      const haste = stats.cooldown || 1;
      for (const s of MAGE_SPELLS) {
        cd[s.id] -= dt;
        if (cd[s.id] <= 0) {
          const ok = CAST[s.id]();
          cd[s.id] = ok ? ({ ghostbolt: 1.1, vortex: 5.5, frost: 3.2, soulLamp: 7, sigil: 8 }[s.id]) * haste : 0.3;
        }
      }
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.x += b.dx * b.speed * dt; b.z += b.dz * b.speed * dt;
      b.m.position.set(b.x, b.y, b.z);
      b.m.rotation.y += dt * 4;
      let done = b.life <= 0;
      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (!e.alive || b.hit.has(e)) continue;
        const rr = b.r + (e.r || 0.6);
        const dx = e.x - b.x, dz = e.z - b.z;
        if (dx * dx + dz * dz < rr * rr) {
          b.hit.add(e);
          if (b.kind === 'frost') {
            const R = 2.6 * reach(), R2 = R * R;
            for (let oi = 0; oi < enemies.length; oi++) {
              const o = enemies[oi];
              if (!o.alive) continue;
              const odx = o.x - b.x, odz = o.z - b.z;
              if (odx * odx + odz * odz <= R2) { damageEnemy(o, b.dmg); hits.frost++; }
            }
            done = true;
          } else {
            damageEnemy(e, b.dmg);
            hits.ghostbolt++;
            if (b.hit.size >= 2) done = true;
          }
        }
      }
      if (done) { release(b.kind, b.m); bolts.splice(i, 1); }
    }
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.life -= dt;
      if (z.m) {
        z.m.rotation.y += dt * (z.kind === 'vortex' ? 3 : 1.2);
        if (z.kind === 'sigil') { const k = 1 - z.life / z.max; z.m.scale.setScalar((z.baseScale || 7) * (0.6 + k * 0.8)); }
      }
      if (z.kind === 'vortex' || z.kind === 'soulLamp') {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.5;
          const r2 = z.r * z.r;
          for (let ei = 0; ei < enemies.length; ei++) {
            const e = enemies[ei];
            if (!e.alive) continue;
            const dx = z.x - e.x, dz = z.z - e.z;
            const d2 = dx * dx + dz * dz;
            if (d2 <= r2) {
              if (z.kind === 'vortex') {
                const d = Math.sqrt(d2) || 1;
                damageEnemy(e, z.dmg, dx / d * 0.8, dz / d * 0.8);
              } else damageEnemy(e, z.dmg);
              hits[z.kind]++;
            }
          }
        }
      }
      if (z.life <= 0) { if (z.m) release(z.kind, z.m); zones.splice(i, 1); }
    }
  }

  return {
    ready, update, active,
    cast(id) { return CAST[id] ? CAST[id]() : false; },
    debug() {
      return {
        active: active(), load, casts: { ...casts }, hits: { ...hits },
        flying: bolts.map(b => b.kind), zones: zones.map(z => ({ kind: z.kind, visible: !!z.m })),
      };
    },
    names() { return MAGE_SPELLS.map(s => s.name); },
  };
}
