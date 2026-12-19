'use strict';

const Shared = require('../shared/constants');
const { ROULETTE_CARDS, shuffleArray } = Shared;
const CARD_IDS = Object.keys(ROULETTE_CARDS);

function randInt(n) { return Math.floor(Math.random() * n); }

function shuffleIdx(n) {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

function addDelta(eng, p, delta, tag) {
  if (delta < 0 && p.shielded) {
    p.shielded = false;
    eng.popups.push({ x: p.x, y: p.y - 42, text: '[Щит] БЛОК!', color: '#38bdf8', ttl: 1.5 });
    eng.events.push({ type: 'hit_block', id: p.id, x: p.x, y: p.y });
    return 0;
  }
  p.stars = Math.max(0, p.stars + delta);
  p.lastDelta = delta;
  const sign = delta >= 0 ? `+${delta}` : `${delta}`;
  eng.popups.push({
    x: p.x, y: p.y - 38,
    text: tag ? `${tag} ${sign} зв.` : `${sign} зв.`,
    color: delta > 0 ? '#16a34a' : (delta < 0 ? '#dc2626' : '#64748b'),
    ttl: 1.6
  });
  return delta;
}

function grantRandomCard(eng, p) {
  if (p.card) return;
  p.card = CARD_IDS[randInt(CARD_IDS.length)];
  const c = ROULETTE_CARDS[p.card];
  eng.popups.push({ x: p.x, y: p.y - 60, text: `${c.icon} ${c.name}!`, color: '#a855f7', ttl: 1.8 });
  eng.events.push({ type: 'chest_open', id: p.id, x: p.x, y: p.y });
}

function resolveRouletteEvent(eng, ev, mult) {
  const players = eng.players;
  const tiles = eng.tiles;
  const d = n => n * mult;

  if (ev.id === 'minefield') {
    const mineCount = 5 + randInt(3);
    const picks = new Set(shuffleIdx(16).slice(0, mineCount));
    tiles.forEach((t, i) => { t.state = picks.has(i) ? 'blast' : 'safe'; });
    players.forEach(p => {
      if (picks.has(p.tileIdx)) addDelta(eng, p, -d(2), ' БАХ');
      else { addDelta(eng, p, d(2), ' ВЫЖИЛ'); if (Math.random() < 0.35) grantRandomCard(eng, p); }
    });
    eng.events.push({ type: 'explosion_wave' });
    return `Взорвано ${mineCount} плиток! Кто выжил — тот с плюсом.`;
  }

  if (ev.id === 'dice_duel') {
    const rolls = players.map(p => ({ p, roll: 1 + randInt(6) }));
    const hi = Math.max(...rolls.map(r => r.roll));
    const lo = Math.min(...rolls.map(r => r.roll));
    rolls.forEach(r => {
      r.p.diceVal = r.roll;
      if (hi === lo) addDelta(eng, r.p, d(1), ` ${r.roll}`);
      else if (r.roll === hi) { addDelta(eng, r.p, d(3), ` ${r.roll} ТОП!`); grantRandomCard(eng, r.p); }
      else if (r.roll === lo) addDelta(eng, r.p, -d(2), ` ${r.roll} ОЙ`);
      else addDelta(eng, r.p, d(1), ` ${r.roll}`);
    });
    eng.events.push({ type: 'dice_roll' });
    return `Кубик d6: макс ${hi}, мин ${lo}!`;
  }

  if (ev.id === 'russian_roulette') {
    const liveChamber = randInt(Math.max(3, players.length));
    let boomNames = [];
    players.forEach((p, idx) => {
      const hit = (idx % Math.max(3, players.length)) === liveChamber || (Math.random() < 0.28);
      if (hit) {
        tiles[p.tileIdx].state = 'blast';
        addDelta(eng, p, -d(2), ' БАХ!');
        boomNames.push(p.name);
      } else {
        tiles[p.tileIdx].state = 'safe';
        addDelta(eng, p, d(2), ' ЩЁЛК!');
      }
    });
    eng.events.push({ type: 'roulette_click' });
    return boomNames.length ? `Барабан щёлкнул! Попало: ${boomNames.join(', ')}` : 'Все щёлкнули вхолостую! +звёзды всем!';
  }

  if (ev.id === 'mimic_chests') {
    const chestTiles = shuffleIdx(16).slice(0, 8);
    const chestMap = new Map();
    chestTiles.forEach((idx, k) => {
      const mimic = k < 3;
      chestMap.set(idx, mimic);
      tiles[idx].state = mimic ? 'mimic' : 'chest';
    });
    players.forEach(p => {
      if (!chestMap.has(p.tileIdx)) { addDelta(eng, p, 0, 'ПУСТО'); return; }
      if (chestMap.get(p.tileIdx)) addDelta(eng, p, -d(2), ' МИМИК');
      else { addDelta(eng, p, d(3), '[1] ЛУТ'); grantRandomCard(eng, p); }
    });
    return 'Открылись 8 сундуков: 5 с золотом и 3 кусачих мимика!';
  }

  if (ev.id === 'hot_pizza') {
    const victim = players[randInt(players.length)];
    tiles[victim.tileIdx].state = 'pizza';
    eng.hotPizzaId = victim.id;
    players.forEach(p => {
      if (p.id === victim.id) addDelta(eng, p, -d(3), '[Заказ] БУМ!');
      else addDelta(eng, p, d(1), ':P ПРОНЕСЛО');
    });
    eng.events.push({ type: 'explosion_wave' });
    return `Горячая пицца рванула прямо у ${victim.name}!`;
  }

  if (ev.id === 'robin_hood') {
    const sorted = shuffleArray(players).sort((a, b) => b.stars - a.stars);
    const rich = sorted[0], poor = sorted[sorted.length - 1];
    if (rich && poor && rich.id !== poor.id) {
      const loot = Math.min(rich.stars, d(2));
      const paid = Math.abs(addDelta(eng, rich, -loot, ' НАЛОГ') || 0);
      addDelta(eng, poor, (paid > 0 ? paid : 0) + d(1), ' ПОДАРОК');
      if (!poor.card) grantRandomCard(eng, poor);
      tiles[rich.tileIdx].state = 'blast';
      tiles[poor.tileIdx].state = 'gold';
    }
    const bless = new Set(shuffleIdx(16).slice(0, 3));
    tiles.forEach((t, i) => { if (bless.has(i) && t.state === 'idle') t.state = 'safe'; });
    players.forEach(p => { if (p !== rich && p !== poor && bless.has(p.tileIdx)) addDelta(eng, p, d(1), ' УДАЧА'); });
    return rich ? `Робин Гуд снял налог с ${rich.name} в пользу ${poor.name}!` : 'Робин Гуд поделил удачу!';
  }

  if (ev.id === 'lightning_cross') {
    const badRow = randInt(4), badCol = randInt(4);
    tiles.forEach((t, idx) => {
      const r = Math.floor(idx / 4), c = idx % 4;
      t.state = (r === badRow || c === badCol) ? 'lightning' : 'safe';
    });
    players.forEach(p => {
      const r = Math.floor(p.tileIdx / 4), c = p.tileIdx % 4;
      if (r === badRow || c === badCol) addDelta(eng, p, -d(2), '[!] РАЗРЯД');
      else addDelta(eng, p, d(2), '[!] СУХОЙ');
    });
    eng.events.push({ type: 'lightning' });
    return `Молния шарахнула по ряду ${badRow + 1} и столбцу ${badCol + 1}!`;
  }

  if (ev.id === 'golden_bunker') {
    const safeIdx = randInt(16);
    tiles.forEach((t, i) => { t.state = i === safeIdx ? 'gold' : 'blast'; });
    players.forEach(p => {
      if (p.tileIdx === safeIdx) { addDelta(eng, p, d(4), ' БУНКЕР!'); grantRandomCard(eng, p); }
      else addDelta(eng, p, -d(1), ' ШТРАФ');
    });
    return `Золотой бункер выпал на плитку #${safeIdx + 1}!`;
  }

  if (ev.id === 'butterfly_swap') {
    const perm = shuffleIdx(16);
    players.forEach((p, idx) => {
      const dst = perm[idx % 16];
      p.tileIdx = dst;
      const pos = eng.getTileCenter(dst);
      p.x = pos.x; p.y = pos.y;
      tiles[dst].state = 'safe';
    });
    if (players.length >= 2) {
      const iA = randInt(players.length);
      let iB = randInt(players.length);
      if (iB === iA) iB = (iA + 1) % players.length;
      const tmp = players[iA].stars;
      players[iA].stars = players[iB].stars;
      players[iB].stars = tmp;
      players[iA].lastDelta = 0; players[iB].lastDelta = 0;
      eng.popups.push({ x: players[iA].x, y: players[iA].y - 44, text: ` SWAP c ${players[iB].name}!`, color: '#ec4899', ttl: 1.9 });
      eng.popups.push({ x: players[iB].x, y: players[iB].y - 44, text: ` SWAP c ${players[iA].name}!`, color: '#ec4899', ttl: 1.9 });
      grantRandomCard(eng, players[iA].stars <= players[iB].stars ? players[iA] : players[iB]);
      return `Бабочка перемешала позиции и поменяла звёзды ${players[iA].name} ↔ ${players[iB].name}!`;
    }
    return 'Всех раскидало по случайным плиткам!';
  }

  // 'coin_storm'
  players.forEach(p => {
    const heads = Math.random() < 0.52;
    tiles[p.tileIdx].state = heads ? 'gold' : 'blast';
    if (heads) { addDelta(eng, p, d(3), ' ОРЁЛ'); if (Math.random() < 0.35) grantRandomCard(eng, p); }
    else addDelta(eng, p, -d(1), ' РЕШКА');
  });
  eng.events.push({ type: 'dice_roll' });
  return 'Шторм монет 50/50 подбросил удачу каждому!';
}

module.exports = { resolveRouletteEvent, grantRandomCard, addDelta, randInt };
