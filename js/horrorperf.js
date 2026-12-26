import * as THREE from 'three';
import { mergeGeometries } from '../node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

// 恐怖區域效能優化：合併靜態道具、減少點光源同投影物件，唔改外觀
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(120,255,190,0.85)');
  grd.addColorStop(0.35, 'rgba(70,230,150,0.38)');
  grd.addColorStop(1, 'rgba(40,200,130,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function optimizeHorror(scene, world, renderer) {
  const hz = scene.getObjectByName('horror-zone');
  if (!hz) return null;
  const anim = world.horrorAnim || { trees: [], lions: [], lanterns: [], cloths: [], ships: [], decoChests: [] };
  const stats = { mergedFrom: 0, mergedTo: 0, removedPointLights: 0, keptPointLights: 0, shadowCastersOff: 0 };

  // ---- 點光源：只保留祭壇、城門、鬼船入口各一盞綠鬼火 ----
  const keepTargets = [new THREE.Vector3(0, 8, -15), new THREE.Vector3(0, 6, -53), null];
  const ship = hz.getObjectByName('ghost-ship');
  // 入口喺船北側門口
  keepTargets[2] = new THREE.Vector3(0, 13.5, 43);
  const points = [];
  scene.traverse(o => { if (o.isPointLight) points.push(o); });
  const kept = new Set();
  for (const t of keepTargets) {
    let best = null, bd = Infinity;
    for (const p of points) {
      if (kept.has(p) || p.parent?.name === 'horrorFx') continue;
      const wp = new THREE.Vector3(); p.getWorldPosition(wp);
      const d = wp.distanceTo(t);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) kept.add(best);
  }
  const glowTex = glowTexture();
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x7dffbe, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const glowGeo = new THREE.PlaneGeometry(7, 7);
  const glowGeos = [];
  const removedLights = [];
  for (const p of points) {
    if (kept.has(p)) continue;
    const wp = new THREE.Vector3(); p.getWorldPosition(wp);
    // 原本有發光嘅燈（燈籠、鬼火）補一塊平價地面光暈，保持綠色光感
    if (p.intensity > 0.5 || p.parent === hz) {
      const g = new THREE.Mesh(glowGeo, glowMat);
      g.rotation.x = -Math.PI / 2;
      const gy = world.groundAt(wp.x, wp.z, wp.y, 3);
      g.position.set(wp.x, (Number.isFinite(gy) ? gy : wp.y - 1.5) + 0.08, wp.z);
      g.renderOrder = 2;
      g.userData.perfGlow = true;
      hz.add(g);
    }
    removedLights.push(p);
  }
  for (const p of removedLights) {
    if (p.parent?.name === 'horrorFx') { p.visible = false; p.intensity = 0; }
    else p.parent?.remove(p);
    stats.removedPointLights++;
  }
  stats.keptPointLights = kept.size;
  if (world.horrorLights) world.horrorLights.lights = world.horrorLights.lights.filter(l => kept.has(l));
  for (const L of anim.lanterns) if (L.light && !kept.has(L.light)) L.light = null;
  // 閃電：改用環境光瞬間增強，唔再加點光源
  const fxRoot = scene.getObjectByName('horrorFx');
  let flash = null;
  if (fxRoot) fxRoot.traverse(o => { if (o.isPointLight && o.distance > 100) flash = o; });
  const amb = [];
  hz.traverse(o => { if (o.isAmbientLight) amb.push(o); });
  if (flash) {
    flash.visible = false;
    const base = amb.map(a => a.intensity);
    const tick = () => {
      const on = flash.intensity > 1;
      amb.forEach((a, i) => { a.intensity = on ? base[i] + 1.6 : base[i]; });
      requestAnimationFrame(tick);
    };
    tick();
  }
  // 開箱暖光：用原本金色光環，點光源保持隱藏
  if (fxRoot) fxRoot.traverse(o => { if (o.isPointLight) o.visible = false; });

  // ---- 動態物件唔合併 ----
  const dynamic = new Set();
  const mark = (root) => { if (!root) return; root.traverse(o => dynamic.add(o)); dynamic.add(root); };
  for (const t of anim.trees) mark(t);
  for (const L of anim.lions) mark(L.obj);
  for (const c of anim.cloths) dynamic.add(c);
  for (const L of anim.lanterns) dynamic.add(L.lamp);
  for (const c of world.chests || []) mark(c.group);
  for (const d of anim.decoChests || []) mark(d.obj);
  for (const s of anim.ships) mark(s);

  scene.updateMatrixWorld(true);
  const buckets = new Map();
  const merged = [];
  hz.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    if (dynamic.has(o)) return;
    if (o.userData.perfGlow) return;
    if (Array.isArray(o.material)) return;
    if (!o.visible) return;
    if (o.material.isShaderMaterial) return;
    const g = o.geometry;
    if (!g || !g.attributes.position) return;
    // 只合併一般網格
    const key = [o.material.uuid, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, g.index ? 1 : 0, Object.keys(g.attributes).sort().join(','), o.renderOrder, o.material.transparent ? 1 : 0].join('|');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  const invRoot = new THREE.Matrix4().copy(hz.matrixWorld).invert();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = [];
    for (const m of list) {
      let g = m.geometry.clone();
      const rel = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(rel);
      geos.push(g);
    }
    const mergedGeo = mergeGeometries(geos, false);
    if (!mergedGeo) continue;
    const src = list[0];
    const mm = new THREE.Mesh(mergedGeo, src.material);
    mm.castShadow = src.castShadow;
    mm.receiveShadow = src.receiveShadow;
    mm.renderOrder = src.renderOrder;
    mm.name = 'horror-merged';
    hz.add(mm);
    for (const m of list) m.parent.remove(m);
    stats.mergedFrom += list.length;
    stats.mergedTo++;
    merged.push(mm);
  }

  // ---- 細小道具唔投影，保留大物件陰影 ----
  hz.traverse(o => {
    if (!o.isMesh || !o.castShadow) return;
    if (!o.geometry) return;
    o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) : 0;
    if (o.name !== 'horror-merged' && r < 1.2) { o.castShadow = false; stats.shadowCastersOff++; }
  });
  for (const mm of merged) {
    // 合併後按材質：發光細件唔使投影
    if (mm.material && mm.material.emissive && mm.material.emissiveIntensity > 1.5) { mm.castShadow = false; stats.shadowCastersOff++; }
  }

  // ---- 靜態物件唔再每格更新矩陣 ----
  scene.updateMatrixWorld(true);
  hz.traverse(o => {
    if (dynamic.has(o)) return;
    if (o.isLight) return;
    if (o === hz) return;
    o.matrixAutoUpdate = false;
  });

  // ---- 手機像素比上限 ----
  if (renderer) {
    const small = Math.min(innerWidth, innerHeight) < 500 || matchMedia('(pointer: coarse)').matches;
    const cap = small ? 1.25 : 1.5;
    if (renderer.getPixelRatio() > cap) renderer.setPixelRatio(cap);
  }
  stats.glowAdded = glowGeos.length;

  // ---- 再優化：共用材質、合併地面光暈、重複模型同圓影用 InstancedMesh ----
  const sigOf = (m) => {
    const parts = [m.type, m.name, m.color ? m.color.getHexString() : '', m.emissive ? m.emissive.getHexString() : '', m.emissiveIntensity,
      m.map ? m.map.uuid : '', m.bumpMap ? m.bumpMap.uuid : '', m.normalMap ? m.normalMap.uuid : '', m.emissiveMap ? m.emissiveMap.uuid : '',
      m.roughness, m.metalness, m.bumpScale, m.transparent, m.opacity, m.side, m.depthWrite, m.alphaTest, m.vertexColors, m.blending,
      m.flatShading, m.fog, m.toneMapped, !!m.skinning];
    return parts.join('|');
  };
  const canon = new Map();
  let shared = 0;
  scene.traverse(o => {
    if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (m.isShaderMaterial) return;
    const k = sigOf(m);
    if (!canon.has(k)) canon.set(k, m);
    else if (canon.get(k) !== m) { o.material = canon.get(k); shared++; }
  });
  stats.sharedMaterialSlots = shared;

  // 地面光暈合併成一個網格
  {
    const glows = [];
    hz.traverse(o => { if (o.isMesh && o.userData.perfGlow) glows.push(o); });
    if (glows.length > 1) {
      hz.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(hz.matrixWorld).invert();
      const geos = glows.map(m => { const g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return g; });
      const mg = mergeGeometries(geos, false);
      if (mg) {
        const mm = new THREE.Mesh(mg, glows[0].material);
        mm.renderOrder = glows[0].renderOrder;
        mm.name = 'horror-glow-merged';
        mm.matrixAutoUpdate = false;
        hz.add(mm);
        for (const g of glows) g.parent.remove(g);
        stats.glowMerged = glows.length;
      }
    }
  }

  const geoSig = (g) => {
    if (!g) return 'none';
    const pos = g.attributes && g.attributes.position;
    const n = pos ? pos.count : 0;
    const a = pos ? pos.array : [];
    let h = n >>> 0;
    const step = Math.max(1, Math.floor(a.length / 32));
    for (let i = 0; i < a.length; i += step) h = (Math.imul(h, 16777619) ^ Math.round(a[i] * 200)) >>> 0;
    return (g.type || '') + ':' + n + ':' + (g.index ? g.index.count : 0) + ':' + h;
  };
  const instanced = [];
  const instanceRoots = (roots, label) => {
    const groups = new Map();
    for (const root of roots) {
      if (!root) continue;
      root.updateMatrixWorld(true);
      root.traverse(o => {
        if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
        const key = [geoSig(o.geometry), o.material.uuid, o.castShadow ? 1 : 0, o.renderOrder].join('|');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      });
    }
    let saved = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const src = list[0];
      const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
      im.castShadow = src.castShadow;
      im.receiveShadow = src.receiveShadow;
      im.renderOrder = src.renderOrder;
      im.frustumCulled = false;
      im.name = 'horror-inst-' + label;
      list.forEach((o, i) => { im.setMatrixAt(i, o.matrixWorld); o.layers.set(31); });
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
      instanced.push({ im, srcs: list });
      saved += list.length - 1;
    }
    return saved;
  };
  stats.instancedTrees = instanceRoots(anim.trees, 'tree');
  stats.instancedLions = instanceRoots(anim.lions.map(L => L.obj), 'lion');
  stats.instancedCloths = instanceRoots(anim.cloths, 'cloth');
  stats.instancedLanterns = instanceRoots(anim.lanterns.map(L => L.lamp), 'lantern');
  const chestRoots = [];
  hz.traverse(o => { if (o.userData && o.userData.lidPoseDegrees !== undefined) chestRoots.push(o); });
  stats.instancedChests = instanceRoots(chestRoots, 'chest');
  {
    const fx = scene.getObjectByName('horrorFx');
    if (fx) {
      const fogs = fx.children.filter(o => o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.material && o.material.map);
      if (fogs.length > 1) {
        const m0 = fogs[0].material;
        for (const f of fogs) f.material = m0;
        stats.instancedFog = instanceRoots(fogs, 'fog');
      }
    }
  }

  // 圓形 blob shadow：全部用同一個單位圓，按比例縮放
  {
    const fx = scene.getObjectByName('horrorFx');
    if (fx) {
      const discs = [];
      for (const c of fx.children) if (c.isMesh && c.geometry && c.geometry.type === 'CircleGeometry' && c.material && c.material.color && c.material.color.getHex() === 0x000000) discs.push(c);
      if (discs.length > 1) {
        const unit = new THREE.CircleGeometry(1, 16);
        const im = new THREE.InstancedMesh(unit, discs[0].material, discs.length);
        im.renderOrder = discs[0].renderOrder;
        im.frustumCulled = false;
        im.name = 'horror-inst-shadow';
        scene.add(im);
        for (const d of discs) d.layers.set(31);
        instanced.push({ im, srcs: discs, discs: true });
        stats.instancedShadows = discs.length;
      }
    }
  }

  const _m = new THREE.Matrix4();
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const _wp = new THREE.Vector3();
  const _sv = new THREE.Vector3();
  const syncInstances = () => {
    for (const it of instanced) {
      const srcs = it.srcs;
      for (let i = 0; i < srcs.length; i++) {
        const o = srcs[i];
        let vis = o.visible;
        let par = o.parent;
        while (vis && par) { if (!par.visible) vis = false; par = par.parent; }
        if (!vis) { it.im.setMatrixAt(i, _zero); continue; }
        o.updateWorldMatrix(true, false);
        if (it.discs) {
          const rad = (o.geometry.parameters && o.geometry.parameters.radius) || 1;
          _m.copy(o.matrixWorld).scale(_sv.set(rad, rad, rad));
          it.im.setMatrixAt(i, _m);
        } else it.im.setMatrixAt(i, o.matrixWorld);
      }
      it.im.instanceMatrix.needsUpdate = true;
    }
    scene.traverse(o => { if ((o.isSkinnedMesh || (o.isMesh && o.parent && o.parent.isBone)) && o.castShadow) o.castShadow = false; });
  };
  syncInstances();
  scene.onBeforeRender = syncInstances;

  // ---- 投影：細件同重複道具唔投影，只留地形、城門、祭壇、鬼船、平台牆 ----
  let castersOff = 0;
  const noShadowRoots = [...anim.trees, ...anim.lions.map(L => L.obj), ...(world.chests || []).map(c => c.group), ...(anim.decoChests || []).map(d => d.obj)];
  for (const r of noShadowRoots) if (r) r.traverse(o => { if (o.isMesh && o.castShadow) { o.castShadow = false; castersOff++; } });
  for (const it of instanced) if (it.im.castShadow) { it.im.castShadow = false; }
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow || !o.geometry) return;
    o.geometry.computeBoundingSphere();
    const rr = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) : 0;
    if (rr < 3.0 && o.name !== 'ghost-ship') { o.castShadow = false; castersOff++; }
  });
  scene.traverse(o => {
    if ((o.isSkinnedMesh || (o.isMesh && o.parent && o.parent.isBone)) && o.castShadow) { o.castShadow = false; castersOff++; }
  });
  stats.shadowCastersOff += castersOff;
  // 陰影：較細陰影圖、普通 PCF，減少手機負擔
  scene.traverse(o => {
    if (o.isDirectionalLight && o.castShadow) {
      if (o.shadow.mapSize.x > 512) { o.shadow.mapSize.set(512, 512); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }
    }
  });
  if (renderer) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const small = Math.min(innerWidth, innerHeight) < 500 || matchMedia('(pointer: coarse)').matches;
    const cap = small ? 1.0 : 1.25;
    if (renderer.getPixelRatio() > cap) renderer.setPixelRatio(cap);
    stats.pixelRatio = renderer.getPixelRatio();
  }

  world.horrorPerf = stats;
  return stats;
}
