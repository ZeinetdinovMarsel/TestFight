'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, BUCKSHOT_CFG, pickFinalChampionAndLoser } = Shared;
const { BuckshotEngine } = require('./buckshotEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startBuckshotMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalChambers = Math.max(2, Math.min(5, Number(room.roundsTotal) || BUCKSHOT_CFG.TOTAL_CHAMBERS));
  const eng = new BuckshotEngine({ roundsTotal: totalChambers });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.buckshot = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'buckshot',
    round: 1, roundsTotal: totalChambers, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => eng.getSnapshot(null),
    getSnapshotFor: viewerId => eng.getSnapshot(viewerId),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.players, ranked, eng.tieLoserId);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'buckshot', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, stars: r.stars, hp: r.hp, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('buckshot', {
  startMatch: startBuckshotMatch,
  getEngine: room => room.modeState.buckshot || null,
  setInput: (room, playerId, input) => {
    const eng = room.modeState && room.modeState.buckshot;
    if (eng) eng.setInput(playerId, input);
  },
  onDisconnect: (room, playerId) => {
    const eng = room.modeState && room.modeState.buckshot;
    if (eng) eng.markDisconnected(playerId);
  },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState && room.modeState.buckshot ? room.modeState.buckshot.getSnapshot(null) : null),
  getSnapshotFor: (room, viewerId) => (room.modeState && room.modeState.buckshot ? room.modeState.buckshot.getSnapshot(viewerId) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startBuckshotMatch };
