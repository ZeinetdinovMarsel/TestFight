'use strict';

const Shared = require('../shared/constants');
const { GameEngine } = require('./gameEngine');
const { handleRoundCompletion } = require('./roomSeries');
const { registerServerMode } = require('./modeRegistry');
const { buildParticipants } = require('./modeRunner');

function computeArenaMapDims(playerCount) {
  return { w: playerCount <= 3 ? 1120 : 1320, h: playerCount <= 3 ? 680 : 780 };
}

function startArenaMatch({ room, broadcast, clearTimers, resetToLobby, botNames }, activeHumans, effectiveBots) {
  const builds = ['balanced', 'dmg', 'rate', 'spd', 'hp'];
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId }),
    pickBot: b => ({ weaponId: Shared.WEAPONS[b % Shared.WEAPONS.length].id, botBuild: builds[b % builds.length] })
  });

  room.participants = participants;
  room.seriesStats.clear();
  room.inSeriesOvertime = false;
  room.lastResult = null;
  room.lastIntermission = null;
  participants.forEach(p => {
    room.seriesStats.set(p.id, {
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId, isBot: p.isBot,
      score: 0, kills: 0, deaths: 0, damageDealt: 0, starsCollected: 0
    });
  });

  const mapDims = computeArenaMapDims(participants.length);

  function beginLiveSimulation() {
    if (!room.engine) return;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    const firstSnap = room.engine.getSnapshot();
    firstSnap.round = room.currentRound;
    firstSnap.roundsTotal = room.roundsTotal;
    broadcast({ type: 'match_started', round: room.currentRound, roundsTotal: room.roundsTotal, map: room.engine.map, snapshot: firstSnap });

    const tickMs = (room.timing && room.timing.tickMs) || 33;
    room.tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
      room.lastTickAt = now;
      room.engine.step(dt);
      const snap = room.engine.getSnapshot();
      snap.round = room.currentRound;
      snap.roundsTotal = room.roundsTotal;
      broadcast({ type: 'tick', snapshot: snap });

      if (room.engine.phase === 'FINISHED') {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
        handleRoundCompletion({ room, broadcast, startRoundNumber, beginLiveSimulation, resetToLobby });
      }
    }, tickMs);
  }

  function startRoundNumber(roundNum) {
    clearTimers();
    room.currentRound = roundNum;
    const isFinal = roundNum >= room.roundsTotal;
    room.engine = new GameEngine({
      duration: room.duration, roundsTotal: room.roundsTotal, roundNumber: roundNum,
      mapW: mapDims.w, mapH: mapDims.h, skipOvertime: room.roundsTotal > 1 || !isFinal
    });
    room.activeEngine = room.engine;
    const activeParts = participants.filter(p => p.isBot || room.players.has(p.id));
    if (activeParts.length < 2) {
      if (resetToLobby) resetToLobby('Недостаточно игроков для продолжения серии');
      return;
    }
    room.engine.initMatch(activeParts);
    room.status = 'COUNTDOWN';
    room.countdownSec = 3;

    broadcast({
      type: 'match_countdown', left: room.countdownSec, duration: room.duration,
      round: room.currentRound, roundsTotal: room.roundsTotal, map: room.engine.map,
      participants: activeParts.map(p => ({ id: p.id, name: p.name, color: p.color, weaponId: p.weaponId })),
      spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
    });

    const cdMs = (room.timing && room.timing.countdownMs) || 1000;
    room.countdownTimer = setInterval(() => {
      room.countdownSec--;
      if (room.countdownSec <= 0) {
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
        beginLiveSimulation();
      } else {
        broadcast({ type: 'countdown_tick', left: room.countdownSec, round: room.currentRound, roundsTotal: room.roundsTotal });
      }
    }, cdMs);
  }

  startRoundNumber(1);
}

registerServerMode('arena', {
  startMatch: startArenaMatch,
  getEngine: room => room.engine,
  setInput: (room, id, msg) => room.engine && room.engine.setInput(id, msg),
  handleAction: (room, player, msg) => {
    if (msg.type === 'upgrade' && room.engine && !player.isSpectator && room.status === 'PLAYING') {
      room.engine.applyUpgrade(player.id, msg.upgradeId);
    }
  },
  onDisconnect: (room, id) => {
    if (!room.engine) return;
    const f = room.engine.fighterById && room.engine.fighterById.get(id);
    if (f) { f.alive = false; f.hp = 0; f.respawnTimer = 99999; }
  },
  getHandshakeExtra: room => ({}),
  getSnapshot: room => (room.engine ? { ...room.engine.getSnapshot(), round: room.currentRound, roundsTotal: room.roundsTotal } : null),
  getMapDims: room => (room.engine ? room.engine.map : null)
});

module.exports = { startArenaMatch, computeArenaMapDims };
