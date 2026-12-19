'use strict';

const Shared = require('../shared/constants');
const { AUTOBATTLE_ARENA, AUTOBATTLE_ROLES } = Shared;
const { AutobattleEngine } = require('./autobattleEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop, runIntermission } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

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

  if (total <= 1) {
    const lf = ranked[0] || room.autoEngine.fighters[0];
    const loser = lf ? {
      id: lf.socketId, name: lf.name, roleName: lf.roleName, weaponName: lf.weaponName,
      race: lf.race, raceIcon: lf.raceIcon, color: lf.color
    } : { name: 'Неизвестный', roleName: '—', weaponName: '—', color: '#888' };
    if (lf) room.autoBracket.push({ round: room.currentRound, title: 'Финал', saved: [], danger: [lf.name] });
    finishMatch({ room, broadcast, result: { mode: 'autobattle', champion: lf ? loser : null, loser, bracketHistory: room.autoBracket } });
    return;
  }

  if (total === 2) {
    const winner = ranked[0], loserFighter = ranked[1];
    const loser = {
      id: loserFighter.socketId, name: loserFighter.name,
      roleName: loserFighter.roleName, weaponName: loserFighter.weaponName,
      race: loserFighter.race, raceIcon: loserFighter.raceIcon, color: loserFighter.color
    };
    room.autoBracket.push({ round: room.currentRound, title: 'Финал', saved: [winner.name], danger: [loserFighter.name] });
    finishMatch({ room, broadcast, result: { mode: 'autobattle', loser, bracketHistory: room.autoBracket } });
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

  runIntermission({
    room, broadcast, sec: 4,
    payload: {
      mode: 'autobattle', round: room.currentRound, roundsTotal: room.autoTotalRounds,
      saved: savedFighters.map(f => ({ name: f.name, role: f.roleName, color: f.color })),
      danger: dangerFighters.map(f => ({ name: f.name, role: f.roleName, color: f.color })),
      nextRound: room.currentRound + 1
    },
    onComplete: () => startAutoRound(room.currentRound + 1)
  });
}

function startAutobattleMatch({ room, broadcast, clearTimers, resetToLobby, botNames }, activeHumans, effectiveBots) {
  const takenRoles = new Set();
  const statBuilds = [
    { str: 4, agi: 4, int: 4 }, { str: 8, agi: 2, int: 2 },
    { str: 2, agi: 8, int: 2 }, { str: 2, agi: 2, int: 8 }
  ];
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => {
      let role = AUTOBATTLE_ROLES.find(r => r.id === p.autoRoleId && !takenRoles.has(r.id));
      if (!role) role = AUTOBATTLE_ROLES.find(r => !takenRoles.has(r.id)) || AUTOBATTLE_ROLES[0];
      takenRoles.add(role.id);
      p.autoRoleId = role.id;
      return { roleId: role.id, stats: p.stats || { str: 4, agi: 4, int: 4 } };
    },
    pickBot: b => {
      const role = AUTOBATTLE_ROLES.find(r => !takenRoles.has(r.id)) || AUTOBATTLE_ROLES[b % AUTOBATTLE_ROLES.length];
      takenRoles.add(role.id);
      return { roleId: role.id, stats: statBuilds[b % statBuilds.length] };
    }
  });

  room.participants = participants;
  room.autoActiveIds = participants.map(p => p.id);
  room.autoTotalRounds = computeAutobattleTotalRounds(participants.length);
  room.autoBracket = [];
  room.lastResult = null;
  room.lastIntermission = null;
  const mapDims = { w: AUTOBATTLE_ARENA.W, h: AUTOBATTLE_ARENA.H };

  function startAutoRound(roundNum) {
    room.currentRound = roundNum;
    const activeParts = room.autoActiveIds
      .map(id => room.participants.find(p => p.id === id))
      .filter(p => p && (p.isBot || room.players.has(p.id)));
    if (activeParts.length < 2) { resetToLobby('Недостаточно игроков для продолжения автобоя'); return; }

    room.autoEngine = new AutobattleEngine({ duration: room.duration });
    room.autoEngine.initRound(activeParts);
    room.activeEngine = room.autoEngine;

    const getSnap = () => {
      const s = room.autoEngine.getSnapshot();
      s.round = room.currentRound;
      s.roundsTotal = room.autoTotalRounds;
      return s;
    };
    runCountdownAndLoop({
      room, broadcast, clearTimers, mode: 'autobattle',
      round: room.currentRound, roundsTotal: room.autoTotalRounds, map: mapDims, participants: activeParts,
      getSnapshot: getSnap,
      onStep: dt => { room.autoEngine.step(dt); return room.autoEngine.phase !== 'FINISHED'; },
      onFinished: () => handleAutobattleCompletion({ room, broadcast, startAutoRound })
    });
  }

  startAutoRound(1);
}

registerServerMode('autobattle', {
  startMatch: startAutobattleMatch,
  getEngine: room => room.autoEngine,
  setInput: () => {},
  onDisconnect: (room, id) => { if (room.autoEngine) room.autoEngine.markDisconnected(id); },
  getHandshakeExtra: room => ({ roundsTotal: room.autoTotalRounds }),
  getSnapshot: room => (room.autoEngine ? { ...room.autoEngine.getSnapshot(), round: room.currentRound, roundsTotal: room.autoTotalRounds } : null),
  getMapDims: () => ({ w: AUTOBATTLE_ARENA.W, h: AUTOBATTLE_ARENA.H })
});

module.exports = { computeAutobattleTotalRounds, handleAutobattleCompletion, startAutobattleMatch };
