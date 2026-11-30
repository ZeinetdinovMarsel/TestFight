'use strict';

const Shared = require('../shared/constants');
const { AUTOBATTLE_ARENA, AUTOBATTLE_ROLES, PLAYER_COLORS, ORDER_SUGGESTIONS } = Shared;
const { AutobattleEngine } = require('./autobattleEngine');

function computeAutobattleTotalRounds(participantCount) {
  let count = participantCount;
  let r = 1;
  while (count > 2) {
    count = count === 3 ? 2 : Math.floor(count / 2);
    r++;
  }
  return r;
}

function handleAutobattleCompletion({ room, broadcast, startAutoRound }) {
  const ranked = room.autoEngine.getRankedFighters();
  const total = ranked.length;
  const pickSuggestion = () => ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];

  if (total <= 1) {
    const lf = ranked[0] || room.autoEngine.fighters[0];
    const loser = lf ? {
      id: lf.socketId, name: lf.name, roleName: lf.roleName, weaponName: lf.weaponName,
      race: lf.race, raceIcon: lf.raceIcon, color: lf.color
    } : { name: 'Неизвестный', roleName: '—', weaponName: '—', color: '#888' };
    room.status = 'GAME_OVER';
    room.lastResult = { mode: 'autobattle', loser, bracketHistory: room.autoBracket, orderSuggestion: pickSuggestion() };
    broadcast({ type: 'game_over', result: room.lastResult });
    return;
  }

  if (total === 2) {
    const winner = ranked[0];
    const loserFighter = ranked[1];
    const loser = {
      id: loserFighter.socketId, name: loserFighter.name,
      roleName: loserFighter.roleName, weaponName: loserFighter.weaponName,
      race: loserFighter.race, raceIcon: loserFighter.raceIcon, color: loserFighter.color
    };
    room.autoBracket.push({
      round: room.currentRound, title: 'Финал',
      saved: [winner.name], danger: [loserFighter.name]
    });
    room.status = 'GAME_OVER';
    room.lastResult = { mode: 'autobattle', loser, bracketHistory: room.autoBracket, orderSuggestion: pickSuggestion() };
    broadcast({ type: 'game_over', result: room.lastResult });
    return;
  }

  const safeCount = total === 3 ? 1 : Math.ceil(total / 2);
  const savedFighters = ranked.slice(0, safeCount);
  const dangerFighters = ranked.slice(safeCount);
  room.autoActiveIds = dangerFighters.map(f => f.socketId);
  room.autoBracket.push({
    round: room.currentRound, title: `Раунд ${room.currentRound}`,
    saved: savedFighters.map(f => f.name), danger: dangerFighters.map(f => f.name)
  });

  room.status = 'INTERMISSION';
  room.intermissionSec = 4;
  const payload = {
    mode: 'autobattle',
    round: room.currentRound,
    roundsTotal: room.autoTotalRounds,
    saved: savedFighters.map(f => ({ name: f.name, role: f.roleName, color: f.color })),
    danger: dangerFighters.map(f => ({ name: f.name, role: f.roleName, color: f.color })),
    nextRound: room.currentRound + 1,
    left: room.intermissionSec
  };
  room.lastIntermission = payload;
  broadcast({ type: 'round_intermission', ...payload });

  room.intermissionTimer = setInterval(() => {
    room.intermissionSec--;
    if (room.intermissionSec <= 0) {
      clearInterval(room.intermissionTimer);
      room.intermissionTimer = null;
      startAutoRound(room.currentRound + 1);
    } else {
      broadcast({ type: 'intermission_tick', left: room.intermissionSec });
    }
  }, 1000);
}

function startAutobattleMatch({ room, broadcast, clearTimers, resetToLobby, botNames }, activeHumans, effectiveBots) {
  const takenRoles = new Set();
  const participants = activeHumans.map(p => {
    let role = AUTOBATTLE_ROLES.find(r => r.id === p.autoRoleId && !takenRoles.has(r.id));
    if (!role) role = AUTOBATTLE_ROLES.find(r => !takenRoles.has(r.id)) || AUTOBATTLE_ROLES[0];
    takenRoles.add(role.id);
    p.autoRoleId = role.id;
    return {
      id: p.id, name: p.name, color: p.color, roleId: role.id,
      stats: p.stats || { str: 4, agi: 4, int: 4 }, isBot: false
    };
  });

  const statBuilds = [
    { str: 4, agi: 4, int: 4 }, { str: 8, agi: 2, int: 2 },
    { str: 2, agi: 8, int: 2 }, { str: 2, agi: 2, int: 8 }
  ];
  for (let b = 0; b < effectiveBots; b++) {
    const role = AUTOBATTLE_ROLES.find(r => !takenRoles.has(r.id)) || AUTOBATTLE_ROLES[b % AUTOBATTLE_ROLES.length];
    takenRoles.add(role.id);
    const usedColors = new Set(participants.map(x => x.color));
    const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    participants.push({
      id: `bot_${b + 1}`, name: botNames[b % botNames.length], color,
      roleId: role.id, stats: statBuilds[b % statBuilds.length], isBot: true
    });
  }

  room.participants = participants;
  room.autoActiveIds = participants.map(p => p.id);
  room.autoTotalRounds = computeAutobattleTotalRounds(participants.length);
  room.autoBracket = [];
  room.lastResult = null;
  room.lastIntermission = null;
  const mapDims = { w: AUTOBATTLE_ARENA.W, h: AUTOBATTLE_ARENA.H };

  function beginAutobattleLoop() {
    if (!room.autoEngine) return;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    const firstSnap = room.autoEngine.getSnapshot();
    firstSnap.round = room.currentRound;
    firstSnap.roundsTotal = room.autoTotalRounds;
    broadcast({
      type: 'match_started', mode: 'autobattle',
      round: room.currentRound, roundsTotal: room.autoTotalRounds,
      map: mapDims, snapshot: firstSnap
    });

    room.tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
      room.lastTickAt = now;
      room.autoEngine.step(dt);
      const snap = room.autoEngine.getSnapshot();
      snap.round = room.currentRound;
      snap.roundsTotal = room.autoTotalRounds;
      broadcast({ type: 'tick', mode: 'autobattle', snapshot: snap });

      if (room.autoEngine.phase === 'FINISHED') {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
        handleAutobattleCompletion({ room, broadcast, startAutoRound });
      }
    }, 33);
  }

  function startAutoRound(roundNum) {
    clearTimers();
    room.currentRound = roundNum;
    const activeParts = room.autoActiveIds
      .map(id => room.participants.find(p => p.id === id))
      .filter(p => p && (p.isBot || room.players.has(p.id)));
    if (activeParts.length < 2) {
      resetToLobby('Недостаточно игроков для продолжения автобоя');
      return;
    }
    room.autoEngine = new AutobattleEngine({ duration: room.duration });
    room.autoEngine.initRound(activeParts);
    room.status = 'COUNTDOWN';
    room.countdownSec = 3;

    broadcast({
      type: 'match_countdown', mode: 'autobattle',
      left: room.countdownSec, duration: room.duration,
      round: room.currentRound, roundsTotal: room.autoTotalRounds,
      map: mapDims,
      participants: activeParts.map(p => ({ id: p.id, name: p.name, color: p.color, roleId: p.roleId, isBot: p.isBot })),
      spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
    });

    room.countdownTimer = setInterval(() => {
      room.countdownSec--;
      if (room.countdownSec <= 0) {
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
        beginAutobattleLoop();
      } else {
        broadcast({ type: 'countdown_tick', left: room.countdownSec, round: room.currentRound, roundsTotal: room.autoTotalRounds });
      }
    }, 1000);
  }

  startAutoRound(1);
}

module.exports = { computeAutobattleTotalRounds, handleAutobattleCompletion, startAutobattleMatch };
