// 張角戰鬥：桃木劍弧 + 環身黃符 + 弧內落雷；扇形黃符 → 雷柱；大雷暴
// 冇弓、冇弩、冇箭、冇子彈。
import * as THREE from 'three';

export function createZhangJiaoCombat(ctx) {
  const { scene, world, P, enemies, ENEMY_TYPES, damageEnemy, particles, audio, cam, camera, stats, owned } = ctx;
  // 攻擊距離：所有武器同防禦技能嘅距離／半徑 = 原本 × 範圍 × 攻擊距離
  const reach = () => (stats.area || 1) * (stats.attackRange || 1);
  const FAN_STEP = 0.21;

  // ---------- 黃符貼圖 ----------
  const talismanTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#f2c832'; g.fillRect(2, 2, 60, 124);
    g.fillStyle = '#ffe27a'; g.fillRect(6, 6, 52, 116);
    g.strokeStyle = '#b3201a'; g.lineWidth = 4;
    g.strokeRect(8, 8, 48, 112);
    g.fillStyle = '#c0241c';
    // 對稱硃砂符印，正反面都睇得出係黃符
    g.fillRect(26, 16, 12, 10);
    g.fillRect(16, 32, 32, 6);
    g.fillRect(28, 40, 8, 18);
    g.fillRect(14, 46, 10, 6); g.fillRect(40, 46, 10, 6);
    g.fillRect(20, 66, 24, 6);
    g.fillRect(28, 74, 8, 22);
    g.fillRect(16, 84, 10, 6); g.fillRect(38, 84, 10, 6);
    g.fillRect(22, 104, 20, 6);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    return t;
  })();
  const talismanMat = new THREE.MeshBasicMaterial({ map: talismanTex, side: THREE.DoubleSide, transparent: true, alphaTest: 0.3 });
  const talismanGeo = new THREE.PlaneGeometry(0.38, 0.76);

  // ---------- 劍弧 ----------
  // 開局刀光：幼身月牙斬痕（企喺身前、跟住揮劍方向），唔係貼地大黃扇
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const arcMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const arcs = [];

  // ---------- 雷電 ----------
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const boltCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
  const bolts = [];
  function lightningBolt(x, y, z, height = 9, width = 0.16, life = 0.28) {
    const grp = new THREE.Group();
    let px = x + (Math.random() - 0.5) * 1.2, pz = z + (Math.random() - 0.5) * 1.2;
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const y0 = y + height * (1 - i / segs), y1 = y + height * (1 - (i + 1) / segs);
      const nx = i === segs - 1 ? x : x + (Math.random() - 0.5) * 1.4;
      const nz = i === segs - 1 ? z : z + (Math.random() - 0.5) * 1.4;
      const dx = nx - px, dy = y1 - y0, dz = nz - pz;
      const len = Math.hypot(dx, dy, dz);
      const m = new THREE.Mesh(new THREE.BoxGeometry(width, len, width), i % 2 ? boltMat : boltCoreMat);
      m.position.set((px + nx) / 2, (y0 + y1) / 2, (pz + nz) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
      grp.add(m);
      // 分叉
      if (i > 1 && i < segs - 1 && Math.random() < 0.45) {
        const bx = nx + (Math.random() - 0.5) * 2.2, bz = nz + (Math.random() - 0.5) * 2.2, by = y1 - 0.8;
        const bl = Math.hypot(bx - nx, by - y1, bz - nz);
        const br = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, bl, width * 0.55), boltMat);
        br.position.set((nx + bx) / 2, (y1 + by) / 2, (nz + bz) / 2);
        br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(bx - nx, by - y1, bz - nz).normalize());
        grp.add(br);
      }
      px = nx; pz = nz;
    }
    scene.add(grp);
    bolts.push({ grp, life, max: life });
  }

  // 雷柱
  const pillarMat = new THREE.MeshBasicMaterial({ color: 0x8fd4ff, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
  const pillarCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const pillars = [];
  function lightningPillar(x, y, z, r = 0.7, h = 11, life = 0.45) {
    const grp = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.25, h, 8, 1, true), pillarMat);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.38, r * 0.45, h, 6, 1, true), pillarCoreMat);
    outer.position.y = h / 2; core.position.y = h / 2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.6, r * 2.2, 20), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    grp.add(outer, core, ring);
    grp.position.set(x, y, z);
    scene.add(grp);
    pillars.push({ grp, life, max: life });
    lightningBolt(x, y, z, h + 2, 0.07, life);
  }

  // ---------- 環身黃符：一直繞身保護，唔係射出去 ----------
  const orbiters = []; // {m, a, hit:Map, cd}
  // 環身保護外觀：揀角色火盆像素綠火。只換樣，唔改數量、半徑、傷害
  // 每團用火盆剪出嚟嘅唔規則火舌，四團外形唔同；每團自己三格火舌郁動
  const orbitFlameTex = [];
  for (let s = 0; s < 4; s++) {
    const frames = [];
    for (let f = 0; f < 3; f++) {
      const t = new THREE.TextureLoader().load('assets/fx/orbit-brazier-' + s + '-' + f + '.png');
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      frames.push(t);
    }
    orbitFlameTex.push(frames);
  }
  const orbitFlameMat = new THREE.MeshBasicMaterial({
    map: orbitFlameTex[0][0],
    transparent: true,
    alphaTest: 0.4,
    depthWrite: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
  // 正方形平面，貼圖本身闊底向上收，唔拉長
  const orbitFlameGeo = new THREE.PlaneGeometry(2.15, 2.15);
  function syncOrbitTalismans() {
    // 環身黃符：揀咗「環身黃符」升級先出現，開局冇
    const ol = lvl('orbit');
    // 綠色火焰：一級一個火，之後逐級加，滿級八個
    const flameCount = [0, 1, 2, 3, 4, 6, 8];
    const n = ol > 0 ? flameCount[Math.min(6, ol)] : 0;
    const radius = (2.05 + Math.max(0, ol - 1) * 0.42) * reach();
    while (orbiters.length < n) {
      const m = new THREE.Mesh(orbitFlameGeo, orbitFlameMat.clone());
      m.scale.set(1, 1, 1);
      // 用真正渲染緊嘅鏡頭對齊畫面，保持直立，唔會斜、唔會拉長
      m.onBeforeRender = (_r, _s, cam) => {
        m.quaternion.copy(cam.quaternion);
      };
      scene.add(m);
      orbiters.push({ m, a: 0, hitCd: new Map(), frame: orbiters.length % 6 });
    }
    while (orbiters.length > n) {
      const o = orbiters.pop();
      scene.remove(o.m);
    }
    for (let i = 0; i < orbiters.length; i++) {
      orbiters[i].slot = i;
      orbiters[i].n = orbiters.length;
      orbiters[i].r = radius;
    }
  }

  // ---------- 飛行黃符：由身邊射出，飛向中遠距離敵人 ----------
  const flyers = [];
  const sparks = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  let flyCd = 0.35;
  function nearestTargets(maxD, count) {
    const list = [];
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - P.x, e.z - P.z);
      if (d <= maxD && Math.abs(e.y - P.y) < 6) list.push({ e, d });
    }
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, count).map(x => x.e);
  }
  function shootFlyingTalismans() {
    const lv = Math.max(1, lvl('orbit'));
    const range = (16 + lv * 1.2) * reach();
    // 數量：一級 2 張，之後每兩級多一張
    const n = 2 + Math.min(3, Math.floor((lv - 1) / 2));
    const targets = nearestTargets(range, 1);
    if (!targets.length) return;
    const t = targets[0];
    const aim = Math.atan2(t.x - P.x, t.z - P.z);
    const dmg = (8 + lv * 2.2) * (evo('lantern') ? 1.6 : 1);
    for (let i = 0; i < n; i++) {
      // 扇形擴散：以瞄準方向為中心左右對稱散開，直飛唔追目標
      const a = aim + (i - (n - 1) / 2) * FAN_STEP;
      const m = new THREE.Mesh(talismanGeo, talismanMat);
      m.scale.setScalar(2.1);
      m.position.set(P.x, P.y + 1.35, P.z);
      scene.add(m);
      flyers.push({ m, target: null, dir: a, tx: P.x + Math.sin(a) * range, ty: t.y + 1.1, tz: P.z + Math.cos(a) * range, life: Math.max(1.8, range / 18 + 0.3), dmg, spin: 0 });
    }
    statsCount.fly = (statsCount.fly || 0) + n;
  }
  function addSpark(x, y, z) {
    if (sparks.length > 80) return;
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    m.position.set(x, y, z);
    scene.add(m);
    sparks.push({ m, life: 0.28 });
  }

  // ---------- 扇形黃符（貼地） ----------
  const fans = []; // {m, x, y, z, t, delay, r, dmg}
  function throwFan() {
    const lv = owned.weapons.nova || 1;
    const n = 5 + Math.min(3, Math.floor((lv - 1) / 2));
    const spread = 0.95;
    const base = P.facing;
    const dist = 5.2 * reach();
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)) * 1.6;
      const x = P.x + Math.sin(a) * dist, z = P.z + Math.cos(a) * dist;
      const gy = world.groundAt(x, z, P.y + 2);
      const y = gy >= 0 ? gy : P.y;
      const m = new THREE.Mesh(talismanGeo, talismanMat.clone());
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -a;
      m.position.set(x, y + 0.06, z);
      m.scale.setScalar(1.7);
      scene.add(m);
      // 預警圈
      const tele = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 24), new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      tele.rotation.x = -Math.PI / 2; tele.position.set(x, y + 0.07, z);
      tele.scale.setScalar(1.6 * reach());
      scene.add(tele);
      fans.push({ m, tele, x, y, z, t: 0, delay: 0.75, r: 2.3 * reach(), dmg: 16 + lv * 5 });
    }
    statsCount.fan++;
    audio.sfx('shoot');
  }

  // ---------- 大雷暴 ----------
  let storm = null;
  const stormFalls = [];
  function startStorm() {
    const lv = owned.weapons.summon || 1;
    storm = { t: 0, dur: 2.6, next: 0, strikes: 0, r: (8.5 + lv * 0.4) * reach(), dmg: 22 + lv * 6 };
    statsCount.storm++;
    cam.shake = Math.max(cam.shake, 0.9);
    audio.sfx('zap');
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(talismanGeo, talismanMat);
      const a = Math.random() * Math.PI * 2, d = Math.random() * storm.r;
      m.position.set(P.x + Math.cos(a) * d, P.y + 7 + Math.random() * 5, P.z + Math.sin(a) * d);
      m.rotation.set(Math.random(), Math.random() * 6, Math.random());
      scene.add(m);
      stormFalls.push({ m, vy: 3 + Math.random() * 3, spin: (Math.random() - 0.5) * 6 });
    }
  }

  const statsCount = { basic: 0, fan: 0, storm: 0, fly: 0, flyHits: 0, basicHits: 0, fanHits: 0, stormHits: 0, knockbacks: 0 };
  const cd = { basic: 0.4, fan: 3.0, storm: 12.0 };
  let fanWasOwned = false, stormWasOwned = false;
  const CD_FAN = 8.5, CD_STORM = 26;

  function lvl(k) { return owned.weapons[k] || 0; }
  function evo(k) { return !!owned.evolved[k]; }

  function basicAttack() {
    const lv = Math.max(1, lvl('lantern'));
    // 升級先有嘅效果：桃木劍弧升級（lv>=2）或劍氣升級先令劍弧變闊變長
    const strong = Math.max(0, lv - 1) + lvl('blade');
    const range = (3.3 + Math.min(1.6, strong * 0.35)) * reach() * (evo('lantern') ? 1.25 : 1);
    const halfArc = 1.25 + Math.min(0.6, strong * 0.12);
    const dmg = (9 + lv * 2.6) * (evo('lantern') ? 1.8 : 1);
    // 面向最近敵人
    let aim = P.facing;
    let best = null, bd = (range + 6) ** 2;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = (e.x - P.x) ** 2 + (e.z - P.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    if (best) { aim = Math.atan2(best.x - P.x, best.z - P.z); P.facing = aim; }
    P.attackSeq = (P.attackSeq || 0) + 1;
    P.attackT = 0.50; // 配合斬擊蓄勢／揮出／跟進，唔會鎖死企定
    statsCount.basic++;

    // 幼短月牙刀光：企直喺身前，由右上掃向左下
    const R = (strong > 0 ? 1.45 : 1.15);
    const thick = strong > 0 ? 0.16 : 0.11;
    const sweep = strong > 0 ? 2.3 : 1.75;
    const arcGeo = new THREE.RingGeometry(R - thick, R, 32, 1, -sweep / 2, sweep);
    const m = new THREE.Mesh(arcGeo, arcMat.clone());
    m.position.set(P.x + Math.sin(aim) * 1.15, P.y + 1.62, P.z + Math.cos(aim) * 1.15);
    m.rotation.set(0, aim, -0.9);
    scene.add(m);
    let m2;
    if (strong > 0) {
      // 升級後先有第二道較光刀痕
      m2 = new THREE.Mesh(new THREE.RingGeometry(R - thick * 2.2, R - thick * 1.2, 28, 1, -sweep * 0.4, sweep * 0.8), arcMat2.clone());
      m2.position.copy(m.position); m2.rotation.copy(m.rotation);
      scene.add(m2);
    } else {
      m2 = new THREE.Mesh(new THREE.BufferGeometry(), arcMat2.clone());
      m2.visible = false;
    }
    arcs.push({ m, m2, life: 0.34, max: 0.34, aim });

    syncOrbitTalismans();

    const struck = [];
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - P.x, dz = e.z - P.z;
      const d = Math.hypot(dx, dz);
      if (d > range + ENEMY_TYPES[e.type].r) continue;
      if (Math.abs(e.y - P.y) > 3.2) continue;
      let da = Math.atan2(dx, dz) - aim;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > halfArc && d > 1.3) continue;
      const kb = 10.5 + lvl('blade') * 0.8;
      const kx = (dx / (d || 1)) * kb, kz = (dz / (d || 1)) * kb;
      damageEnemy(e, dmg, kx, kz);
      statsCount.basicHits++; statsCount.knockbacks++;
      struck.push(e);
    }
    // 落雷：揀咗「弧光落雷」升級先有，開局冇雷
    if (lvl('chain') > 0) {
      const maxBolts = 1 + Math.min(4, lvl('chain')) + (evo('chain') ? 2 : 0);
      const boltDmg = (4 + lvl('chain') * 2.5) * (evo('chain') ? 1.6 : 1);
      struck.slice(0, Math.max(2, maxBolts)).forEach((e, i) => {
        if (!e.alive && i > 0) return;
        lightningBolt(e.x, e.y, e.z, 8.5, 0.13, 0.26);
        if (e.alive) { damageEnemy(e, boltDmg, (e.x - P.x) * 0.3, (e.z - P.z) * 0.3); statsCount.basicHits++; }
        particles.burst(e.x, e.y + 1, e.z, 5, 0xcfeeff, 3);
      });
      if (struck.length) audio.sfx('zap');
    }
    // 劍氣：揀咗「桃木劍氣」升級先射出
    if (lvl('blade') > 0) {
      const waveChance = 0.34 + Math.min(0.36, lvl('blade') * 0.08);
      if (Math.random() < waveChance) spawnSwordWave(aim);
    }
    audio.sfx('shoot');
  }

  const waves = [];
  const waveMat = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const waveMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  function spawnSwordWave(aim) {
    const grp = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.3, 28, 1, Math.PI * 0.08, Math.PI * 0.95), waveMat.clone());
    const inner = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.75, 24, 1, Math.PI * 0.16, Math.PI * 0.82), waveMat2.clone());
    outer.rotation.x = -0.15;
    inner.rotation.x = -0.15;
    grp.add(outer, inner);
    const sx = P.x + Math.sin(aim) * 1.1;
    const sz = P.z + Math.cos(aim) * 1.1;
    grp.position.set(sx, P.y + 1.25, sz);
    if (camera) grp.quaternion.copy(camera.quaternion);
    else grp.rotation.y = aim;
    scene.add(grp);
    waves.push({ grp, aim, x: sx, z: sz, y: P.y + 1.25, life: 0.55, max: 0.55, hit: new Set(), dmg: 10 + Math.max(1, lvl('lantern')) * 2 + lvl('blade') * 3 });
    statsCount.waves = (statsCount.waves || 0) + 1;
  }


  // ---------- 召喚黃巾兵：簡單佔位立體，升級先解鎖，大約十個 ----------
  const turbans = [];
  const turbanGeo = {
    body: new THREE.BoxGeometry(0.55, 0.7, 0.38),
    head: new THREE.BoxGeometry(0.38, 0.36, 0.36),
    scarf: new THREE.BoxGeometry(0.5, 0.18, 0.48),
    knot: new THREE.BoxGeometry(0.16, 0.22, 0.16),
    leg: new THREE.BoxGeometry(0.18, 0.42, 0.2),
    arm: new THREE.BoxGeometry(0.16, 0.48, 0.16),
    weapon: new THREE.BoxGeometry(0.08, 0.9, 0.08),
    aura: new THREE.RingGeometry(0.42, 0.62, 16),
  };
  const turbanMat = {
    cloth: new THREE.MeshLambertMaterial({ color: 0xc9a24a }),
    scarf: new THREE.MeshLambertMaterial({ color: 0xffe14a }),
    skin: new THREE.MeshLambertMaterial({ color: 0xe2b48a }),
    pants: new THREE.MeshLambertMaterial({ color: 0x6a4a28 }),
    weapon: new THREE.MeshLambertMaterial({ color: 0x8a5a32 }),
    aura: new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
  };
  function makeTurbanSoldier() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(turbanGeo.body, turbanMat.cloth); body.position.y = 0.78;
    const head = new THREE.Mesh(turbanGeo.head, turbanMat.skin); head.position.y = 1.28;
    const scarf = new THREE.Mesh(turbanGeo.scarf, turbanMat.scarf); scarf.position.y = 1.48;
    const knot = new THREE.Mesh(turbanGeo.knot, turbanMat.scarf); knot.position.set(0.22, 1.42, -0.12);
    const legL = new THREE.Group(); legL.position.set(-0.14, 0.44, 0);
    const legLm = new THREE.Mesh(turbanGeo.leg, turbanMat.pants); legLm.position.y = -0.21; legL.add(legLm);
    const legR = new THREE.Group(); legR.position.set(0.14, 0.44, 0);
    const legRm = new THREE.Mesh(turbanGeo.leg, turbanMat.pants); legRm.position.y = -0.21; legR.add(legRm);
    const armPivot = new THREE.Group();
    armPivot.position.set(0.34, 1.08, 0.06);
    const arm = new THREE.Mesh(turbanGeo.arm, turbanMat.cloth); arm.position.set(0.02, -0.18, 0.12); arm.rotation.x = -0.7;
    const weapon = new THREE.Mesh(turbanGeo.weapon, turbanMat.weapon); weapon.position.set(0.02, -0.05, 0.42); weapon.rotation.x = Math.PI / 2;
    const slashTrail = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.95, 18, 1, -0.2, 1.7),
      new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    slashTrail.rotation.x = -Math.PI / 2;
    slashTrail.position.set(0.05, -0.15, 0.35);
    slashTrail.visible = false;
    armPivot.add(arm, weapon, slashTrail);
    const aura = new THREE.Mesh(turbanGeo.aura, turbanMat.aura); aura.rotation.x = -Math.PI / 2; aura.position.y = 0.05;
    g.add(body, head, scarf, knot, legL, legR, armPivot, aura);
    g.userData.placeholderAlly = true;
    g.userData.armPivot = armPivot;
    g.userData.legL = legL;
    g.userData.legR = legR;
    g.userData.weapon = weapon;
    g.userData.slashTrail = slashTrail;
    scene.add(g);
    return g;
  }
  function updateTurbans(dt) {
    const lv = owned.weapons.turban || 0;
    const want = lv > 0 ? 10 : 0;
    while (turbans.length < want) {
      const m = makeTurbanSoldier();
      const a = turbans.length / 10 * Math.PI * 2;
      turbans.push({ m, x: P.x + Math.cos(a) * 2.4, y: P.y, z: P.z + Math.sin(a) * 2.4, cd: 0, face: 0, swing: -1, hitDone: true, pending: null, walk: Math.random()*6, moving: false });
    }
    while (turbans.length > want) {
      const a = turbans.pop();
      scene.remove(a.m);
    }
    statsCount.turbans = turbans.length;
    for (let i = 0; i < turbans.length; i++) {
      const a = turbans[i];
      const areaMul = reach();
      let target = null, bd = (14 * areaMul) * (14 * areaMul);
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = (e.x - a.x) ** 2 + (e.z - a.z) ** 2;
        if (d < bd && Math.hypot(e.x - P.x, e.z - P.z) < 22 * areaMul) { bd = d; target = e; }
      }
      let tx, tz;
      if (target) { tx = target.x; tz = target.z; }
      else {
        const ang = i / Math.max(1, turbans.length) * Math.PI * 2 + gameTimeSafe();
        tx = P.x + Math.cos(ang) * 3.2;
        tz = P.z + Math.sin(ang) * 3.2;
      }
      // 離張角太遠就返嚟
      if (Math.hypot(a.x - P.x, a.z - P.z) > 16) { tx = P.x; tz = P.z; target = null; }
      const dx = tx - a.x, dz = tz - a.z;
      const dist = Math.hypot(dx, dz);
      a.moving = false;
      if (dist > 0.15 && a.swing < 0) {
        const sp = target ? 6.4 : 7.2;
        const step = Math.min(dist, sp * dt);
        a.x += dx / dist * step;
        a.z += dz / dist * step;
        a.face = Math.atan2(dx, dz);
        a.moving = step > 0.01;
      }
      const gy = world.groundAt(a.x, a.z, a.y + 1.4, 1.2);
      if (gy >= 0) a.y += (gy - a.y) * Math.min(1, dt * 10);
      a.walk += dt * (a.moving ? 9 : 2);
      const legSwing = a.moving ? Math.sin(a.walk) * 0.55 : 0;
      a.m.userData.legL.rotation.x = legSwing;
      a.m.userData.legR.rotation.x = -legSwing;
      const bob = a.moving ? Math.abs(Math.sin(a.walk)) * 0.05 : 0;
      a.m.position.set(a.x, a.y + bob, a.z);
      a.m.rotation.y = a.face;
      a.cd -= dt;
      if (a.swing < 0 && target && a.cd <= 0 && Math.hypot(target.x - a.x, target.z - a.z) < 1.7 * reach() && Math.abs(target.y - a.y) < 2.4) {
        a.cd = 0.75;
        a.swing = 0;
        a.hitDone = false;
        a.pending = target;
        a.face = Math.atan2(target.x - a.x, target.z - a.z);
      }
      const pivot = a.m.userData.armPivot;
      const trail = a.m.userData.slashTrail;
      if (a.swing >= 0) {
        a.swing += dt;
        const k = Math.min(1, a.swing / 0.42);
        // 右手由右側舉高，再橫斬過身前
        if (k < 0.32) {
          const u = k / 0.32;
          pivot.rotation.z = -1.15 * u;
          pivot.rotation.y = -0.85 * u;
          pivot.rotation.x = -0.55 * u;
        } else {
          const u = (k - 0.32) / 0.68;
          pivot.rotation.z = -1.15 + 2.35 * u;
          pivot.rotation.y = -0.85 + 1.9 * u;
          pivot.rotation.x = -0.55 + 0.85 * u;
        }
        if (trail) {
          trail.visible = k > 0.32 && k < 0.95;
          trail.material.opacity = trail.visible ? 0.85 * (1 - Math.abs(k - 0.62) / 0.4) : 0;
        }
        if (!a.hitDone && k >= 0.55) {
          a.hitDone = true;
          const t = a.pending;
          if (t && t.alive && Math.hypot(t.x - a.x, t.z - a.z) < 2.2 * reach() && Math.abs(t.y - a.y) < 2.6) {
            const kx = t.x - a.x, kz = t.z - a.z, kd = Math.hypot(kx, kz) || 1;
            damageEnemy(t, 7 + lv * 2, kx / kd * 3.5, kz / kd * 3.5);
            statsCount.turbanHits = (statsCount.turbanHits || 0) + 1;
            statsCount.turbanSwings = (statsCount.turbanSwings || 0) + 1;
            statsCount.knockbacks++;
          }
        }
        if (k >= 1) { a.swing = -1; a.pending = null; pivot.rotation.set(0, 0, 0); if (trail) { trail.visible = false; trail.material.opacity = 0; } }
      } else {
        pivot.rotation.x += (0 - pivot.rotation.x) * Math.min(1, dt * 8);
        pivot.rotation.y += (0 - pivot.rotation.y) * Math.min(1, dt * 8);
        pivot.rotation.z += (0 - pivot.rotation.z) * Math.min(1, dt * 8);
        if (trail) { trail.visible = false; trail.material.opacity = 0; }
      }
    }
  }
  function gameTimeSafe() { return (P.attackSeq || 0) * 0; }

  function update(dt) {
    if (P.dead) return;
    const haste = stats.cooldown;
    cd.basic -= dt;
    if (cd.basic <= 0) {
      // 基本揮劍節奏同其他角色起始武器一樣：1.0 秒一次（受急速影響）
      const lv = Math.max(1, lvl('lantern'));
      cd.basic = Math.max(0.18, 1.1 - lv * 0.1) * haste;
      // 黃月英開局用遠程射箭（huangbow.js），唔行桃木劍近身斬；其他角色不變
      if (!(ctx.skipBasicMelee && ctx.skipBasicMelee())) basicAttack();
    }
    syncOrbitTalismans();
    // 飛行黃符：揀咗「環身黃符」升級先開始飛出，開局冇
    const flyLv = lvl('orbit');
    if (flyLv > 0) {
      flyCd -= dt;
      if (flyCd <= 0) {
        flyCd = Math.max(0.42, 0.95 - flyLv * 0.06) * haste;
        shootFlyingTalismans();
      }
    }
    const fanOwned = (owned.weapons.nova || 0) > 0;
    const stormOwned = (owned.weapons.summon || 0) > 0;
    if (fanOwned && !fanWasOwned) cd.fan = 1.2; // 升級解鎖後先開始倒數，未擁有唔發射
    if (stormOwned && !stormWasOwned) cd.storm = 2.4;
    fanWasOwned = fanOwned;
    stormWasOwned = stormOwned;
    if (fanOwned) {
      cd.fan -= dt;
      if (cd.fan <= 0) {
        cd.fan = CD_FAN * haste * (evo('nova') ? 0.75 : 1);
        throwFan();
      }
    }
    if (stormOwned) {
      cd.storm -= dt;
      if (cd.storm <= 0) {
        cd.storm = CD_STORM * haste * (evo('summon') ? 0.75 : 1);
        startStorm();
      }
    }

    // 劍弧淡出
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i];
      a.life -= dt;
      const k = Math.max(0, a.life / a.max);
      a.m.material.opacity = 0.9 * k; a.m2.material.opacity = 0.55 * k;
      a.m.rotation.z -= dt * 3.0; if (a.m2.visible) a.m2.rotation.z -= dt * 3.0;
      if (a.life <= 0) { scene.remove(a.m); scene.remove(a.m2); a.m.geometry.dispose(); a.m2.geometry.dispose(); arcs.splice(i, 1); }
    }
    // 雷電淡出
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]; b.life -= dt;
      if (b.life <= 0) { scene.remove(b.grp); bolts.splice(i, 1); }
      else b.grp.visible = Math.floor(b.life * 40) % 2 === 0 || b.life > b.max * 0.5;
    }
    for (let i = pillars.length - 1; i >= 0; i--) {
      const p = pillars[i]; p.life -= dt;
      const k = Math.max(0, p.life / p.max);
      p.grp.children[0].material.opacity = 0.75 * k;
      if (p.life <= 0) { scene.remove(p.grp); pillars.splice(i, 1); }
    }
    // 環身黃符：持續繞身，碰到就傷害同擊退
    for (const o of orbiters) {
      o.a = (o.a || 0) + dt * 3.4;
      const ang = o.a + (o.slot / Math.max(1, o.n)) * Math.PI * 2;
      o.m.position.set(P.x + Math.cos(ang) * o.r, P.y + 1.05 + Math.sin(o.a * 2.2) * 0.06, P.z + Math.sin(ang) * o.r);
      // 朝向喺 onBeforeRender 跟渲染鏡頭，保持畫面直立
      const flick = 1 + Math.sin(o.a * 5 + (o.slot || 0)) * 0.035;
      o.m.scale.set(flick, flick, 1);
      const flameSet = orbitFlameTex[(o.slot || 0) % orbitFlameTex.length];
      const fr = Math.floor(o.a * 2.4) % flameSet.length;
      if (o.m.material.map !== flameSet[fr]) {
        o.m.material.map = flameSet[fr];
        o.m.material.needsUpdate = true;
      }
      const odmg = 4 + lvl('orbit') * 1.8;
      for (const [e, left] of [...o.hitCd]) {
        const nl = left - dt;
        if (nl <= 0 || !e.alive) o.hitCd.delete(e); else o.hitCd.set(e, nl);
      }
      for (const e of enemies) {
        if (!e.alive || o.hitCd.has(e)) continue;
        if (Math.hypot(e.x - o.m.position.x, e.z - o.m.position.z) < 0.85 * reach() + ENEMY_TYPES[e.type].r * 0.6 && Math.abs(e.y - P.y) < 2.8) {
          o.hitCd.set(e, 0.45);
          const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1;
          damageEnemy(e, odmg, dx / d * 6.5, dz / d * 6.5);
          statsCount.knockbacks++;
        }
      }
    }
    // 飛行黃符
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      f.life -= dt;
      if (f.target && f.target.alive) { f.tx = f.target.x; f.ty = f.target.y + 1.1; f.tz = f.target.z; }
      const dx = f.tx - f.m.position.x, dy = f.ty - f.m.position.y, dz = f.tz - f.m.position.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      const spd = 18;
      const step = Math.min(dist, spd * dt);
      f.m.position.x += dx / dist * step;
      f.m.position.y += dy / dist * step;
      f.m.position.z += dz / dist * step;
      f.spin += dt * 10;
      if (camera) f.m.quaternion.copy(camera.quaternion);
      else f.m.rotation.set(0.15, Math.atan2(dx, dz), Math.sin(f.spin) * 0.35);
      f.m.rotateZ(Math.sin(f.spin) * 0.25);
      f.trail = (f.trail || 0) + dt;
      if (f.trail > 0.04) { f.trail = 0; addSpark(f.m.position.x, f.m.position.y, f.m.position.z); }
      let hit = false;
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - f.m.position.x, e.z - f.m.position.z) < 0.7 + ENEMY_TYPES[e.type].r && Math.abs((e.y + 0.8) - f.m.position.y) < 2.2) {
          const kx = (e.x - P.x), kz = (e.z - P.z), kd = Math.hypot(kx, kz) || 1;
          damageEnemy(e, f.dmg, kx / kd * 3.2, kz / kd * 3.2);
          particles.burst(e.x, e.y + 1, e.z, 6, 0xffe27a, 3);
          statsCount.flyHits = (statsCount.flyHits || 0) + 1;
          statsCount.knockbacks++;
          hit = true;
          break;
        }
      }
      if (hit || f.life <= 0 || dist < 0.35) {
        scene.remove(f.m);
        flyers.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.m.scale.setScalar(Math.max(0.05, s.life / 0.28));
      if (s.life <= 0) { scene.remove(s.m); sparks.splice(i, 1); }
    }
    updateTurbans(dt);
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.life -= dt;
      const spd = 16;
      w.x += Math.sin(w.aim) * spd * dt;
      w.z += Math.cos(w.aim) * spd * dt;
      const gy = world.groundAt(w.x, w.z, P.y + 2);
      w.grp.position.set(w.x, (gy >= 0 ? gy : P.y) + 1.25, w.z);
      if (camera) w.grp.quaternion.copy(camera.quaternion);
      else w.grp.rotation.y = w.aim;
      const k = Math.max(0, w.life / w.max);
      w.grp.children[0].material.opacity = 0.92 * k;
      w.grp.children[1].material.opacity = 0.75 * k;
      const grow = (1 + (1 - k) * 0.8) * (stats.area || 1);
      w.grp.scale.set(grow, grow, grow);
      for (const e of enemies) {
        if (!e.alive || w.hit.has(e)) continue;
        const d = Math.hypot(e.x - w.x, e.z - w.z);
        if (d < 1.7 * reach() + ENEMY_TYPES[e.type].r && Math.abs(e.y - P.y) < 3.2) {
          w.hit.add(e);
          const dx = e.x - P.x, dz = e.z - P.z, dd = Math.hypot(dx, dz) || 1;
          damageEnemy(e, w.dmg, dx / dd * 5, dz / dd * 5);
          statsCount.waveHits = (statsCount.waveHits || 0) + 1;
          statsCount.knockbacks++;
          particles.burst(e.x, e.y + 1, e.z, 5, 0xfff1a8, 3);
        }
      }
      if (w.life <= 0) {
        scene.remove(w.grp);
        waves.splice(i, 1);
      }
    }
    // 扇形符：貼地一陣再爆雷柱
    for (let i = fans.length - 1; i >= 0; i--) {
      const f = fans[i];
      f.t += dt;
      const pulse = 1 + Math.sin(f.t * 18) * 0.12;
      f.tele.scale.setScalar(1.6 * reach() * pulse * (0.7 + 0.5 * f.t / f.delay));
      f.m.position.y = f.y + 0.06 + Math.sin(f.t * 10) * 0.02;
      if (f.t >= f.delay) {
        lightningPillar(f.x, f.y, f.z, 0.38 * reach(), 12, 0.55);
        cam.shake = Math.max(cam.shake, 0.25);
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - f.x, e.z - f.z);
          if (d < f.r + ENEMY_TYPES[e.type].r && Math.abs(e.y - f.y) < 3.5) {
            damageEnemy(e, f.dmg, (e.x - f.x) / (d || 1) * 9, (e.z - f.z) / (d || 1) * 9);
            statsCount.fanHits++; statsCount.knockbacks++;
          }
        }
        particles.burst(f.x, f.y + 0.5, f.z, 10, 0xd8f0ff, 4);
        scene.remove(f.m); scene.remove(f.tele);
        fans.splice(i, 1);
      }
    }
    // 大雷暴
    if (storm) {
      storm.t += dt;
      storm.next -= dt;
      if (storm.next <= 0) {
        storm.next = 0.16;
        storm.strikes++;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * storm.r;
        const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
        const gy = world.groundAt(x, z, P.y + 3);
        const y = gy >= 0 ? gy : P.y;
        lightningPillar(x, y, z, 0.32, 13, 0.42);
        cam.shake = Math.max(cam.shake, 0.55);
        if (storm.strikes % 2 === 0 && ctx.flashScreen) ctx.flashScreen();
        for (const e of enemies) {
          if (!e.alive) continue;
          const dd = Math.hypot(e.x - x, e.z - z);
          if (dd < 2.4 * reach() && Math.abs(e.y - y) < 4) {
            damageEnemy(e, storm.dmg, (e.x - P.x) / (Math.hypot(e.x - P.x, e.z - P.z) || 1) * 12, (e.z - P.z) / (Math.hypot(e.x - P.x, e.z - P.z) || 1) * 12);
            statsCount.stormHits++; statsCount.knockbacks++;
          }
        }
      }
      // 範圍內持續推開
      if (storm.strikes % 3 === 0) {
        for (const e of enemies) {
          if (!e.alive) continue;
          const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
          if (d < storm.r && Math.abs(e.y - P.y) < 4) { e.kx += dx / (d || 1) * 2.2; e.kz += dz / (d || 1) * 2.2; }
        }
      }
      if (storm.t >= storm.dur) storm = null;
    }
    for (let i = stormFalls.length - 1; i >= 0; i--) {
      const s = stormFalls[i];
      s.m.position.y -= s.vy * dt;
      s.m.rotation.z += s.spin * dt;
      s.m.rotation.y += dt * 2;
      const gy = world.groundAt(s.m.position.x, s.m.position.z, s.m.position.y + 1);
      if (s.m.position.y < (gy >= 0 ? gy : P.y) + 0.1) { scene.remove(s.m); stormFalls.splice(i, 1); }
    }
  }

  function hud() {
    return {
      fanLeft: Math.max(0, cd.fan), fanMax: CD_FAN * stats.cooldown,
      stormLeft: Math.max(0, cd.storm), stormMax: CD_STORM * stats.cooldown,
    };
  }

  return { get turbanSwings() { return turbans.map(a => ({swing:+a.swing.toFixed(2), armX:+a.m.userData.armPivot.rotation.x.toFixed(2), armY:+a.m.userData.armPivot.rotation.y.toFixed(2), armZ:+a.m.userData.armPivot.rotation.z.toFixed(2), leg:+a.m.userData.legL.rotation.x.toFixed(2), x:+a.x.toFixed(2), z:+a.z.toFixed(2), face:+a.face.toFixed(2), y:+a.y.toFixed(2)})); }, get waves() { return waves.map(w => ({x:+w.x.toFixed(2), z:+w.z.toFixed(2), life:+w.life.toFixed(2)})); }, get flyers() { return flyers.map(f => ({x:+f.m.position.x.toFixed(2), y:+f.m.position.y.toFixed(2), z:+f.m.position.z.toFixed(2), life:+f.life.toFixed(2), visible:f.m.visible})); }, update, hud, statsCount, triggerFan: () => { cd.fan = 0; }, triggerStorm: () => { cd.storm = 0; }, get stormActive() { return !!storm; } };
}
