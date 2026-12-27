// 封面、角色選擇、裝備選擇（日式平面像素風）。只改前端介面，唔改玩法、地圖、敵人、技能或效能。

const KEY = '貓耳三國選擇';

// 確保載入獨立像素樣式檔（唔動 style.css）
function ensurePixelCss() {
  if (document.querySelector('link[href*="front-pixel.css"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'front-pixel.css';
  document.head.appendChild(link);
}

// 保留原有四位角色名，第五格留空唔作名
export const CARDS = [
  {
    id: 'zhangjiao',
    name: '張角',
    named: true,
    model: true,
    hero: 'zhangjiao',
    role: '道士・均衡型',
    quote: '「蒼天已死，雷符聽令！」',
    baseHp: 100, baseAtk: 100, baseDef: 100, baseSpd: 100, baseArmor: 1.0,
    sprite: 'assets/front/pixel/hero-zhangjiao.png',
    img: 'assets/front/pixel/card-zhangjiao.png',
  },
  {
    id: 'card2',
    name: '黃月英',
    named: true,
    model: true,
    hero: 'huang',
    role: '弩姬・高速遠射',
    quote: '「機關連弩，百發百中。」',
    baseHp: 95, baseAtk: 105, baseDef: 80, baseSpd: 122, baseArmor: 0.0,
    sprite: 'assets/front/pixel/hero-huang.png',
    img: 'assets/front/pixel/card-huang.png',
  },
  {
    id: 'card3',
    name: '關銀屏',
    named: true,
    model: true,
    hero: 'guan',
    role: '猛將・高攻高防',
    quote: '「青龍偃月，斬盡妖邪！」',
    baseHp: 120, baseAtk: 120, baseDef: 125, baseSpd: 92, baseArmor: 3.0,
    sprite: 'assets/front/pixel/hero-guan.png',
    img: 'assets/front/pixel/card-guan.png',
  },
  {
    id: 'card4',
    name: '魔法師',
    named: true,
    model: true,
    hero: 'mage',
    role: '法師・遠攻高魔傷',
    quote: '「幽火寒霜，盡歸吾手。」',
    baseHp: 90, baseAtk: 128, baseDef: 75, baseSpd: 100, baseArmor: 0.0,
    sprite: 'assets/front/pixel/hero-mage.png',
    img: 'assets/front/pixel/card-mage.png',
  },
  {
    id: 'card5',
    name: '敬請期待',
    named: false,
    model: false,
    role: '未開放',
    quote: '「新角色正在籌備中。」',
    baseHp: 0, baseAtk: 0, baseDef: 0, baseSpd: 0, baseArmor: 0,
    sprite: '',
    img: '',
  },
];

// 六個裝備欄：武器、符、燈籠、護符、鈴、寶物
export const SLOTS = [
  { id: 'weapon',   label: '武器', item: '桃木劍',   color: '#f5b041', icon: 'assets/front/pixel/icon-weapon.png',   desc: '起始武器：專屬主戰武器' },
  { id: 'talisman', label: '符',   item: '黃符',     color: '#b078ff', icon: 'assets/front/pixel/icon-talisman.png', desc: '開局多一件：綠色火焰' },
  { id: 'lantern',  label: '燈籠', item: '鬼火燈籠', color: '#4fc3ff', icon: 'assets/front/pixel/icon-lantern.png',  desc: '回復 +1 級（防禦強化）' },
  { id: 'charm',    label: '護符', item: '紅繩護符', color: '#5be36b', icon: 'assets/front/pixel/icon-charm.png',    desc: '生命上限 +20' },
  { id: 'bell',     label: '鈴',   item: '銅鈴',     color: '#ff6b57', icon: 'assets/front/pixel/icon-bell.png',     desc: '移動速度 +8%' },
  { id: 'treasure', label: '寶物', item: '寶箱',     color: '#ffd64d', icon: 'assets/front/pixel/icon-treasure.png', desc: '攻擊傷害 +12%' },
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

function saveSel(sel) {
  try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {}
}

export function installFront(api) {
  ensurePixelCss();
  const sel = loadSel();
  let root = document.getElementById('frontRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'frontRoot';
    document.body.appendChild(root);
  }
  root.style.display = '';
  let equipReturnTarget = 'select';

  function currentCard() {
    return CARDS.find(c => c.id === sel.character) || CARDS[0];
  }

  function weaponText() {
    if (sel.character === 'card2') return { item: '連弩', desc: '起始武器：遠距連弩點射' };
    if (sel.character === 'card3') return { item: '關刀', desc: '起始武器：青龍偃月關刀' };
    if (sel.character === 'card4') return { item: '五系法杖', desc: '起始武器：幽火彈、陰風漩渦、寒霜咒、魂燈、咒印爆' };
    return { item: '桃木劍', desc: '起始武器：桃木劍弧與雷法' };
  }

  function slotWithWeapon(sl) {
    if (sl.id !== 'weapon') return sl;
    return Object.assign({}, sl, weaponText());
  }

  function statsOf() {
    const card = currentCard();
    const hpBonus = sel.equip.charm ? 20 : 0;
    const atBonus = sel.equip.treasure ? 12 : 0;
    const dfBonus = sel.equip.lantern ? 18 : 0;
    const spBonus = sel.equip.bell ? 8 : 0;
    const hp = (card.baseHp || 0) + (card.model ? hpBonus : 0);
    const at = (card.baseAtk || 0) + (card.model ? atBonus : 0);
    const df = (card.baseDef || 0) + (card.model ? dfBonus : 0);
    const sp = (card.baseSpd || 0) + (card.model ? spBonus : 0);
    const eqCount = SLOTS.reduce((n, s) => n + (sel.equip[s.id] ? 1 : 0), 0);
    const power = hp * 4 + at * 5 + df * 3 + sp * 4 + (card.model ? eqCount * 80 : 0);
    const powerBonus = card.model ? (hpBonus * 4 + atBonus * 5 + dfBonus * 3 + spBonus * 4 + eqCount * 80) : 0;
    return { hp, at, df, sp, hpBonus, atBonus, dfBonus, spBonus, power, powerBonus, eqCount };
  }

  // ---------- 帶入一局（保留原有接口同數值） ----------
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
    const heroId = card.hero || 'zhangjiao';
    if (G.settings) G.settings.hero = heroId;
    const p = o.passives;
    const baseHp = card.baseHp || 100;
    const baseDmg = (card.baseAtk || 100) / 100;
    const baseSpd = (card.baseSpd || 100) / 100;
    const baseArmor = card.baseArmor || 0;
    st.maxHp = baseHp + 20 * (p.vitality || 0);
    st.armor = baseArmor + 1.5 * (p.armor || 0);
    st.speed = baseSpd * (1 + 0.08 * (p.speed || 0));
    st.regen = 0.4 * (p.regen || 0);
    st.damage = baseDmg * (1 + 0.12 * (p.might || 0));
    P.maxHp = st.maxHp;
    P.hp = st.maxHp;
    G.frontLoadout = { character: card.id, name: card.name, equip: Object.assign({}, sel.equip) };
    if (G.hero && G.loadHero && G.hero.userData.heroId !== heroId) {
      G.heroSwap = Promise.resolve(G.loadHero(heroId)).catch(err => console.error('hero swap failed', err));
    }
    return { ok: true };
  }

  const origStart = api.startGame;
  api.startGame = function () {
    applyLoadout();
    return origStart();
  };
  window.__frontApply = applyLoadout;

  function launchGameFromMenu(noteEl) {
    const c = currentCard();
    if (!c.model) {
      if (noteEl) noteEl.textContent = '此欄位暫未開放，請先選擇已登場角色';
      return;
    }
    saveSel(sel);
    root.innerHTML = '';
    root.style.display = 'none';
    api.audioStart();
    api.startGame();
  }

  function heroStageHTML(card) {
    if (card.model && card.sprite) {
      return "<div class='pxHeroStage'>"
        + "<img class='pxMagicCircle' src='assets/front/pixel/magic-circle.png' alt='' draggable='false'>"
        + "<img class='pxHeroSprite' src='" + card.sprite + "' alt='" + card.name + "' draggable='false'>"
        + "</div>";
    }
    return "<div class='pxHeroStage'>"
      + "<img class='pxMagicCircle' src='assets/front/pixel/magic-circle.png' alt='' draggable='false'>"
      + "<div class='pxEmptyStage'><span class='qmark'>？</span><span>敬請期待</span></div>"
      + "</div>";
  }

  // ==================== 1. 封面畫面 ====================
  function showCover() {
    root.style.display = '';
    api.setState('title');
    api.closeOverlay();
    root.innerHTML = "<div class='pxScreen' id='coverScreen'>"
      + "<img class='cvBgImg cvBgP' src='assets/front/pixel/cover-portrait.png' alt='' draggable='false'>"
      + "<img class='cvBgImg cvBgL' src='assets/front/pixel/cover-landscape.png' alt='' draggable='false'>"
      + "<div class='cvVignette'></div>"
      + "<div class='cvHeader'>"
      + "<div class='cvTitlePlaque'>貓耳三國</div>"
      + "<div class='cvSubPlaque'>暗黑三國像素生存</div>"
      + "</div>"
      + "<div class='cvDock'>"
      + "<button class='pxGreenBtn' id='cvStartBtn' type='button'><span class='pxGreenTri'>▶</span><span>開始遊戲</span></button>"
      + "<div class='cvSubBtns'>"
      + "<button class='pxBtn cvSubBtn charBtn' id='cvSelectBtn' type='button'>選擇角色</button>"
      + "<button class='pxBtn cvSubBtn equipBtn' id='cvEquipBtn' type='button'>裝備選擇</button>"
      + "</div>"
      + "</div>"
      + "</div>";

    root.querySelector('#cvStartBtn').onclick = () => {
      root.innerHTML = '';
      root.style.display = 'none';
      api.showTitle();
    };
    root.querySelector('#cvSelectBtn').onclick = () => showSelect();
    root.querySelector('#cvEquipBtn').onclick = () => {
      equipReturnTarget = 'cover';
      showEquip();
    };
  }

  // ==================== 2. 角色選擇畫面 ====================
  function statBarHTML(cls, label, val, max) {
    const pct = Math.max(8, Math.min(100, Math.round((val / max) * 100)));
    return "<div class='selBarRow " + cls + "'>"
      + "<span class='lb'>" + label + "</span>"
      + "<div class='tr'><div class='fl' style='width:" + pct + "%'></div></div>"
      + "<span class='vl'>" + val + "</span>"
      + "</div>";
  }

  function showSelect() {
    root.style.display = '';
    api.closeOverlay();
    const card = currentCard();
    const st = statsOf();

    const miniSlotsHTML = SLOTS.map(sl => {
      const on = !!sel.equip[sl.id];
      return "<button type='button' class='selMiniSlot " + (on ? 'on' : 'off') + "' data-s='" + sl.id + "' style='border-color:" + (on ? sl.color : '#4d4675') + "' title='" + sl.label + "'>"
        + "<img src='" + sl.icon + "' alt='" + sl.label + "' draggable='false'>"
        + "</button>";
    }).join('');

    const cardsHTML = CARDS.map(c => {
      const active = c.id === sel.character ? ' on' : '';
      const emptyCls = c.model ? '' : ' emptySlot';
      const thumb = c.img
        ? "<img src='" + c.img + "' alt='" + c.name + "' draggable='false'>"
        : "<span class='selCardQ'>？</span>";
      return "<button type='button' class='selCard" + active + emptyCls + "' data-c='" + c.id + "'>"
        + "<div class='selCardThumb'>" + thumb + "</div>"
        + "<span class='selCardName'>" + c.name + "</span>"
        + "</button>";
    }).join('');

    root.innerHTML = "<div class='pxScreen' id='selectScreen'>"
      + "<img class='stBgImg' src='assets/front/pixel/stage-bg.png' alt='' draggable='false'>"
      + "<div class='stShade'></div>"
      + "<div class='pxTopBar'>"
      + "<button class='pxBtn pxBackBtn' id='selBack' type='button'>◀ 返回</button>"
      + "<div class='pxTitlePlaque'>選擇角色</div>"
      + "<div class='pxPowerPill'><span>戰力</span><span class='pv'>" + st.power + "</span></div>"
      + "</div>"
      + "<div class='selMain'>"
      + "<div class='pxBox selStatCard'>"
      + "<div class='selHeroName' id='selName'>" + card.name + "</div>"
      + "<div class='selRoleBadge'>" + card.role + "</div>"
      + "<div class='selBars'>"
      + statBarHTML('hp', '生命', st.hp, 150)
      + statBarHTML('at', '攻擊', st.at, 140)
      + statBarHTML('df', '防禦', st.df, 140)
      + statBarHTML('sp', '速度', st.sp, 130)
      + "</div>"
      + "<div class='selQuote'>" + card.quote + "</div>"
      + "</div>"
      + heroStageHTML(card)
      + "<div class='selRightCol'>"
      + "<button class='pxBtn selEquipBtn' id='selOpenEquip' type='button'>裝備</button>"
      + "<div class='selMiniGrid'>" + miniSlotsHTML + "</div>"
      + "</div>"
      + "</div>"
      + "<div class='selNote' id='selNote'></div>"
      + "<div class='selBottomArea'>"
      + "<button class='pxGreenBtn' id='selGo' type='button'><span class='pxGreenTri'>▶</span><span>開始出擊</span></button>"
      + "<div class='selCards' id='selCards'>" + cardsHTML + "</div>"
      + "</div>"
      + "</div>";

    root.querySelector('#selBack').onclick = () => showCover();
    root.querySelector('#selOpenEquip').onclick = () => {
      equipReturnTarget = 'select';
      showEquip();
    };
    root.querySelectorAll('.selMiniSlot').forEach(b => {
      b.onclick = () => {
        equipReturnTarget = 'select';
        showEquip(b.getAttribute('data-s'));
      };
    });
    root.querySelectorAll('.selCard').forEach(b => {
      b.onclick = () => {
        sel.character = b.getAttribute('data-c');
        saveSel(sel);
        showSelect();
      };
    });
    root.querySelector('#selGo').onclick = () => launchGameFromMenu(root.querySelector('#selNote'));
  }

  // ==================== 3. 裝備選擇畫面 ====================
  function equipSlotHTML(rawSlot) {
    const sl = slotWithWeapon(rawSlot);
    const on = !!sel.equip[sl.id];
    return "<button type='button' class='eqSlotBtn " + (on ? 'on' : 'off') + "' data-s='" + sl.id + "' style='--slot-col:" + sl.color + "'>"
      + "<div class='eqSlotHead'>" + sl.label + "</div>"
      + "<img class='eqSlotIcon' src='" + sl.icon + "' alt='" + sl.item + "' draggable='false'>"
      + "<div class='eqSlotMeta'>"
      + "<div class='eqSlotItemName'>" + sl.item + "</div>"
      + "<div class='eqSlotState'>" + (on ? '已裝備' : '未裝備') + "</div>"
      + "</div>"
      + "</button>";
  }

  function showEquip(initialSlotId) {
    root.style.display = '';
    api.closeOverlay();
    const card = currentCard();
    const st = statsOf();
    const leftSlots = SLOTS.slice(0, 3);
    const rightSlots = SLOTS.slice(3, 6);

    root.innerHTML = "<div class='pxScreen' id='equipScreen'>"
      + "<img class='stBgImg' src='assets/front/pixel/stage-bg.png' alt='' draggable='false'>"
      + "<div class='stShade'></div>"
      + "<div class='pxTopBar'>"
      + "<button class='pxBtn pxBackBtn' id='eqBack' type='button'>◀ 返回</button>"
      + "<div class='pxTitlePlaque'>裝備選擇</div>"
      + "<div class='pxPowerPill'><span>角色</span><span class='pv'>" + card.name + "</span></div>"
      + "</div>"
      + "<div class='eqPowerBanner'>"
      + "<span>戰力</span>"
      + "<span class='eqPv'>" + st.power + "</span>"
      + (st.powerBonus > 0 ? "<span class='eqBonus'>+" + st.powerBonus + "</span>" : "")
      + "</div>"
      + "<div class='eqMain'>"
      + "<div class='eqCol'>" + leftSlots.map(equipSlotHTML).join('') + "</div>"
      + heroStageHTML(card)
      + "<div class='eqCol'>" + rightSlots.map(equipSlotHTML).join('') + "</div>"
      + "</div>"
      + "<div class='pxBox eqStatsBar'>"
      + "<div class='eqStatItem'><span class='lb'>生命</span><span class='vl'>" + st.hp + "</span><span class='bn'>" + (st.hpBonus ? '+' + st.hpBonus : '基礎') + "</span></div>"
      + "<div class='eqStatItem'><span class='lb'>攻擊</span><span class='vl'>" + st.at + "</span><span class='bn'>" + (st.atBonus ? '+' + st.atBonus + '%' : '基礎') + "</span></div>"
      + "<div class='eqStatItem'><span class='lb'>防禦</span><span class='vl'>" + st.df + "</span><span class='bn'>" + (st.dfBonus ? '+' + st.dfBonus : '基礎') + "</span></div>"
      + "<div class='eqStatItem'><span class='lb'>速度</span><span class='vl'>" + st.sp + "</span><span class='bn'>" + (st.spBonus ? '+' + st.spBonus + '%' : '基礎') + "</span></div>"
      + "</div>"
      + "<div class='eqBottomArea'>"
      + "<button class='pxGreenBtn' id='eqConfirm' type='button'><span class='pxGreenTri'>✔</span><span>決定</span></button>"
      + "<div class='eqSubRow'>"
      + "<button class='pxBtn eqSubBtn' id='eqAutoBtn' type='button'>一鍵全裝</button>"
      + "<button class='pxBtn eqSubBtn' id='eqStartNow' type='button'>直接出擊</button>"
      + "</div>"
      + "</div>"
      + "</div>";

    const goBack = () => {
      saveSel(sel);
      if (equipReturnTarget === 'cover') showCover();
      else showSelect();
    };
    root.querySelector('#eqBack').onclick = goBack;
    root.querySelector('#eqConfirm').onclick = goBack;
    root.querySelector('#eqAutoBtn').onclick = () => {
      for (const s of SLOTS) sel.equip[s.id] = true;
      saveSel(sel);
      showEquip();
    };
    root.querySelector('#eqStartNow').onclick = () => launchGameFromMenu(null);
    root.querySelectorAll('.eqSlotBtn').forEach(b => {
      b.onclick = () => openEquipPicker(b.getAttribute('data-s'));
    });

    if (initialSlotId) openEquipPicker(initialSlotId);
  }

  function openEquipPicker(slotId) {
    const base = SLOTS.find(s => s.id === slotId);
    if (!base) return;
    const sl = slotWithWeapon(base);
    const scr = root.querySelector('#equipScreen');
    if (!scr) return;
    const old = scr.querySelector('#eqPickerModal');
    if (old) old.remove();

    const on = !!sel.equip[slotId];
    const modal = document.createElement('div');
    modal.id = 'eqPickerModal';
    modal.className = 'eqModalBackdrop';
    modal.innerHTML = "<div class='pxBox eqModalCard' style='--slot-col:" + sl.color + "'>"
      + "<div class='eqModalTitle'>" + sl.label + "欄位</div>"
      + "<div class='eqModalPreview'>"
      + "<img src='" + sl.icon + "' alt='" + sl.item + "' draggable='false'>"
      + "<div class='eqModalInfo'>"
      + "<div class='eqModalItemName'>" + sl.item + "</div>"
      + "<div class='eqModalDesc'>" + sl.desc + "</div>"
      + "<div class='eqModalStatus'>目前狀態：" + (on ? '已裝備' : '未裝備') + "</div>"
      + "</div>"
      + "</div>"
      + "<div class='eqModalActions'>"
      + "<button type='button' class='pxBtn eqModalToggle " + (on ? 'unequip' : '') + "' id='eqToggleBtn'>" + (on ? '卸下此物品' : '裝備此物品') + "</button>"
      + "<button type='button' class='pxBtn eqModalClose' id='eqCloseBtn'>關閉</button>"
      + "</div>"
      + "</div>";

    scr.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    modal.querySelector('#eqCloseBtn').onclick = () => modal.remove();
    modal.querySelector('#eqToggleBtn').onclick = () => {
      sel.equip[slotId] = !sel.equip[slotId];
      saveSel(sel);
      showEquip();
    };
  }

  window.__front = { sel, showCover, showSelect, showEquip, statsOf, applyLoadout };
  showCover();
}
