'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, MIND_CFG, pickFinalChampionAndLoser } = Shared;
const { MindLuckEngine } = require('./mindLuckEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startMindLuckMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalRounds = Math.max(3, Math.min(9, Number(room.roundsTotal) || MIND_CFG.TOTAL_ROUNDS));
  const eng = new MindLuckEngine({ roundsTotal: totalRounds });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.mind_luck = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'mind_luck',
    round: 1, roundsTotal: totalRounds, map: { w: 1120, h: 660 }, participants,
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
          mode: 'mind_luck', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, stars: r.stars, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('mind_luck', {
  startMatch: startMindLuckMatch,
  getEngine: room => room.modeState.mind_luck || null,
  setInput: (room, id, inp) => { if (room.modeState.mind_luck) room.modeState.mind_luck.setInput(id, inp); },
  onDisconnect: (room, id) => { if (room.modeState.mind_luck) room.modeState.mind_luck.markDisconnected(id); },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState.mind_luck ? room.modeState.mind_luck.getSnapshot(null) : null),
  getSnapshotFor: (room, viewerId) => (room.modeState.mind_luck ? room.modeState.mind_luck.getSnapshot(viewerId) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startMindLuckMatch };
