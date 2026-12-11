'use strict';

const Shared = require('../shared/constants');
const { WEAPONS, BOARD_CFG, pickFinalChampionAndLoser } = Shared;
const { BoardEngine } = require('./boardEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function startBoardMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalRounds = BOARD_CFG.TOTAL_ROUNDS;
  const eng = new BoardEngine({ roundsTotal: totalRounds });
  eng.initMatch(participants);
  room.activeEngine = eng;
  room.modeState.board = eng;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'board',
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
          mode: 'board', champion, loser,
          standings: ranked.map((r, i) => ({
            rank: i + 1, name: r.name, color: r.color, pos: r.pos, diceVal: r.diceVal, isBot: r.isBot, isLoser: r.id === loser.id
          }))
        }
      });
    }
  });
}

registerServerMode('board', {
  startMatch: startBoardMatch,
  getEngine: room => room.modeState.board || null,
  setInput: (room, id, msg) => room.modeState.board && room.modeState.board.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.modeState.board) room.modeState.board.markDisconnected(id); },
  getHandshakeExtra: () => ({}),
  getSnapshot: room => (room.modeState.board ? room.modeState.board.getSnapshot(null) : null),
  getSnapshotFor: (room, viewerId) => (room.modeState.board ? room.modeState.board.getSnapshot(viewerId) : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { startBoardMatch };
