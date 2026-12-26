// 封面同角色裝備選擇。只加選單，唔改玩法、地圖、攻擊、效能。
import * as THREE from 'three';
import { buildZhangJiao, animateZhangJiao } from './zhangjiao.js';
import { buildHeroGLB, animateHeroGLB } from './heroglb.js';

const KEY = '貓耳三國選擇';

// 五張卡嚟自用戶嘅角色選擇參考圖。參考圖冇寫名，只有第一張（黑髮、深青袍）同封面嘅張角一樣。
// 其餘四張未有確認名，唔作名。
export const CARDS = [
  { id: 'zhangjiao', name: '張角', named: true, model: true, img: 'assets/front/card1.png' },
  // card2（原銀白髮）暫定黃月英、card3（原紅髮）暫定關銀屏；卡面對應未獲用戶確認，卡面已換成模型正面頭像。
  { id: 'card2', name: '黃月英', named: true, model: true, hero: 'huang', img: 'assets/front/card2.png' },
  { id: 'card3', name: '關銀屏', named: true, model: true, hero: 'guan', img: 'assets/front/card3.png' },
  // card4：放入用戶上傳嘅魔法師模型，顯示名用「魔法師」。
  { id: 'card4', name: '魔法師', named: true, model: true, hero: 'mage', img: 'assets/front/card4.png' },
  { id: 'card5', name: '未有名', named: false, model: false, img: 'assets/front/card5.png' },
];

// 裝備效果：用戶冇指定數值，以下係暫定，用遊戲本身已有嘅被動／武器帶入。
export const SLOTS = [
  { id: 'weapon', label: '武器', item: '桃木劍', color: '#f0a030', desc: '起始武器：桃木劍弧' },
  { id: 'talisman', label: '符', item: '黃符', color: '#a060e0', desc: '開局多一件：綠色火焰' },
  { id: 'lantern', label: '燈籠', item: '鬼火燈籠', color: '#40a0f0', desc: '回復 +1 級' },
  { id: 'charm', label: '護符', item: '紅繩護符', color: '#40c060', desc: '生命 +20' },
  { id: 'bell', label: '鈴', item: '銅鈴', color: '#e05030', desc: '速度 +8%' },
  { id: 'treasure', label: '寶物', item: '寶箱', color: '#e0b030', desc: '攻擊 +12%' },
];

function loadSel() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
  const character = CARDS.some(c => c.id === s.character) ? s.character : 'zhangjiao';
  const equip = {};
  for (const sl of SLOTS) equip[sl.id] = !!(s.equip && s.equip[sl.id]);
  if (!s.equip) equip.weapon = true;
  return { character, equip };
}
function saveSel(sel) { try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {} }

export function installFront(api) {
  const sel = loadSel();
  let root = document.getElementById('frontRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'frontRoot';
    document.body.appendChild(root);
  }
  root.style.display = '';
  let viewer = null;

  function statsOf() {
    const hp = 100 + (sel.equip.charm ? 20 : 0);
    const sp = 100 + (sel.equip.bell ? 8 : 0);
    const at = 100 + (sel.equip.treasure ? 12 : 0);
    return { hp, sp, at };
  }

  // ---------- 帶入一局 ----------
  function applyLoadout() {
    const G = window.G;
    if (!G) return null;
    const card = CARDS.find(c => c.id === sel.character);
    if (!card || !card.model) return { ok: false, reason: 'nomodel' };
    const o = G.owned, st = G.stats, P = G.P;
    o.weapons.lantern = sel.equip.weapon ? 1 : (o.weapons.lantern || 1);
    if (sel.equip.talisman) o.weapons.orbit = Math.max(1, o.weapons.orbit || 0);
    if (sel.equip.lantern) o.passives.regen = Math.max(1, o.passives.regen || 0);
    if (sel.equip.charm) o.passives.vitality = Math.max(1, o.passives.vitality || 0);
    if (sel.equip.bell) o.passives.speed = Math.max(1, o.passives.speed || 0);
    if (sel.equip.treasure) o.passives.might = Math.max(1, o.passives.might || 0);
    const p = o.passives;
    st.maxHp = 100 + 20 * (p.vitality || 0);
    st.speed = 1 + 0.08 * (p.speed || 0);
    st.regen = 0.4 * (p.regen || 0);
    st.damage = 1 + 0.12 * (p.might || 0);
    P.maxHp = st.maxHp; P.hp = st.maxHp;
    G.frontLoadout = { character: card.id, name: card.name, equip: Object.assign({}, sel.equip) };
    // 帶入揀中嘅角色模型；冇寫 hero 嘅卡就係張角
    const heroId = card.hero || 'zhangjiao';
    if (G.settings) G.settings.hero = heroId;
    if (G.hero && G.loadHero && G.hero.userData.heroId !== heroId) G.heroSwap = Promise.resolve(G.loadHero(heroId)).catch(err => console.error('hero swap failed', err));
    return { ok: true };
  }
  const origStart = api.startGame;
  api.startGame = function () {
    const r = applyLoadout();
    return origStart();
  };
  // 遊戲入面撳開始會經原本按鈕；包住 startGame 之後，地圖畫面嘅開始都會帶入選擇。
  window.__frontApply = applyLoadout;

  function stopViewer() { if (viewer) { viewer.stop = true; viewer = null; } }

  // ---------- 封面 ----------
  function showCover() {
    stopViewer();
    api.setState('title');
    api.closeOverlay();
    root.innerHTML = "<div class='front' id='coverScreen'>"
      + "<div class='cvStage'>"
      + "<img class='cvFill cvArtP' src='assets/front/cover-ref.webp' alt='' draggable='false' aria-hidden='true'><img class='cvFill cvArtL' src='assets/front/cover-landscape.webp' alt='' draggable='false' aria-hidden='true'><img class='cvBg cvArtP' src='assets/front/cover-ref.webp' alt='' draggable='false'><img class='cvBg cvArtL' src='assets/front/cover-landscape.webp' alt='' draggable='false'>"
      + "<div class='cvTitle'>貓耳三國</div>"
      + "<button class='cvBtn cvSelect' id='cvSelectBtn' type='button'>揀角色</button>"
      + "<button class='cvBtn cvStart' id='cvStartBtn' type='button'>開始</button>"
      + "</div></div>";
    root.querySelector('#cvSelectBtn').onclick = () => showSelect();
    // 開始：去返原本嘅揀地圖畫面，保留平時入恐怖區域嘅路
    root.querySelector('#cvStartBtn').onclick = () => { root.innerHTML = ''; stopViewer(); api.showTitle(); };
  }

  // ---------- 角色裝備選擇 ----------
  function showSelect() {
    stopViewer();
    api.closeOverlay();
    const card = CARDS.find(c => c.id === sel.character) || CARDS[0];
    const st = statsOf();
    root.innerHTML = "<div class='front' id='selectScreen'>"
      + "<img class='selBg' src='assets/front/select-bg.png' alt='' draggable='false'><div class='selShade'></div>"
      + "<button class='selBack' id='selBack' type='button' aria-label='返回'><img src='assets/front/back.png' alt='返回'></button>"
      + "<div class='selTitle'>揀角色</div>"
      + "<div class='selStage' id='selStage'></div>"
      + "<div class='selName' id='selName'></div>"
      + "<div class='selStats'>"
      + statRow('hp', '生命', st.hp, 160, st.hp)
      + statRow('sp', '速度', st.sp, 140, st.sp)
      + statRow('at', '攻擊', st.at, 160, st.at)
      + "</div>"
      + "<div class='selCards' id='selCards'>" + CARDS.map(c => "<button type='button' class='selCard " + (c.id === sel.character ? 'on' : '') + "' data-c='" + c.id + "'><img src='" + c.img + "' alt='' draggable='false'>" + (c.named ? "<span class='cn'>" + c.name + "</span>" : "") + "</button>").join('') + "</div>"
      + "<div class='selSlots'>" + SLOTS.map(sl => slotHTML(sl)).join('') + "</div>"
      + "<div class='selNote' id='selNote'></div>"
      + "<button class='selGo' id='selGo' type='button'>開始</button>"
      + "</div>";
    root.querySelector('#selName').textContent = card.named ? card.name : '';
    root.querySelector('#selBack').onclick = () => showCover();
    root.querySelectorAll('.selCard').forEach(b => b.onclick = () => {
      sel.character = b.getAttribute('data-c'); saveSel(sel); showSelect();
    });
    root.querySelectorAll('.selSlot').forEach(b => b.onclick = () => openList(b.getAttribute('data-s')));
    root.querySelector('#selGo').onclick = () => {
      const c = CARDS.find(x => x.id === sel.character);
      if (!c.model) {
        root.querySelector('#selNote').textContent = '呢張卡未有名，亦未有可用角色模型，未能帶入遊戲';
        return;
      }
      saveSel(sel);
      root.innerHTML = ''; stopViewer();
      api.audioStart();
      api.startGame();
    };
    if (card.model) startViewer(root.querySelector('#selStage'), card.hero || 'zhangjiao');
    else {
      root.querySelector('#selStage').innerHTML = "<div class='selMissing'><img src='" + card.img + "' alt=''><div>未有全身模型</div></div>";
    }
  }
  function statRow(cls, label, val, max, shown) {
    const pct = Math.max(0, Math.min(100, val / max * 100));
    return "<div class='selStat " + cls + "'><span class='lb'>" + label + "</span><div class='tr'><div class='fl' style='width:" + pct + "%'></div></div><span class='vl'>" + shown + "</span></div>";
  }
  function weaponText() {
    if (sel.character === 'card2') return { item: '射箭', desc: '起始武器：射箭' };
    if (sel.character === 'card3') return { item: '關刀', desc: '起始武器：關刀' };
    if (sel.character === 'card4') return { item: '魔法', desc: '起始武器：幽火彈、陰風漩渦、寒霜咒、魂燈、咒印爆' };
    return { item: '桃木劍', desc: '起始武器：桃木劍弧' };
  }
  function slotHTML(sl) {
    const on = !!sel.equip[sl.id];
    return "<button type='button' class='selSlot " + (on ? 'on' : 'empty') + "' data-s='" + sl.id + "' style='border-color:" + sl.color + "'>"
      + "<img src='assets/front/slot-" + sl.id + ".png' alt='' draggable='false'>"
      + "<span class='sn'>" + sl.label + "</span><span class='st'>" + (on ? '已裝備' : '空') + "</span></button>";
  }
  function openList(slotId) {
    const base = SLOTS.find(s => s.id === slotId);
    const wt = weaponText();
    const sl = slotId === 'weapon' ? Object.assign({}, base, wt) : base;
    const scr = root.querySelector('#selectScreen');
    const old = scr.querySelector('.eqList'); if (old) old.remove();
    const on = !!sel.equip[slotId];
    const box = document.createElement('div');
    box.className = 'eqList';
    box.innerHTML = "<h3>" + sl.label + "</h3>"
      + "<button type='button' class='eqItem " + (on ? 'on' : '') + "' id='eqItem' style='border-color:" + sl.color + "'><img src='assets/front/slot-" + sl.id + ".png' alt=''><span>" + sl.item + "<br><small>" + sl.desc + "</small></span><span class='es'>" + (on ? '已裝備' : '未裝備') + "</span></button>"
      + "<button type='button' class='eqClose' id='eqClose'>關閉</button>";
    scr.appendChild(box);
    box.querySelector('#eqItem').onclick = () => { sel.equip[slotId] = !sel.equip[slotId]; saveSel(sel); showSelect(); openList(slotId); };
    box.querySelector('#eqClose').onclick = () => box.remove();
  }


  // 只改選角展示：複製材質同貼圖，將長袍黃色改做深青。唔寫返遊戲模型。
  function tintSelectRobe(hero) {
    hero.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.map || !o.material.map.image) return;
      const src = o.material;
      const img = src.map.image;
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        // 只轉鮮黃長袍。皮膚偏桃、耳內偏粉，藍色較高，唔轉，免得貓耳同面色變灰。
        if (r > 170 && g > 125 && b < 92 && r > b + 90 && g > b + 55) {
          const lum = Math.min(1.25, (r * 0.35 + g * 0.5 + b * 0.15) / 210);
          d[i] = Math.round(14 + 22 * lum);
          d[i + 1] = Math.round(58 + 48 * lum);
          d[i + 2] = Math.round(62 + 46 * lum);
        }
      }
      ctx.putImageData(data, 0, 0);
      const mat = src.clone();
      const tex = src.map.clone();
      tex.image = c;
      tex.needsUpdate = true;
      tex.colorSpace = src.map.colorSpace;
      tex.magFilter = src.map.magFilter;
      tex.minFilter = src.map.minFilter;
      mat.map = tex;
      o.material = mat;
    });
  }

  // 只喺選角展示：收臂、持劍企定。唔改遊戲動作。
  // Mixamo：左臂 +Z 張開、−Z 收埋；右臂相反。
  const _selE = new THREE.Euler();
  const _selQ = new THREE.Quaternion();
  const SELECT_STANCE_OFFS = {
    // 軀幹回正，減少側身
    mixamorigHips: [0, 0, 0],
    mixamorigSpine: [0, 0, 0],
    mixamorigSpine1: [0, 0, 0],
    mixamorigSpine2: [0, 0, 0],
    mixamorigNeck: [0, 0, 0],
    mixamorigHead: [0, 0, 0],
    // 左臂收到身側略前（−Z 收埋）
    mixamorigLeftArm: [0.45, -0.1, -0.78],
    mixamorigLeftForeArm: [0.55, 0.1, -0.25],
    mixamorigLeftHand: [0.14, 0.05, 0.1],
    // 右臂持劍斜放身前，唔舉高遮面
    mixamorigRightArm: [-0.28, 0.45, -0.48],
    mixamorigRightForeArm: [-0.12, 0.02, 0.28],
    mixamorigRightHand: [-0.4, 0.15, 0.35],
  };
  function applySelectStance(hero) {
    const bones = hero.userData && hero.userData.bones;
    const rig = hero.userData && hero.userData.rig;
    if (!bones || !rig || !rig.rest) return;
    const lock = (typeof window !== 'undefined' && window.__poseLock && window.__poseLock.offs)
      ? window.__poseLock.offs
      : SELECT_STANCE_OFFS;
    const offs = lock;
    for (const name of Object.keys(offs)) {
      const b = bones[name];
      if (!b) continue;
      const r = restOf(rig, b);
      if (r) { b.quaternion.copy(r.q); b.position.copy(r.p); }
    }
    rig.root.updateMatrixWorld(true);
    for (const name of Object.keys(offs)) {
      const b = bones[name];
      if (!b) continue;
      const e = offs[name];
      _selQ.setFromEuler(_selE.set(e[0], e[1], e[2], 'XYZ'));
      b.quaternion.multiply(_selQ);
      b.updateMatrixWorld(true);
    }
  }
  function restOf(rig, b) { return rig.rest.get(b); }

  // 只喺選角：略提暗色貼圖亮度，令背面長髮喺燈光下有層次（唔寫返遊戲材質）
  function liftSelectHairShade(hero) {
    hero.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const src = o.material;
      if (!src.map || !src.map.image) return;
      // tintSelectRobe 已 clone 過；若未 clone 就 clone
      let mat = src;
      if (!mat.userData || !mat.userData.selectLift) {
        mat = src.clone();
        mat.userData = Object.assign({}, src.userData, { selectLift: true });
        o.material = mat;
      }
      mat.roughness = Math.min(mat.roughness ?? 0.9, 0.72);
      mat.envMapIntensity = 0.4;
      if (mat.color) mat.color.offsetHSL(0, 0, 0.04);
    });
  }

  async function startViewer(stage, heroId = 'zhangjiao') {
    const v = { stop: false, yaw: 0, pauseSpin: false, hero: null };
    viewer = v;
    const W = stage.clientWidth || 390, H = stage.clientHeight || 260;
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    stage.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    // 加亮＋補光：減少側面／背面長髮變成一團黑
    scene.add(new THREE.HemisphereLight(0xe8fff8, 0x2a4038, 2.8));
    const key = new THREE.DirectionalLight(0xfff2d8, 2.8); key.position.set(2.4, 5.5, 4.2); scene.add(key);
    const fill = new THREE.DirectionalLight(0xb0e0ff, 1.6); fill.position.set(-3.2, 3.2, 2.4); scene.add(fill);
    const back = new THREE.DirectionalLight(0x70ffa8, 2.2); back.position.set(0.2, 3.4, -4.2); scene.add(back);
    const rim = new THREE.PointLight(0x55ff9a, 12, 18); rim.position.set(0, 1.4, -2.4); scene.add(rim);
    const sideL = new THREE.PointLight(0xffe2b0, 5.5, 12); sideL.position.set(-2.6, 1.6, 0.8); scene.add(sideL);
    const sideR = new THREE.PointLight(0xffe2b0, 5.5, 12); sideR.position.set(2.6, 1.6, 0.8); scene.add(sideR);
    // 跟角色背後嘅 rim：轉側面／背面時仍照亮長髮邊緣，減少一團黑
    const followRim = new THREE.PointLight(0xa8ffd0, 14, 16); scene.add(followRim);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
    // 發光法陣（實際唔顯示，只作包圍盒後備）
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 48), new THREE.MeshBasicMaterial({ color: 0x39ff8a, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.78, 48), new THREE.MeshBasicMaterial({ color: 0x0d4a38, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.015; scene.add(disc);
    let hero = null;
    try { hero = heroId === 'zhangjiao' ? await buildZhangJiao() : await buildHeroGLB(heroId); } catch (e) { console.error('select model failed', e); }
    if (v.stop) { renderer.dispose(); return; }
    const isZJ = !hero || hero.userData.built !== 'heroglb';
    if (hero) {
      if (hero.userData.shadow) hero.userData.shadow.visible = false;
      if (isZJ) {
        if (hero.userData.gripFist) hero.userData.gripFist.visible = false; /* 只喺選角展示收埋拳套方塊，唔改遊戲入面 */
        tintSelectRobe(hero);
        liftSelectHairShade(hero);
        hero.userData.deathK = 0;
        if (hero.userData.body) { hero.userData.body.rotation.x = 0; hero.userData.body.position.y = 0; }
        for (let i = 0; i < 24; i++) { animateZhangJiao(hero, 0.05, 'idle', 0, {}); applySelectStance(hero); }
      }
      scene.add(hero);
      v.hero = hero;
      v.heroId = heroId;
    }
    const box = new THREE.Box3().setFromObject(hero || ring);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const hgt = Math.max(size.y, 2.2);
    // 再拉遠：全身、貓耳、貓尾入鏡；背面唔好貼到鏡頭變成一團黑
    const dist = hgt * 2.18;
    cam.position.set(center.x, center.y + hgt * 0.06, center.z + dist);
    cam.lookAt(center.x, center.y - hgt * 0.02, center.z);
    // 初始 rim 喺角色背後（相對鏡頭）
    followRim.position.set(center.x, center.y + hgt * 0.35, center.z - dist * 0.55);
    let last = performance.now();
    v.setYaw = (y) => { v.yaw = y; if (hero) hero.rotation.y = y; };
    function tick(now) {
      if (v.stop) { renderer.dispose(); if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement); return; }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      if (hero) {
        if (!v.pauseSpin) v.yaw += dt * 0.38;
        hero.rotation.y = v.yaw;
        if (isZJ) { animateZhangJiao(hero, dt, 'idle', 0, {}); applySelectStance(hero); }
        else animateHeroGLB(hero, dt, 'idle', 0, {});
        // rim 永遠喺鏡頭對面、角色背後／側後，照亮長髮輪廓
        const hy = hero.rotation.y;
        followRim.position.set(
          center.x + Math.sin(hy) * dist * 0.55,
          center.y + hgt * 0.4,
          center.z - Math.cos(hy) * dist * 0.55
        );
      }
      ring.visible = false; disc.visible = false;
      renderer.render(scene, cam);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  window.__front = { sel, showCover, showSelect, statsOf, applyLoadout, getViewer: () => viewer };
  showCover();
}
