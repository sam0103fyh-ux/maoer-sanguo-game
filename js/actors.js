// 貓耳三國：原創島嶼怪物（方塊模型）＋可辨認立體主角（關銀屏／黃月英）
import * as THREE from 'three';
import { T } from './textures.js';
import { MB } from './terrainmesh.js';
import { box } from './props_internal.js';

export const HEROES = {
  zhangjiao: {
    id: 'zhangjiao',
    name: '張角',
    desc: '貓耳道士，桃木劍、黃符同雷法近戰。',
    height: 2.3,
  },
  guan: {
    id: 'guan',
    name: '關銀屏',
    desc: '青龍偃月之後人，近戰衝鋒。綠髮貓耳持刀。',
    height: 2.4,
  },
  huang: {
    id: 'huang',
    name: '黃月英',
    desc: '白髮貓耳弩姬，遠距點射。',
    height: 2.35,
  },
  mage: {
    id: 'mage',
    name: '魔法師',
    desc: '殭屍女仔魔法師，五招魔法：幽火彈、陰風漩渦、寒霜咒、魂燈、咒印爆。',
    height: 2.3,
  },
};

// 換成士兵之前嘅原創怪物（鍵名保留畀生成／平衡邏輯）
export const ENEMY_TYPES = {
  crawler:  { name: '苔殼爬蟲',           hp: 14,  speed: 3.0, r: 0.55, h: 1.1,  dmg: 6,  xp: 1,   scale: 1.0 },
  runner:   { name: '疾影小鬼',           hp: 9,   speed: 5.4, r: 0.45, h: 1.35, dmg: 5,  xp: 1,   scale: 0.95 },
  brute:    { name: '石甲巨獸',           hp: 70,  speed: 2.0, r: 1.05, h: 2.2,  dmg: 16, xp: 5,   scale: 1.35 },
  spitter:  { name: '孢子射手',           hp: 22,  speed: 2.6, r: 0.6,  h: 1.7,  dmg: 8,  xp: 3,   scale: 1.0, ranged: true },
  bone:     { name: '枯骨兵',             hp: 30,  speed: 3.4, r: 0.55, h: 1.95, dmg: 9,  xp: 3,   scale: 1.05 },
  elite:    { name: '精英・赤目',         hp: 260, speed: 3.2, r: 0.95, h: 2.15, dmg: 18, xp: 25,  scale: 1.25, elite: true },
  miniboss: { name: '小首領・岩角',       hp: 1400,speed: 2.6, r: 1.6,  h: 2.7,  dmg: 26, xp: 120, scale: 1.8,  boss: true },
  boss:     { name: '最終首領・虛空守門者', hp: 9000,speed: 2.4, r: 2.2,  h: 3.4,  dmg: 34, xp: 800, scale: 2.4,  boss: true },
  zombie:   { name: '殭屍兵',               hp: 22,  speed: 3.2, r: 0.55, h: 1.9,  dmg: 8,  xp: 2,   scale: 1.0 },
  cavalry:  { name: '鬼火騎兵',             hp: 70,  speed: 5.2, r: 1.05, h: 3.2,  dmg: 14, xp: 6,   scale: 1.0 },
  bonemonster: { name: '黑骨恐怖怪',         hp: 55,  speed: 3.6, r: 0.8,  h: 3.2,  dmg: 12, xp: 5,   scale: 1.0 },
};

/** 每個怪物類型砌一組真正立體細節模型（腳底 y=0，面向 +Z）。仍然係之前嗰批原創怪物，唔係士兵。 */
function enemyParts(type) {
  const mb = new MB();
  const B = (x, y, z, sx, sy, sz, t, sh = 1, r = 0) => box(mb, x, y, z, sx, sy, sz, t, sh, r);
  // 一對左右對稱
  const P2 = (x, y, z, sx, sy, sz, t, sh = 1, r = 0) => { B(x, y, z, sx, sy, sz, t, sh, r); B(-x, y, z, sx, sy, sz, t, sh, -r); };
  if (type === 'crawler') {
    // 苔殼爬蟲：分層苔殼、殼上石紋同蘑菇、六隻有爪腳、口器、觸鬚、金眼黑瞳
    B(0, 0.26, 0, 1.05, 0.36, 0.9, { top: T.MOSSY, side: T.LEAF, bottom: T.DIRT });
    B(0, 0.5, -0.02, 0.92, 0.22, 0.8, { top: T.LEAF_DARK, side: T.MOSSY, bottom: T.LEAF_DARK }, 0.95);
    B(0, 0.68, -0.06, 0.7, 0.18, 0.62, { top: T.MOSSY, side: T.LEAF_DARK, bottom: T.LEAF_DARK }, 1.05);
    B(0, 0.8, -0.08, 0.4, 0.1, 0.36, T.LEAF, 1.1);
    // 殼邊甲片
    for (let k = 0; k < 4; k++) { const z = -0.36 + k * 0.24; P2(0.54, 0.32, z, 0.1, 0.2, 0.18, T.LEAF_DARK, 0.9, 0.2); }
    // 殼面石紋
    B(-0.2, 0.78, -0.2, 0.14, 0.06, 0.12, T.STONE, 0.9, 0.4);
    B(0.18, 0.78, 0.02, 0.12, 0.06, 0.14, T.STONE, 0.9, -0.3);
    B(0.02, 0.86, -0.12, 0.1, 0.06, 0.1, T.GRAVEL);
    // 背上小蘑菇
    B(-0.22, 0.84, 0.1, 0.05, 0.12, 0.05, T.BONE);
    B(-0.22, 0.92, 0.1, 0.16, 0.06, 0.16, T.RED_CLOTH, 1.1);
    B(0.24, 0.8, -0.22, 0.04, 0.1, 0.04, T.BONE);
    B(0.24, 0.87, -0.22, 0.12, 0.05, 0.12, T.RED_CLOTH, 1.05);
    // 頭
    B(0, 0.36, 0.5, 0.58, 0.3, 0.3, { top: T.LEAF, side: T.MOSSY, bottom: T.DIRT });
    B(0, 0.24, 0.64, 0.34, 0.1, 0.08, T.DARKSTONE, 0.8); // 口
    P2(0.12, 0.2, 0.67, 0.06, 0.1, 0.05, T.BONE, 1.1); // 顎牙
    P2(0.18, 0.5, 0.62, 0.14, 0.14, 0.1, T.GOLD, 1.25); // 眼
    P2(0.18, 0.5, 0.675, 0.06, 0.08, 0.03, T.DARKSTONE); // 瞳
    P2(0.2, 0.58, 0.56, 0.18, 0.05, 0.12, T.LEAF_DARK, 0.8); // 眉脊
    // 觸鬚
    P2(0.12, 0.62, 0.66, 0.035, 0.26, 0.035, T.LEAF_DARK, 1, 0);
    P2(0.16, 0.76, 0.7, 0.06, 0.06, 0.06, T.GOLD, 1.2);
    // 六腳：大腿、小腿、爪
    for (const z of [0.3, 0, -0.3]) {
      P2(0.58, 0.2, z, 0.26, 0.12, 0.14, T.DIRT, 0.95);
      P2(0.72, 0.1, z + 0.02, 0.1, 0.2, 0.12, T.BARK, 0.9);
      P2(0.76, 0.03, z + 0.08, 0.06, 0.05, 0.1, T.BONE);
    }
    // 尾
    B(0, 0.24, -0.52, 0.22, 0.14, 0.2, T.LEAF_DARK);
    B(0, 0.22, -0.66, 0.12, 0.1, 0.14, T.MOSSY, 0.9);
  } else if (type === 'runner') {
    // 疾影小鬼：紫黑身、兜帽、尖耳內耳、發光眼、獠牙、爪手、尾巴、腳趾
    B(0, 0.48, 0, 0.4, 0.62, 0.34, { top: T.PURPLE, side: T.DARKSTONE, bottom: T.DARKSTONE });
    B(0, 0.56, 0.17, 0.26, 0.36, 0.04, T.PURPLE, 1.2); // 肚
    B(0, 0.3, 0, 0.44, 0.08, 0.38, T.DARKSTONE, 0.8); // 腰帶
    B(0, 0.3, 0.19, 0.08, 0.08, 0.04, T.GOLD, 1.2); // 扣
    B(0, 0.84, 0, 0.3, 0.12, 0.28, T.DARKSTONE); // 頸
    // 頭 + 兜帽
    B(0, 1.06, 0.04, 0.54, 0.46, 0.48, { top: T.PURPLE, side: T.PURPLE, bottom: T.DARKSTONE }, 1.05);
    B(0, 1.3, -0.02, 0.6, 0.12, 0.54, T.DARKSTONE, 0.9);
    B(0, 1.12, -0.22, 0.5, 0.4, 0.12, T.DARKSTONE, 0.85);
    P2(0.29, 1.08, 0.02, 0.06, 0.4, 0.46, T.DARKSTONE, 0.85);
    B(0, 1.4, -0.06, 0.16, 0.16, 0.16, T.PURPLE, 1.1, 0.7); // 帽頂
    // 尖耳兩節
    P2(0.24, 1.36, 0.04, 0.13, 0.22, 0.1, T.PURPLE, 1.1);
    P2(0.28, 1.54, 0.04, 0.08, 0.18, 0.07, T.PURPLE, 1.15);
    P2(0.24, 1.36, 0.095, 0.06, 0.14, 0.02, T.RED_CLOTH, 1.1);
    // 眼窩、發光眼、眉
    P2(0.12, 1.07, 0.28, 0.16, 0.12, 0.04, T.DARKSTONE, 0.6);
    P2(0.12, 1.07, 0.3, 0.1, 0.08, 0.04, T.CRYSTAL, 1.4);
    P2(0.12, 1.17, 0.29, 0.18, 0.05, 0.05, T.DARKSTONE, 0.8);
    // 口鼻、獠牙
    B(0, 0.96, 0.29, 0.08, 0.05, 0.04, T.DARKSTONE);
    B(0, 0.9, 0.285, 0.26, 0.05, 0.03, T.DARKSTONE, 0.6);
    P2(0.08, 0.87, 0.3, 0.04, 0.08, 0.03, T.BONE, 1.15);
    // 手臂、前臂、爪
    P2(0.32, 0.66, 0.02, 0.16, 0.34, 0.16, T.PURPLE);
    P2(0.4, 0.46, 0.12, 0.13, 0.14, 0.26, T.DARKSTONE, 1.05);
    for (const dx of [-0.04, 0, 0.04]) P2(0.4 + dx, 0.44, 0.28, 0.03, 0.04, 0.08, T.BONE);
    // 腿、腳、趾
    P2(0.13, 0.18, 0.02, 0.15, 0.26, 0.16, T.DARKSTONE);
    P2(0.13, 0.05, 0.08, 0.17, 0.1, 0.28, T.PURPLE, 0.9);
    for (const dx of [-0.05, 0, 0.05]) P2(0.13 + dx, 0.04, 0.24, 0.035, 0.04, 0.06, T.BONE);
    // 尾巴三節
    B(0, 0.42, -0.24, 0.1, 0.1, 0.2, T.PURPLE, 0.9);
    B(0, 0.5, -0.4, 0.08, 0.08, 0.18, T.PURPLE, 0.95);
    B(0, 0.62, -0.52, 0.1, 0.12, 0.1, T.CRYSTAL, 1.2, 0.6);
  } else if (type === 'brute') {
    // 石甲巨獸：層疊石板甲、苔蘚、裂紋、肩岩、眉骨、下顎獠牙、拳頭指節、腳趾
    B(0, 0.85, 0, 1.3, 1.3, 0.9, { top: T.STONE, side: T.CLIFF, bottom: T.DARKSTONE });
    B(0, 0.62, 0.46, 0.9, 0.6, 0.08, T.STONE, 1.05); // 胸甲
    B(0, 1.1, 0.47, 1.0, 0.3, 0.08, T.RUIN, 1.0); // 胸甲上片
    B(0, 0.86, 0.51, 0.06, 0.5, 0.03, T.DARKSTONE, 0.6); // 裂紋
    B(0.2, 0.7, 0.51, 0.3, 0.04, 0.03, T.DARKSTONE, 0.6, 0.3);
    B(-0.35, 1.3, 0.3, 0.3, 0.08, 0.3, T.MOSSY, 1.0); // 苔
    B(0.45, 0.5, 0.42, 0.24, 0.1, 0.12, T.MOSSY);
    B(0, 0.4, -0.46, 1.1, 0.5, 0.08, T.CLIFF, 0.85); // 背甲
    B(0, 1.0, -0.48, 0.9, 0.5, 0.1, T.STONE, 0.9);
    B(0, 1.66, 0, 1.5, 0.36, 1.0, { top: T.RUIN, side: T.STONE, bottom: T.CLIFF });
    // 肩岩
    P2(0.86, 1.62, 0, 0.5, 0.5, 0.7, T.STONE, 1.05);
    P2(0.9, 1.9, -0.05, 0.36, 0.16, 0.5, T.RUIN, 1.1);
    P2(0.92, 1.86, 0.2, 0.2, 0.08, 0.2, T.MOSSY);
    // 頭
    B(0, 2.04, 0.1, 0.7, 0.48, 0.62, { top: T.DARKSTONE, side: T.CLIFF, bottom: T.DARKSTONE });
    B(0, 2.3, 0.1, 0.74, 0.1, 0.66, T.STONE, 1.0); // 頭頂石
    P2(0.17, 2.14, 0.42, 0.26, 0.1, 0.08, T.STONE, 0.8); // 眉骨
    P2(0.17, 2.04, 0.43, 0.14, 0.1, 0.06, T.RED_CLOTH, 1.35);
    B(0, 1.96, 0.43, 0.16, 0.1, 0.06, T.CLIFF, 0.9); // 鼻
    B(0, 1.84, 0.4, 0.5, 0.14, 0.12, T.DARKSTONE, 0.9); // 下顎
    P2(0.16, 1.92, 0.47, 0.08, 0.16, 0.06, T.BONE, 1.1); // 獠牙
    P2(0.38, 2.06, 0.12, 0.08, 0.2, 0.2, T.CLIFF); // 耳側石
    // 手臂
    P2(0.86, 1.12, 0.02, 0.42, 0.7, 0.42, T.CLIFF);
    P2(0.88, 1.3, 0.24, 0.3, 0.18, 0.06, T.STONE, 1.05);
    P2(0.9, 0.62, 0.1, 0.52, 0.42, 0.52, T.DARKSTONE, 1.05); // 拳
    for (const dx of [-0.15, 0, 0.15]) P2(0.9 + dx, 0.62, 0.37, 0.12, 0.14, 0.05, T.STONE, 1.1); // 指節
    // 腿
    P2(0.38, 0.26, 0.1, 0.44, 0.46, 0.48, T.DARKSTONE);
    P2(0.38, 0.3, 0.35, 0.36, 0.16, 0.06, T.CLIFF, 1.05);
    for (const dx of [-0.13, 0, 0.13]) P2(0.38 + dx, 0.06, 0.38, 0.1, 0.1, 0.1, T.STONE);
  } else if (type === 'spitter') {
    // 孢子射手：斑點菌蓋、菌褶、菌環、發光孢子囊、噴口、根腳
    B(0, 0.55, 0, 0.5, 0.86, 0.5, { top: T.BONE, side: T.BONE, bottom: T.DIRT }, 0.95);
    B(0, 0.4, 0.25, 0.2, 0.3, 0.04, T.GRAVEL, 0.9); // 莖紋
    B(0, 0.78, 0, 0.66, 0.06, 0.66, T.BONE, 1.1); // 菌環
    B(0, 1.02, 0, 0.56, 0.1, 0.56, T.GRAVEL, 0.9);
    // 菌蓋三層
    B(0, 1.2, 0, 1.2, 0.22, 1.2, { top: T.RED_CLOTH, side: T.MOSSY, bottom: T.BONE }, 1.0);
    B(0, 1.38, 0, 0.92, 0.18, 0.92, T.RED_CLOTH, 1.05);
    B(0, 1.52, 0, 0.56, 0.14, 0.56, T.RED_CLOTH, 1.1);
    B(0, 1.1, 0, 1.0, 0.06, 1.0, T.BONE, 0.85); // 菌褶底
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; B(Math.sin(a) * 0.42, 1.07, Math.cos(a) * 0.42, 0.05, 0.05, 0.3, T.GRAVEL, 0.8, a); }
    // 菌蓋斑點
    B(0.3, 1.48, 0.2, 0.16, 0.04, 0.16, T.BONE, 1.2);
    B(-0.26, 1.48, -0.18, 0.14, 0.04, 0.14, T.BONE, 1.2);
    B(0.05, 1.6, -0.05, 0.14, 0.03, 0.14, T.BONE, 1.2);
    B(-0.42, 1.32, 0.3, 0.16, 0.04, 0.16, T.BONE, 1.2);
    B(0.44, 1.32, -0.26, 0.18, 0.04, 0.18, T.BONE, 1.2);
    B(0.1, 1.32, 0.48, 0.14, 0.04, 0.14, T.BONE, 1.2);
    // 眼
    P2(0.13, 0.66, 0.25, 0.1, 0.1, 0.04, T.GOLD, 1.3);
    P2(0.13, 0.66, 0.275, 0.04, 0.06, 0.02, T.DARKSTONE);
    // 噴口
    B(0, 0.86, 0.34, 0.26, 0.26, 0.22, { top: T.TEAL, side: T.TEAL, bottom: T.TEAL }, 0.9);
    B(0, 0.86, 0.48, 0.3, 0.3, 0.08, T.GOLD, 1.1);
    B(0, 0.86, 0.53, 0.16, 0.16, 0.04, T.DARKSTONE, 0.6);
    // 孢子囊
    P2(0.36, 0.52, -0.1, 0.2, 0.22, 0.2, T.CRYSTAL, 1.2, 0.4);
    B(0, 0.5, -0.36, 0.22, 0.24, 0.2, T.CRYSTAL, 1.15);
    // 根腳
    P2(0.24, 0.1, 0.12, 0.2, 0.2, 0.26, T.DIRT);
    B(0, 0.1, -0.22, 0.24, 0.2, 0.22, T.DIRT);
    P2(0.36, 0.04, 0.2, 0.08, 0.06, 0.12, T.BARK);
  } else if (type === 'bone') {
    // 枯骨兵：頭骨眼窩鼻腔牙、肋骨、脊椎、盆骨、關節、手骨、鏽刀
    // 頭骨
    B(0, 1.72, 0.04, 0.46, 0.38, 0.44, T.BONE, 1.1);
    B(0, 1.94, 0.02, 0.4, 0.08, 0.38, T.BONE, 1.15);
    P2(0.11, 1.74, 0.26, 0.13, 0.12, 0.04, T.DARKSTONE, 0.5); // 眼窩
    P2(0.11, 1.74, 0.27, 0.06, 0.06, 0.03, T.CRYSTAL, 1.35); // 鬼火
    B(0, 1.64, 0.265, 0.06, 0.08, 0.03, T.DARKSTONE, 0.5); // 鼻腔
    B(0, 1.52, 0.06, 0.36, 0.1, 0.36, T.BONE, 1.0); // 下顎
    for (const dx of [-0.12, -0.04, 0.04, 0.12]) B(dx, 1.575, 0.25, 0.05, 0.06, 0.03, T.BONE, 1.25);
    P2(0.24, 1.7, 0.02, 0.04, 0.16, 0.2, T.BONE, 0.95);
    // 頸、脊椎
    B(0, 1.46, 0, 0.12, 0.14, 0.12, T.BONE, 0.9);
    B(0, 0.98, -0.14, 0.1, 0.8, 0.1, T.BONE, 0.85);
    // 胸：肋骨
    for (let k = 0; k < 4; k++) {
      const y = 1.32 - k * 0.14;
      const w = 0.56 - k * 0.04;
      P2(w / 2, y, 0.04, w / 2, 0.06, 0.08, T.BONE, 1.05);
      P2(w / 2 + 0.02, y, -0.08, 0.06, 0.06, 0.2, T.BONE, 0.95);
    }
    B(0, 1.1, 0.2, 0.08, 0.62, 0.05, T.BONE, 1.1); // 胸骨
    P2(0.3, 1.36, 0, 0.12, 0.1, 0.34, T.BONE, 1.0); // 鎖骨/肩
    // 盆骨
    B(0, 0.62, 0, 0.46, 0.16, 0.3, T.BONE, 1.0);
    B(0, 0.56, 0.14, 0.16, 0.1, 0.05, T.DARKSTONE, 0.6);
    // 手臂：上臂、肘、前臂、手
    P2(0.38, 1.22, 0, 0.1, 0.36, 0.1, T.BONE);
    P2(0.38, 1.02, 0, 0.13, 0.1, 0.13, T.BONE, 0.9);
    P2(0.4, 0.86, 0.06, 0.09, 0.28, 0.09, T.BONE);
    P2(0.4, 0.68, 0.1, 0.12, 0.1, 0.12, T.BONE, 1.05);
    // 鏽刀（右手）
    B(0.42, 0.66, 0.3, 0.05, 0.05, 0.3, T.WOOD_DARK);
    B(0.42, 0.68, 0.2, 0.2, 0.04, 0.05, T.GOLD, 0.9);
    B(0.42, 0.7, 0.72, 0.04, 0.1, 0.62, T.GRAVEL, 1.05);
    B(0.42, 0.7, 1.05, 0.03, 0.06, 0.1, T.GRAVEL, 1.1);
    // 腿
    P2(0.15, 0.44, 0.02, 0.1, 0.3, 0.1, T.BONE);
    P2(0.15, 0.28, 0.02, 0.12, 0.08, 0.12, T.BONE, 0.9);
    P2(0.15, 0.15, 0.02, 0.09, 0.22, 0.09, T.BONE);
    P2(0.15, 0.04, 0.08, 0.14, 0.07, 0.26, T.BONE, 1.0);
    // 破布
    B(0, 0.56, -0.2, 0.4, 0.3, 0.04, T.RED_CLOTH, 0.7);
  } else if (type === 'elite') {
    // 精英・赤目：頭盔雙角、面甲、紅眼、胸甲金邊、肩甲尖刺、披風摺、護臂、腰帶、護脛、刀
    B(0, 1.0, 0, 0.8, 1.1, 0.56, { top: T.DARKSTONE, side: T.CLIFF, bottom: T.DARKSTONE });
    B(0, 1.12, 0.3, 0.6, 0.66, 0.08, T.DARKSTONE, 1.15); // 胸甲
    B(0, 1.42, 0.345, 0.64, 0.06, 0.03, T.GOLD, 1.2);
    B(0, 0.84, 0.345, 0.64, 0.06, 0.03, T.GOLD, 1.2);
    B(0, 1.12, 0.35, 0.12, 0.3, 0.03, T.RED_CLOTH, 1.2); // 胸徽
    B(0, 0.62, 0, 0.86, 0.14, 0.62, T.WOOD_DARK); // 腰帶
    B(0, 0.62, 0.32, 0.16, 0.12, 0.04, T.GOLD, 1.25);
    B(0, 0.46, 0.2, 0.4, 0.26, 0.06, T.RED_CLOTH, 0.9); // 腰裙
    // 頭
    B(0, 1.84, 0.06, 0.62, 0.5, 0.58, { top: T.DARKSTONE, side: T.DARKSTONE, bottom: T.PURPLE }, 1.05);
    B(0, 2.1, 0.04, 0.66, 0.1, 0.62, T.PURPLE, 1.0); // 盔頂
    B(0, 2.2, 0.02, 0.1, 0.14, 0.4, T.RED_CLOTH, 1.1); // 盔纓
    B(0, 1.8, 0.36, 0.08, 0.34, 0.04, T.GOLD, 1.1); // 鼻樑護片
    P2(0.17, 1.88, 0.36, 0.18, 0.1, 0.05, T.RED_CLOTH, 1.5); // 赤目
    P2(0.17, 1.98, 0.36, 0.22, 0.05, 0.05, T.DARKSTONE, 0.7);
    B(0, 1.66, 0.35, 0.4, 0.1, 0.05, T.DARKSTONE, 0.8); // 面甲下
    for (const dx of [-0.12, 0, 0.12]) B(dx, 1.66, 0.38, 0.03, 0.08, 0.02, T.GOLD);
    // 雙角
    P2(0.34, 2.06, 0.02, 0.12, 0.14, 0.12, T.BONE, 1.0);
    P2(0.44, 2.18, 0.02, 0.1, 0.18, 0.1, T.BONE, 1.05);
    P2(0.5, 2.32, 0.02, 0.07, 0.14, 0.07, T.BONE, 1.1);
    // 披風
    B(0, 1.2, -0.36, 0.96, 1.3, 0.08, { top: T.RED_CLOTH, side: T.RED_CLOTH, bottom: T.RED_CLOTH }, 1.0);
    P2(0.3, 1.1, -0.41, 0.12, 1.2, 0.04, T.RED_CLOTH, 0.8);
    B(0, 0.52, -0.37, 0.9, 0.1, 0.1, T.RED_CLOTH, 0.75);
    B(0, 1.62, -0.32, 1.0, 0.12, 0.14, T.GOLD, 1.05); // 披風扣帶
    // 肩甲 + 尖刺
    P2(0.56, 1.5, 0.02, 0.36, 0.22, 0.46, T.GOLD, 1.05);
    P2(0.58, 1.36, 0.02, 0.32, 0.1, 0.42, T.GOLD, 0.9);
    P2(0.62, 1.68, 0.02, 0.08, 0.18, 0.08, T.BONE, 1.1);
    // 手臂
    P2(0.56, 1.12, 0.04, 0.24, 0.5, 0.26, T.DARKSTONE);
    P2(0.57, 0.84, 0.08, 0.26, 0.22, 0.28, T.CLIFF, 1.05); // 護臂
    P2(0.57, 0.7, 0.1, 0.2, 0.14, 0.2, T.DARKSTONE, 0.9);
    // 刀（右手）
    B(0.6, 0.7, 0.34, 0.05, 0.05, 0.26, T.WOOD_DARK);
    B(0.6, 0.72, 0.24, 0.24, 0.05, 0.05, T.GOLD);
    B(0.6, 0.74, 0.86, 0.04, 0.12, 0.8, T.GRAVEL, 1.2);
    // 腿
    P2(0.22, 0.34, 0.04, 0.26, 0.42, 0.3, T.DARKSTONE);
    P2(0.22, 0.3, 0.2, 0.22, 0.26, 0.05, T.CLIFF, 1.1); // 護脛
    P2(0.22, 0.08, 0.1, 0.3, 0.16, 0.4, T.DARKSTONE, 0.85);
  } else if (type === 'miniboss') {
    // 小首領・岩角：層疊巨岩、岩角三節彎曲、發光裂紋、眉岩、獠牙、肩岩、拳、腳趾
    B(0, 1.1, 0, 1.66, 1.7, 1.26, { top: T.RUIN, side: T.CLIFF, bottom: T.DARKSTONE });
    B(0, 0.7, 0.64, 1.2, 0.7, 0.1, T.STONE, 1.0);
    B(0, 1.45, 0.65, 1.3, 0.5, 0.1, T.RUIN, 1.05);
    B(0.1, 1.1, 0.71, 0.06, 0.9, 0.03, T.GOLD, 1.4, 0.15); // 發光裂紋
    B(-0.25, 0.9, 0.71, 0.4, 0.05, 0.03, T.GOLD, 1.3, -0.3);
    B(0.5, 1.6, 0.4, 0.3, 0.1, 0.3, T.MOSSY);
    B(-0.55, 0.5, 0.6, 0.26, 0.12, 0.14, T.MOSSY);
    B(0, 1.2, -0.66, 1.3, 1.2, 0.12, T.STONE, 0.85);
    B(0, 1.9, -0.5, 0.7, 0.4, 0.5, T.RUIN, 1.0); // 背脊岩
    B(0, 2.18, 0.08, 1.06, 0.66, 0.96, { top: T.STONE, side: T.RUIN, bottom: T.CLIFF });
    B(0, 2.52, 0.06, 1.1, 0.12, 1.0, T.DARKSTONE, 0.9);
    // 岩角三節
    P2(0.5, 2.72, 0.06, 0.28, 0.34, 0.28, T.BONE, 0.95);
    P2(0.62, 3.0, 0.04, 0.22, 0.3, 0.22, T.BONE, 1.05);
    P2(0.76, 3.24, 0.02, 0.14, 0.26, 0.14, T.BONE, 1.15);
    P2(0.84, 3.4, 0.0, 0.07, 0.12, 0.07, T.GOLD, 1.2);
    // 面
    P2(0.24, 2.32, 0.58, 0.32, 0.12, 0.1, T.DARKSTONE, 0.8);
    P2(0.24, 2.22, 0.59, 0.18, 0.12, 0.06, T.RED_CLOTH, 1.45);
    B(0, 2.1, 0.58, 0.2, 0.12, 0.08, T.CLIFF);
    B(0, 1.94, 0.56, 0.7, 0.16, 0.1, T.DARKSTONE, 0.7);
    P2(0.22, 2.0, 0.62, 0.1, 0.22, 0.08, T.BONE, 1.1);
    P2(0.08, 1.9, 0.62, 0.07, 0.14, 0.06, T.BONE, 1.05);
    // 肩岩
    P2(1.02, 1.78, 0.02, 0.6, 0.56, 0.8, T.STONE, 1.05);
    P2(1.06, 2.1, -0.04, 0.4, 0.18, 0.56, T.RUIN, 1.1);
    P2(1.1, 2.16, 0.2, 0.16, 0.2, 0.16, T.STONE, 1.15, 0.5);
    // 手臂
    P2(1.06, 1.22, 0.06, 0.46, 0.8, 0.5, T.CLIFF);
    P2(1.08, 1.36, 0.32, 0.34, 0.2, 0.06, T.STONE, 1.05);
    P2(1.1, 0.66, 0.16, 0.6, 0.5, 0.6, T.DARKSTONE, 1.05);
    for (const dx of [-0.18, 0, 0.18]) P2(1.1 + dx, 0.66, 0.47, 0.14, 0.16, 0.06, T.STONE, 1.1);
    P2(1.1, 0.86, 0.46, 0.5, 0.08, 0.04, T.GOLD, 1.1);
    // 腿
    P2(0.48, 0.32, 0.16, 0.54, 0.56, 0.6, T.DARKSTONE);
    P2(0.48, 0.4, 0.47, 0.44, 0.18, 0.06, T.CLIFF, 1.05);
    for (const dx of [-0.16, 0, 0.16]) P2(0.48 + dx, 0.07, 0.5, 0.13, 0.12, 0.12, T.STONE);
  } else {
    // 最終首領・虛空守門者：紫黑重甲、王冠尖刺、發光晶核、肩甲、披風、護手、晶簇
    B(0, 1.4, 0, 1.8, 2.2, 1.3, { top: T.PURPLE, side: T.DARKSTONE, bottom: T.DARKSTONE });
    B(0, 1.7, 0.66, 1.3, 1.2, 0.1, T.PURPLE, 1.05); // 胸甲
    B(0, 2.28, 0.72, 1.36, 0.08, 0.04, T.GOLD, 1.15);
    B(0, 0.8, 0, 1.9, 0.2, 1.4, T.DARKSTONE, 0.8); // 腰帶
    B(0, 0.8, 0.72, 0.3, 0.22, 0.06, T.GOLD, 1.2);
    B(0, 0.5, 0.6, 0.9, 0.5, 0.08, T.PURPLE, 0.8); // 腰裙
    B(0, 1.6, 0.74, 0.5, 0.5, 0.3, T.CRYSTAL, 1.4, 0.78); // 晶核
    B(0, 1.6, 0.8, 0.26, 0.26, 0.26, T.CRYSTAL, 1.6, 0.3);
    P2(0.5, 1.2, 0.72, 0.06, 0.6, 0.03, T.CRYSTAL, 1.2, 0.2); // 甲上紋
    // 頭
    B(0, 2.82, 0.12, 1.2, 0.8, 1.1, { top: T.PURPLE, side: T.DARKSTONE, bottom: T.DARKSTONE }, 1.05);
    B(0, 2.74, 0.68, 0.9, 0.5, 0.06, T.DARKSTONE, 0.6); // 面罩
    P2(0.3, 2.86, 0.72, 0.24, 0.12, 0.06, T.RED_CLOTH, 1.5);
    B(0, 2.56, 0.72, 0.6, 0.08, 0.05, T.PURPLE, 0.9);
    // 王冠
    B(0, 3.28, 0.14, 1.24, 0.18, 1.14, T.GOLD, 1.05);
    for (const [x, h] of [[-0.5, 0.4], [-0.25, 0.55], [0, 0.75], [0.25, 0.55], [0.5, 0.4]]) B(x, 3.37 + h / 2, 0.66, 0.14, h, 0.12, T.GOLD, 1.15);
    B(0, 3.5, 0.2, 0.4, 0.36, 0.4, T.CRYSTAL, 1.3, 0.78);
    P2(0.62, 3.5, 0.14, 0.12, 0.5, 0.12, T.CRYSTAL, 1.2);
    // 肩甲
    P2(1.16, 2.34, 0, 0.66, 0.5, 0.9, T.PURPLE, 1.05);
    P2(1.2, 2.62, 0, 0.5, 0.16, 0.7, T.DARKSTONE, 1.0);
    P2(1.24, 2.84, 0, 0.12, 0.36, 0.12, T.CRYSTAL, 1.25);
    P2(1.2, 2.36, 0.46, 0.3, 0.3, 0.04, T.GOLD, 1.1);
    // 手臂
    P2(1.2, 1.7, 0.02, 0.46, 0.9, 0.48, T.PURPLE, 0.95);
    P2(1.22, 1.2, 0.06, 0.52, 0.3, 0.54, T.DARKSTONE, 1.05);
    P2(1.22, 0.88, 0.1, 0.56, 0.42, 0.56, T.PURPLE, 1.0);
    for (const dx of [-0.16, 0, 0.16]) P2(1.22 + dx, 0.84, 0.4, 0.12, 0.14, 0.05, T.DARKSTONE, 1.1);
    // 披風
    B(0, 1.6, -0.78, 1.5, 2.2, 0.16, { top: T.PURPLE, side: T.DARKSTONE, bottom: T.DARKSTONE }, 0.9);
    P2(0.5, 1.5, -0.88, 0.16, 2.0, 0.06, T.PURPLE, 0.75);
    B(0, 0.46, -0.8, 1.6, 0.16, 0.2, T.DARKSTONE, 0.7);
    B(0, 2.74, -0.74, 1.6, 0.14, 0.22, T.GOLD, 1.0);
    // 腿
    P2(0.5, 0.42, 0.16, 0.56, 0.66, 0.62, T.DARKSTONE);
    P2(0.5, 0.5, 0.48, 0.46, 0.34, 0.06, T.PURPLE, 1.05);
    P2(0.5, 0.1, 0.24, 0.64, 0.2, 0.8, T.DARKSTONE, 0.85);
  }
  return mb.geo();
}

export function createEnemyMeshes(atlas, maxPerType) {
  const out = {};
  const mat = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  for (const type of Object.keys(ENEMY_TYPES)) {
    const geo = enemyParts(type);
    const im = new THREE.InstancedMesh(geo, mat, maxPerType);
    im.count = 0;
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxPerType * 3).fill(1), 3);
    out[type] = im;
  }
  return out;
}

/** 兼容舊 boot：同步砌好就得，唔再換士兵像素 */
export async function createEnemyMeshesAsync(atlasOrMax, maybeMax) {
  // 舊簽名 (maxPerType) 或 (atlas, maxPerType)
  if (typeof atlasOrMax === 'number') {
    // 冇 atlas 就用純色——正常路徑應走 createEnemyMeshes(atlas, n)
    const maxPerType = atlasOrMax;
    const out = {};
    const mat = new THREE.MeshLambertMaterial({ color: 0x6a8f5a, flatShading: true });
    for (const type of Object.keys(ENEMY_TYPES)) {
      const geo = enemyParts(type);
      const im = new THREE.InstancedMesh(geo, mat, maxPerType);
      im.count = 0;
      im.castShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxPerType * 3).fill(1), 3);
      out[type] = im;
    }
    return out;
  }
  return createEnemyMeshes(atlasOrMax, maybeMax);
}

// ---------- 主角：原本像素圖擠出成立體體素（關銀屏／黃月英） ----------
import { createHeroVoxelMesh } from './herovoxel.js';
import { buildHuangBillboard, animateHuangBillboard } from './hero2d.js';
import { buildZhangJiao, animateZhangJiao } from './zhangjiao.js';
import { buildHeroGLB, animateHeroGLB, HERO_GLB } from './heroglb.js';

const HERO_SPRITE = {
  guan: 'assets/heroes/guan-idle.png',
  huang: 'assets/heroes/huang-idle.png',
};

async function buildVoxelHero(heroId) {
  const def = HEROES[heroId] || HEROES.guan;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const { mesh, mat } = await createHeroVoxelMesh(HERO_SPRITE[def.id], def.height);
  body.add(mesh);
  g.userData = {
    body, mesh, mats: [mat], geos: null,
    heroId: def.id, name: def.name,
    state: 'idle', t: 0, flash: 0, frame: 0, frameT: 0,
    height: def.height, placeholder: false, built: 'voxel',
  };
  return g;
}

export async function buildHeroModel(heroId = 'zhangjiao') {
  // 主角：張角立體模型（用戶提供嘅 GLB）。
  // 黃月英、關銀屏：用戶上傳嘅 GLB。
  if (HERO_GLB[heroId]) return buildHeroGLB(heroId);
  if (heroId === 'zhangjiao') return buildZhangJiao();
  return buildVoxelHero('guan');
}

export function createHero(atlas) {
  // 開場未載入像素圖前嘅空殼，bootAssets 會即刻換成體素主角
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  g.userData = { body, mesh: null, mats: [], heroId: 'guan', name: '關銀屏', state: 'idle', t: 0, flash: 0, height: 2.4, built: 'empty' };
  return g;
}

export async function createHeroAsync(heroId = 'guan') {
  return buildHeroModel(heroId);
}

export async function setHeroFrames(hero, _geos, heroId, name, height) {
  // 兼容舊介面：改砌整模
  const fresh = await buildHeroModel(heroId);
  hero.clear();
  while (fresh.children.length) hero.add(fresh.children[0]);
  Object.assign(hero.userData, fresh.userData, { name, height: height || fresh.userData.height });
}

export async function loadHeroInto(hero, heroId) {
  const def = HEROES[heroId] || HEROES.guan;
  const fresh = await buildHeroModel(def.id);
  // 清空舊子節點
  for (let i = hero.children.length - 1; i >= 0; i--) hero.remove(hero.children[i]);
  while (fresh.children.length) hero.add(fresh.children[0]);
  Object.assign(hero.userData, fresh.userData);
  return hero;
}

export function animateHero(hero, dt, state, speed01, ctx) {
  const u = hero.userData;
  if (!u || !u.body) return;
  if (u.built === 'billboard2d') { animateHuangBillboard(hero, dt, state, speed01, ctx); return; }
  if (u.built === 'zhangjiao3d') { animateZhangJiao(hero, dt, state, speed01, ctx); return; }
  if (u.built === 'heroglb') { animateHeroGLB(hero, dt, state, speed01, ctx); return; }
  u.t += dt;
  const t = u.t;
  u.body.rotation.x = 0;
  u.body.rotation.z = 0;
  u.body.position.y = 0;

  if (state === 'run') {
    u.body.position.y = Math.abs(Math.sin(t * (10 + speed01 * 5))) * 0.1;
    u.body.rotation.x = 0.05;
  } else if (state === 'idle') {
    u.body.position.y = Math.sin(t * 2) * 0.04;
  } else if (state === 'jump') {
    u.body.rotation.x = -0.15;
  } else if (state === 'fall') {
    u.body.rotation.x = 0.2;
  } else if (state === 'hurt') {
    u.body.rotation.z = Math.sin(t * 40) * 0.12;
  } else if (state === 'death') {
    u.body.rotation.x = Math.min(1.4, (u.deathT || 0));
    u.deathT = (u.deathT || 0) + dt * 2;
  }

  if (u.flash > 0) {
    u.flash -= dt;
    const on = u.flash > 0;
    if (u.mats) {
      for (const m of u.mats) if (m.emissive) m.emissive.setHex(on ? 0x553300 : 0x000000);
    } else if (u.mesh && u.mesh.material && u.mesh.material.emissive) {
      u.mesh.material.emissive.setHex(on ? 0x553300 : 0x000000);
    }
  }
}
