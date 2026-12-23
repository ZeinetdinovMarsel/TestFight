'use strict';

const Shared = require('../shared/constants');
const { pickFinalChampionAndLoser } = Shared;
const { LiarsBarEngine } = require('./liarsEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startLiarsMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new LiarsBarEngine({ variant: room.liarsClassic ? 'classic' : 'first_death' });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.liars_bar = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'liars_bar',
    round: 1, roundsTotal: 1, map: { w: 1120, h: 660 }, participants,
    getSnapshot: () => eng.getSnapshot(null),
    getSnapshotFor: vid => eng.getSnapshot(vid),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const firstDead = eng.players.find(p => p.deathOrder === 1) || null;
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.players, ranked, firstDead ? firstDead.id : null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'liars_bar', variant: eng.variant, champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, hp: r.hp, maxHp: r.maxHp,
            caught: r.caughtCount, goodCalls: r.goodCalls, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('liars_bar', {
  startMatch: startLiarsMatch,
  getEngine: room => room.modeState.liars_bar || null,
  setInput: (room, id, msg) => room.modeState.liars_bar && room.modeState.liars_bar.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.liars_bar) room.modeState.liars_bar.markDisconnected(id); },
  getSnapshot: room => (room.modeState.liars_bar ? room.modeState.liars_bar.getSnapshot(null) : null),
  getSnapshotFor: (room, id) => (room.modeState.liars_bar ? room.modeState.liars_bar.getSnapshot(id) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startLiarsMatch };
