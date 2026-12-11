'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, FB_CONST, pickFinalChampionAndLoser } = Shared;
const { FootballEngine } = require('./footballEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startFootballMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const duration = Math.max(35, Math.min(120, Number(room.duration) || FB_CONST.DURATION_SEC));
  const eng = new FootballEngine({ duration });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.football = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'football',
    round: 1, roundsTotal: 1, map: { w: FB_CONST.W, h: FB_CONST.H }, participants,
    getSnapshot: () => eng.getSnapshot(),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.players, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'football', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, team: r.team, goals: r.goals, score: r.score, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('football', {
  startMatch: startFootballMatch,
  getEngine: room => room.modeState.football || null,
  setInput: (room, id, inp) => { if (room.modeState.football) room.modeState.football.setInput(id, inp); },
  onDisconnect: (room, id) => { if (room.modeState.football) room.modeState.football.markDisconnected(id); },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState.football ? room.modeState.football.getSnapshot() : null),
  getMapDims: () => ({ w: FB_CONST.W, h: FB_CONST.H })
});

module.exports = { startFootballMatch };
