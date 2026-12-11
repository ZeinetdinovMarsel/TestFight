'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, DICE_DROP_CFG, pickFinalChampionAndLoser } = Shared;
const { DiceDropEngine } = require('./diceDropEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startDiceDropMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const durationSec = Math.max(30, Math.min(90, Number(room.duration) || DICE_DROP_CFG.MATCH_SEC));
  const eng = new DiceDropEngine({ durationSec });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.dice_drop = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'dice_drop',
    round: 1, roundsTotal: 1, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.players, ranked, eng.tieLoserId);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'dice_drop', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, stars: r.stars, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('dice_drop', {
  startMatch: startDiceDropMatch,
  getEngine: room => room.modeState.dice_drop || null,
  setInput: (room, playerId, input) => {
    const eng = room.modeState && room.modeState.dice_drop;
    if (eng) eng.setInput(playerId, input);
  },
  onDisconnect: (room, playerId) => {
    const eng = room.modeState && room.modeState.dice_drop;
    if (eng) eng.markDisconnected(playerId);
  },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState && room.modeState.dice_drop ? room.modeState.dice_drop.getSnapshot() : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startDiceDropMatch };
