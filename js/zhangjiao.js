// 張角：直接載入用戶提供嘅 GLB（原比例、貓耳、頭髮、長袍、貼圖、骨架、蒙皮）
// GLB 內只有 Walking 同 Running 兩段動畫；其餘狀態用原本骨架做程序骨骼動畫，唔改網格。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

export const ZJ_URL = 'assets/heroes/zhangjiao.glb';
export const ZJ_HEIGHT = 2.3; // 第三人稱清楚睇到，同之前主角高度相若；等比放大，唔改比例

let gltfPromise = null;
function loadGLTF() {
  if (!gltfPromise) gltfPromise = new GLTFLoader().loadAsync(ZJ_URL);
  return gltfPromise;
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.30)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- 桃木劍（GLB 冇武器網格，所以另外加一把，扣喺右手骨） ----------
function makePeachSword() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0xd79a62 });
  const woodDark = new THREE.MeshLambertMaterial({ color: 0xa8643a });
  const grip = new THREE.MeshLambertMaterial({ color: 0x6b2a22 });
  const gold = new THREE.MeshLambertMaterial({ color: 0xe8c050 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.86, 0.028), wood);
  blade.position.y = 0.50;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), wood);
  tip.rotation.y = Math.PI / 4; tip.scale.z = 0.4; tip.position.y = 0.99;
  const groove = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.74, 0.034), woodDark);
  groove.position.y = 0.50;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.045, 0.06), gold);
  guard.position.y = 0.06;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.20, 0.04), grip);
  handle.position.y = -0.06;
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), gold);
  pommel.position.y = -0.18;
  const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.035), new THREE.MeshLambertMaterial({ color: 0xd0302a }));
  tassel.position.y = -0.28;
  g.add(blade, tip, groove, guard, handle, pommel, tassel);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  g.name = 'peachSword';
  return g;
}

// 握拳代理：掛喺劍柄位置，包住柄；縮細原攤開掌（無指骨）後用呢個拳顯示握持
function makeGripFist() {
  const skin = new THREE.MeshLambertMaterial({ color: 0xe0b090 });
  const knuckle = new THREE.MeshLambertMaterial({ color: 0xb87858 });
  const fist = new THREE.Group();
  fist.name = 'gripFist';
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.18), skin);
  palm.position.set(0.0, 0.09, 0.0);
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.14), knuckle);
  fingers.position.set(0.0, 0.15, 0.07);
  fingers.rotation.x = -1.0;
  const fingers2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.12), knuckle);
  fingers2.position.set(0.0, 0.1, 0.13);
  fingers2.rotation.x = -1.45;
  const fingerTips = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.07), knuckle);
  fingerTips.position.set(0.0, 0.04, 0.14);
  fingerTips.rotation.x = -1.7;
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.09), skin);
  thumb.position.set(-0.09, 0.1, 0.05);
  thumb.rotation.set(-0.3, 0.35, 1.05);
  const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.11), skin);
  wrist.position.set(0.0, 0.0, 0.0);
  fist.add(palm, fingers, fingers2, fingerTips, thumb, wrist);
  fist.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return fist;
}

// ---------- 程序骨骼動畫 ----------
const _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _e = new THREE.Euler();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// rots: { boneName: [[axis, radians], ...] } 以模型空間軸（X 左右、Y 上、Z 前）旋轉，疊喺休息姿勢上面
function samplePose(rig, rots, hipsDy = 0) {
  const { bones, order, rest } = rig;
  for (const b of order) { const r = rest.get(b); b.quaternion.copy(r.q); b.position.copy(r.p); }
  rig.root.updateMatrixWorld(true);
  for (const b of order) {
    const list = rots[b.name];
    if (list) {
      b.getWorldQuaternion(_wq);
      for (const [ax, ang] of list) {
        if (!ang) continue;
        _dq.setFromAxisAngle(AX[ax], ang);
        _wq.premultiply(_dq);
      }
      if (b.parent) b.parent.getWorldQuaternion(_pq); else _pq.identity();
      b.quaternion.copy(_pq.invert()).multiply(_wq);
    }
    b.updateMatrixWorld(true);
  }
  if (hipsDy) { rig.hips.position.y += hipsDy; rig.root.updateMatrixWorld(true); }
}

function makeClip(rig, name, duration, frames) {
  // frames: [{ t, rots, hipsDy }]
  const tracks = [];
  const qs = new Map(), ps = [];
  for (const b of rig.order) qs.set(b.name, []);
  for (const f of frames) {
    samplePose(rig, f.rots || {}, f.hipsDy || 0);
    for (const b of rig.order) qs.get(b.name).push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    ps.push(rig.hips.position.x, rig.hips.position.y, rig.hips.position.z);
  }
  const times = frames.map(f => f.t * duration);
  for (const b of rig.order) tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, qs.get(b.name)));
  tracks.push(new THREE.VectorKeyframeTrack(rig.hips.name + '.position', times, ps));
  return new THREE.AnimationClip(name, duration, tracks);
}

const S = Math.sin, PI = Math.PI;
function buildProceduralClips(rig) {
  const clips = {};
  // 待機：呼吸、手臂輕擺、頭髮同貓耳輕微郁
  {
    const fr = [];
    const N = 16, D = 2.4;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = t * PI * 2;
      fr.push({ t, hipsDy: S(a) * 0.006, rots: {
        mixamorigSpine1: [['x', S(a) * 0.025]],
        mixamorigSpine2: [['x', S(a) * 0.02]],
        mixamorigHead: [['x', -S(a) * 0.02], ['y', S(a * 0.5) * 0.04]],
        mixamorigLeftArm: [['z', S(a) * 0.03]],
        mixamorigRightArm: [['z', -S(a) * 0.03]],
        Bone_023: [['x', S(a + 0.6) * 0.03]],
        Bone_022: [['x', S(a + 1.0) * 0.035]],
        Bone_021: [['x', S(a + 1.4) * 0.04]],
        Bone_028: [['z', S(a + 0.3) * 0.04]],
        Bone_029: [['z', -S(a + 0.3) * 0.04]],
        Bone_019: [['x', S(a + 0.8) * 0.04]],
        Bone_020: [['x', S(a + 0.8) * 0.04]],
      } });
    }
    clips.idle = makeClip(rig, 'idle', D, fr);
  }
  // 跳起：腳微曲、手臂張開
  clips.jump = makeClip(rig, 'jump', 0.5, [
    { t: 0, rots: {} },
    { t: 0.35, hipsDy: 0.01, rots: {
      mixamorigLeftUpLeg: [['x', -0.55]], mixamorigLeftLeg: [['x', 0.8]],
      mixamorigRightUpLeg: [['x', -0.25]], mixamorigRightLeg: [['x', 0.55]],
      mixamorigLeftArm: [['z', 0.55]], mixamorigRightArm: [['z', -0.55]],
      mixamorigSpine1: [['x', -0.06]],
      Bone_021: [['x', -0.25]], Bone_022: [['x', -0.12]],
    } },
    { t: 1, rots: {
      mixamorigLeftUpLeg: [['x', -0.45]], mixamorigLeftLeg: [['x', 0.7]],
      mixamorigRightUpLeg: [['x', -0.2]], mixamorigRightLeg: [['x', 0.45]],
      mixamorigLeftArm: [['z', 0.7]], mixamorigRightArm: [['z', -0.7]],
      Bone_021: [['x', -0.3]],
    } },
  ]);
  // 落下：準備落地
  clips.fall = makeClip(rig, 'fall', 0.4, [
    { t: 0, rots: {
      mixamorigLeftUpLeg: [['x', -0.3]], mixamorigLeftLeg: [['x', 0.45]],
      mixamorigRightUpLeg: [['x', -0.15]], mixamorigRightLeg: [['x', 0.3]],
      mixamorigLeftArm: [['z', 0.6]], mixamorigRightArm: [['z', -0.6]],
    } },
    { t: 1, rots: {
      mixamorigLeftUpLeg: [['x', -0.15]], mixamorigLeftLeg: [['x', 0.2]],
      mixamorigRightUpLeg: [['x', -0.1]], mixamorigRightLeg: [['x', 0.15]],
      mixamorigLeftArm: [['z', 0.45]], mixamorigRightArm: [['z', -0.45]],
      Bone_021: [['x', 0.1]],
    } },
  ]);
  // 落地：蹲一蹲
  clips.land = makeClip(rig, 'land', 0.26, [
    { t: 0, rots: {} },
    { t: 0.4, hipsDy: -0.07, rots: {
      mixamorigLeftUpLeg: [['x', -0.5]], mixamorigLeftLeg: [['x', 0.85]], mixamorigLeftFoot: [['x', -0.3]],
      mixamorigRightUpLeg: [['x', -0.5]], mixamorigRightLeg: [['x', 0.85]], mixamorigRightFoot: [['x', -0.3]],
      mixamorigSpine1: [['x', 0.18]],
      mixamorigLeftArm: [['z', 0.3]], mixamorigRightArm: [['z', -0.3]],
    } },
    { t: 1, rots: {} },
  ]);
  // 轉身：身體向轉彎方向傾
  clips.turnL = makeClip(rig, 'turnL', 0.4, [
    { t: 0, rots: {} },
    { t: 0.5, rots: { mixamorigSpine: [['z', 0.16]], mixamorigSpine2: [['z', 0.08], ['y', 0.12]], mixamorigHead: [['z', 0.06]] } },
    { t: 1, rots: {} },
  ]);
  clips.turnR = makeClip(rig, 'turnR', 0.4, [
    { t: 0, rots: {} },
    { t: 0.5, rots: { mixamorigSpine: [['z', -0.16]], mixamorigSpine2: [['z', -0.08], ['y', -0.12]], mixamorigHead: [['z', -0.06]] } },
    { t: 1, rots: {} },
  ]);
  // 受傷：身體向後仰、頭向後
  clips.hurt = makeClip(rig, 'hurt', 0.32, [
    { t: 0, rots: {} },
    { t: 0.3, hipsDy: -0.02, rots: {
      mixamorigSpine: [['x', -0.22]], mixamorigSpine2: [['x', -0.12]], mixamorigHead: [['x', -0.2]],
      mixamorigLeftArm: [['z', 0.35], ['x', 0.3]], mixamorigRightArm: [['z', -0.35], ['x', 0.3]],
      Bone_021: [['x', -0.2]],
    } },
    { t: 1, rots: {} },
  ]);
  // 死亡：向後倒下（由外層 group 旋轉配合，骨骼只做放鬆姿勢）
  clips.death = makeClip(rig, 'death', 0.9, [
    { t: 0, rots: {} },
    { t: 0.45, rots: {
      mixamorigSpine: [['x', -0.15]], mixamorigHead: [['x', -0.25]],
      mixamorigLeftArm: [['z', 0.5]], mixamorigRightArm: [['z', -0.5]],
      mixamorigLeftUpLeg: [['x', -0.2]], mixamorigRightUpLeg: [['x', -0.1]],
    } },
    { t: 1, rots: {
      mixamorigSpine: [['x', -0.1]], mixamorigHead: [['x', -0.3]],
      mixamorigLeftArm: [['z', 0.9]], mixamorigRightArm: [['z', -0.9]],
      mixamorigLeftUpLeg: [['x', -0.25]], mixamorigRightUpLeg: [['x', -0.15]],
      mixamorigLeftLeg: [['x', 0.3]], mixamorigRightLeg: [['x', 0.2]],
    } },
  ]);
  return clips;
}

// 攻擊：右手揮桃木劍，由右後揮到左前（上半身），加成喺移動動畫上面
function buildAttackClip(rig) {
  // 清楚斬擊：右上蓄勢 → 大弧由右上斬向左下 → 收回。手臂同劍一齊大幅揮動。
  const fr = [
    { t: 0, rots: {} },
    { t: 0.18, rots: { // 蓄勢：右手高舉過右肩後方，劍尖朝天後
      mixamorigRightShoulder: [['z', -0.7], ['y', -0.4]],
      mixamorigRightArm: [['x', -2.6], ['z', -1.1], ['y', -0.7]],
      mixamorigRightForeArm: [['x', -1.55]],
      mixamorigRightHand: [['x', -0.5], ['z', -0.7]],
      mixamorigSpine2: [['y', -0.55], ['x', -0.18]],
      mixamorigSpine1: [['y', -0.25]],
      mixamorigLeftArm: [['x', -0.6], ['z', 0.4]],
    } },
    { t: 0.42, rots: { // 揮出中段：手臂帶劍橫過身前，由右上斬向左前下
      mixamorigRightShoulder: [['z', 0.55], ['y', 0.75]],
      mixamorigRightArm: [['x', -0.15], ['z', 2.15], ['y', 1.55]],
      mixamorigRightForeArm: [['x', 0.45], ['z', 0.65]],
      mixamorigRightHand: [['x', 0.6], ['z', 1.05], ['y', 0.45]],
      mixamorigSpine2: [['y', 1.05], ['x', 0.22]],
      mixamorigSpine1: [['y', 0.45]],
      mixamorigLeftArm: [['x', -0.85], ['z', 0.7]],
    } },
    { t: 0.68, rots: { // 跟進：劍斬過左前下方，略收
      mixamorigRightShoulder: [['z', 0.35], ['y', 0.45]],
      mixamorigRightArm: [['x', 0.45], ['z', 1.45], ['y', 0.95]],
      mixamorigRightForeArm: [['x', 0.15], ['z', 0.35]],
      mixamorigRightHand: [['z', 0.55], ['x', 0.25]],
      mixamorigSpine2: [['y', 0.55]],
      mixamorigSpine1: [['y', 0.2]],
      mixamorigLeftArm: [['x', -0.4], ['z', 0.3]],
    } },
    { t: 1, rots: {} },
  ];
  const clip = makeClip(rig, 'attack', 0.58, fr);
  // 只保留上半身軌道，腳步繼續行
  const upper = /Spine|Neck|Head|Arm|Shoulder|Hand|Bone_02[0-3]|Bone_019|Bone_020|Bone_02[4-9]/;
  clip.tracks = clip.tracks.filter(tr => upper.test(tr.name.split('.')[0]) && !/Hips/.test(tr.name));
  return clip;
}

export async function buildZhangJiao() {
  const gltf = await loadGLTF();
  const src = gltf.scene;
  const model = src.clone(true);
  // 複製骨架：SkinnedMesh 要重新綁定
  const srcBones = [], dstBones = [];
  src.traverse(o => { if (o.isBone) srcBones.push(o); });
  model.traverse(o => { if (o.isBone) dstBones.push(o); });
  const boneMap = new Map(srcBones.map((b, i) => [b, dstBones[i]]));
  const skinned = [];
  model.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
  const srcSkinned = [];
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
      const m = o.material;
      m.side = THREE.DoubleSide;
      if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.magFilter = THREE.NearestFilter; }
      m.roughness = 0.9; m.metalness = 0.0;
      mats.push(m);
    }
  });

  // 量度休息姿勢包圍盒
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of skinned) { m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  const rawH = box.max.y - box.min.y;
  const scale = ZJ_HEIGHT / rawH;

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

  // 骨架資料
  const bones = {};
  const order = [];
  model.traverse(o => { if (o.isBone) { bones[o.name] = o; order.push(o); } });
  const rest = new Map();
  for (const b of order) rest.set(b, { q: b.quaternion.clone(), p: b.position.clone() });
  const rig = { root: model, bones, order, rest, hips: bones.mixamorigHips };

  const mixer = new THREE.AnimationMixer(model);
  const clips = {};
  for (const c of gltf.animations) clips[c.name === 'Walking' ? 'walk' : c.name === 'Running' ? 'run' : c.name] = c;
  Object.assign(clips, buildProceduralClips(rig));
  const attackClip = buildAttackClip(rig);
  // 用覆蓋式上半身揮斬（唔用 additive），先至睇到清楚舉劍→橫斬→收回
  attackClip.blendMode = THREE.NormalAnimationBlendMode;
  // 還原休息姿勢
  samplePose(rig, {}, 0);

  const actions = {};
  for (const k in clips) {
    const a = mixer.clipAction(clips[k]);
    a.enabled = true;
    if (k === 'land' || k === 'hurt' || k === 'death' || k === 'jump' || k === 'turnL' || k === 'turnR') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    actions[k] = a;
  }
  const attackAct = mixer.clipAction(attackClip);
  attackAct.setLoop(THREE.LoopOnce, 1);
  attackAct.clampWhenFinished = true;
  attackAct.blendMode = THREE.NormalAnimationBlendMode;
  actions.attack = attackAct;
  actions.idle.play();

  // 桃木劍扣右手；保留原本右手，唔加代理拳頭
  const sword = makePeachSword();
  const hand = bones.mixamorigRightHand;
  const swordHolder = new THREE.Group();
  swordHolder.add(sword);
  const gripFist = makeGripFist();
  gripFist.position.set(0, -0.06, 0);
  gripFist.scale.setScalar(1.15);
  sword.add(gripFist);
  hand.add(swordHolder);
  sword.scale.setScalar(0.72);
  swordHolder.userData.align = true;

  g.userData = {
    body, mesh: skinned[0], mats, heroId: 'zhangjiao', name: '張角',
    state: 'idle', t: 0, flash: 0, height: ZJ_HEIGHT, placeholder: false, built: 'zhangjiao3d',
    shadow, mixer, actions, current: 'idle', rig, bones, sword, swordHolder, gripFist, scale, rawH,
    clipsFromGLB: ['walk', 'run'], clipsProcedural: ['idle', 'jump', 'fall', 'land', 'turnL', 'turnR', 'hurt', 'death', 'attack'],
    attackW: 0, lastFacing: 0, turnLean: 0, deathK: 0, landSeen: 0,
    source: ZJ_URL, stateCounts: {}, skinnedCount: skinned.length, boneCount: order.length,
  };
  alignSword(g);
  return g;
}

// 桃木劍握持：GLB 右手係固定攤開掌（無手指骨）。
// 每幀縮細原掌骨、用握拳代理包住劍柄；閒置／行路刃鎖角色前方，揮斬用本地歐拉跟手掃。
const _gripQ = new THREE.Quaternion();
const _gripE = new THREE.Euler();
const _gripLook = new THREE.Vector3();
const _gripTmp = new THREE.Vector3();
const _gripY = new THREE.Vector3(0, 1, 0);
const _gripMat = new THREE.Matrix4();
const _handWQ = new THREE.Quaternion();
const _worldFwdQ = new THREE.Quaternion();
// 手骨本地：縮細後劍 holder 位置（柄穿過拳心）；可用 gripSwordPos/Rot 覆寫
const DEFAULT_SWORD_POS = [-0.12, 0.18, 0.02];
const DEFAULT_SWORD_ROT = [1.55, -0.20, 0.55];
const HAND_HIDE_SCALE = 1.0;

function alignSword(g) {
  const u = g.userData;
  u.gripSwordPos = u.gripSwordPos || DEFAULT_SWORD_POS.slice();
  u.gripSwordRot = u.gripSwordRot || DEFAULT_SWORD_ROT.slice();
  u.gripSwordPy = u.gripSwordPy != null ? u.gripSwordPy : -0.06;
  u.sword.position.set(0, u.gripSwordPy, 0);
  u.swordHolder.position.set(u.gripSwordPos[0], u.gripSwordPos[1], u.gripSwordPos[2]);
  u.swordHolder.rotation.set(u.gripSwordRot[0], u.gripSwordRot[1], u.gripSwordRot[2]);
  if (u.gripFist) { u.gripFist.position.set(0, -0.06, 0); u.gripFist.scale.setScalar(1.35); }
}

// 程序斬擊：休息姿勢上疊本地歐拉偏移（格點搜尋驗證過劍尖軌跡：右上前 → 左中前 → 左下前）
const SLASH_LOCAL = [
  // 準備：劍喺角色右側上方前方（facing=-Z 時 tip.x < 0）
  { t: 0.00, off: {
    mixamorigRightArm: [2.0, -0.8, -1.8],
    mixamorigRightForeArm: [-1.0, 0.0, 0.35],
    mixamorigRightHand: [-0.5, 0.25, 0.7],
    mixamorigSpine2: [0.05, 0.7, 0],
  }},
  { t: 0.20, off: {
    mixamorigRightArm: [2.0, -0.8, -1.8],
    mixamorigRightForeArm: [-1.0, 0.0, 0.35],
    mixamorigRightHand: [-0.5, 0.25, 0.7],
    mixamorigSpine2: [0.05, 0.7, 0],
  }},
  // 斬出：劍尖掃到左側前方
  { t: 0.48, off: {
    mixamorigRightArm: [2.6, -0.8, 2.8],
    mixamorigRightForeArm: [-1.0, 0.0, 0.35],
    mixamorigRightHand: [-0.5, 0.25, 0.7],
    mixamorigSpine2: [0.05, 0.7, 0],
  }},
  // 收勢：劍落到左下前
  { t: 0.72, off: {
    mixamorigRightArm: [-1.0, 1.6, 0.6],
    mixamorigRightForeArm: [-1.0, 0.0, 0.35],
    mixamorigRightHand: [-0.5, 0.25, 0.7],
    mixamorigSpine2: [0.05, 0.7, 0],
  }},
  { t: 1.00, off: {
    mixamorigRightArm: [-0.8, 0.4, -1.0],
    mixamorigRightForeArm: [-0.2, -0.1, 0.4],
    mixamorigRightHand: [-0.85, 0.25, 0.95],
  }},
];

function _lerpOff(a, b, k) {
  const names = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const out = {};
  for (const name of names) {
    const va = a?.[name] || [0, 0, 0];
    const vb = b?.[name] || [0, 0, 0];
    out[name] = [
      va[0] + (vb[0] - va[0]) * k,
      va[1] + (vb[1] - va[1]) * k,
      va[2] + (vb[2] - va[2]) * k,
    ];
  }
  return out;
}

function slashOffAt(t01) {
  const keys = SLASH_LOCAL;
  if (t01 <= keys[0].t) return keys[0].off;
  for (let i = 0; i < keys.length - 1; i++) {
    if (t01 <= keys[i + 1].t) {
      const k = (t01 - keys[i].t) / Math.max(1e-6, keys[i + 1].t - keys[i].t);
      return _lerpOff(keys[i].off, keys[i + 1].off, k);
    }
  }
  return keys[keys.length - 1].off;
}

// 休息姿勢 + 本地歐拉偏移（multiply），只動列出嘅骨
function applyLocalOffsets(rig, offs) {
  const { bones, order, rest } = rig;
  for (const name of Object.keys(offs)) {
    const b = bones[name];
    if (!b) continue;
    const r = rest.get(b);
    if (r) { b.quaternion.copy(r.q); b.position.copy(r.p); }
  }
  rig.root.updateMatrixWorld(true);
  for (const b of order) {
    const eul = offs[b.name];
    if (!eul) continue;
    _gripQ.setFromEuler(_gripE.set(eul[0], eul[1], eul[2], 'XYZ'));
    b.quaternion.multiply(_gripQ);
    b.updateMatrixWorld(true);
  }
}

function applySwordGrip(u, facing = 0) {
  const hand = u.bones.mixamorigRightHand;
  if (!hand || !u.swordHolder) return;
  const atk = u.actions && u.actions.attack;
  const clipDur = atk && atk.getClip ? atk.getClip().duration : 0.5;
  const atkT = atk ? atk.time : 0;
  const atkRunning = !!(atk && atk.isRunning && atk.isRunning());
  const inSweep = atkRunning && atkT > clipDur * 0.22 && atkT < clipDur * 0.62;
  if (atkRunning && u.rig) {
    const t01 = atkT / Math.max(1e-6, clipDur);
    applyLocalOffsets(u.rig, slashOffAt(t01));
  } else {
    applyLocalOffsets(u.rig, {
      mixamorigRightArm: [-0.55, 0.45, -1.05],
      mixamorigRightForeArm: [-0.35, -0.1, 0.45],
      mixamorigRightHand: [-0.95, 0.2, 0.9],
    });
  }

  hand.scale.set(1, 1, 1);

  const spy = u.gripSwordPy != null ? u.gripSwordPy : -0.06;
  u.sword.position.set(0, spy, 0);
  if (u.gripFist) {
    u.gripFist.position.set(0, -0.06, 0);
    u.gripFist.scale.setScalar(1.35);
  }

  if (u.gripLockEuler && u.gripSwordPos && u.gripSwordRot) {
    u.swordHolder.position.set(u.gripSwordPos[0], u.gripSwordPos[1], u.gripSwordPos[2]);
    u.swordHolder.rotation.set(u.gripSwordRot[0], u.gripSwordRot[1], u.gripSwordRot[2]);
    u.swordHolder.scale.set(1, 1, 1);
    return;
  }

  const palm = u.gripPalmLocal || DEFAULT_SWORD_POS;
  const handleLocalY = spy - 0.06;
  u.swordHolder.scale.set(1, 1, 1);

  if (inSweep) {
    const sr = u.gripSwordRot || DEFAULT_SWORD_ROT;
    u.swordHolder.rotation.set(sr[0], sr[1], sr[2]);
    _gripTmp.set(0, handleLocalY, 0).applyEuler(u.swordHolder.rotation);
    u.swordHolder.position.set(palm[0] - _gripTmp.x, palm[1] - _gripTmp.y, palm[2] - _gripTmp.z);
  } else {
    hand.updateMatrixWorld(true);
    _gripLook.set(Math.sin(facing), 0, Math.cos(facing)).normalize();
    _worldFwdQ.setFromUnitVectors(_gripY, _gripLook);
    hand.getWorldQuaternion(_handWQ);
    u.swordHolder.quaternion.copy(_handWQ.invert().multiply(_worldFwdQ));
    _gripTmp.set(0, handleLocalY, 0).applyQuaternion(u.swordHolder.quaternion);
    u.swordHolder.position.set(palm[0] - _gripTmp.x, palm[1] - _gripTmp.y, palm[2] - _gripTmp.z);
  }
}

const LOOP = new Set(['idle', 'walk', 'run']);
export function animateZhangJiao(hero, dt, state, speed01, ctx) {
  const u = hero.userData;
  if (!u.mixer) return;
  u.t += dt;
  const P = ctx && ctx.P;
  let want = 'idle';
  if (state === 'death' || (P && P.dead)) want = 'death';
  else if (state === 'hurt') want = 'hurt';
  else if (state === 'jump') want = 'jump';
  else if (state === 'fall') want = 'fall';
  else if (P && P.landT > 0.08 && u.current !== 'jump') want = 'land';
  else if (state === 'run' || state === 'attack') {
    const sp = P ? Math.hypot(P.vx, P.vz) : speed01 * 11;
    if (sp > 0.6) want = (speed01 < 0.72 && sp < 8) ? 'walk' : 'run';
    else want = 'idle';
  }
  else want = 'idle';
  // 原地急轉：面向變化快而腳步慢，播轉身
  if (P && (want === 'idle' || want === 'walk')) {
    let df = P.facing - u.lastFacing;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    u.lastFacing = P.facing;
    const rate = dt > 0 ? df / dt : 0;
    if (Math.abs(rate) > 3.2 && P.grounded) { u.turnHold = 0.22; u.turnSide = rate > 0 ? 'turnL' : 'turnR'; }
    if (u.turnHold > 0) { u.turnHold -= dt; want = u.turnSide; }
  } else if (P) u.lastFacing = P.facing;
  if (u.current === 'land' && want !== 'death' && want !== 'hurt') {
    const la = u.actions.land;
    if (la.isRunning() && la.time < la.getClip().duration - 0.02 && P && P.grounded && state !== 'run') want = 'land';
  }
  u.stateCounts[want] = (u.stateCounts[want] || 0) + (want !== u.current ? 1 : 0);
  if (want !== u.current) {
    const prev = u.actions[u.current], next = u.actions[want];
    if (next) {
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      const fade = want === 'hurt' ? 0.06 : want === 'death' ? 0.15 : 0.16;
      if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
      next.play();
      u.current = want;
    }
  }
  // 步速配合移動速度，減少滑步
  if (P) {
    const sp = Math.hypot(P.vx, P.vz);
    if (u.current === 'walk') u.actions.walk.timeScale = THREE.MathUtils.clamp(sp / 4.2, 0.7, 1.8);
    if (u.current === 'run') u.actions.run.timeScale = THREE.MathUtils.clamp(sp / 7.5, 0.8, 1.7);
  }
  // 攻擊：覆蓋式上半身揮劍（同 idle/walk 並播，只覆蓋上半身軌道）
  const atk = u.actions.attack;
  if (P && P.attackSeq !== u.attackSeq) {
    u.attackSeq = P.attackSeq;
    atk.reset();
    atk.enabled = true;
    atk.setEffectiveWeight(0); // 只當計時，姿勢由 applyLocalOffsets 寫
    atk.setEffectiveTimeScale(1.0);
    atk.setLoop(THREE.LoopOnce, 1);
    atk.clampWhenFinished = true;
    atk.play();
  }
  if (atk && atk.getEffectiveWeight() > 0) atk.setEffectiveWeight(0);
  u.mixer.update(dt);
  applySwordGrip(u, P ? P.facing : 0);

  // 死亡：成個身體向後倒
  if (want === 'death') u.deathK = Math.min(1, u.deathK + dt * 1.4); else u.deathK = Math.max(0, u.deathK - dt * 3);
  u.body.rotation.x = -u.deathK * Math.PI / 2 * 0.96;
  u.body.position.y = u.deathK * 0.25;

  // 影子：跳起時細啲淡啲，一直喺腳下面（地面高度）
  if (u.shadow) {
    const air = P ? Math.max(0, P.y - (ctx.groundY ?? P.y)) : 0;
    const k = Math.max(0.45, 1 - air * 0.12);
    u.shadow.scale.set(k, k, 1);
    u.shadow.material.opacity = k;
    // 影子貼返地面：hero 本身喺 P.y，地面喺 groundY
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
