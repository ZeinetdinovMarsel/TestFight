'use strict';

const Shared = require('../shared/constants');
const { PAPER_CFG, pickFinalChampionAndLoser } = Shared;
const { PaperIoEngine } = require('./paperIoEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startPaperIoMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new PaperIoEngine({ duration: room.duration });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.paper_io = eng;

  const TOTAL = PAPER_CFG.COLS * PAPER_CFG.ROWS;
  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'paper_io',
    round: 1, roundsTotal: 1, map: { w: PAPER_CFG.CANVAS_W, h: PAPER_CFG.CANVAS_H }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'paper_io', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color,
            pct: Number(((r.area / TOTAL) * 100).toFixed(1)),
            kills: r.kills, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('paper_io', {
  startMatch: startPaperIoMatch,
  getEngine: room => room.modeState.paper_io || null,
  setInput: (room, id, msg) => room.modeState.paper_io && room.modeState.paper_io.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.paper_io) room.modeState.paper_io.markDisconnected(id); },
  getSnapshot: room => (room.modeState.paper_io ? room.modeState.paper_io.getSnapshot() : null),
  getMapDims: () => ({ w: PAPER_CFG.CANVAS_W, h: PAPER_CFG.CANVAS_H })
});

module.exports = { startPaperIoMatch };
