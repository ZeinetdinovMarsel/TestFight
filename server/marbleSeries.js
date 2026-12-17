'use strict';

const Shared = require('../shared/constants');
const { pickFinalChampionAndLoser } = Shared;
const { MarbleRaceEngine } = require('./marbleEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startMarbleMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || 'rifle' }),
    pickBot: () => ({ weaponId: 'rifle' })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const eng = new MarbleRaceEngine({ duration: room.duration, skillsEnabled: room.marbleSkills !== false });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.marble_race = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'marble_race',
    round: 1, roundsTotal: 1, map: { w: 1120, h: 660 }, participants,
    extraPayload: eng.getInitPayload(),
    getSnapshot: () => eng.getSnapshot(null),
    getSnapshotFor: vid => eng.getSnapshot(vid),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      const ranked = eng.getRankedStandings();
      const { champion, loser: lp } = pickFinalChampionAndLoser(eng.marbles, ranked, null);
      const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: 'rifle' };
      finishMatch({
        room, broadcast,
        result: {
          mode: 'marble_race',
          ruleName: eng.rule.name,
          ruleTarget: eng.profitTarget,
          champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, roll: r.roll,
            profitRank: r.profitRank, skillMult: r.skillMult,
            pct: Math.min(100, Math.round((r.y / eng.course.finishY) * 100)),
            finishTime: r.finishTime, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('marble_race', {
  startMatch: startMarbleMatch,
  getEngine: room => room.modeState.marble_race || null,
  setInput: (room, id, msg) => room.modeState.marble_race && room.modeState.marble_race.setInput(id, msg),
  handleAction: (room, player, msg) => room.modeState.marble_race && room.modeState.marble_race.setInput(player.id, msg),
  onDisconnect: (room, id) => { if (room.modeState.marble_race) room.modeState.marble_race.markDisconnected(id); },
  getHandshakeExtra: room => (room.modeState.marble_race ? room.modeState.marble_race.getInitPayload() : {}),
  getSnapshot: room => (room.modeState.marble_race ? room.modeState.marble_race.getSnapshot(null) : null),
  getSnapshotFor: (room, id) => (room.modeState.marble_race ? room.modeState.marble_race.getSnapshot(id) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startMarbleMatch };
