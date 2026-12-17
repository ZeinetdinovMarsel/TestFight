'use strict';

const Shared = require('../shared/constants');
const { pickFinalChampionAndLoser } = Shared;
const { ScamLineEngine } = require('./scamEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startScamMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new ScamLineEngine({ roundsTotal: room.roundsTotal });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.scam_line = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'scam_line',
    round: 1, roundsTotal: eng.roundsTotal, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => eng.getSnapshot(null),
    getSnapshotFor: vid => eng.getSnapshot(vid),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'scam_line', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, score: r.score,
            scams: r.scamsDone, trusts: r.trustsKept, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('scam_line', {
  startMatch: startScamMatch,
  getEngine: room => room.modeState.scam_line || null,
  setInput: (room, id, msg) => room.modeState.scam_line && room.modeState.scam_line.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.scam_line) room.modeState.scam_line.markDisconnected(id); },
  getSnapshot: room => (room.modeState.scam_line ? room.modeState.scam_line.getSnapshot(null) : null),
  getSnapshotFor: (room, id) => (room.modeState.scam_line ? room.modeState.scam_line.getSnapshot(id) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startScamMatch };
