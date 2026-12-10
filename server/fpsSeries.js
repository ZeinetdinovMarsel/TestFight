'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST } = Shared;
const { FpsEngine } = require('./fpsEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startFpsMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {});
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const roundsToWin = Math.max(2, Math.min(3, Number(room.roundsTotal) || 2));
  const eng = new FpsEngine({ roundsToWin });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.fps = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'fps',
    round: 1, roundsTotal: roundsToWin,
    map: { w: FPS_CONST.RENDER_W, h: FPS_CONST.RENDER_H },
    participants,
    countdownOnlyPayload: eng.getInitPayload(),
    getSnapshot: () => eng.getSnapshotFor(null),
    getSnapshotFor: vid => eng.getSnapshotFor(vid),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const { winnerTeam, champion, loser, ranked } = eng.getFinalOutcome();
      finishMatch({
        room, broadcast,
        result: {
          mode: 'fps',
          winnerTeam,
          ctWins: eng.ctWins,
          tWins: eng.tWins,
          champion: { id: champion.id, name: champion.name, color: champion.color, team: champion.team },
          loser: { id: loser.id, name: loser.name, color: loser.color, team: loser.team },
          standings: ranked.map((p, i) => ({
            rank: i + 1, id: p.id, name: p.name, color: p.color, team: p.team,
            kills: p.kills, deaths: p.deaths, dmgDealt: p.dmgDealt,
            plants: p.plants, defuses: p.defuses, score: p.score,
            armorBonus: p.armorBonus, isBot: p.isBot, isLoser: p.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('fps', {
  startMatch: startFpsMatch,
  getEngine: room => room.modeState.fps || null,
  setInput: (room, id, msg) => room.modeState.fps && room.modeState.fps.setInput(id, msg),
  onPong: (room, id, msg) => room.modeState.fps && room.modeState.fps.onPong(id, msg),
  onDisconnect: (room, id) => room.modeState.fps && room.modeState.fps.markDisconnected(id),
  getHandshakeExtra: room => (room.modeState.fps ? room.modeState.fps.getInitPayload() : {}),
  getSnapshot: room => (room.modeState.fps ? room.modeState.fps.getSnapshotFor(null) : null),
  getSnapshotFor: (room, id) => (room.modeState.fps ? room.modeState.fps.getSnapshotFor(id) : null),
  getHandshakeSnapshot: (room, id) => (room.modeState.fps ? room.modeState.fps.getHandshakeSnapshotFor(id) : null),
  getMapDims: () => ({ w: FPS_CONST.RENDER_W, h: FPS_CONST.RENDER_H })
});

module.exports = { startFpsMatch };
