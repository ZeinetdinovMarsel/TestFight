'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, SLOTS_CFG, pickFinalChampionAndLoser } = Shared;
const { SlotsEngine } = require('./slotsEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startSlotsMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalRounds = SLOTS_CFG.TOTAL_ROUNDS;
  const eng = new SlotsEngine({ roundsTotal: totalRounds });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.slots = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'slots',
    round: 1, roundsTotal: totalRounds, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => eng.getSnapshot(null),
    getSnapshotFor: vid => eng.getSnapshot(vid),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.players, ranked, eng.tieLoserId);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'slots', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, stars: r.stars, diceVal: r.diceVal, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('slots', {
  startMatch: startSlotsMatch,
  getEngine: room => room.modeState.slots || null,
  setInput: (room, id, msg) => room.modeState.slots && room.modeState.slots.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.slots) room.modeState.slots.markDisconnected(id); },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState.slots ? room.modeState.slots.getSnapshot(null) : null),
  getSnapshotFor: (room, id) => (room.modeState.slots ? room.modeState.slots.getSnapshot(id) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startSlotsMatch };
