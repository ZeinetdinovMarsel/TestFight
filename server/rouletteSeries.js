'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, ROULETTE_CFG, pickFinalChampionAndLoser } = Shared;
const { RouletteEngine } = require('./rouletteEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startRouletteMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalRounds = Math.max(5, Math.min(10, Number(room.roundsTotal) || ROULETTE_CFG.TOTAL_ROUNDS));
  room.rouletteEngine = new RouletteEngine({ roundsTotal: totalRounds });
  room.rouletteEngine.initMatch(participants);
  room.activeEngine = room.rouletteEngine;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'roulette',
    round: 1, roundsTotal: totalRounds, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => room.rouletteEngine.getSnapshot(),
    onStep: dt => { room.rouletteEngine.step(dt); return room.rouletteEngine.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = room.rouletteEngine.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(room.rouletteEngine.players, ranked, room.rouletteEngine.tieLoserId);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'roulette', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, weaponId: r.weaponId,
            stars: r.stars, diceVal: r.diceVal, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('roulette', {
  startMatch: startRouletteMatch,
  getEngine: room => room.rouletteEngine,
  setInput: (room, id, msg) => room.rouletteEngine && room.rouletteEngine.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.rouletteEngine) room.rouletteEngine.markDisconnected(id); },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.rouletteEngine ? room.rouletteEngine.getSnapshot() : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startRouletteMatch };
