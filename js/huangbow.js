// 黃月英：開局基本攻擊＝遠程射箭。冇近身斬。
// 箭由佢身邊射出，飛向遠處敵人，打中先扣血。
import * as THREE from 'three';

export function createHuangBow(ctx) {
  const { scene, P, enemies, ENEMY_TYPES, damageEnemy, particles, audio, stats, owned, hero } = ctx;

  // 箭外形＝平面像素版嗰支細弩箭（main.js projectiles boltGeo）：幼木桿 + 金屬箭頭 + 青色尾羽 + 金色箭尾。冇光尾，唔放大。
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
  const boltMat = new THREE.MeshBasicMaterial({ vertexColors: true });

  function makeArrow() {
    return new THREE.Mesh(boltGeo, boltMat);
  }

  const arrows = [];
  const pending = []; // 拉弓之後先放箭
  const log = [];
  const statsCount = { shots: 0, hits: 0, maxHitDist: 0 };
  let cd = 0.6;
  const RANGE = 15; // 開局攻擊距離由 30 米減半到 15 米
  const reach = () => (stats.area || 1) * (stats.attackRange || 1);
  const FAN_STEP = 0.21; // 每支箭相隔約 12 度，以瞄準方向為中心左右對稱散開
  const SPEED = 30;
  const RELEASE_DELAY = 0.22; // 配合 Archery_Shot_3 拉弓

  function lvl(k) { return owned.weapons[k] || 0; }

  function nearest(maxD) {
    let best = null, bd = maxD;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - P.x, e.z - P.z);
      if (d < bd && Math.abs(e.y - P.y) < 8) { bd = d; best = e; }
    }
    return best;
  }

  // 黃月英射箭等級：開局 1 級，每次揀「射箭」升級加 1 級。每級多一支箭、射得更快。
  function bowLevel() { return Math.max(1, lvl('lantern')); }
  function arrowCount() { return bowLevel(); }
  function shotInterval() { return Math.max(0.25, 1.1 - (bowLevel() - 1) * 0.12) * (stats.cooldown || 1); }

  function release(target, angOff = 0) {
    const m = makeArrow();
    const sx = P.x + Math.sin(P.facing) * 0.7, sy = P.y + 1.45, sz = P.z + Math.cos(P.facing) * 0.7;
    m.position.set(sx, sy, sz);
    scene.add(m);
    const shotRange = RANGE * reach();
    let tx = target && target.alive ? target.x : sx + Math.sin(P.facing) * shotRange;
    let tz = target && target.alive ? target.z : sz + Math.cos(P.facing) * shotRange;
    if (angOff) {
      // 多支箭：以目標方向為中心左右散開
      const d = Math.hypot(tx - sx, tz - sz) || RANGE;
      const a = Math.atan2(tx - sx, tz - sz) + angOff;
      tx = sx + Math.sin(a) * d; tz = sz + Math.cos(a) * d;
    }
    arrows.push({ m, target, spread: !!angOff, dir: Math.atan2(tx - sx, tz - sz), travel: Math.max(shotRange, Math.hypot(tx - sx, tz - sz)), x: sx, y: sy, z: sz, tx, ty: (target ? target.y : P.y) + 1.0, tz, life: 2.2, ox: P.x, oz: P.z, hit: new Set() });
    statsCount.shots++;
    log.push({ t: performance.now(), kind: 'release', x: sx, z: sz });
    if (audio && audio.sfx) audio.sfx('shoot');
  }

  function fire() {
    const target = nearest(RANGE * reach());
    if (!target) return false;
    const aim = Math.atan2(target.x - P.x, target.z - P.z);
    P.facing = aim;
    P.attackSeq = (P.attackSeq || 0) + 1;
    P.attackT = 0.66;
    P.bowShot = (P.bowShot || 0) + 1;
    const n = arrowCount();
    for (let i = 0; i < n; i++) pending.push({ t: RELEASE_DELAY + i * 0.02, target, off: (i - (n - 1) / 2) * FAN_STEP });
    return true;
  }

  function update(dt) {
    if (!P.dead) {
      cd -= dt;
      if (cd <= 0) {
        if (fire()) cd = shotInterval();
        else cd = 0.12;
      }
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      const p = pending[i];
      p.t -= dt;
      if (p.t <= 0) { pending.splice(i, 1); if (!P.dead) release(p.target, p.off || 0); }
    }
    const dmg = (10 + bowLevel() * 2.6);
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      a.life -= dt;
      if (a.spread) {
        // 擴散箭：沿自己嘅扇形方向直飛，唔會再追返目標變成一條直線
        a.tx = a.m.position.x + Math.sin(a.dir) * 5; a.tz = a.m.position.z + Math.cos(a.dir) * 5;
      } else if (a.target && a.target.alive) { a.tx = a.target.x; a.ty = a.target.y + 1.0; a.tz = a.target.z; }
      const dx = a.tx - a.m.position.x, dy = a.ty - a.m.position.y, dz = a.tz - a.m.position.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const step = Math.min(dist, SPEED * dt);
      a.m.position.x += dx / dist * step;
      a.m.position.y += dy / dist * step;
      a.m.position.z += dz / dist * step;
      a.m.lookAt(a.m.position.x + dx, a.m.position.y + dy, a.m.position.z + dz);
      let gone = a.life <= 0 || (dist < 0.35 && (a.spread || !(a.target && a.target.alive))) || (a.spread && Math.hypot(a.m.position.x - a.ox, a.m.position.z - a.oz) > a.travel + 2);
      for (const e of enemies) {
        if (!e.alive || a.hit.has(e)) continue;
        const T = ENEMY_TYPES[e.type];
        const rr = 0.55 * reach() + (T ? T.r * (e.scale || 1) : 0.5);
        if (Math.hypot(e.x - a.m.position.x, e.z - a.m.position.z) < rr && Math.abs((e.y + 0.9) - a.m.position.y) < 2.6) {
          const kx = e.x - P.x, kz = e.z - P.z, kd = Math.hypot(kx, kz) || 1;
          damageEnemy(e, dmg, kx / kd * 3, kz / kd * 3);
          if (particles && particles.burst) particles.burst(e.x, e.y + 1, e.z, 5, 0xffe0a0, 3);
          statsCount.hits++;
          const hd = Math.hypot(e.x - a.ox, e.z - a.oz);
          statsCount.maxHitDist = Math.max(statsCount.maxHitDist, hd);
          log.push({ t: performance.now(), kind: 'hit', dist: +hd.toFixed(2) });
          a.hit.add(e);
          gone = true;
          break;
        }
      }
      if (gone) { scene.remove(a.m); arrows.splice(i, 1); }
    }
    if (log.length > 200) log.splice(0, log.length - 200);
  }

  return {
    update, statsCount, log,
    get arrows() { return arrows.map(a => ({ x: +a.m.position.x.toFixed(2), y: +a.m.position.y.toFixed(2), z: +a.m.position.z.toFixed(2) })); },
    get active() { return hero && hero.userData && hero.userData.heroId === 'huang'; },
    bowLevel, arrowCount, shotInterval,
  };
}
