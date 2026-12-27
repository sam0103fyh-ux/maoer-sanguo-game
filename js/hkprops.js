// 香港版預覽專用：放入減面模型副本，唔改原檔
import * as THREE from 'three';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { stylizeHongKongModel } from './hklook.js';

const FILES = {
  1: { name: '三卡黃白電車', version: '第一輪減面' },
  2: { name: '天台有樹嘅舊唐樓', version: '第一輪減面' },
  3: { name: '深色有燈高樓', version: '第一輪減面' },
  4: { name: '三卡生鏽列車', version: '第一輪減面' },
  5: { name: '長滿青苔嘅舊樓', version: '第一輪減面' },
  6: { name: '生鏽自動售賣機', version: '第一輪減面' },
  7: { name: '燒焦房車', version: '再減面' },
  8: { name: '地上一堆垃圾', version: '第一輪減面' },
  9: { name: '礦坑入口', version: '第一輪減面' },
  10: { name: '爆滿垃圾桶', version: '第一輪減面' },
  11: { name: '舊住宅大廈', version: '第一輪減面' },
  12: { name: '殘舊飛機', version: '第一輪減面' },
  13: { name: '石屎路障', version: '第一輪減面' },
  14: { name: '爛籃球架', version: '第一輪減面' },
  15: { name: '另一架燒爛房車', version: '第一輪減面' },
  17: { name: '鐵樓梯', version: '第一輪減面' },
  18: { name: '街燈同交通燈', version: '第一輪減面' },
  19: { name: '枯樹', version: '第一輪減面' },
};

// i,j 係格仔；target 係目標尺寸（米），axis 係用邊條軸嚟量
const PLACEMENTS = [
  // 海旁電車路
  { id: 1, i: 28, j: 90, rot: 0, target: 22, axis: 'len', solid: 4.2 },
  { id: 1, i: 78, j: 90, rot: 0, target: 22, axis: 'len', solid: 4.2 },
  { id: 4, i: 56, j: 72, rot: Math.PI / 2, target: 24, axis: 'len', solid: 3.4 },

  // 西面舊唐樓、住宅、高樓
  { id: 2, i: 15, j: 86, rot: 0.35, target: 16, axis: 'h', solid: 6 },
  { id: 2, i: 38, j: 77, rot: -0.55, target: 15, axis: 'h', solid: 6 },
  { id: 11, i: 13, j: 68, rot: 0.28, target: 28, axis: 'h', solid: 7 },
  { id: 5, i: 33, j: 65, rot: 0.62, target: 26, axis: 'h', solid: 6 },
  { id: 3, i: 14, j: 46, rot: -0.32, target: 34, axis: 'h', solid: 6 },
  { id: 11, i: 36, j: 43, rot: 0.48, target: 26, axis: 'h', solid: 7 },
  { id: 2, i: 20, j: 26, rot: 0.4, target: 16, axis: 'h', solid: 6 },
  { id: 5, i: 32, j: 27, rot: -0.5, target: 24, axis: 'h', solid: 6 },
  { id: 3, i: 24, j: 13, rot: 0.22, target: 36, axis: 'h', solid: 6 },

  // 東面
  { id: 11, i: 74, j: 84, rot: -0.36, target: 26, axis: 'h', solid: 7 },
  { id: 2, i: 96, j: 81, rot: 0.5, target: 16, axis: 'h', solid: 6 },
  { id: 5, i: 66, j: 58, rot: 0.44, target: 26, axis: 'h', solid: 6 },
  { id: 3, i: 101, j: 68, rot: -0.4, target: 32, axis: 'h', solid: 6 },
  { id: 11, i: 78, j: 47, rot: -0.25, target: 28, axis: 'h', solid: 7 },
  { id: 2, i: 92, j: 36, rot: 0.33, target: 15, axis: 'h', solid: 6 },
  { id: 3, i: 80, j: 19, rot: 0.3, target: 36, axis: 'h', solid: 6 },
  { id: 5, i: 103, j: 20, rot: -0.18, target: 24, axis: 'h', solid: 6 },
  { id: 11, i: 84, j: 11, rot: 0.46, target: 30, axis: 'h', solid: 7 },

  // 山谷兩邊
  { id: 2, i: 44, j: 84, rot: Math.PI / 2, target: 14, axis: 'h', solid: 5 },
  { id: 11, i: 68, j: 84, rot: -Math.PI / 2, target: 24, axis: 'h', solid: 6 },

  // 礦坑入口，嵌入西面山坡
  { id: 9, i: 12, j: 56, rot: Math.PI / 2, target: 9, axis: 'h', solid: 4 },

  // 飛機，放東面山頂空地
  { id: 12, i: 88, j: 34, rot: 0.6, target: 18, axis: 'len', solid: 5 },

  // 籃球場
  { id: 14, i: 24, j: 56, rot: 0, target: 4.2, axis: 'h', solid: 0.6 },
  { id: 14, i: 32, j: 56, rot: Math.PI, target: 4.2, axis: 'h', solid: 0.6 },

  // 車
  { id: 7, i: 40, j: 90, rot: 0.2, target: 5.2, axis: 'len', solid: 1.6 },
  { id: 15, i: 66, j: 90, rot: -0.3, target: 5.2, axis: 'len', solid: 1.6 },
  { id: 7, i: 56, j: 40, rot: Math.PI / 2, target: 5.0, axis: 'len', solid: 1.6 },
  { id: 15, i: 22, j: 80, rot: 1.2, target: 5.0, axis: 'len', solid: 1.6 },
  { id: 15, i: 90, j: 80, rot: 0.4, target: 5.0, axis: 'len', solid: 1.6 },

  // 售賣機、垃圾桶、垃圾
  { id: 6, i: 20, j: 88, rot: 0, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 6, i: 48, j: 88, rot: 0, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 6, i: 70, j: 88, rot: Math.PI, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 6, i: 98, j: 88, rot: Math.PI, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 6, i: 50, j: 58, rot: Math.PI / 2, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 10, i: 24, j: 88, rot: 0.3, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 10, i: 84, j: 88, rot: -0.2, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 10, i: 54, j: 64, rot: 0.5, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 10, i: 30, j: 62, rot: 0, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 8, i: 44, j: 90, rot: 0.4, target: 4.5, axis: 'len', solid: 1.4 },
  { id: 8, i: 72, j: 86, rot: -0.5, target: 4.2, axis: 'len', solid: 1.4 },
  { id: 8, i: 58, j: 30, rot: 0.2, target: 4.0, axis: 'len', solid: 1.4 },
  { id: 8, i: 20, j: 70, rot: 1.1, target: 3.8, axis: 'len', solid: 1.4 },

  // 路障
  { id: 13, i: 36, j: 86, rot: 0, target: 4.2, axis: 'len', solid: 1.2 },
  { id: 13, i: 76, j: 86, rot: 0, target: 4.2, axis: 'len', solid: 1.2 },
  { id: 13, i: 50, j: 46, rot: Math.PI / 2, target: 4.0, axis: 'len', solid: 1.2 },
  { id: 13, i: 62, j: 52, rot: Math.PI / 2, target: 4.0, axis: 'len', solid: 1.2 },
  { id: 13, i: 28, j: 36, rot: 0.2, target: 4.0, axis: 'len', solid: 1.2 },

  // 鐵樓梯，貼住石級旁邊做裝飾
  { id: 17, i: 32, j: 84, rot: 0, target: 5.5, axis: 'h', solid: 1.4 },
  { id: 17, i: 92, j: 84, rot: 0, target: 6.0, axis: 'h', solid: 1.4 },
  { id: 17, i: 34, j: 72, rot: 0, target: 6.0, axis: 'h', solid: 1.4 },
  { id: 17, i: 46, j: 66, rot: Math.PI / 2, target: 6.5, axis: 'h', solid: 1.4 },
  { id: 17, i: 66, j: 68, rot: -Math.PI / 2, target: 7.0, axis: 'h', solid: 1.4 },

  // 街燈
  { id: 18, i: 12, j: 88, rot: 0, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 32, j: 88, rot: 0, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 52, j: 88, rot: 0, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 64, j: 88, rot: Math.PI, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 88, j: 88, rot: Math.PI, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 102, j: 88, rot: Math.PI, target: 6.2, axis: 'h', solid: 0.4 },
  { id: 18, i: 50, j: 76, rot: Math.PI / 2, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 62, j: 70, rot: -Math.PI / 2, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 50, j: 34, rot: Math.PI / 2, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 62, j: 24, rot: -Math.PI / 2, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 14, j: 78, rot: 0, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 98, j: 78, rot: 0, target: 6.0, axis: 'h', solid: 0.4 },

  // 枯樹，山坡同路邊
  { id: 19, i: 10, j: 72, rot: 0.2, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 42, j: 74, rot: 1.1, target: 7.5, axis: 'h', solid: 0.8 },
  { id: 19, i: 8, j: 48, rot: 0.5, target: 8.5, axis: 'h', solid: 0.8 },
  { id: 19, i: 40, j: 32, rot: -0.4, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 12, j: 14, rot: 0.8, target: 9, axis: 'h', solid: 0.8 },
  { id: 19, i: 38, j: 8, rot: 0.1, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 104, j: 72, rot: 0.3, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 68, j: 74, rot: -0.6, target: 7.5, axis: 'h', solid: 0.8 },
  { id: 19, i: 102, j: 48, rot: 0.7, target: 8.5, axis: 'h', solid: 0.8 },
  { id: 19, i: 70, j: 34, rot: 0.2, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 100, j: 10, rot: -0.3, target: 9, axis: 'h', solid: 0.8 },
  { id: 19, i: 72, j: 8, rot: 1.0, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 46, j: 54, rot: 0.4, target: 7, axis: 'h', solid: 0.8 },
  { id: 19, i: 66, j: 46, rot: -0.8, target: 7, axis: 'h', solid: 0.8 },

  // 補多啲路邊物件，減少空地
  { id: 18, i: 22, j: 80, rot: 0, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 40, j: 62, rot: 0, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 22, j: 40, rot: 0, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 86, j: 80, rot: Math.PI, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 78, j: 62, rot: Math.PI, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 18, i: 90, j: 40, rot: Math.PI, target: 6.0, axis: 'h', solid: 0.4 },
  { id: 10, i: 38, j: 80, rot: 0.2, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 10, i: 80, j: 62, rot: 0.4, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 10, i: 18, j: 40, rot: 0.1, target: 1.7, axis: 'h', solid: 0.8 },
  { id: 8, i: 40, j: 78, rot: 0.7, target: 4.0, axis: 'len', solid: 1.4 },
  { id: 8, i: 92, j: 60, rot: -0.3, target: 4.0, axis: 'len', solid: 1.4 },
  { id: 8, i: 36, j: 38, rot: 0.5, target: 3.8, axis: 'len', solid: 1.4 },
  { id: 13, i: 20, j: 62, rot: 0, target: 4.0, axis: 'len', solid: 1.2 },
  { id: 13, i: 92, j: 38, rot: 0.1, target: 4.0, axis: 'len', solid: 1.2 },
  { id: 6, i: 42, j: 60, rot: Math.PI / 2, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 6, i: 70, j: 40, rot: -Math.PI / 2, target: 2.3, axis: 'h', solid: 0.7 },
  { id: 19, i: 28, j: 50, rot: 0.3, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 84, j: 52, rot: -0.5, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 30, j: 28, rot: 0.9, target: 8, axis: 'h', solid: 0.8 },
  { id: 19, i: 90, j: 30, rot: 0.2, target: 8, axis: 'h', solid: 0.8 },
  { id: 15, i: 32, j: 18, rot: 0.3, target: 5.0, axis: 'len', solid: 1.6 },
  { id: 7, i: 84, j: 18, rot: -0.4, target: 5.0, axis: 'len', solid: 1.6 },
  { id: 17, i: 20, j: 50, rot: Math.PI / 2, target: 6.0, axis: 'h', solid: 1.4 },
  { id: 4, i: 86, j: 90, rot: 0, target: 22, axis: 'len', solid: 3.2 },
];


// ===== 重建加密：同一模型用唔同大小、轉向、色調重複擺 =====
const EXTRA = [];
const put = (id, i, j, rot, target, solid, tint) => EXTRA.push({ id, i, j, rot, target, axis: (id === 1 || id === 4 || id === 7 || id === 8 || id === 13 || id === 15) ? 'len' : 'h', solid, tint });
const RED = 0xffb0a0, YEL = 0xffe2a0, TEAL = 0xa8e0d8, GRN = 0xb8e0a8, ORG = 0xffc090, PALE = 0xf0e0d0;
// 南灣空地：樓、車、樹、燈
const southB = [
  [2, 10, 97, 0.2, 15, RED], [3, 12, 104, -0.3, 30, TEAL], [5, 27, 104, 0.4, 22, GRN], [11, 8, 90, 0.1, 24, YEL],
  [2, 40, 97, -0.2, 14, ORG], [11, 52, 106, 0.3, 24, TEAL], [3, 60, 98, 0.15, 28, RED], [5, 70, 106, -0.4, 22, YEL],
  [2, 76, 96, 0.5, 15, TEAL], [11, 100, 97, -0.2, 26, ORG], [3, 102, 105, 0.25, 30, GRN], [5, 92, 106, 0.1, 20, RED],
  [2, 56, 106, 0.3, 14, YEL], [11, 34, 100, -0.15, 22, RED],
];
for (const [id, i, j, rot, target, tint] of southB) put(id, i, j, rot, target, id === 2 ? 5.5 : 6.5, tint);
// 外圍兩邊空地
const sideB = [
  [3, 4, 60, 0.2, 30, TEAL], [11, 3, 30, -0.2, 26, RED], [5, 4, 16, 0.3, 22, YEL], [2, 3, 76, 0.1, 14, ORG],
  [3, 108, 60, -0.2, 30, GRN], [11, 108, 30, 0.2, 26, TEAL], [5, 107, 86, 0.3, 22, RED], [2, 108, 14, -0.1, 14, YEL],
  [3, 30, 3, 0.1, 28, ORG], [11, 80, 3, -0.1, 26, TEAL], [5, 56, 2, 0.2, 20, RED],
];
for (const [id, i, j, rot, target, tint] of sideB) put(id, i, j, rot, target, 6, tint);
// 街巷兩邊補樓
const midB = [
  [2, 20, 66, 0.3, 13, TEAL], [5, 40, 60, -0.3, 20, RED], [2, 42, 78, 0.6, 12, YEL], [11, 20, 46, 0.2, 22, ORG],
  [2, 38, 46, -0.4, 13, GRN], [5, 21, 24, 0.5, 18, TEAL], [2, 36, 14, 0.2, 12, RED],
  [2, 90, 66, -0.3, 13, ORG], [5, 70, 56, 0.3, 20, YEL], [2, 70, 76, -0.6, 12, TEAL], [11, 97, 46, -0.2, 22, RED],
  [2, 74, 46, 0.4, 13, GRN], [5, 87, 20, -0.5, 18, ORG], [2, 76, 14, -0.2, 12, TEAL],
];
for (const [id, i, j, rot, target, tint] of midB) put(id, i, j, rot, target, id === 2 ? 5 : 6, tint);

// 爛車
const cars = [
  [7, 16, 90, 0.3, 5.2, RED], [15, 24, 92, -0.4, 5.0, TEAL], [7, 36, 88, 1.4, 4.8, YEL], [15, 46, 92, 0.2, 5.4, ORG],
  [7, 66, 92, -0.2, 5.0, GRN], [15, 74, 88, 1.2, 4.6, RED], [7, 94, 92, 0.5, 5.2, TEAL], [15, 12, 100, 0.8, 5.0, YEL],
  [7, 30, 96, -0.6, 4.8, ORG], [15, 62, 100, 0.1, 5.2, RED], [7, 80, 100, 1.0, 5.0, TEAL], [15, 100, 100, -0.3, 4.8, YEL],
  [7, 22, 58, 0.4, 4.6, GRN], [15, 34, 52, -1.1, 5.0, RED], [7, 44, 64, 0.2, 4.8, ORG], [15, 90, 58, 0.7, 5.0, YEL],
  [7, 76, 52, -0.5, 4.6, TEAL], [15, 66, 64, 1.3, 4.8, GRN], [7, 18, 40, 0.9, 4.8, RED], [15, 40, 26, 0.3, 5.0, ORG],
  [7, 92, 40, -0.8, 4.8, YEL], [15, 72, 26, 0.6, 5.0, TEAL], [7, 50, 44, 1.5, 4.6, RED], [15, 60, 40, -1.4, 4.8, GRN],
  [7, 26, 8, 0.2, 4.6, ORG], [15, 84, 6, -0.2, 4.8, YEL], [7, 6, 50, 1.1, 4.6, TEAL], [15, 106, 50, -1.0, 4.8, RED],
];
for (const [id, i, j, rot, target, tint] of cars) put(id, i, j, rot, target, 1.6, tint);

// 枯樹
const trees = [
  [18, 92, 0.2, 7], [34, 94, 1.0, 8], [46, 96, -0.4, 6.5], [68, 95, 0.6, 7.5], [84, 93, -0.8, 8], [98, 95, 0.3, 7],
  [6, 100, 0.5, 8], [106, 100, -0.3, 8], [20, 108, 0.7, 7], [50, 109, -0.2, 8], [78, 108, 0.4, 7], [100, 108, 1.0, 8],
  [16, 72, 0.3, 7], [36, 68, -0.5, 6.5], [42, 56, 0.8, 7], [16, 52, -0.3, 8], [28, 44, 0.2, 7], [38, 36, 1.1, 6.5],
  [18, 24, -0.6, 8], [34, 24, 0.4, 7], [22, 6, 0.9, 8], [40, 4, -0.1, 7],
  [96, 72, -0.3, 7], [76, 68, 0.5, 6.5], [70, 56, -0.8, 7], [100, 52, 0.3, 8], [84, 44, -0.2, 7], [74, 36, 1.1, 6.5],
  [94, 24, 0.6, 8], [78, 22, -0.4, 7], [90, 4, -0.9, 8], [70, 4, 0.1, 7],
  [46, 40, 0.4, 6], [66, 34, -0.4, 6], [50, 60, 0.7, 6.5], [62, 76, -0.7, 6.5], [6, 40, 0.2, 8], [106, 40, -0.2, 8],
  [6, 66, 0.6, 7], [106, 70, -0.6, 7], [44, 20, 0.3, 6], [68, 12, -0.3, 6],
];
trees.forEach(([i, j, rot, h], n) => put(19, i, j, rot, h, 0.7, [GRN, YEL, PALE, ORG][n % 4]));

// 街燈
const lamps = [
  [10, 88], [26, 88], [42, 88], [58, 88], [74, 88], [90, 88], [104, 88],
  [14, 96], [34, 98], [54, 96], [72, 98], [94, 96],
  [18, 76], [40, 78], [72, 78], [96, 76], [12, 62], [44, 58], [68, 60], [102, 62],
  [16, 44], [42, 42], [70, 44], [100, 44], [18, 20], [38, 20], [74, 20], [98, 22],
  [50, 80], [62, 80], [50, 52], [62, 50], [50, 26], [62, 28], [8, 30], [104, 30],
];
lamps.forEach(([i, j], n) => put(18, i, j, (n % 4) * Math.PI / 2, 5.4 + (n % 3) * 0.5, 0.35, [TEAL, RED, YEL, GRN][n % 4]));

// 路障、垃圾桶、垃圾、售賣機、鐵樓梯、售賣
const bars = [[14, 86, 0], [30, 86, 0.1], [48, 86, 0], [64, 86, -0.1], [82, 86, 0], [98, 86, 0.2], [24, 70, 1.5], [88, 70, 1.5], [20, 50, 0.2], [92, 50, -0.2], [30, 30, 0], [82, 30, 0], [52, 70, 1.5], [60, 66, 1.5], [36, 100, 0], [76, 102, 0], [8, 20, 0.3], [104, 20, -0.3]];
bars.forEach(([i, j, rot], n) => put(13, i, j, rot, 3.6 + (n % 3) * 0.4, 1.1, [RED, YEL, ORG, TEAL][n % 4]));
const bins = [[12, 84], [28, 90], [44, 86], [60, 90], [76, 86], [92, 90], [22, 74], [90, 74], [26, 54], [86, 54], [18, 36], [94, 36], [30, 16], [82, 16], [40, 102], [70, 102], [52, 58], [60, 22]];
bins.forEach(([i, j], n) => put(10, i, j, n * 0.7, 1.5 + (n % 3) * 0.2, 0.7, [GRN, TEAL, RED, YEL][n % 4]));
const junk = [[20, 94], [38, 94], [58, 94], [78, 94], [96, 94], [14, 68], [98, 68], [32, 60], [80, 60], [24, 42], [88, 42], [16, 18], [96, 18], [46, 76], [66, 74], [54, 36], [8, 104], [104, 104], [34, 106], [84, 106]];
junk.forEach(([i, j], n) => put(8, i, j, n * 0.5, 3.2 + (n % 4) * 0.4, 1.2, [PALE, ORG, TEAL][n % 3]));
const vends = [[16, 86, 0], [38, 86, 0], [62, 86, 3.14], [86, 86, 3.14], [22, 64, 1.57], [90, 64, -1.57], [30, 40, 1.57], [82, 40, -1.57], [26, 24, 0], [86, 24, 0], [46, 90, 0], [66, 90, 3.14]];
vends.forEach(([i, j, rot], n) => put(6, i, j, rot, 2.1 + (n % 3) * 0.2, 0.7, [RED, TEAL, YEL, ORG][n % 4]));
const stairsM = [[24, 82, 0], [86, 82, 0], [18, 62, 1.57], [94, 62, -1.57], [20, 40, 1.57], [92, 40, -1.57], [30, 20, 0], [80, 20, 0], [48, 86, 0], [64, 86, 0]];
stairsM.forEach(([i, j, rot], n) => put(17, i, j, rot, 5 + (n % 3) * 0.6, 1.2, [TEAL, ORG, RED][n % 3]));
put(9, 100, 56, -Math.PI / 2, 8, 3.5, PALE);
put(9, 8, 84, Math.PI / 2, 7, 3, TEAL);
put(14, 44, 30, 0.3, 4, 0.6, ORG);
put(14, 68, 30, -0.3, 4, 0.6, TEAL);
PLACEMENTS.push(...EXTRA);

function triCount(root) {
  let tris = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    const n = g.index ? g.index.count : g.attributes.position.count;
    tris += n / 3;
  });
  return tris;
}

export async function buildHongKongProps(scene, world) {
  const loader = new GLTFLoader();
  const group = new THREE.Group();
  group.name = 'hongkong-props';
  scene.add(group);
  const loaded = {};
  const report = [];
  await Promise.all(Object.keys(FILES).map(async (id) => {
    try {
      const gltf = await loader.loadAsync('assets/hk/model-' + id + '.glb');
      stylizeHongKongModel(gltf.scene, id);
      loaded[id] = gltf.scene;
      report.push({ id: Number(id), name: FILES[id].name, version: FILES[id].version, tris: triCount(gltf.scene), ok: true });
    } catch (err) {
      report.push({ id: Number(id), name: FILES[id].name, ok: false, error: String(err && err.message || err) });
    }
  }));

  const placed = [];
  const ironStairs = [];
  let sceneTris = 0;
  // 按模型 id + 3x3 空間分區分組，用 InstancedMesh 並開啟視錐剔除（只繪製鏡頭睇到嘅區域，零畫質損失）
  const byBucket = new Map();
  for (const p of PLACEMENTS) {
    if (p.id === 12) continue; // 飛機唔屬於香港廢城
    if (!loaded[p.id]) continue;
    const bx = Math.max(0, Math.min(2, Math.floor(p.i / 38)));
    const bz = Math.max(0, Math.min(2, Math.floor(p.j / 38)));
    const key = p.id + '_' + bx + '_' + bz;
    let entry = byBucket.get(key);
    if (!entry) { entry = { id: p.id, list: [] }; byBucket.set(key, entry); }
    entry.list.push(p);
  }
  const _box = new THREE.Box3();
  const _size = new THREE.Vector3();
  const _meshMat = new THREE.Matrix4();
  const _col = new THREE.Color();
  const _chunkBox = new THREE.Box3();
  const _instSphere = new THREE.Sphere();
  for (const { id, list } of byBucket.values()) {
    const src = loaded[id];
    const tris = triCount(src);
    src.updateMatrixWorld(true);
    const meshes = [];
    src.traverse(o => { if (o.isMesh && o.geometry && !Array.isArray(o.material)) meshes.push(o); });
    const canInstance = meshes.length > 0;
    const baseColors = meshes.map(m => (m.material && m.material.color) ? m.material.color.clone() : new THREE.Color(0xffffff));
    const instMeshes = canInstance ? meshes.map((m, mi) => {
      const mat = m.material.clone();
      if (mat.color) mat.color.setHex(0xffffff);
      const im = new THREE.InstancedMesh(m.geometry, mat, list.length);
      im.name = 'hk-inst-' + id + '-' + mi;
      im.castShadow = false;
      im.receiveShadow = true;
      im.frustumCulled = true;
      group.add(im);
      return im;
    }) : null;

    _chunkBox.makeEmpty();
    for (let idx = 0; idx < list.length; idx++) {
      const p = list[idx];
      const obj = src;
      obj.position.set(0, 0, 0);
      obj.scale.setScalar(1);
      obj.rotation.set(0, p.rot || 0, 0);
      obj.updateMatrixWorld(true);
      _box.setFromObject(obj);
      _box.getSize(_size);
      const len = Math.max(_size.x, _size.z);
      const measure = p.axis === 'h' ? _size.y : len;
      const scale = p.target / Math.max(0.001, measure);
      obj.scale.setScalar(scale);
      obj.updateMatrixWorld(true);
      _box.setFromObject(obj);
      const x = -112 + (p.i + 0.5) * 2;
      const z = -112 + (p.j + 0.5) * 2;
      const ground = world.terrainAt(x, z);
      const cx = (_box.min.x + _box.max.x) * 0.5;
      const cz = (_box.min.z + _box.max.z) * 0.5;
      obj.position.set(x - cx, ground - _box.min.y, z - cz);
      obj.updateMatrixWorld(true);
      _box.setFromObject(obj);
      _chunkBox.union(_box);
      if (canInstance) {
        for (let mi = 0; mi < meshes.length; mi++) {
          _meshMat.copy(meshes[mi].matrixWorld);
          instMeshes[mi].setMatrixAt(idx, _meshMat);
          if (p.tint) _col.setHex(p.tint); else _col.copy(baseColors[mi]);
          instMeshes[mi].setColorAt(idx, _col);
        }
      }
      sceneTris += tris;
      placed.push({ id: p.id, name: FILES[p.id].name, i: p.i, j: p.j, x, z, ground, scale: Number(scale.toFixed(3)), tris });
      // 鐵樓梯（id 17）唔再係實心障礙，改做可以行上去嘅樓梯
      if (p.solid && p.id !== 17 && world.colliders) {
        world.colliders.push({ x, z, r: p.solid, base: ground, top: ground + Math.max(2, p.target) });
      }
      if (p.id === 17 && canInstance) {
        ironStairs.push({ p, idx, ims: instMeshes, meshes });
      }
    }
    if (canInstance) {
      _chunkBox.getBoundingSphere(_instSphere);
      for (const im of instMeshes) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.boundingBox = _chunkBox.clone();
        im.boundingSphere = _instSphere.clone();
      }
    }
  }

  buildIronStairSurfaces(ironStairs, world);

  const extra = addRuinedDetails(group, world);
  sceneTris += extra.tris;

  const terrainTris = (() => {
    let t = 0;
    scene.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      if (o.parent && o.parent.name === 'hongkong-props') return;
      const g = o.geometry;
      const n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      t += n / 3;
    });
    return t;
  })();

  const summary = {
    models: report,
    placedCount: placed.length,
    placed,
    modelTrisPlaced: sceneTris,
    otherSceneTris: terrainTris,
    missingPolice: true,
    fbxResidentialUsed: false,
  };
  window.__hkReport = summary;
  return summary;
}

function addRuinedDetails(group, world) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geos = [];
  const colors = [];
  const addBox = (x, y, z, sx, sy, sz, color, rotY = 0, rotZ = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, rotZ));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(g);
  };
  const cell = (i, j) => [-112 + (i + 0.5) * 2, -112 + (j + 0.5) * 2];
  const gy = (i, j) => { const [x, z] = cell(i, j); return world.terrainAt(x, z); };

  const altar = (i, j) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 0.25, z, 3.2, 0.5, 2.4, 0x8d8474);
    addBox(x, h + 0.7, z, 2.2, 0.4, 1.6, 0x7a7366);
    addBox(x, h + 1.5, z, 0.7, 1.3, 0.55, 0x6e675c);
    addBox(x, h + 2.25, z, 1.1, 0.25, 0.8, 0xb84838);
    addBox(x, h + 1.15, z + 0.4, 0.35, 0.5, 0.2, 0xd8b040);
    if (world.colliders) world.colliders.push({ x, z, r: 1.3, base: h, top: h + 2.4 });
  };
  const stall = (i, j, rot, stallTint) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 0.7, z, 3.4, 1.2, 1.8, 0x6f6254, rot);
    addBox(x, h + 2.15, z, 3.8, 0.22, 2.3, stallTint || 0xc45a48, rot);
    addBox(x, h + 1.95, z, 3.9, 0.12, 2.4, 0xf0e2c4, rot);
    addBox(x - 1.4, h + 1.4, z, 0.18, 1.6, 0.18, 0x4e463c, rot);
    addBox(x + 1.4, h + 1.4, z, 0.18, 1.6, 0.18, 0x4e463c, rot);
    if (world.colliders) world.colliders.push({ x, z, r: 1.5, base: h, top: h + 2.3 });
  };
  const sign = (i, j, rot, signTint) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 1.5, z, 0.18, 3.0, 0.18, 0x5c564c, rot, 0.18);
    addBox(x + 0.5, h + 2.6, z, 1.6, 0.9, 0.12, signTint || 0xc8a040, rot, 0.12);
  };
  const lamp = (i, j, tilt) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 2.2, z, 0.22, 4.4, 0.22, 0x4a4742, 0, tilt);
    addBox(x + tilt * 1.6, h + 4.3, z, 0.7, 0.28, 0.45, 0x6a6256, 0, tilt);
  };
  const rubble = (i, j, s = 1) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 0.35 * s, z, 1.6 * s, 0.7 * s, 1.2 * s, 0x7d776c, 0.4);
    addBox(x + 0.7 * s, h + 0.25 * s, z + 0.4 * s, 1.1 * s, 0.5 * s, 0.9 * s, 0x6a655c, -0.3);
    addBox(x - 0.5 * s, h + 0.2 * s, z - 0.3 * s, 0.8 * s, 0.4 * s, 0.7 * s, 0x8a8274, 0.8);
  };
  const mtr = (i, j) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 1.3, z - 1.6, 5.2, 2.6, 0.5, 0x7a756c);
    addBox(x - 2.4, h + 1.3, z, 0.5, 2.6, 3.4, 0x736e66);
    addBox(x + 2.4, h + 1.3, z, 0.5, 2.6, 3.4, 0x736e66);
    addBox(x, h + 2.7, z - 0.2, 5.6, 0.35, 3.8, 0x8d8476);
    addBox(x, h + 0.15, z + 0.4, 3.6, 0.3, 2.2, 0x5e5a54);
    addBox(x, h + 1.8, z - 1.85, 2.2, 0.7, 0.12, 0x9a4038);
    if (world.colliders) {
      world.colliders.push({ x: x - 2.4, z, r: 0.6, base: h, top: h + 2.6 });
      world.colliders.push({ x: x + 2.4, z, r: 0.6, base: h, top: h + 2.6 });
      world.colliders.push({ x, z: z - 1.6, r: 1.6, base: h, top: h + 2.6 });
    }
  };
  const cable = (i, j, rot) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 1.1, z, 2.4, 1.8, 1.6, 0x8a4a3a, rot, 0.35);
    addBox(x + 1.6, h + 0.5, z + 0.4, 1.5, 0.7, 1.1, 0x6e4034, rot + 0.4, -0.2);
    addBox(x - 0.2, h + 2.4, z, 0.16, 1.6, 0.16, 0x3e3a36, rot);
    addBox(x + 2.2, h + 3.1, z + 1.2, 6.5, 0.08, 0.08, 0x3a3834, rot + 0.5);
    if (world.colliders) world.colliders.push({ x, z, r: 1.4, base: h, top: h + 2.2 });
  };


  const crate = (i, j, s, color, rot) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 0.45 * s, z, 1.1 * s, 0.9 * s, 1.1 * s, color, rot || 0);
  };
  const rail = (i, j, len, rot) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 1.0, z, len, 0.12, 0.12, 0x3f6f6a, rot);
    addBox(x, h + 0.55, z, len, 0.1, 0.1, 0x3f6f6a, rot);
  };
  const wallSign = (i, j, rot, color) => {
    const [x, z] = cell(i, j); const h = gy(i, j);
    addBox(x, h + 3.4, z, 0.18, 2.6, 1.1, color, rot);
  };
  const tents = [0xc4503c, 0xd8b040, 0x3f8f88, 0x6f9a4a, 0xd07838, 0xc8b070];
  const cluster = (ci, cj, n) => {
    for (let k = 0; k < n; k++) {
      const i = ci + (k % 3) * 3;
      const j = cj + Math.floor(k / 3) * 3;
      stall(i, j, (k % 2) * 0.3 - 0.15, tents[k % tents.length]);
      crate(i + 1, j + 1, 0.8, k % 2 ? 0xd07838 : 0xc8a040, 0.3);
    }
  };
  cluster(18, 88, 6);
  cluster(70, 89, 6);
  cluster(44, 74, 3);
  cluster(64, 46, 3);
  cluster(28, 100, 3);
  cluster(78, 102, 3);

  const signCols = [0xc4503c, 0xd8b040, 0x3f8f88, 0x6f9a4a, 0xd07838];
  [[14, 84], [32, 84], [50, 86], [68, 84], [86, 84], [100, 86], [18, 72], [40, 66], [74, 66], [94, 72], [16, 48], [38, 48], [76, 48], [98, 48], [22, 28], [36, 28], [78, 28], [92, 28], [24, 100], [88, 100], [52, 74], [60, 40]].forEach(([i, j], n) => {
    sign(i, j, (n % 3) * 0.4 - 0.4, signCols[n % signCols.length]);
    if (n % 2 === 0) wallSign(i + 1, j, 0, signCols[(n + 2) % signCols.length]);
  });
  [[16, 90], [34, 91], [52, 90], [70, 91], [88, 90], [22, 78], [90, 78], [30, 64], [82, 64], [26, 46], [86, 46], [48, 100], [64, 102]].forEach(([i, j], n) => {
    crate(i, j, 1, n % 2 ? 0xd07838 : 0xc8963a, n * 0.4);
    crate(i + 1, j, 0.7, 0x3f8f88, n * 0.2);
  });
  [[12, 80, 8, 0], [96, 80, 8, 0], [20, 58, 6, 1.57], [92, 58, 6, 1.57], [48, 84, 6, 0], [64, 84, 6, 0]].forEach(([i, j, len, rot]) => rail(i, j, len, rot));

  // 廣場祭壇（裝飾，唔登記做神壇）
  altar(25, 69);
  altar(84, 70);
  altar(55, 47);
  altar(18, 33);
  altar(90, 27);

  // 街市檔
  stall(21, 86, 0.2);
  stall(34, 88, -0.15);
  stall(73, 87, 0.3);
  stall(46, 70, 1.2);
  stall(68, 58, -1.0);
  stall(30, 52, 0.4);

  // 棄置路牌
  sign(19, 78, 0.2);
  sign(41, 62, -0.4);
  sign(70, 76, 0.5);
  sign(91, 55, 0.1);
  sign(27, 36, -0.2);
  sign(80, 34, 0.6);
  sign(52, 84, 0);

  // 逃生路線旁爛燈
  lamp(14, 82, 0.35);
  lamp(36, 74, -0.28);
  lamp(20, 58, 0.4);
  lamp(38, 40, -0.22);
  lamp(16, 22, 0.3);
  lamp(98, 82, -0.36);
  lamp(80, 72, 0.25);
  lamp(99, 58, -0.3);
  lamp(82, 40, 0.32);
  lamp(97, 18, -0.2);
  lamp(50, 70, 0.18);
  lamp(62, 56, -0.26);
  lamp(49, 36, 0.22);
  lamp(63, 22, -0.18);

  // 瓦礫：擋部分路邊，唔封死通道
  rubble(17, 74, 1.1);
  rubble(39, 70, 0.9);
  rubble(23, 48, 1.0);
  rubble(33, 34, 0.8);
  rubble(93, 74, 1.1);
  rubble(75, 58, 0.9);
  rubble(91, 46, 1.0);
  rubble(83, 28, 0.8);
  rubble(54, 62, 0.9);
  rubble(59, 34, 0.8);
  rubble(12, 96, 1.0);
  rubble(100, 98, 1.1);
  rubble(8, 8, 0.9);
  rubble(104, 6, 1.0);

  // 港鐵入口廢墟
  mtr(42, 86);
  mtr(70, 64);
  mtr(22, 42);

  // 纜車殘骸
  cable(48, 28, 0.4);
  cable(64, 18, -0.5);
  cable(88, 48, 0.2);

  if (!geos.length) return { tris: 0 };
  const merged = mergeGeometries(geos);
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = 'hongkong-ruin-details';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  const n = merged.index ? merged.index.count : merged.attributes.position.count;
  return { tris: n / 3 };
}

function mergeGeometries(geos) {
  let vCount = 0, iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    col.set(g.attributes.color.array, vo * 3);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) idx[io + i] = vo + i;
      io += g.attributes.position.count;
    }
    vo += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// 鐵樓梯可行走面：將每座鐵樓梯模型嘅向上表面烘焙成高度圖，玩家行到上面就企喺梯級／平台高度
function buildIronStairSurfaces(list, world) {
  const surfaces = [];
  const STEP = 0.25;
  const m = new THREE.Matrix4();
  for (const it of list) {
    const tris = [];
    it.meshes.forEach((mesh, mi) => {
    it.ims[mi].getMatrixAt(it.idx, m);
      const g = mesh.geometry;
      const pos = g.attributes.position;
      const idx = g.index;
      const n = idx ? idx.count : pos.count;
      const mm = m; // instance matrix 已經係世界變換
      for (let k = 0; k < n; k += 3) {
        const t = [];
        for (let q = 0; q < 3; q++) {
          const vi = idx ? idx.getX(k + q) : k + q;
          t.push(new THREE.Vector3(pos.getX(vi), pos.getY(vi), pos.getZ(vi)).applyMatrix4(mm));
        }
        const nrm = new THREE.Vector3().subVectors(t[1], t[0]).cross(new THREE.Vector3().subVectors(t[2], t[0]));
        if (Math.abs(nrm.y) < 0.45 * nrm.length()) continue;
        tris.push(t);
      }
    });
    if (!tris.length) continue;
    const box = new THREE.Box3();
    tris.forEach(t => t.forEach(p => box.expandByPoint(p)));
    const x0 = box.min.x - STEP, z0 = box.min.z - STEP;
    const nx = Math.ceil((box.max.x - box.min.x) / STEP) + 2;
    const nz = Math.ceil((box.max.z - box.min.z) / STEP) + 2;
    const hs = new Float32Array(nx * nz).fill(NaN);
    for (let jz = 0; jz < nz; jz++) for (let ix = 0; ix < nx; ix++) {
      const x = x0 + (ix + 0.5) * STEP, z = z0 + (jz + 0.5) * STEP;
      let best = NaN;
      for (const [a, b, c] of tris) {
        const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(d) < 1e-9) continue;
        const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
        const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
        const l3 = 1 - l1 - l2;
        if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue;
        const y = l1 * a.y + l2 * b.y + l3 * c.y;
        if (!(best >= y)) best = y;
      }
      hs[jz * nx + ix] = best;
    }
    surfaces.push({ x0, z0, step: STEP, nx, nz, hs, i: it.p.i, j: it.p.j, box: { min: box.min.toArray(), max: box.max.toArray() } });
  }
  world.walkSurfaces = surfaces;
  window.__ironStairs = surfaces.map(s => ({ i: s.i, j: s.j, box: s.box }));
}
