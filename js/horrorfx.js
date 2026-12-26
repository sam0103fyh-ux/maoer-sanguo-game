import * as THREE from 'three';

function iconSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,16,14,0.72)';
  g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
  g.strokeStyle = color; g.lineWidth = 8; g.stroke();
  g.fillStyle = color;
  g.font = 'bold 64px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(1.6, 1.6, 1);
  sp.renderOrder = 20;
  return sp;
}

function shadowDisc(r) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

function splitChestLid(root) {
  const lids = [];
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse(o => { if (o.isMesh && o.geometry) meshes.push(o); });
  for (const mesh of meshes) {
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const pos = geo.attributes.position;
    const body = [], lid = [];
    const cut = 1.18;
    for (let i = 0; i < pos.count; i += 3) {
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const dst = cy > cut ? lid : body;
      for (let k = 0; k < 3; k++) dst.push(i + k);
    }
    if (lid.length < 9 || body.length < 9) continue;
    const make = (ids) => {
      const g = new THREE.BufferGeometry();
      for (const name of Object.keys(geo.attributes)) {
        const attr = geo.attributes[name];
        const arr = new Float32Array(ids.length * attr.itemSize);
        for (let n = 0; n < ids.length; n++) {
          for (let k = 0; k < attr.itemSize; k++) arr[n * attr.itemSize + k] = attr.array[ids[n] * attr.itemSize + k];
        }
        g.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize));
      }
      g.computeVertexNormals();
      return g;
    };
    mesh.geometry = make(body);
    const lidMesh = new THREE.Mesh(make(lid), mesh.material);
    const pivot = new THREE.Group();
    pivot.position.set(0, cut, -0.85);
    lidMesh.position.set(0, -cut, 0.85);
    pivot.add(lidMesh);
    mesh.parent.add(pivot);
    lids.push(pivot);
  }
  return lids;
}

export function createHorrorFx(api) {
  const { scene, world, P, hero, enemies, camera } = api;
  const anim = world.horrorAnim || { trees: [], lions: [], lanterns: [], cloths: [], ships: [], decoChests: [] };
  const root = new THREE.Group();
  root.name = 'horrorFx';
  scene.add(root);

  const prompt = document.createElement('button');
  prompt.id = 'horrorPrompt';
  prompt.type = 'button';
  prompt.style.cssText = 'position:absolute;left:50%;bottom:16%;transform:translateX(-50%);display:none;z-index:30;font-size:20px;padding:10px 16px;border-radius:10px;border:2px solid #f0d27a;background:rgba(10,18,16,.82);color:#ffe9a8;font-family:sans-serif;';
  document.body.appendChild(prompt);

  const rewardEl = document.createElement('div');
  rewardEl.id = 'horrorReward';
  rewardEl.style.cssText = 'position:absolute;left:50%;top:28%;transform:translateX(-50%);display:none;z-index:31;font-size:28px;padding:8px 18px;border-radius:8px;background:rgba(0,0,0,.62);color:#ffe08a;font-family:sans-serif;text-align:center;pointer-events:none;';
  document.body.appendChild(rewardEl);
  let rewardT = 0;
  const showReward = (txt) => { rewardEl.textContent = txt; rewardEl.style.display = 'block'; rewardT = 3.2; };

  let actx = null;
  const ac = () => {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  const creak = () => {
    const ctx = ac();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.45);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.52);
  };
  const chime = () => {
    const ctx = ac();
    [660, 880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t0 = ctx.currentTime + 0.12 + i * 0.08;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      o.connect(g).connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.6);
    });
  };
  const thunder = () => {
    const ctx = ac();
    const len = ctx.sampleRate * 1.4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  };

  // gameplay chests + decorative uploaded chests + special deck chest
  const chests = [];
  for (const c of world.chests) chests.push(c);
  for (const d of anim.decoChests || []) {
    const c = { x: d.x, y: d.y, z: d.z, opened: false, group: d.obj, lid: new THREE.Object3D(), special: false, deco: true };
    d.obj.add(c.lid);
    chests.push(c);
  }
  for (const c of chests) {
    c.lids = splitChestLid(c.group);
    c.lidT = 0;
    const ic = iconSprite('箱', c.special ? '#ffd36a' : '#9dffc8');
    ic.position.set(c.x, c.y + 2.6, c.z);
    ic.visible = false;
    root.add(ic);
    c.icon = ic;
    const glow = new THREE.PointLight(0xffc45a, 0, 8, 1.6);
    glow.position.set(c.x, c.y + 1.2, c.z);
    root.add(glow);
    c.glow = glow;
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 20), new THREE.MeshBasicMaterial({ color: 0xffc45a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(c.x, c.y + 0.06, c.z);
    root.add(rim);
    c.rim = rim;
  }

  const altar = { x: 0, y: 4, z: -15, cd: 0, icon: iconSprite('壇', '#8dffc0') };
  altar.icon.position.set(0, 8.2, -15);
  altar.icon.visible = false;
  root.add(altar.icon);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.1, 32), new THREE.MeshBasicMaterial({ color: 0x4dffb0, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 4.08, -15);
  root.add(ring);
  altar.ring = ring;
  const altarFlame = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.85 }));
  altarFlame.position.set(0, 6.6, -15);
  root.add(altarFlame);

  // 石獅只係靜態裝飾：冇浮動「獅」圖示、冇喚醒／守護／冷卻
  const lions = (anim.lions || []).map((L, i) => ({ ...L, phase: i }));

  const trees = [];
  for (const t of anim.trees) trees.push(t);
  const peaches = [];
  let peachTimer = 4;

  const shadows = [];
  const addShadow = (r, get) => {
    const m = shadowDisc(r);
    root.add(m);
    shadows.push({ m, get });
  };
  addShadow(0.7, () => ({ x: P.x, y: P.y, z: P.z }));
  for (const c of chests) addShadow(1.1, () => ({ x: c.x, y: c.y, z: c.z }));
  addShadow(2.2, () => ({ x: 0, y: 4, z: -15 }));
  addShadow(3.2, () => ({ x: 0, y: 0, z: -55 }));
  for (const L of lions) addShadow(1.2, () => ({ x: L.x, y: L.y, z: L.z }));
  for (const t of trees) addShadow(1.6, () => ({ x: t.position.x, y: t.position.y, z: t.position.z }));
  for (const s of anim.ships) addShadow(16, () => ({ x: s.position.x, y: s.position.y + 0.2, z: s.position.z }));

  const enemyShadows = [];
  for (let i = 0; i < 24; i++) {
    const m = shadowDisc(0.7);
    m.visible = false;
    root.add(m);
    enemyShadows.push(m);
  }

  // low fog wisps
  const fogs = [];
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = 256; fogCanvas.height = 128;
  const fg = fogCanvas.getContext('2d');
  const grd = fg.createRadialGradient(128, 64, 8, 128, 64, 120);
  grd.addColorStop(0, 'rgba(186, 236, 214, 0.85)');
  grd.addColorStop(0.45, 'rgba(150, 214, 196, 0.38)');
  grd.addColorStop(1, 'rgba(120, 190, 176, 0)');
  fg.fillStyle = grd;
  fg.fillRect(0, 0, 256, 128);
  const fogTex = new THREE.CanvasTexture(fogCanvas);
  const fogMat = new THREE.MeshBasicMaterial({ map: fogTex, color: 0xc8f3e4, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), fogMat.clone());
    m.rotation.x = -Math.PI / 2;
    m.position.set(-48 + i * 11, 0.7, -16 + (i % 4) * 12);
    if (i < 4) m.position.set(-18 + i * 12, 0.8, 18 + (i % 2) * 10);
    m.renderOrder = 2;
    root.add(m);
    fogs.push(m);
  }

  // sail / chain proxies attached to ships so motion is visible and measurable
  const sails = [];
  const chains = [];
  for (const s of anim.ships) {
    const sailCanvas = document.createElement('canvas');
    sailCanvas.width = 128; sailCanvas.height = 192;
    const sg = sailCanvas.getContext('2d');
    sg.fillStyle = 'rgba(78, 112, 104, 0.0)';
    sg.fillRect(0, 0, 128, 192);
    sg.fillStyle = 'rgba(92, 128, 116, 0.78)';
    sg.beginPath();
    sg.moveTo(18, 8); sg.lineTo(112, 16); sg.lineTo(104, 150); sg.lineTo(70, 176); sg.lineTo(28, 158);
    sg.closePath(); sg.fill();
    sg.strokeStyle = 'rgba(170, 220, 200, 0.55)'; sg.lineWidth = 3;
    sg.stroke();
    const sailTex = new THREE.CanvasTexture(sailCanvas);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.2), new THREE.MeshBasicMaterial({ map: sailTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    sail.position.set(6.4, 9.2, 0.4);
    sail.visible = true;
    s.add(sail);
    sails.push(sail);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5, 5), new THREE.MeshStandardMaterial({ color: 0x889088, metalness: 0.6, roughness: 0.4 }));
    chain.position.set(2.2, 6, 1.2);
    s.add(chain);
    chains.push(chain);
  }

  const flash = new THREE.PointLight(0xddeeff, 0, 220, 1.2);
  flash.position.set(0, 40, 0);
  root.add(flash);
  let lightningT = 6;
  let flashT = 0;

  let buffT = 0;
  let near = null;
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 820;

  const bursts = [];
  const burst = (x, y, z, color, n) => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      vel.push([(Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6]);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.28, transparent: true, opacity: 1, depthWrite: false }));
    root.add(pts);
    bursts.push({ pts, vel, life: 0.9 });
  };

  const floatText = (x, y, z, text) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#b6ffcf';
    g.font = 'bold 36px sans-serif';
    g.textAlign = 'center';
    g.fillText(text, 128, 44);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.scale.set(3.2, 0.8, 1);
    sp.position.set(x, y, z);
    root.add(sp);
    bursts.push({ pts: sp, vel: null, life: 1.4, rise: true });
  };

  function grantChest(c) {
    const special = !!c.special;
    const roll = Math.floor(Math.random() * 5);
    let name = '';
    if (roll === 0) {
      const got = api.grantWeapon(special);
      name = special ? '鬼船寶箱：新武器 ' + got : '新武器：' + got;
    } else if (roll === 1) {
      const got = api.upgradeWeapon(special);
      name = special ? '鬼船寶箱：武器升級 ' + got : '武器升級：' + got;
    } else if (roll === 2) {
      const heal = special ? 70 : 35;
      P.hp = Math.min(P.maxHp, P.hp + heal);
      name = (special ? '鬼船寶箱：' : '') + '回復生命 +' + heal;
    } else if (roll === 3) {
      const xp = special ? 40 : 16;
      api.addXp(xp);
      name = (special ? '鬼船寶箱：' : '') + '經驗爆發 +' + xp;
    } else {
      buffT = special ? 22 : 12;
      name = (special ? '鬼船寶箱：' : '') + '疾風傷害加持';
    }
    c.reward = name;
    showReward(name);
  }

  function openChest(c) {
    if (c.opened) return;
    c.opened = true;
    c.lidT = 0.001;
    creak();
    setTimeout(chime, 180);
    burst(c.x, c.y + 1.1, c.z, 0x3dff9a, 28);
    burst(c.x, c.y + 1.2, c.z, 0xffd36a, 28);
    grantChest(c);
  }

  function activateAltar() {
    if (altar.cd > 0) return;
    altar.cd = 28;
    api.showLevelUp();
  }


  function tryInteract() {
    if (!near || api.state() !== 'play') return;
    if (near.kind === 'chest') openChest(near.ref);
    else if (near.kind === 'altar') activateAltar();
  }
  prompt.addEventListener('click', (e) => { e.preventDefault(); tryInteract(); });
  prompt.addEventListener('touchstart', (e) => { e.preventDefault(); tryInteract(); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyE') tryInteract();
  });

  const probes = {};
  window.__horrorFx = {
    chests, altar, lions, probes,
    openNearest() { tryInteract(); },
    forceChest(i) { if (chests[i]) openChest(chests[i]); },
    forceAltar() { activateAltar(); },
    sample() {
      return {
        tree: trees[0] ? trees[0].rotation.z : null,
        cloth: anim.cloths[0] ? anim.cloths[0].rotation.z : null,
        lantern: anim.lanterns[0] ? anim.lanterns[0].lamp.material.emissiveIntensity : null,
        flame: altarFlame.scale.x,
        sail: sails[0] ? sails[0].rotation.y : null,
        chain: chains[0] ? chains[0].rotation.z : null,
        fog: fogs[0] ? fogs[0].position.x : null,
        chestOpen: chests.filter(c => c.opened).length,
        reward: rewardEl.textContent,
        lid: chests[0] && chests[0].lids[0] ? chests[0].lids[0].rotation.x : null,
      };
    },
  };

  let t = 0;
  function update(dt) {
    t += dt;
    if (rewardT > 0) { rewardT -= dt; if (rewardT <= 0) rewardEl.style.display = 'none'; }
    if (buffT > 0) {
      buffT -= dt;
      api.stats.speed = (1 + 0.08 * (api.owned.passives.speed || 0)) * 1.35;
      api.stats.damage = (1 + 0.12 * (api.owned.passives.might || 0)) * 1.4;
    } else if (buffT <= 0 && buffT > -dt) {
      api.stats.speed = 1 + 0.08 * (api.owned.passives.speed || 0);
    }

    for (const tr of trees) tr.rotation.z = Math.sin(t * 0.7 + tr.position.x * 0.05) * 0.045;
    for (let i = 0; i < anim.cloths.length; i++) {
      const cl = anim.cloths[i];
      cl.rotation.z = Math.sin(t * 2.2 + i) * 0.18;
      cl.rotation.y = Math.sin(t * 1.4 + i * 0.7) * 0.25;
    }
    anim.lanterns.forEach((L, i) => {
      const f = 1.6 + Math.sin(t * 7 + i * 1.7) * 0.9 + Math.sin(t * 13 + i) * 0.35;
      if (L.lamp.material) L.lamp.material.emissiveIntensity = f;
      if (L.light && i % 3 === 0) L.light.intensity = 6 + f * 2.2;
    });
    const pulse = 1 + Math.sin(t * 5.5) * 0.28;
    altarFlame.scale.setScalar(pulse);
    altarFlame.material.opacity = 0.55 + Math.sin(t * 5.5) * 0.3;
    ring.material.opacity = altar.cd > 0 ? 0.25 : 0.55 + Math.sin(t * 3) * 0.25;
    ring.rotation.z = t * 0.4;
    sails.forEach((s, i) => { s.rotation.y = Math.sin(t * 0.6 + i) * 0.12; s.rotation.z = Math.sin(t * 0.45 + i) * 0.05; });
    chains.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.3 + i) * 0.22; });
    fogs.forEach((f, i) => {
      f.position.x += dt * (0.7 + (i % 3) * 0.25);
      if (f.position.x > 70) f.position.x = -70;
      f.position.z += Math.sin(t * 0.3 + i) * dt * 0.4;
      const gy = world.groundAt(f.position.x, f.position.z);
      f.position.y = (gy > -5 ? gy : 0) + 0.55;
    });

    lightningT -= dt;
    if (lightningT <= 0) {
      lightningT = 7 + Math.random() * 8;
      flashT = 0.18;
      setTimeout(thunder, 400);
    }
    if (flashT > 0) { flashT -= dt; flash.intensity = 80; }
    else flash.intensity = 0;

    for (const c of chests) {
      if (c.lidT > 0 && c.lidT < 1) {
        c.lidT = Math.min(1, c.lidT + dt * 6);
        for (const lid of c.lids) lid.rotation.x = -1.25 * c.lidT;
      }
      if (c.opened) {
        c.glow.intensity = 10 + Math.sin(t * 3) * 2;
        c.rim.material.opacity = 0.7;
      }
      c.icon.position.y = c.y + 2.5 + Math.sin(t * 2.4) * 0.15;
    }

    if (altar.cd > 0) altar.cd -= dt;
    peachTimer -= dt;
    if (peachTimer <= 0 && trees.length) {
      peachTimer = 7;
      const tr = trees[Math.floor(Math.random() * trees.length)];
      const px = tr.position.x + (Math.random() - 0.5) * 3;
      const pz = tr.position.z + 2.2;
      const py = world.groundAt(px, pz);
      const peach = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff8aa0, emissive: 0xff6688, emissiveIntensity: 1.6 }));
      peach.position.set(px, (py > -5 ? py : 0) + 0.45, pz);
      root.add(peach);
      peaches.push({ mesh: peach, x: px, z: pz, y: peach.position.y });
    }
    for (let i = peaches.length - 1; i >= 0; i--) {
      const p = peaches[i];
      p.mesh.position.y = p.y + Math.sin(t * 3) * 0.12;
      p.mesh.rotation.y += dt;
      if (Math.hypot(p.x - P.x, p.z - P.z) < 1.3 && Math.abs(p.y - P.y) < 2.2) {
        P.hp = Math.min(P.maxHp, P.hp + 18);
        floatText(p.x, p.y + 1.2, p.z, '回復生命 +18');
        root.remove(p.mesh);
        peaches.splice(i, 1);
      }
    }

    for (const b of bursts) {
      b.life -= dt;
      if (b.rise) b.pts.position.y += dt * 0.8;
      if (b.to) {
        b.pts.position.x += (b.to.x - b.pts.position.x) * Math.min(1, dt * 8);
        b.pts.position.y += (b.to.y - b.pts.position.y) * Math.min(1, dt * 8);
        b.pts.position.z += (b.to.z - b.pts.position.z) * Math.min(1, dt * 8);
      }
      if (b.vel && b.pts.geometry && b.pts.geometry.attributes.position) {
        const arr = b.pts.geometry.attributes.position.array;
        for (let i = 0; i < b.vel.length; i++) {
          arr[i * 3] += b.vel[i][0] * dt;
          arr[i * 3 + 1] += b.vel[i][1] * dt;
          arr[i * 3 + 2] += b.vel[i][2] * dt;
          b.vel[i][1] -= 6 * dt;
        }
        b.pts.geometry.attributes.position.needsUpdate = true;
        if (b.pts.material) b.pts.material.opacity = Math.max(0, b.life);
      }
    }
    for (let i = bursts.length - 1; i >= 0; i--) if (bursts[i].life <= 0) { root.remove(bursts[i].pts); bursts.splice(i, 1); }

    for (const s of shadows) {
      const p = s.get();
      s.m.position.set(p.x, p.y + 0.04, p.z);
    }
    let ei = 0;
    for (const e of enemies) {
      if (!e.alive || ei >= enemyShadows.length) continue;
      const m = enemyShadows[ei++];
      m.visible = true;
      m.position.set(e.x, e.y + 0.04, e.z);
    }
    for (; ei < enemyShadows.length; ei++) enemyShadows[ei].visible = false;

    // proximity
    near = null;
    let bestD = 3.2;
    const playing = api.state() === 'play';
    for (const c of chests) {
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      const close = !c.opened && d < 3.4 && Math.abs(c.y - P.y) < 3;
      c.icon.visible = close;
      if (close && d < bestD) { bestD = d; near = { kind: 'chest', ref: c, text: mobile ? '點此開寶箱' : '按 E 或點此開寶箱' }; }
    }
    const ad = Math.hypot(altar.x - P.x, altar.z - P.z);
    altar.icon.visible = ad < 6 && Math.abs(P.y - altar.y) < 4;
    if (altar.icon.visible && ad < 5.2 && ad < bestD + 2.2) {
      bestD = ad;
      near = { kind: 'altar', ref: altar, text: altar.cd > 0 ? '祭壇冷卻中' : (mobile ? '點此啟動祭壇' : '按 E 或點此啟動祭壇') };
    }
    if (near && playing) {
      prompt.style.display = 'block';
      prompt.textContent = near.text;
    } else prompt.style.display = 'none';
  }

  return { update };
}
