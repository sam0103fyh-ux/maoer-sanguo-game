// 恐怖區域首領：蛇身女仔（修改副本 assets/horror/snake-boss-lowcut-bust.glb）
// 來源：/workspace/boss-upload-1631/q-pixel/snake-q-pixel-10.glb（粗一成、像素幼啲嗰隻）
// 放大十倍：相對模型本身原尺寸，scale = 10。
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../node_modules/three/examples/jsm/utils/SkeletonUtils.js';

export const SNAKE_BOSS_TYPE = 'snakeboss';
export const SNAKE_BOSS_SCALE = 10; // 相對模型原尺寸放大十倍
export const SNAKE_BOSS_AT = 8;    // 開局 8 秒出現，方便入場後見到

export function registerSnakeBossType(ENEMY_TYPES) {
  if (!ENEMY_TYPES[SNAKE_BOSS_TYPE]) {
    ENEMY_TYPES[SNAKE_BOSS_TYPE] = { name: '蛇女小青', hp: 2400, speed: 2.2, r: 3.2, h: 13.3, dmg: 22, xp: 200, scale: SNAKE_BOSS_SCALE, boss: true };
  }
}

export function createSnakeBoss(opts) {
  const { scene } = opts;
  const root = new THREE.Group();
  root.name = 'snake-boss-root';
  scene.add(root);
  let src = null, clip = null;
  let view = null;
  const ready = new GLTFLoader().loadAsync('assets/horror/snake-boss-lowcut-bust.glb').then(g => {
    src = g.scene;
    clip = null; // 檔內動畫唔係企姿，保持綁定企姿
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

  function ensure() {
    if (view || !src) return view;
    const obj = cloneSkinned(src);
    const mixer = new THREE.AnimationMixer(obj);
    
    const holder = new THREE.Group();
    holder.add(obj);
    holder.scale.setScalar(SNAKE_BOSS_SCALE);
    holder.visible = false;
    root.add(holder);
    view = { holder, obj, mixer };
    return view;
  }

  return {
    ready,
    get loaded() { return !!src; },
    updateVisual(enemies, dt, P) {
      const e = enemies.find(q => q.alive && q.type === SNAKE_BOSS_TYPE);
      const v = ensure();
      if (!v) return;
      if (!e) { v.holder.visible = false; return; }
      v.holder.visible = true;
      v.holder.position.set(e.x, e.y, e.z);
      v.holder.rotation.y = P ? Math.atan2(P.x - e.x, P.z - e.z) : (e.face || 0); // 正面（+Z）面向主角
      v.holder.scale.setScalar(SNAKE_BOSS_SCALE);
      v.mixer.update(dt);
      if (e.flash > 0) {
        v.obj.traverse(o => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setRGB(e.flash * 0.6, e.flash * 0.6, e.flash * 0.6); });
      }
    },
    info(enemies) {
      const e = enemies.find(q => q.alive && q.type === SNAKE_BOSS_TYPE);
      if (!e) return null;
      const v = view;
      let h = null;
      if (v) {
        const box = new THREE.Box3().setFromObject(v.holder);
        h = box.getSize(new THREE.Vector3()).y;
      }
      return { x: e.x, y: e.y, z: e.z, hp: e.hp, scale: v ? v.holder.scale.x : null, height: h };
    },
  };
}
