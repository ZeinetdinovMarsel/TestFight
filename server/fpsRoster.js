'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, FPS_GG_LADDER, splitFpsTeams } = Shared;
const { initBotState } = require('./fpsBotAi');
const { applyInfectLoadout } = require('./fpsInfect');

function applyModeLoadout(engine, p, survivedCs) {
  if (engine.isInfect) return applyInfectLoadout(p);
  if (engine.modeId === 'fps' && survivedCs && p.alive && !p.disconnected) {
    p.hp = FPS_CONST.BASE_HP;
    p.armor = Math.max(p.armor || 0, p.armorBonus || 0);
    if (p.slots.primary !== null) p.mags[p.slots.primary] = FPS_WEAPONS[p.slots.primary].mag;
    if (p.slots.secondary !== null) p.mags[p.slots.secondary] = FPS_WEAPONS[p.slots.secondary].mag;
    p.wIdx = p.slots.primary !== null ? p.slots.primary : (p.slots.secondary !== null ? p.slots.secondary : 0);
    return;
  }
  p.hp = FPS_CONST.BASE_HP;
  p.mags = FPS_WEAPONS.map(w => w.mag);
  if (engine.modeId === 'fps') {
    p.slots = { primary: null, secondary: 1, melee: 0 };
    p.wIdx = 1; p.armor = p.armorBonus || 0; p.nades = [0, 0, 0];
  } else if (engine.isDm) {
    const pickP = p.isBot ? [3, 4, 5, 6, 7][p.idx % 5] : (Number.isInteger(p.dmPrimary) ? p.dmPrimary : 5);
    const pickS = !p.isBot && Number.isInteger(p.dmSecondary) ? p.dmSecondary : 1;
    p.slots = { primary: pickP, secondary: pickS, melee: 0 };
    p.wIdx = p.slots.primary; p.nades = [1, 1, 1]; p.armor = 25;
  } else if (engine.isGg) {
    const wIdx = FPS_GG_LADDER[Math.min(FPS_GG_LADDER.length - 1, p.ggLevel || 0)];
    const sp = FPS_WEAPONS[wIdx] || FPS_WEAPONS[0];
    p.slots = { primary: sp.slot === 'primary' ? wIdx : null, secondary: sp.slot === 'secondary' ? wIdx : null, melee: 0 };
    p.wIdx = wIdx; p.nades = [0, 0, 0]; p.armor = 25;
  } else {
    p.slots = { primary: null, secondary: null, melee: 0 };
    p.wIdx = 0; p.nades = [0, 0, 0]; p.armor = 0;
  }
  p.prevGunIdx = p.wIdx < 8 ? p.wIdx : 0;
}

function initMatchPlayers(engine, participants) {
  engine.teamInfo = engine.isFfa ? null : splitFpsTeams(participants);
  engine.players = (participants || []).map((p, idx) => {
    const team = engine.isFfa ? (engine.isInfect ? 'CT' : p.id) : engine.teamInfo.teamsById[p.id];
    const armorBonus = engine.isFfa ? (engine.isLoot ? 0 : 25) : (team === engine.teamInfo.underdogTeam ? FPS_CONST.UNDERDOG_ARMOR : 0);
    const obj = {
      id: p.id, idx, name: p.name, color: p.color, isBot: Boolean(p.isBot), team, armorBonus, fpsSkinId: p.fpsSkinId || 'asiimov',
      x: 0, y: 0, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true, spawnX: 0, spawnY: 0,
      alive: true, hp: FPS_CONST.BASE_HP, armor: armorBonus, wIdx: 0, prevGunIdx: 0,
      slots: { primary: null, secondary: 1, melee: 0 }, mags: FPS_WEAPONS.map(w => w.mag), nades: [0, 0, 0],
      dmPrimary: 5, dmSecondary: 1, lastClientWIdx: 0,
      money: FPS_CONST.START_MONEY, ggLevel: 0, fireCd: 0, nadeCd: 0, reloadLeft: 0, drawCd: 0, scoped: false,
      hasC4: false, isPlanting: false, isDefusing: false, interactProg: 0, flashLeft: 0, spawnShield: 0, respawnLeft: 0,
      kills: 0, deaths: 0, dmgDealt: 0, distMoved: 0, roundDist: 0, roundDmg: 0,
      roundPlanted: false, roundDefused: false, totalActive: false,
      plants: 0, defuses: 0, roundWins: 0, score: 0, lastAckSeq: 0, lastQueuedSeq: 0,
      rttMs: 40, cmdQueue: [], stepCredit: 2, lastInteract: false, prevInteractCmd: false, lastInputAt: 0,
      pingToken: 0, pingSentMs: 0, dealtSeq: 0, lastDealtHs: false, lastDealtDmg: 0,
      hurtSeq: 0, lastHitYaw: 0, disconnected: false, botBoughtRound: 0
    };
    if (obj.isBot) initBotState(obj, idx, engine.map);
    engine.playersById.set(obj.id, obj);
    return obj;
  });
}

function pickDmSpawn(engine, forPlayer, used) {
  const pool = engine.map.dmSpawns.length ? engine.map.dmSpawns : engine.map.tSpawns;
  const usedSet = used || new Set();
  const keyOf = sp => `${sp.x},${sp.y}`;
  const available = pool.filter(sp => !usedSet.has(keyOf(sp)));
  const candidates = available.length ? available : pool;
  let best = candidates[Math.floor(Math.random() * candidates.length)];
  let bestD = -1;
  for (const sp of candidates) {
    let minD = 9999;
    for (const o of engine.players) {
      if (!o || o.id === forPlayer.id) continue;
      const ox = Number.isFinite(o.x) ? o.x : 0;
      const oy = Number.isFinite(o.y) ? o.y : 0;
      if (!o.alive && ox === 0 && oy === 0) continue;
      minD = Math.min(minD, Math.hypot(ox - sp.x, oy - sp.y));
    }
    if (minD > bestD) { bestD = minD; best = sp; }
  }
  usedSet.add(keyOf(best));
  return best;
}

function respawnPlayer(engine, p) {
  const sp = pickDmSpawn(engine, p);
  p.x = sp.x; p.y = sp.y; p.spawnX = sp.x; p.spawnY = sp.y; p.z = 0; p.vz = 0; p.yaw = sp.yaw || 0; p.pitch = 0;
  p.crouch = false; p.onGround = true; p.alive = !p.disconnected;
  applyModeLoadout(engine, p, false);
  p.lastClientWIdx = p.wIdx; p.sprayStep = 0; p.lastShotMs = 0;
  p.fireCd = 0; p.nadeCd = 0; p.reloadLeft = 0; p.drawCd = 0; p.scoped = false;
  p.flashLeft = 0; p.respawnLeft = 0; p.spawnShield = engine.isFfa ? FPS_CONST.DM_SPAWN_SHIELD_SEC : 0;
  p.cmdQueue = []; p.stepCredit = 2; p.lastInteract = false; p.prevInteractCmd = false;
  if (p.isBot) initBotState(p, p.idx, engine.map);
}

function setupRoundSpawns(engine) {
  let ctIdx = 0, tIdx = 0;
  const tList = engine.isFfa ? [] : engine.players.filter(p => p.team === 'T' && !p.disconnected);
  const carrier = tList.find(p => !p.isBot) || tList[0] || null;
  if (engine.isFfa) for (const p of engine.players) p.alive = false;
  const usedDmSpawns = new Set();

  for (const p of engine.players) {
    const survivedPrev = engine.modeId === 'fps' && engine.roundNum > 1 && p.alive;
    let sp;
    if (engine.isFfa) sp = pickDmSpawn(engine, p, usedDmSpawns);
    else {
      const spawns = p.team === 'CT' ? engine.map.ctSpawns : engine.map.tSpawns;
      const slot = p.team === 'CT' ? ctIdx++ : tIdx++;
      const base = spawns[slot % spawns.length];
      sp = { x: base.x + (slot >= spawns.length ? ((slot % 3) - 1) * 18 : 0), y: base.y + (slot >= spawns.length ? 14 : 0), yaw: base.yaw };
    }
    p.x = sp.x; p.y = sp.y; p.spawnX = sp.x; p.spawnY = sp.y; p.z = 0; p.vz = 0; p.yaw = sp.yaw || 0; p.pitch = 0;
    p.crouch = false; p.onGround = true; p.alive = !p.disconnected;
    applyModeLoadout(engine, p, survivedPrev);
    p.lastClientWIdx = p.wIdx; p.sprayStep = 0; p.lastShotMs = 0;
    p.fireCd = 0; p.nadeCd = 0; p.reloadLeft = 0; p.drawCd = 0; p.scoped = false; p.flashLeft = 0;
    p.spawnShield = engine.isFfa ? FPS_CONST.DM_SPAWN_SHIELD_SEC : 0; p.respawnLeft = 0;
    p.hasC4 = Boolean(carrier && carrier.id === p.id);
    p.isPlanting = false; p.isDefusing = false; p.interactProg = 0;
    p.roundDist = 0; p.roundDmg = 0; p.roundPlanted = false; p.roundDefused = false;
    p.cmdQueue = []; p.stepCredit = 2; p.lastInteract = false; p.prevInteractCmd = false; p.lastInputAt = 0; p.pingToken = 0;
    if (p.isBot) initBotState(p, p.idx, engine.map);
  }
  return carrier;
}

function getRankedStandings(engine) {
  return engine.players.slice().sort((a, b) =>
    (engine.isGg ? ((b.ggLevel || 0) - (a.ggLevel || 0)) : 0) ||
    (b.score - a.score) || (b.kills - a.kills) || (a.deaths - b.deaths) || (b.dmgDealt - a.dmgDealt));
}

function getFinalOutcome(engine) {
  const ranked = getRankedStandings(engine);
  const humans = ranked.filter(p => !p.isBot && !p.disconnected);
  if (engine.isFfa) {
    const pool = humans.length >= 2 ? humans : ranked;
    const champion = (engine.ggWinner && !engine.ggWinner.disconnected ? engine.ggWinner : null) || ranked.find(p => !p.disconnected) || ranked[0];
    const loser = pool[pool.length - 1] || ranked[ranked.length - 1];
    return { winnerTeam: 'FFA', loserTeam: 'FFA', champion, loser, ranked };
  }
  const winnerTeam = engine.forfeitWinner || (engine.ctWins >= engine.tWins ? 'CT' : 'T');
  const loserTeam = winnerTeam === 'CT' ? 'T' : 'CT';
  const pool = humans.length >= 2
    ? (humans.filter(p => p.team === loserTeam).length ? humans.filter(p => p.team === loserTeam) : humans) : ranked;
  const loser = pool[pool.length - 1] || ranked[ranked.length - 1];
  const champion = ranked.find(p => p.team === winnerTeam && !p.disconnected) || ranked[0];
  return { winnerTeam, loserTeam, champion, loser, ranked };
}

module.exports = { applyModeLoadout, initMatchPlayers, pickDmSpawn, respawnPlayer, setupRoundSpawns, getRankedStandings, getFinalOutcome };
