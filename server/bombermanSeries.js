'use strict';

const Shared = require('../shared/constants');
const { BOMBER_CFG, pickFinalChampionAndLoser } = Shared;
const { BombermanEngine } = require('./bombermanEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startBombermanMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new BombermanEngine({ duration: room.duration });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.bomberman = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'bomberman',
    round: 1, roundsTotal: 1, map: { w: BOMBER_CFG.CANVAS_W, h: BOMBER_CFG.CANVAS_H }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'bomberman', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, alive: r.alive,
            kills: r.kills, crates: r.crates, score: r.score, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('bomberman', {
  startMatch: startBombermanMatch,
  getEngine: room => room.modeState.bomberman || null,
  setInput: (room, id, msg) => room.modeState.bomberman && room.modeState.bomberman.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.bomberman) room.modeState.bomberman.markDisconnected(id); },
  getSnapshot: room => (room.modeState.bomberman ? room.modeState.bomberman.getSnapshot() : null),
  getMapDims: () => ({ w: BOMBER_CFG.CANVAS_W, h: BOMBER_CFG.CANVAS_H })
});

module.exports = { startBombermanMatch };
