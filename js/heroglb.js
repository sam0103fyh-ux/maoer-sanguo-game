// 黃月英／關銀屏／魔法師：直接載入用戶上傳嘅 GLB（原比例、貼圖、骨架、蒙皮、原有動畫）
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

export const HERO_GLB = {
  huang: { url: 'assets/heroes/huangyueying.glb', name: '黃月英' },
  guan: { url: 'assets/heroes/guanyinping.glb', name: '關銀屏' },
  mage: { url: 'assets/heroes/mage.glb', name: '魔法師' },
};
export const HERO_GLB_HEIGHT = 2.3; // 同張角一樣高，等比縮放，唔改比例
// Regular_Jump 時間點（秒）：0.46 離地、0.80 最高點、1.12 腳踏地、之後蹲低收勢
const GUAN_JUMP_TAKEOFF = 0.46, GUAN_JUMP_APEX = 0.80, GUAN_JUMP_TOUCH = 1.10, GUAN_JUMP_LAND = 1.12;
const GUAN_ATTACK_CLIPS = ['Attack', 'Left_Slash', 'Thrust_Slash', 'Double_Combo_Attack'];

const cache = new Map();
function loadGLTF(url) {
  if (!cache.has(url)) cache.set(url, new GLTFLoader().loadAsync(url));
  return cache.get(url);
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.30)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export async function buildHeroGLB(heroId) {
  const def = HERO_GLB[heroId];
  if (!def) throw new Error('unknown hero glb ' + heroId);
  const gltf = await loadGLTF(def.url);
  const src = gltf.scene;
  const model = src.clone(true);
  // 複製骨架：SkinnedMesh 要重新綁定
  const srcBones = [], dstBones = [];
  src.traverse(o => { if (o.isBone) srcBones.push(o); });
  model.traverse(o => { if (o.isBone) dstBones.push(o); });
  const boneMap = new Map(srcBones.map((b, i) => [b, dstBones[i]]));
  const skinned = [], srcSkinned = [];
  model.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
  src.traverse(o => { if (o.isSkinnedMesh) srcSkinned.push(o); });
  skinned.forEach((m, i) => {
    const s = srcSkinned[i];
    const bones = s.skeleton.bones.map(b => boneMap.get(b));
    m.bind(new THREE.Skeleton(bones, s.skeleton.boneInverses), m.bindMatrix);
  });

  const mats = [];
  model.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      o.material = o.material.clone();
      const m = o.material;
      m.side = THREE.DoubleSide;
      if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.magFilter = THREE.NearestFilter; }
      m.roughness = 0.9; m.metalness = 0.0;
      mats.push(m);
    }
  });

  // 休息姿勢＝待機（關銀屏有 Combat_Stance 會自動改用戰鬥待機）
  const bones = [];
  model.traverse(o => { if (o.isBone) bones.push(o); });
  const idleTracks = [];
  for (const b of bones) {
    idleTracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, 1], [
      b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w,
      b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w,
    ]));
    idleTracks.push(new THREE.VectorKeyframeTrack(b.name + '.position', [0, 1], [
      b.position.x, b.position.y, b.position.z, b.position.x, b.position.y, b.position.z,
    ]));
  }
  const idleClip = new THREE.AnimationClip('idle', 1, idleTracks);

  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of skinned) { m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  const rawH = box.max.y - box.min.y;
  const scale = HERO_GLB_HEIGHT / rawH;

  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const scaled = new THREE.Group();
  scaled.scale.setScalar(scale);
  scaled.position.y = -box.min.y * scale;
  scaled.add(model);
  body.add(scaled);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.15), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  shadow.renderOrder = 1;
  g.add(shadow);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const guanAttackKeys = [];
  actions.idle = mixer.clipAction(idleClip);
  for (const c of gltf.animations) {
    if (c.name === 'Walking') actions.walk = mixer.clipAction(c);
    else if (c.name === 'Running') actions.run = mixer.clipAction(c);
    else if (heroId === 'guan' && c.name === 'Combat_Stance') {
      actions.idle = mixer.clipAction(c);
    }
    else if (heroId === 'guan' && GUAN_ATTACK_CLIPS.includes(c.name)) {
      const ak = 'guanAtk_' + c.name;
      actions[ak] = mixer.clipAction(c);
      actions[ak].setLoop(THREE.LoopOnce, 1);
      actions[ak].clampWhenFinished = true;
      guanAttackKeys.push(ak);
    }
    else if (heroId === 'guan' && c.name === 'Regular_Jump') {
      // 關銀屏跳躍：用 Regular_Jump（1.87 秒，原地跳），剷走髖部向上嘅根位移，避免同物理 P.y 疊加成「跳兩次」
      const jc = c.clone();
      for (const tr of jc.tracks) {
        if (/Hips\.position$/.test(tr.name)) {
          const v = tr.values;
          const baseY = v[1];
          for (let i = 1; i < v.length; i += 3) if (v[i] > baseY) v[i] = baseY;
        }
      }
      actions.jump = mixer.clipAction(jc);
      actions.jump.setLoop(THREE.LoopOnce, 1);
      actions.jump.clampWhenFinished = true;
    }
    else if (heroId === 'guan' && c.name === 'Dead') {
      actions.death = mixer.clipAction(c);
      actions.death.setLoop(THREE.LoopOnce, 1);
      actions.death.clampWhenFinished = true;
    }
    else if (heroId === 'huang' && c.name === 'Archery_Shot_3') { actions.shoot = mixer.clipAction(c); actions.shoot.setLoop(THREE.LoopOnce, 1); actions.shoot.clampWhenFinished = true; }
    else if (heroId === 'mage' && c.name === 'mage_soell_cast') { actions.cast = mixer.clipAction(c); actions.cast.setLoop(THREE.LoopOnce, 1); actions.cast.clampWhenFinished = true; }
    else if (heroId === 'huang' && c.name === 'Run_and_Shoot') { actions.shootRun = mixer.clipAction(c); actions.shootRun.setLoop(THREE.LoopOnce, 1); actions.shootRun.clampWhenFinished = true; }
  }
  guanAttackKeys.sort((a, b) => GUAN_ATTACK_CLIPS.indexOf(a.slice(8)) - GUAN_ATTACK_CLIPS.indexOf(b.slice(8)));
  actions.idle.play();

  g.userData = {
    body, mesh: skinned[0], mats, heroId, name: def.name,
    state: 'idle', t: 0, flash: 0, height: HERO_GLB_HEIGHT, placeholder: false, built: 'heroglb',
    shadow, mixer, actions, current: 'idle', deathK: 0, scale, rawH,
    clips: gltf.animations.map(c => c.name),
    jumpLand: 0, guanAttackKeys, guanAttackIdx: 0, guanAttackSeq: 0, guanAtkKey: null, guanAtkRestart: false,
  };
  return g;
}

export function animateHeroGLB(hero, dt, state, speed01, ctx) {
  const u = hero.userData;
  if (!u.mixer) return;
  u.t += dt;
  const P = ctx && ctx.P;
  let want = 'idle';
  // 黃月英射箭：播模型自己嘅射箭動作（企定 Archery_Shot_3，跑緊 Run_and_Shoot）
  const casting = u.heroId === 'mage' && state === 'attack' && u.actions.cast;
  const shooting = u.heroId === 'huang' && state === 'attack' && P && (P.bowShot || 0) > 0 && u.actions.shoot;
  if (shooting && P.bowShot !== u.bowSeen) { u.bowSeen = P.bowShot; u.shootRestart = true; }
  // 關銀屏近戰揮關刀：輪流播 Attack / Left_Slash / Thrust_Slash / Double_Combo_Attack
  const guanAttacking = u.heroId === 'guan' && state === 'attack' && u.guanAttackKeys && u.guanAttackKeys.length > 0;
  if (guanAttacking && P && (P.attackSeq || 0) !== u.guanAttackSeq) {
    u.guanAttackSeq = P.attackSeq || 0;
    u.guanAtkKey = u.guanAttackKeys[u.guanAttackIdx % u.guanAttackKeys.length];
    u.guanAttackIdx = (u.guanAttackIdx + 1) % u.guanAttackKeys.length;
    u.guanAtkRestart = true;
  }
  const airborne = u.heroId === 'guan' && !!u.actions.jump && !!P && !P.dead && state !== 'death'
    && (P.grounded === false || state === 'jump' || state === 'fall');
  if (state === 'death' || (P && P.dead)) want = 'death';
  else if (airborne) want = 'jump';
  else if (casting) want = 'cast';
  else if (shooting) {
    const sp = Math.hypot(P.vx, P.vz);
    want = (sp > 0.6 && u.actions.shootRun) ? 'shootRun' : 'shoot';
  }
  else if (guanAttacking) {
    want = u.guanAtkKey || u.guanAttackKeys[0];
  }
  else if (state === 'run' || state === 'attack') {
    const sp = P ? Math.hypot(P.vx, P.vz) : speed01 * 11;
    if (sp > 0.6) want = (speed01 < 0.72 && sp < 8) ? 'walk' : 'run';
  }
  if (!u.actions[want] && want !== 'death') want = 'idle';
  const wantAct = (want === 'death' && !u.actions.death) ? 'idle' : want;
  // 落地之後播返 Regular_Jump 尾段嘅落地蹲低收勢，再轉返行／跑／企
  if (u.heroId === 'guan' && u.actions.jump) {
    if (wantAct === 'jump') u.jumpLand = 0;
    else if (u.current === 'jump' && !u.jumpLandDone && !(u.jumpLand > 0) && wantAct !== 'death') u.jumpLand = 0.001;
    if (wantAct === 'jump') u.jumpLandDone = false;
    if (u.jumpLand > 0 && wantAct !== 'death' && wantAct !== 'jump') {
      u.jumpLand += dt;
      if (u.jumpLand < 0.30 && !(wantAct && wantAct.startsWith('guanAtk_'))) {
        // 保持落地收勢
      } else { u.jumpLand = 0; u.jumpLandDone = true; }
    }
    if (wantAct === 'death') { u.jumpLand = 0; u.jumpLandDone = false; }
  }
  const landing = u.jumpLand > 0 && wantAct !== 'death' && wantAct !== 'jump';
  const playAct = landing ? 'jump' : wantAct;
  const restart = (u.shootRestart && (wantAct === 'shoot' || wantAct === 'shootRun'))
    || (u.guanAtkRestart && wantAct.startsWith('guanAtk_'));
  if (playAct !== u.current || restart) {
    u.shootRestart = false;
    u.guanAtkRestart = false;
    const prev = u.actions[u.current], next = u.actions[playAct];
    if (next) {
      next.reset(); next.enabled = true; next.setEffectiveWeight(1);
      next.paused = false;
      if (playAct === 'jump') next.time = landing ? GUAN_JUMP_LAND : GUAN_JUMP_TAKEOFF;
      const fade = playAct.startsWith('guanAtk_') ? 0.10 : (playAct === 'jump' || u.current === 'jump' ? 0.08 : 0.18);
      if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
      next.play();
      u.current = playAct;
    }
  }
  // 空中：按垂直速度對位 Regular_Jump 嘅起跳→最高點→落地姿勢（手動設定時間，唔靠播放速度）
  if (u.current === 'jump' && u.actions.jump) {
    const ja = u.actions.jump;
    if (!landing && P) {
      const V = 10.2; // main.js JUMP_V
      const vy = P.vy || 0;
      let t;
      if (vy >= 0) t = GUAN_JUMP_TAKEOFF + (1 - Math.min(1, vy / V)) * (GUAN_JUMP_APEX - GUAN_JUMP_TAKEOFF);
      else t = GUAN_JUMP_APEX + Math.min(1, -vy / V) * (GUAN_JUMP_TOUCH - GUAN_JUMP_APEX);
      ja.time = t;
      ja.paused = true;
    } else if (landing) {
      ja.paused = false;
      ja.timeScale = 1.6;
      if (ja.time < GUAN_JUMP_LAND) ja.time = GUAN_JUMP_LAND;
    }
  } else if (u.actions.jump) u.actions.jump.paused = false;
  if (u.current.startsWith('guanAtk_') && u.actions[u.current]) {
    u.actions[u.current].timeScale = 1.45;
  } else if (u.current === 'idle' && u.heroId === 'guan' && u.actions.idle) {
    u.actions.idle.timeScale = 0.85;
  }
  if (P) {
    const sp = Math.hypot(P.vx, P.vz);
    if (u.current === 'walk' && u.actions.walk) u.actions.walk.timeScale = THREE.MathUtils.clamp(sp / 4.2, 0.7, 1.8);
    if (u.current === 'run' && u.actions.run) u.actions.run.timeScale = THREE.MathUtils.clamp(sp / 7.5, 0.8, 1.7);
  }
  u.mixer.update(dt);

  if (want === 'death' && u.actions.death) {
    // 關銀屏：播模型自己嘅 Dead 動作，唔再成個身體向後跌倒
    u.deathK = 0;
    u.body.rotation.x = 0;
    u.body.position.y = 0;
  } else {
    if (want === 'death') u.deathK = Math.min(1, u.deathK + dt * 1.4); else u.deathK = Math.max(0, u.deathK - dt * 3);
    u.body.rotation.x = -u.deathK * Math.PI / 2 * 0.96;
    u.body.position.y = u.deathK * 0.25;
  }

  if (u.shadow) {
    const air = P ? Math.max(0, P.y - (ctx.groundY ?? P.y)) : 0;
    const k = Math.max(0.45, 1 - air * 0.12);
    u.shadow.scale.set(k, k, 1);
    u.shadow.material.opacity = k;
    const gy = ctx && ctx.groundY != null ? ctx.groundY : (P ? P.y : hero.position.y);
    u.shadow.position.y = (gy - hero.position.y) + 0.035;
  }
  const flashOn = state === 'hurt' || u.flash > 0;
  if (u.flash > 0) u.flash -= dt;
  for (const m of u.mats) {
    if (!m.emissive) continue;
    m.emissive.setHex(flashOn ? 0x882222 : 0x000000);
  }
}
