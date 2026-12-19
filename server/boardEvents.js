'use strict';

const Shared = require('../shared/constants');
const { BOARD_CFG, SAFE_DIE, HEAVY_SAFE_DIE, CHAOS_DIE, BOARD_ITEMS, getBoardCellCoords, shuffleArray, clamp } = Shared;

const ITEM_IDS = Object.keys(BOARD_ITEMS);

function randInt(n) { return Math.floor(Math.random() * n); }

function buildBoardTiles() {
  const tiles = Array.from({ length: BOARD_CFG.CELLS }, (_, idx) => ({
    idx, type: idx === 0 ? 'hole' : (idx === BOARD_CFG.START_CELL ? 'start' : (idx >= 27 ? 'finish' : 'empty'))
  }));
  const middle = [];
  for (let i = 4; i <= 25; i++) middle.push(i);
  for (let i = middle.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const t = middle[i]; middle[i] = middle[j]; middle[j] = t;
  }
  const recipe = ['ladder', 'ladder', 'ladder', 'snake', 'snake', 'snake', 'chest', 'chest', 'bomb', 'bomb', 'sticky', 'swap1', 'mystery', 'mystery', 'mystery'];
  recipe.forEach((tp, k) => {
    const cellIdx = middle[k];
    if (cellIdx !== undefined) tiles[cellIdx].type = tp;
  });
  return tiles;
}

function grantItem(eng, p) {
  if (p.item) return false;
  p.item = ITEM_IDS[randInt(ITEM_IDS.length)];
  const it = BOARD_ITEMS[p.item];
  eng.popups.push({ x: p.x, y: p.y - 48, text: `${it.icon} ${it.name}!`, color: '#7c3aed', ttl: 1.7 });
  eng.events.push({ type: 'chest_open', x: p.x, y: p.y });
  return true;
}

function pushPopup(eng, p, text, color) {
  eng.popups.push({ x: p.x, y: p.y - 36, text, color, ttl: 1.7 });
}

function rollDieForPlayer(eng, p, isTopHalf, mult) {
  if (p.dieChoice === 'safe') {
    const faces = isTopHalf ? HEAVY_SAFE_DIE : SAFE_DIE;
    let roll = faces[randInt(faces.length)];
    if (p.stickyCap) roll = Math.min(roll, 2);
    return { steps: roll * mult, label: ` Тихий: ${roll}${mult > 1 ? '×2' : ''}`, extra: null };
  }
  const face = CHAOS_DIE[randInt(CHAOS_DIE.length)];
  if (face !== '?') {
    const st = p.stickyCap ? Math.min(face, 2) : face;
    return { steps: st * mult, label: `[x2] Хаос: ${st >= 0 ? '+' + st : st}${mult > 1 ? '×2' : ''}`, extra: null };
  }
  const kind = randInt(4);
  if (kind === 0) {
    const st = p.stickyCap ? 2 : 5;
    return { steps: st * mult, label: ` СУПЕР +${st * mult}!`, extra: 'rocket' };
  }
  if (kind === 1) {
    const ahead = eng.players.filter(o => o.pos > p.pos).sort((a, b) => a.pos - b.pos)[0];
    const diff = ahead ? Math.max(2, ahead.pos - p.pos) : 4;
    const steps = (p.stickyCap ? Math.min(diff, 2) : diff) * (ahead ? 1 : mult);
    return { steps, label: ahead ? ` ПРЫЖОК к ${ahead.name}!` : ` +${steps}!`, extra: 'leap' };
  }
  if (kind === 2) {
    grantItem(eng, p);
    return { steps: -1 * mult, label: ' Откат + Предмет!', extra: 'wind' };
  }
  return { steps: 2 * mult, label: ' БУРЯ ВЕТРА!', extra: 'storm_all' };
}

function resolveTileLanding(eng, p) {
  if (eng.bananas.includes(p.pos)) {
    eng.bananas = eng.bananas.filter(x => x !== p.pos);
    if (p.shielded) { p.shielded = false; pushPopup(eng, p, '[Щит] Щит от банана!', '#0284c7'); return; }
    p.pos = clamp(p.pos - 3, 0, 35);
    pushPopup(eng, p, ' БАНАН! -3', '#eab308');
    eng.events.push({ type: 'banana_slip', x: p.x, y: p.y });
    return;
  }

  const tile = eng.tiles[Math.min(p.pos, BOARD_CFG.CELLS - 1)];
  if (!tile || tile.type === 'empty' || tile.type === 'start' || tile.type === 'finish') return;

  if (tile.type === 'hole') {
    grantItem(eng, p);
    pushPopup(eng, p, ' Яма! Утешение', '#64748b');
    return;
  }
  if (tile.type === 'ladder') {
    p.pos = clamp(p.pos + 4, 0, BOARD_CFG.CELLS - 1);
    pushPopup(eng, p, ' ЛЕСТНИЦА +4!', '#16a34a');
    eng.events.push({ type: 'ladder', x: p.x, y: p.y });
    return;
  }
  if (tile.type === 'chest') {
    if (!grantItem(eng, p)) { p.pos = clamp(p.pos + 3, 0, BOARD_CFG.CELLS - 1); pushPopup(eng, p, ' Клад: +3 шага!', '#ea580c'); }
    return;
  }
  if (tile.type === 'sticky') {
    p.stickyNext = true;
    grantItem(eng, p);
    pushPopup(eng, p, ' Липучка + Предмет', '#9333ea');
    return;
  }
  if (tile.type === 'snake') {
    if (p.shielded) { p.shielded = false; pushPopup(eng, p, '[Щит] Зонтик спас от змеи!', '#0284c7'); return; }
    p.pos = clamp(p.pos - 4, 0, BOARD_CFG.CELLS - 1);
    pushPopup(eng, p, ' ЗМЕЯ -4!', '#dc2626');
    eng.events.push({ type: 'snake', x: p.x, y: p.y });
    return;
  }
  if (tile.type === 'bomb') {
    eng.events.push({ type: 'explosion_wave', x: p.x, y: p.y });
    eng.players.forEach(o => {
      if (Math.abs(o.pos - p.pos) <= 1) {
        if (o.shielded) { o.shielded = false; pushPopup(eng, o, '[Щит] Блок бомбы!', '#0284c7'); }
        else { o.pos = clamp(o.pos - 3, 0, BOARD_CFG.CELLS - 1); pushPopup(eng, o, ' БУМ -3!', '#dc2626'); }
      }
    });
    return;
  }
  if (tile.type === 'swap1') {
    const leader = shuffleArray(eng.players).sort((a, b) => b.pos - a.pos)[0];
    if (!leader || leader.id === p.id) {
      p.pos = clamp(p.pos - 3, 0, BOARD_CFG.CELLS - 1);
      pushPopup(eng, p, ' Сам #1? Жадность -3!', '#be185d');
    } else if (leader.shielded) {
      leader.shielded = false;
      pushPopup(eng, leader, '[Щит] Щит от Свапа!', '#0284c7');
    } else {
      const tmp = leader.pos; leader.pos = p.pos; p.pos = tmp;
      pushPopup(eng, p, ` СВАП С ${leader.name}!`, '#db2777');
      pushPopup(eng, leader, ' УКРАЛИ ТРОН!', '#dc2626');
    }
    return;
  }
  if (tile.type === 'mystery') {
    const m = randInt(4);
    if (m === 0) { p.pos = clamp(p.pos + 3, 0, BOARD_CFG.CELLS - 1); pushPopup(eng, p, '? Сюрприз: +3!', '#7c3aed'); }
    else if (m === 1) { p.pos = clamp(p.pos - 2, 0, BOARD_CFG.CELLS - 1); pushPopup(eng, p, '? Сюрприз: -2!', '#dc2626'); }
    else if (m === 2) { grantItem(eng, p); }
    else {
      const top = [...eng.players].sort((a, b) => b.pos - a.pos)[0];
      if (top) eng.bananas.push(clamp(top.pos + 1, 1, 27));
      pushPopup(eng, p, '? Банан под #1!', '#ca8a04');
    }
  }
}

function syncBoardPositions(eng, dt) {
  eng.players.forEach(p => {
    const visCell = clamp(Math.round(p.animPos), 0, 27);
    const same = eng.players.filter(o => clamp(Math.round(o.animPos), 0, 27) === visCell);
    const seat = same.indexOf(p);
    const base = getBoardCellCoords(visCell);
    const ox = same.length > 1 ? Math.cos(seat * 2.1) * 18 : 0;
    const oy = same.length > 1 ? Math.sin(seat * 2.1) * 10 : 0;
    p.x += ((base.x + ox) - p.x) * Math.min(1, dt * 14);
    p.y += ((base.y + oy) - p.y) * Math.min(1, dt * 14);
  });
}

module.exports = { buildBoardTiles, grantItem, pushPopup, rollDieForPlayer, resolveTileLanding, syncBoardPositions };
