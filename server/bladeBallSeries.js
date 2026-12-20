'use strict';

const Shared = require('../shared/constants');
const { BLADE_CFG, pickFinalChampionAndLoser } = Shared;
const { BladeBallEngine } = require('./bladeBallEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startBladeBallMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new BladeBallEngine({ duration: room.duration });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.blade_ball = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'blade_ball',
    round: 1, roundsTotal: 1, map: { w: BLADE_CFG.CANVAS_W, h: BLADE_CFG.CANVAS_H }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'blade_ball', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, parries: r.parries, kills: r.kills,
            score: r.score, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('blade_ball', {
  startMatch: startBladeBallMatch,
  getEngine: room => room.modeState.blade_ball || null,
  setInput: (room, id, msg) => room.modeState.blade_ball && room.modeState.blade_ball.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.blade_ball) room.modeState.blade_ball.markDisconnected(id); },
  getSnapshot: room => (room.modeState.blade_ball ? room.modeState.blade_ball.getSnapshot() : null),
  getMapDims: () => ({ w: BLADE_CFG.CANVAS_W, h: BLADE_CFG.CANVAS_H })
});

module.exports = { startBladeBallMatch };
