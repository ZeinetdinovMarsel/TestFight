'use strict';

const Shared = require('../shared/constants');
const { GLASS_CFG, pickFinalChampionAndLoser } = Shared;
const { GlassBridgeEngine } = require('./glassBridgeEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startGlassBridgeMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new GlassBridgeEngine({ duration: room.duration });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.glass_bridge = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'glass_bridge',
    round: 1, roundsTotal: 1, map: { w: GLASS_CFG.CANVAS_W, h: GLASS_CFG.CANVAS_H }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'glass_bridge', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, finished: r.finished,
            bestRow: Math.max(0, r.bestRow + 1), falls: r.falls, hp: r.hp, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('glass_bridge', {
  startMatch: startGlassBridgeMatch,
  getEngine: room => room.modeState.glass_bridge || null,
  setInput: (room, id, msg) => room.modeState.glass_bridge && room.modeState.glass_bridge.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.glass_bridge) room.modeState.glass_bridge.markDisconnected(id); },
  getSnapshot: room => (room.modeState.glass_bridge ? room.modeState.glass_bridge.getSnapshot() : null),
  getMapDims: () => ({ w: GLASS_CFG.CANVAS_W, h: GLASS_CFG.CANVAS_H })
});

module.exports = { startGlassBridgeMatch };
