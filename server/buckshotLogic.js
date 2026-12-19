'use strict';

const Shared = require('../shared/constants');
const { BUCKSHOT_CFG, BUCKSHOT_ITEMS, BUCKSHOT_ITEM_IDS, clamp, shuffleArray } = Shared;

const randInt = n => Math.floor(Math.random() * n);

function refillChamber(eng) {
  const aliveN = Math.max(2, eng.alivePlayers().length);
  const total = clamp(aliveN + 2 + randInt(3), 4, BUCKSHOT_CFG.MAX_SHELLS);
  const live = clamp(Math.floor(total * (0.4 + Math.random() * 0.2)), 1, total - 1);
  const raw = [];
  for (let i = 0; i < live; i++) raw.push('live');
  for (let i = 0; i < total - live; i++) raw.push('blank');
  eng.chamber = shuffleArray(raw);
  eng.chamberInitialLive = live;
  eng.chamberInitialBlank = total - live;
  eng.discarded = [];
  eng.sawed = false;
  eng.peekedById = null;
  eng.peekedShell = null;
  eng.players.forEach(p => {
    if (!p.ko && p.items.length < BUCKSHOT_CFG.MAX_ITEMS) {
      p.items.push(BUCKSHOT_ITEM_IDS[randInt(BUCKSHOT_ITEM_IDS.length)]);
    }
  });
  eng.banner = `Новый барабан! ${live} боевых, ${total - live} холостых!`;
}

function applyItemAction(eng, actor, slotIdx, targetId) {
  const idx = Number(slotIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= actor.items.length) return false;
  const itemId = actor.items[idx];
  if (!itemId) return false;
  if (itemId === 'tea' && actor.hp >= actor.maxHp) return false;
  if (itemId === 'saw' && eng.sawed) return false;
  if (itemId === 'cuffs') {
    const opp = eng.alivePlayers().find(o => o.id === targetId && o.id !== actor.id)
      || eng.alivePlayers().find(o => o.id !== actor.id);
    if (!opp || opp.cuffed) return false;
  }
  actor.items.splice(idx, 1);
  eng.events.push({ type: 'item_use', playerId: actor.id, x: actor.x, y: actor.y });

  if (itemId === 'magnifier') {
    eng.peekedById = actor.id;
    eng.peekedShell = eng.chamber[eng.chamber.length - 1] || null;
    eng.banner = `${actor.name} смотрит в лупу...`;
    eng.lastAction = { kind: 'item', actorId: actor.id, targetId: null, result: 'magnifier', dmg: 0, text: `${actor.name} подглядел патрон` };
  } else if (itemId === 'tea') {
    actor.hp = Math.min(actor.maxHp, actor.hp + 1);
    eng.banner = `${actor.name} выпил чай (+1 сердце)!`;
    eng.lastAction = { kind: 'item', actorId: actor.id, targetId: actor.id, result: 'tea', dmg: -1, text: `${actor.name}: +1 HP` };
  } else if (itemId === 'saw') {
    eng.sawed = true;
    eng.banner = `${actor.name} спилил ствол — урон x2!`;
    eng.lastAction = { kind: 'item', actorId: actor.id, targetId: null, result: 'saw', dmg: 0, text: `${actor.name}: урон x2!` };
  } else if (itemId === 'cuffs') {
    const opp = eng.alivePlayers().find(o => o.id === targetId && o.id !== actor.id)
      || eng.alivePlayers().find(o => o.id !== actor.id);
    if (opp) {
      opp.cuffed = true;
      eng.banner = `${actor.name} надел наручники на ${opp.name}!`;
      eng.lastAction = { kind: 'item', actorId: actor.id, targetId: opp.id, result: 'cuffs', dmg: 0, text: `${opp.name} пропустит ход` };
    }
  } else if (itemId === 'eject') {
    const popped = eng.chamber.pop() || 'blank';
    eng.discarded.push(popped);
    eng.peekedById = null;
    eng.peekedShell = null;
    eng.actionSeq = (eng.actionSeq || 0) + 1;
    eng.events.push({ type: 'shell_eject', shell: popped, playerId: actor.id, x: actor.x, y: actor.y });
    const lbl = popped === 'live' ? 'БОЕВОЙ' : 'ХОЛОСТОЙ';
    eng.banner = `${actor.name} сбросил патрон: ${lbl}!`;
    eng.lastAction = { kind: 'eject', actorId: actor.id, targetId: null, result: popped, dmg: 0, text: `Сброшен: ${lbl}` };
    if (eng.chamber.length === 0) refillChamber(eng);
  }
  return Boolean(BUCKSHOT_ITEMS[itemId]);
}

function resolveShotAction(eng, actor, targetId) {
  const alive = eng.alivePlayers();
  let target = alive.find(o => o.id === targetId);
  if (!target) target = alive.find(o => o.id !== actor.id) || actor;
  const isSelf = target.id === actor.id;
  const shell = eng.chamber.pop() || 'blank';
  eng.discarded.push(shell);
  eng.peekedById = null;
  eng.peekedShell = null;
  const dmg = shell === 'live' ? (eng.sawed ? 2 : 1) : 0;
  const wasSawed = eng.sawed;
  eng.sawed = false;
  let keepTurn = false;
  eng.actionSeq = (eng.actionSeq || 0) + 1;

  if (shell === 'live') {
    target.hp = Math.max(0, target.hp - dmg);
    if (isSelf) actor.stars = Math.max(0, actor.stars - 2 * dmg);
    else actor.stars += 2 + dmg;
    if (target.hp === 0) {
      target.ko = true;
      target.stars = Math.max(0, target.stars - 2);
    }
    eng.events.push({ type: 'shot_live', playerId: actor.id, targetId: target.id, x: target.x, y: target.y });
    const msg = isSelf ? `${actor.name} подстрелил СЕБЯ (-${dmg} HP)!` : `${actor.name} попал в ${target.name} (-${dmg} HP)!`;
    eng.banner = msg;
    eng.lastAction = { kind: 'shot', actorId: actor.id, targetId: target.id, result: 'live', dmg, sawed: wasSawed, isSelf, text: msg };
  } else {
    if (isSelf) { actor.stars += 2; keepTurn = true; }
    eng.events.push({ type: 'shot_blank', playerId: actor.id, targetId: target.id, x: target.x, y: target.y });
    const msg = isSelf ? 'ЩЁЛК! Холостой в себя: +2 зв. и ещё ход!' : `ЩЁЛК! Холостой в ${target.name} — ход переходит!`;
    eng.banner = msg;
    eng.lastAction = { kind: 'shot', actorId: actor.id, targetId: target.id, result: 'blank', dmg: 0, sawed: wasSawed, isSelf, text: msg };
  }

  eng.phase = 'RESOLVE';
  eng.phaseTimer = BUCKSHOT_CFG.RESOLVE_SEC;
  eng.pendingKeepTurn = keepTurn;
}

function runBotTurn(eng, actor) {
  const liveLeft = eng.chamber.filter(s => s === 'live').length;
  const blankLeft = eng.chamber.length - liveLeft;
  const aliveOpps = eng.alivePlayers().filter(o => o.id !== actor.id);
  const leaderOpp = [...aliveOpps].sort((a, b) => b.stars - a.stars)[0] || actor;

  if (actor.hp < actor.maxHp && actor.items.includes('tea')) {
    applyItemAction(eng, actor, actor.items.indexOf('tea'), actor.id);
    return false;
  }
  if (!eng.peekedById && liveLeft > 0 && blankLeft > 0 && actor.items.includes('magnifier')) {
    applyItemAction(eng, actor, actor.items.indexOf('magnifier'), actor.id);
    return false;
  }
  if (actor.items.includes('cuffs') && leaderOpp && !leaderOpp.cuffed && Math.random() < 0.65) {
    applyItemAction(eng, actor, actor.items.indexOf('cuffs'), leaderOpp.id);
    return false;
  }
  const known = eng.peekedById === actor.id ? eng.peekedShell : null;
  if (known === 'live' && !eng.sawed && actor.items.includes('saw')) {
    applyItemAction(eng, actor, actor.items.indexOf('saw'), leaderOpp.id);
    return false;
  }
  if (known === 'blank') { resolveShotAction(eng, actor, actor.id); return true; }
  if (known === 'live') { resolveShotAction(eng, actor, leaderOpp.id); return true; }
  const shootSelf = blankLeft > liveLeft || (blankLeft === liveLeft && Math.random() < 0.42);
  resolveShotAction(eng, actor, shootSelf ? actor.id : leaderOpp.id);
  return true;
}

module.exports = { refillChamber, applyItemAction, resolveShotAction, runBotTurn };
