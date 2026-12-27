// 恐怖區域首領：蛇女小青（模型 assets/horror/snake-boss-lowcut-bust.glb，保持原版 v3 不改）
// 放大十倍：相對模型本身原尺寸，scale = 10。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../node_modules/three/examples/jsm/utils/SkeletonUtils.js';

export const SNAKE_BOSS_TYPE = 'snakeboss';
export const SNAKE_BOSS_SCALE = 10; // 相對模型原尺寸放大十倍
export const SNAKE_BOSS_AT = 540;   // 九分鐘（540 秒）登場，跟第一關最終首領時間一致

export function registerSnakeBossType(ENEMY_TYPES) {
  if (!ENEMY_TYPES[SNAKE_BOSS_TYPE]) {
    ENEMY_TYPES[SNAKE_BOSS_TYPE] = {
      name: '蛇女小青',
      hp: 2400,
      speed: 2.2,
      r: 3.2,
      h: 13.3,
      dmg: 22,
      xp: 200,
      scale: SNAKE_BOSS_SCALE,
      boss: true,
    };
  }
}

function makeSnakeEyeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 32);
  // 杏眼發光虹膜
  g.save();
  g.beginPath();
  g.moveTo(4, 16);
  g.quadraticCurveTo(32, 2, 60, 16);
  g.quadraticCurveTo(32, 30, 4, 16);
  g.closePath();
  g.clip();
  const grad = g.createRadialGradient(32, 16, 2, 32, 16, 26);
  grad.addColorStop(0, '#f4ff9a');
  grad.addColorStop(0.45, '#78e838');
  grad.addColorStop(0.85, '#1c6b24');
  grad.addColorStop(1, '#08180a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 32);
  // 豎直蛇瞳
  g.fillStyle = '#050608';
  g.beginPath();
  g.ellipse(32, 16, 3.6, 13.5, 0, 0, Math.PI * 2);
  g.fill();
  // 微微寒光反光點
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath();
  g.arc(25, 11, 2.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHissMouthTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 32);
  // 陰森微張暗紅蛇口
  g.fillStyle = 'rgba(32, 4, 10, 0.92)';
  g.beginPath();
  g.moveTo(10, 15);
  g.quadraticCurveTo(32, 9, 54, 15);
  g.quadraticCurveTo(32, 26, 10, 15);
  g.closePath();
  g.fill();
  // 唇緣暗紅陰影
  g.strokeStyle = 'rgba(130, 18, 32, 0.75)';
  g.lineWidth = 2;
  g.stroke();
  // 兩顆細小尖牙微光
  g.fillStyle = 'rgba(245, 248, 235, 0.95)';
  g.beginPath();
  g.moveTo(21, 13); g.lineTo(24.5, 13); g.lineTo(22.5, 22); g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(39.5, 13); g.lineTo(43, 13); g.lineTo(41.5, 22); g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 四種恐怖戰鬥姿勢循環
const POSE_SEQ = [
  { name: 'slither', dur: 2.8 }, // 蛇身蜿蜒追擊
  { name: 'lunge',   dur: 2.0 }, // 俯衝撲咬攻擊
  { name: 'slither', dur: 2.0 }, // 蛇身蜿蜒追擊
  { name: 'curse',   dur: 2.4 }, // 高舉鬼燈施咒
  { name: 'hiss',    dur: 2.2 }, // 雙臂張開嘶鳴威嚇
];

export function createSnakeBoss(opts) {
  const { scene } = opts;
  const root = new THREE.Group();
  root.name = 'snake-boss-root';
  scene.add(root);
  let src = null;
  let view = null;
  let forcedPose = null; // 'slither' | 'lunge' | 'curse' | 'hiss' | null
  let currentPose = 'slither';
  let seqIdx = 0;
  let seqT = 0;
  let animT = 0;
  const poseWeights = { slither: 1, lunge: 0, curse: 0, hiss: 0 };

  const ready = new GLTFLoader().loadAsync('assets/horror/snake-boss-lowcut-bust.glb').then(g => {
    src = g.scene;
    src.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        if (o.material && o.material.map) {
          o.material.map.magFilter = THREE.NearestFilter;
          o.material.map.minFilter = THREE.NearestFilter;
        }
      }
    });
    const box = new THREE.Box3().setFromObject(src);
    const size = box.getSize(new THREE.Vector3());
    return { ok: true, size: [size.x, size.y, size.z], clips: g.animations.map(a => a.name) };
  }).catch(err => ({ ok: false, error: String(err && err.message || err) }));

  function buildFace(headBone) {
    const face = new THREE.Group();
    face.name = 'snake-face-fx';
    // 相對 head 骨骼 [0.0188, 0.8739, 0.0226]，對齊原版 v3 模型面部雙眼同嘴唇弧面
    const eyeTex = makeSnakeEyeTexture();
    const eyeMatL = new THREE.MeshBasicMaterial({
      map: eyeTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      color: new THREE.Color(0xc8ff80),
      side: THREE.DoubleSide,
    });
    const eyeMatR = eyeMatL.clone();
    const eyeGeo = new THREE.PlaneGeometry(0.052, 0.032);

    // 雙眼（精準貼合模型原有眼眶弧度，展示細微發光蛇瞳）
    const eyeL = new THREE.Mesh(eyeGeo, eyeMatL);
    eyeL.position.set(0.048, 0.068, 0.184);
    eyeL.rotation.set(0.04, 0.38, 0.06);

    const eyeR = new THREE.Mesh(eyeGeo, eyeMatR);
    eyeR.position.set(-0.074, 0.064, 0.204);
    eyeR.rotation.set(0.04, -0.32, -0.06);

    // 細微眉影（攻擊時壓低皺眉，向鼻樑內斜顯出兇相）
    const browGeo = new THREE.PlaneGeometry(0.050, 0.0075);
    const browMat = new THREE.MeshBasicMaterial({
      color: 0x16080f,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const browL = new THREE.Mesh(browGeo, browMat);
    browL.position.set(0.048, 0.100, 0.186);
    browL.rotation.set(0.04, 0.38, 0.16);

    const browR = new THREE.Mesh(browGeo, browMat);
    browR.position.set(-0.074, 0.098, 0.206);
    browR.rotation.set(0.04, -0.32, -0.16);

    // 陰森蛇口同微光尖牙（精準對齊嘴唇位置，平時極淡，攻擊/嘶鳴/施咒時浮現）
    const mouthTex = makeHissMouthTexture();
    const mouthMat = new THREE.MeshBasicMaterial({
      map: mouthTex,
      transparent: true,
      opacity: 0.10,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.040, 0.021), mouthMat);
    mouth.position.set(-0.008, 0.012, 0.208);
    mouth.rotation.set(0.10, 0, 0);

    // 極柔和面光（放遠少少，唔會喺額頭整出死白光斑）
    const eyeGlow = new THREE.PointLight(0x88ff44, 0.18, 2.2);
    eyeGlow.position.set(0, 0.10, 0.38);

    face.add(eyeL, eyeR, browL, browR, mouth, eyeGlow);
    if (headBone) headBone.add(face);
    return { face, eyeL, eyeR, eyeMatL, eyeMatR, browL, browR, browMat, mouth, mouthMat, eyeGlow };
  }

  function ensure() {
    if (view || !src) return view;
    const obj = cloneSkinned(src);
    const holder = new THREE.Group();
    holder.add(obj);
    holder.scale.setScalar(SNAKE_BOSS_SCALE);
    holder.visible = false;
    root.add(holder);

    // 記錄原版綁定企姿骨骼角度同位置，避免數值飄移
    const bones = {};
    const rest = {};
    obj.traverse(o => {
      if (o.isBone && o.name) {
        bones[o.name] = o;
        rest[o.name] = {
          rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z,
          px: o.position.x, py: o.position.y, pz: o.position.z,
        };
      }
      if (o.isMesh && o.material) {
        o.material = o.material.clone();
      }
    });

    const faceFx = buildFace(bones.head || obj);

    // 鬼燈施咒幽火光效（掛喺右手骨 frontLeg.R_04 附近）
    const lanternAnchor = bones['frontLeg.R_04'] || bones['frontLwr.R'] || obj;
    const lanternGlow = new THREE.PointLight(0x38ffc8, 1.2, 6.0);
    lanternGlow.position.set(0, -0.05, 0.08);
    const lanternOrbMat = new THREE.MeshBasicMaterial({
      color: 0x62ffd8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), lanternOrbMat);
    lanternOrb.position.set(0, -0.05, 0.08);
    lanternAnchor.add(lanternGlow, lanternOrb);

    view = { holder, obj, bones, rest, faceFx, lanternGlow, lanternOrb, lanternOrbMat };
    return view;
  }

  function addRot(v, name, dx, dy, dz) {
    const b = v.bones[name];
    const r = v.rest[name];
    if (!b || !r) return;
    b.rotation.set(r.rx + dx, r.ry + dy, r.rz + dz);
  }

  function updatePose(v, e, dt, P) {
    animT += dt;
    if (forcedPose) {
      currentPose = forcedPose;
    } else {
      const dist = P ? Math.hypot(P.x - e.x, P.z - e.z) : 12;
      if (dist > 30) {
        currentPose = 'slither';
      } else {
        seqT += dt;
        const cur = POSE_SEQ[seqIdx];
        if (seqT >= cur.dur) {
          seqT = 0;
          seqIdx = (seqIdx + 1) % POSE_SEQ.length;
        }
        currentPose = POSE_SEQ[seqIdx].name;
      }
    }

    // 平滑過渡四種姿勢權重
    const blendSpeed = forcedPose ? 12 : 6.5;
    const k = Math.min(1, dt * blendSpeed);
    for (const p of ['slither', 'lunge', 'curse', 'hiss']) {
      const target = currentPose === p ? 1 : 0;
      poseWeights[p] += (target - poseWeights[p]) * k;
    }

    const wS = poseWeights.slither;
    const wL = poseWeights.lunge;
    const wC = poseWeights.curse;
    const wH = poseWeights.hiss;
    const t = animT;

    // 1. 蛇身蜿蜒基礎波浪（所有姿勢都帶少少活體感）
    const sway = Math.sin(t * 2.6);
    const sway2 = Math.cos(t * 2.6);
    const fast = Math.sin(t * 7.5);
    const lungeStrike = forcedPose === 'lunge' ? 1.0 : (0.55 + 0.45 * Math.sin(t * 5.2));
    const cursePulse = 0.5 + 0.5 * Math.sin(t * 6.0);

    // 根部位置微調（保持企立唔會沉地或飛天）
    const rootBone = v.bones.root;
    const rootRest = v.rest.root;
    if (rootBone && rootRest) {
      const liftY = wH * 0.045 + wC * 0.025 - wL * 0.025 + Math.sin(t * 2.4) * 0.008;
      const surgeZ = wL * (0.095 * lungeStrike) - wC * 0.025;
      const swayX = sway * (0.028 * wS + 0.012);
      rootBone.position.set(rootRest.px + swayX, rootRest.py + liftY, rootRest.pz + surgeZ);
      rootBone.rotation.set(
        rootRest.rx + wL * 0.14 * lungeStrike - wC * 0.06,
        rootRest.ry + sway * (0.14 * wS + 0.06 * wH),
        rootRest.rz + sway2 * (0.08 * wS + 0.04)
      );
    }

    // 2. 脊椎（spine_05 -> spine_02 -> hips）：
    //    - lunge：大幅前傾俯衝撲咬
    //    - curse：後仰高舉施咒
    //    - hiss：挺直威嚇左右晃動
    const pitchSpine = wS * 0.03 + wL * (0.13 * lungeStrike) - wC * 0.11 - wH * 0.04;
    addRot(v, 'spine_05', pitchSpine * 0.7, sway * 0.10, sway2 * 0.07);
    addRot(v, 'spine_04', pitchSpine * 0.9, Math.sin(t * 2.6 - 0.5) * 0.12, Math.cos(t * 2.6 - 0.5) * 0.07);
    addRot(v, 'spine_03', pitchSpine * 1.1, Math.sin(t * 2.6 - 1.0) * 0.11 + wH * fast * 0.05, Math.cos(t * 2.6 - 1.0) * 0.06);
    addRot(v, 'spine_02', pitchSpine * 1.15, Math.sin(t * 2.6 - 1.4) * 0.09, Math.cos(t * 2.6 - 1.4) * 0.05);
    addRot(v, 'hips',
      wL * (0.22 * lungeStrike) - wC * 0.16 - wH * 0.06,
      sway * 0.08 + wH * fast * 0.08,
      sway2 * 0.05 + wC * 0.05
    );

    // 3. 頭部：陰森歪頭、撲咬前伸、嘶鳴猛晃
    const headPitch = wS * (0.04 + Math.sin(t * 1.7) * 0.04)
      + wL * (-0.68 * lungeStrike) // 俯衝撲咬時抬眼死盯主角
      - wC * 0.14
      + wH * (0.04 + Math.sin(t * 8.0) * 0.05);
    const headYaw = wS * Math.sin(t * 1.4) * 0.14
      + wL * Math.sin(t * 9.0) * 0.06
      + wH * Math.sin(t * 7.5) * 0.22;
    const headRoll = wS * Math.sin(t * 1.9) * 0.12
      + wL * 0.14
      + wC * -0.14
      + wH * (0.24 * Math.sin(t * 4.5));
    addRot(v, 'head', headPitch, headYaw, headRoll);

    // 4. 左臂（+X 側）：
    //    - lunge：爪往前撲抓
    //    - curse：向左前方伸掌催咒
    //    - hiss：大幅向外張開威嚇
    addRot(v, 'frontLeg.L_01',
      wL * -0.45 * lungeStrike + wC * -0.35 + wH * -0.25,
      wH * -0.25,
      wS * (0.08 + sway * 0.06) + wL * 0.25 + wC * 0.55 + wH * 0.95
    );
    addRot(v, 'clavicle.L',
      wL * -0.65 * lungeStrike + wC * -0.55 + wH * -0.20,
      wL * 0.20 + wH * -0.30,
      wS * 0.08 + wC * 0.45 + wH * 0.72
    );
    addRot(v, 'frontLwr.L',
      wL * -0.45 * lungeStrike + wC * -0.30 + wH * -0.15,
      0,
      wL * -0.18 + wC * 0.22 + wH * 0.35 + Math.sin(t * 5.0) * 0.08 * (wC + wH)
    );

    // 5. 右臂（-X 側，提燈手）：
    //    - slither：微提鬼燈擺動
    //    - lunge：猛力前揮撲擊
    //    - curse：高舉鬼燈過頭施咒
    //    - hiss：大幅向外張開
    addRot(v, 'frontLeg.R_01',
      wS * (-0.08 + sway * 0.05) + wL * (-0.55 * lungeStrike) + wC * -0.95 + wH * -0.25,
      wH * 0.25,
      wS * -0.05 + wL * -0.25 + wC * -0.40 + wH * -0.95
    );
    addRot(v, 'clavicle.R',
      wL * (-0.50 * lungeStrike) + wC * -0.85 + wH * -0.20,
      wH * 0.30,
      wC * -0.35 + wH * -0.72
    );
    addRot(v, 'frontLwr.R',
      wL * -0.35 * lungeStrike + wC * (-0.45 + cursePulse * 0.12) + wH * -0.15,
      0,
      wC * -0.18 + wH * -0.35 + Math.sin(t * 6.0) * 0.08 * (wC + wH)
    );

    // 6. 蛇尾蜿蜒擺動（兩條尾鏈）
    const tailAmp = 0.16 * wS + 0.28 * wL + 0.20 * wC + 0.34 * wH;
    const tailFreq = 3.2 + 2.8 * (wL + wH);
    const tailA = ['spine_13', 'spine_12', 'spine_11', 'spine_10', 'spine_09', 'spine_08', 'spine_07', 'spine_06'];
    for (let i = 0; i < tailA.length; i++) {
      const ph = t * tailFreq - i * 0.55;
      addRot(v, tailA[i], Math.sin(ph) * tailAmp * 0.35, Math.sin(ph) * tailAmp, Math.cos(ph) * tailAmp * 0.35);
    }
    const tailB = ['spine_21', 'spine_20', 'spine_19', 'spine_18', 'spine_17', 'spine_16', 'spine_15', 'spine_14'];
    for (let i = 0; i < tailB.length; i++) {
      const ph = t * (tailFreq * 0.9) - i * 0.5;
      addRot(v, tailB[i], Math.cos(ph) * tailAmp * 0.25, Math.sin(ph) * tailAmp * 0.85, Math.sin(ph) * tailAmp * 0.25);
    }

    // 7. 面部細微恐怖表情（雙眼瞳光、皺眉、嘶鳴尖牙）
    const fx = v.faceFx;
    if (fx) {
      const attackIntensity = Math.min(1, wL * lungeStrike + wH * 0.95 + wC * 0.75);
      // 偶爾詭異眨眼（只在平時蜿蜒時眨）
      const blinkCycle = (t * 0.24) % 1;
      const blink = (wS > 0.6 && blinkCycle > 0.94) ? Math.abs(Math.cos((blinkCycle - 0.94) / 0.06 * Math.PI)) : 1;
      // 攻擊時瞇眼變兇，施咒時雙眼睜大發冷光
      const eyeScaleY = Math.max(0.12, blink * (1.0 - 0.32 * wL - 0.28 * wH + 0.16 * wC));
      const eyeScaleX = 1.0 + 0.15 * wH + 0.12 * wL;
      fx.eyeL.scale.set(eyeScaleX, eyeScaleY, 1);
      fx.eyeR.scale.set(eyeScaleX, eyeScaleY, 1);

      // 眼色：平時陰森綠金，撲咬/嘶鳴偏猩紅兇光，施咒偏詭異碧綠幽火
      const rCol = 0.68 + 0.32 * (wL + wH) - 0.25 * wC;
      const gCol = 1.0 - 0.68 * (wL * 0.9 + wH * 0.65) + 0.10 * wC;
      const bCol = 0.42 - 0.25 * (wL + wH) + 0.48 * wC;
      const pulse = 0.88 + 0.18 * Math.sin(t * (3.5 + attackIntensity * 6.0));
      fx.eyeMatL.color.setRGB(rCol * pulse, gCol * pulse, bCol * pulse);
      fx.eyeMatR.color.copy(fx.eyeMatL.color);
      fx.eyeGlow.color.setRGB(Math.min(1, rCol), Math.min(1, gCol), Math.min(1, bCol));
      fx.eyeGlow.intensity = 0.14 + attackIntensity * 0.26;

      // 皺眉角度（攻擊時眉頭壓低內斜）
      const browDrop = 0.007 * (wL + wH);
      const browAng = 0.12 + 0.26 * (wL + wH) - 0.06 * wC;
      fx.browL.position.y = 0.100 - browDrop;
      fx.browR.position.y = 0.098 - browDrop;
      fx.browL.rotation.z = browAng;
      fx.browR.rotation.z = -browAng;
      fx.browMat.opacity = 0.38 + 0.42 * attackIntensity;

      // 蛇口同尖牙微光（平時幾乎隱約，攻擊/嘶鳴/施咒浮現）
      const mouthOp = 0.10 + 0.82 * Math.min(1, wL * lungeStrike + wH * 0.95 + wC * 0.55);
      fx.mouthMat.opacity = mouthOp;
      const mouthOpen = 0.65 + 0.55 * (wH + wL * lungeStrike) + 0.25 * wC;
      fx.mouth.scale.set(0.95 + 0.18 * wH, mouthOpen, 1);
    }

    // 8. 鬼燈施咒幽火光效
    if (v.lanternGlow && v.lanternOrbMat) {
      const glow = 0.9 + wC * (3.6 + cursePulse * 2.2) + wH * 1.4 + wL * 1.2;
      v.lanternGlow.intensity = glow;
      v.lanternGlow.color.setHex(wL > 0.5 ? 0xff4038 : 0x38ffc8);
      v.lanternOrbMat.color.setHex(wL > 0.5 ? 0xff5a48 : 0x62ffd8);
      v.lanternOrbMat.opacity = 0.12 + wC * (0.48 + cursePulse * 0.25) + wL * 0.20 + wH * 0.18;
      const orbS = 0.75 + wC * (0.85 + cursePulse * 0.35) + wL * 0.25;
      v.lanternOrb.scale.setScalar(orbS);
    }

    // 9. 受擊白閃 / 撲咬陰森微光（唔影響原版貼圖）
    const flash = e.flash > 0 ? e.flash * 0.6 : 0;
    const attackGlowR = wL * lungeStrike * 0.16 + wH * 0.08;
    const attackGlowG = wC * (0.14 + cursePulse * 0.10);
    v.obj.traverse(o => {
      if (o.isMesh && o.material && o.material.emissive && o.parent !== v.faceFx.face && o !== v.lanternOrb) {
        o.material.emissive.setRGB(flash + attackGlowR, flash + attackGlowG, flash + attackGlowG * 0.7);
      }
    });
  }

  return {
    ready,
    get loaded() { return !!src; },
    get pose() { return currentPose; },
    setPose(name) {
      if (!name || name === 'auto') {
        forcedPose = null;
        return currentPose;
      }
      if (['slither', 'lunge', 'curse', 'hiss'].includes(name)) {
        forcedPose = name;
        currentPose = name;
        for (const p of ['slither', 'lunge', 'curse', 'hiss']) {
          poseWeights[p] = p === name ? 1 : 0;
        }
      }
      return currentPose;
    },
    updateVisual(enemies, dt, P) {
      const e = enemies.find(q => q.alive && q.type === SNAKE_BOSS_TYPE);
      const v = ensure();
      if (!v) return;
      if (!e) { v.holder.visible = false; return; }
      v.holder.visible = true;
      v.holder.position.set(e.x, e.y, e.z);
      v.holder.rotation.y = P ? Math.atan2(P.x - e.x, P.z - e.z) : (e.face || 0); // 正面（+Z）面向主角
      v.holder.scale.setScalar(SNAKE_BOSS_SCALE);
      updatePose(v, e, dt || 0.016, P);
    },
    info(enemies) {
      const e = enemies.find(q => q.alive && q.type === SNAKE_BOSS_TYPE);
      if (!e) return null;
      const v = view;
      let h = null;
      let headWorld = null;
      if (v) {
        const box = new THREE.Box3().setFromObject(v.holder);
        h = box.getSize(new THREE.Vector3()).y;
        if (v.bones.head) {
          const wp = new THREE.Vector3();
          v.bones.head.getWorldPosition(wp);
          headWorld = [wp.x, wp.y, wp.z];
        }
      }
      return {
        x: e.x, y: e.y, z: e.z,
        hp: e.hp,
        scale: v ? v.holder.scale.x : null,
        height: h,
        pose: currentPose,
        forcedPose,
        headWorld,
      };
    },
  };
}
