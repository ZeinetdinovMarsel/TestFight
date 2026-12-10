'use strict';

const Shared = require('../shared/constants');
const { KOTH_CONST } = Shared;
const { KothEngine } = require('./kothEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startKothMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames);
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const dur = Math.max(30, Number(room.duration) || KOTH_CONST.DURATION_SEC);
  const eng = new KothEngine({ duration: dur });
  eng.initMatch(participants);
  room.modeState.koth = eng;
  room.activeEngine = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'koth',
    round: 1, roundsTotal: 1, map: { w: 960, h: 540 }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser } = eng.getFinalOutcome();
      finishMatch({
        room, broadcast,
        result: {
          mode: 'koth', champion, loser,
          standings: ranked.map((p, i) => ({
            rank: i + 1, id: p.id, name: p.name, color: p.color,
            score: Math.round(p.score), kos: p.kos, falls: p.falls,
            isBot: p.isBot, isLoser: p.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('koth', {
  startMatch: startKothMatch,
  getEngine: room => room.modeState.koth || null,
  setInput: (room, id, msg) => room.modeState.koth && room.modeState.koth.setInput(id, msg),
  onDisconnect: (room, id) => room.modeState.koth && room.modeState.koth.markDisconnected(id),
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState.koth ? room.modeState.koth.getSnapshot() : null),
  getMapDims: () => ({ w: 960, h: 540 })
});

module.exports = { startKothMatch };
