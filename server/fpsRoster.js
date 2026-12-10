'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, splitFpsTeams } = Shared;
const { initBotState } = require('./fpsBotAi');

function initMatchPlayers(engine, participants) {
  engine.teamInfo = engine.isDm ? null : splitFpsTeams(participants);
  engine.players = (participants || []).map((p, idx) => {
    const team = engine.isDm ? p.id : engine.teamInfo.teamsById[p.id];
    const armorBonus = engine.isDm ? 25 : (team === engine.teamInfo.underdogTeam ? FPS_CONST.UNDERDOG_ARMOR : 0);
    const obj = {
      id: p.id, idx, name: p.name, color: p.color, isBot: Boolean(p.isBot), team, armorBonus,
      x: 0, y: 0, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true,
      alive: true, hp: FPS_CONST.BASE_HP, armor: armorBonus, wIdx: 0, prevGunIdx: 0,
      mags: FPS_WEAPONS.map(w => w.mag), nades: [1, 1, 1], fireCd: 0, nadeCd: 0, reloadLeft: 0, drawCd: 0, scoped: false,
      hasC4: false, isPlanting: false, isDefusing: false, interactProg: 0, flashLeft: 0, spawnShield: 0, respawnLeft: 0,
      kills: 0, deaths: 0, dmgDealt: 0, distMoved: 0, roundDist: 0, roundDmg: 0,
      roundPlanted: false, roundDefused: false, totalActive: false,
      plants: 0, defuses: 0, roundWins: 0, score: 0, lastAckSeq: 0, lastQueuedSeq: 0,
      rttMs: 40, cmdQueue: [], stepCredit: 2, lastInteract: false, lastInputAt: 0,
      pingToken: 0, pingSentMs: 0, dealtSeq: 0, lastDealtHs: false, lastDealtDmg: 0,
      hurtSeq: 0, lastHitYaw: 0, disconnected: false
    };
    if (obj.isBot) initBotState(obj, idx, engine.map);
    engine.playersById.set(obj.id, obj);
    return obj;
  });
}

function pickDmSpawn(engine, forPlayer) {
  const pool = engine.map.dmSpawns.length ? engine.map.dmSpawns : engine.map.tSpawns;
  let best = pool[Math.floor(Math.random() * pool.length)];
  let bestD = -1;
  for (const sp of pool) {
    let minD = 9999;
    for (const o of engine.players) {
      if (!o.alive || o.id === forPlayer.id) continue;
      minD = Math.min(minD, Math.hypot(o.x - sp.x, o.y - sp.y));
    }
    if (minD > bestD) { bestD = minD; best = sp; }
  }
  return best;
}

function respawnPlayer(engine, p) {
  const sp = pickDmSpawn(engine, p);
  p.x = sp.x; p.y = sp.y; p.z = 0; p.vz = 0; p.yaw = sp.yaw || 0; p.pitch = 0;
  p.crouch = false; p.onGround = true; p.alive = !p.disconnected;
  p.hp = FPS_CONST.BASE_HP; p.armor = p.armorBonus;
  p.mags = FPS_WEAPONS.map(w => w.mag); p.nades = [1, 1, 1];
  p.fireCd = 0; p.nadeCd = 0; p.reloadLeft = 0; p.drawCd = 0; p.scoped = false;
  p.flashLeft = 0; p.respawnLeft = 0; p.spawnShield = engine.isDm ? FPS_CONST.DM_SPAWN_SHIELD_SEC : 0;
  p.cmdQueue = []; p.stepCredit = 2; p.lastInteract = false;
  if (p.isBot) initBotState(p, p.idx, engine.map);
}

function setupRoundSpawns(engine) {
  let ctIdx = 0, tIdx = 0;
  const tList = engine.isDm ? [] : engine.players.filter(p => p.team === 'T' && !p.disconnected);
  const carrier = tList.find(p => !p.isBot) || tList[0] || null;
  if (engine.isDm) for (const p of engine.players) p.alive = false;

  for (const p of engine.players) {
    let sp;
    if (engine.isDm) sp = pickDmSpawn(engine, p);
    else {
      const spawns = p.team === 'CT' ? engine.map.ctSpawns : engine.map.tSpawns;
      const slot = p.team === 'CT' ? ctIdx++ : tIdx++;
      const base = spawns[slot % spawns.length];
      sp = {
        x: base.x + (slot >= spawns.length ? ((slot % 3) - 1) * 18 : 0),
        y: base.y + (slot >= spawns.length ? 14 : 0),
        yaw: base.yaw
      };
    }
    p.x = sp.x; p.y = sp.y; p.z = 0; p.vz = 0; p.yaw = sp.yaw || 0; p.pitch = 0; p.crouch = false; p.onGround = true;
    p.alive = !p.disconnected; p.hp = FPS_CONST.BASE_HP; p.armor = p.armorBonus;
    p.wIdx = p.isBot ? (p.idx % 3) : 0; p.prevGunIdx = p.wIdx; p.mags = FPS_WEAPONS.map(w => w.mag); p.nades = [1, 1, 1];
    p.fireCd = 0; p.nadeCd = 0; p.reloadLeft = 0; p.drawCd = 0; p.scoped = false; p.flashLeft = 0;
    p.spawnShield = engine.isDm ? FPS_CONST.DM_SPAWN_SHIELD_SEC : 0; p.respawnLeft = 0;
    p.hasC4 = Boolean(carrier && carrier.id === p.id);
    p.isPlanting = false; p.isDefusing = false; p.interactProg = 0;
    p.roundDist = 0; p.roundDmg = 0; p.roundPlanted = false; p.roundDefused = false;
    p.cmdQueue = []; p.stepCredit = 2; p.lastInteract = false; p.lastInputAt = 0;
    p.pingToken = 0;
    if (p.isBot) initBotState(p, p.idx, engine.map);
  }
  return carrier;
}

function getRankedStandings(engine) {
  return engine.players.slice().sort((a, b) =>
    (b.score - a.score) || (b.kills - a.kills) || (a.deaths - b.deaths) || (b.dmgDealt - a.dmgDealt));
}

function getFinalOutcome(engine) {
  const ranked = getRankedStandings(engine);
  const humans = ranked.filter(p => !p.isBot && !p.disconnected);
  if (engine.isDm) {
    const pool = humans.length >= 2 ? humans : ranked;
    const champion = ranked.find(p => !p.disconnected) || ranked[0];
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

module.exports = { initMatchPlayers, pickDmSpawn, respawnPlayer, setupRoundSpawns, getRankedStandings, getFinalOutcome };
