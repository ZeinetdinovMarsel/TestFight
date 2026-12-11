'use strict';

const Shared = require('../shared/constants');
const { MK_FIGHTERS, MK_CONST, pickFinalChampionAndLoser, sortRankedContenders } = Shared;
const { MkBracket } = require('./mkBracket');
const { MkEngine } = require('./mkEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop, runIntermission } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function launchMkMatch(ctx, st, activeHumans) {
  const { room, broadcast, clearTimers } = ctx;
  const m = st.bracket.nextMatch();
  if (!m) {
    const rawStandings = st.bracket.getStandings();
    const ranked = sortRankedContenders(rawStandings, s => (s.id === st.bracket.championId ? 999 : 0) + (s.status !== 'ELIM' ? 200 : s.elimOrder * 10) + s.wins, null);
    const { champion, loser: lp } = pickFinalChampionAndLoser(ranked, ranked, null);
    const loser = { id: lp.id, name: lp.name, color: lp.color, weaponId: lp.weaponId };
    finishMatch({
      room, broadcast,
      result: {
        mode: 'mk_fight', champion, loser,
        standings: ranked.map((r, i) => ({
          rank: i + 1, name: r.name, color: r.color, wins: r.wins, losses: r.losses, isBot: r.isBot, isLoser: r.id === loser.id
        }))
      }
    });
    return;
  }

  st.currentMatch = m;
  const activeIds = new Set([m.pA.id, m.pB.id]);
  const spectatorIds = Array.from(room.players.values())
    .filter(p => p.isSpectator || !activeIds.has(p.id))
    .map(p => p.id);

  const eng = new MkEngine(m);
  st.engine = eng;
  room.activeEngine = eng;
  room.currentRound = m.seq;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'mk_fight',
    round: m.seq, roundsTotal: Math.max(1, activeHumans.length + st.participants.length - 1),
    map: { w: MK_CONST.W, h: MK_CONST.H }, participants: st.participants, spectatorIds,
    extraPayload: { mkBracket: st.bracket.getSummary(m) },
    countdownOnlyPayload: { mkBracket: st.bracket.getSummary(m) },
    getSnapshot: () => ({ ...eng.getSnapshot(), bracket: st.bracket.getSummary(m) }),
    onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
    onFinished: () => {
      st.bracket.recordResult(eng.winnerId, eng.loserId, m.tier, m.tag);
      const next = st.bracket.nextMatch(false);
      if (!next) {
        launchMkMatch(ctx, st, activeHumans);
        return;
      }
      st.currentMatch = next;
      const winP = st.bracket.byId.get(eng.winnerId), loseP = st.bracket.byId.get(eng.loserId);
      runIntermission({
        room, broadcast, sec: MK_CONST.INTERMISSION_SEC,
        payload: { mode: 'mk_fight', mkWinner: winP, mkLoser: loseP, mkTag: m.tag, mkBracket: st.bracket.getSummary(next) },
        onComplete: () => launchMkMatch(ctx, st, activeHumans)
      });
    }
  });
}

function startMkMatch(ctx, activeHumans, effectiveBots) {
  const { room, botNames } = ctx;
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ mkFighterId: p.mkFighterId || MK_FIGHTERS[0].id }),
    pickBot: b => ({ mkFighterId: MK_FIGHTERS[b % MK_FIGHTERS.length].id })
  });
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  const bracket = new MkBracket(participants);
  room.modeState.mk_fight = { bracket, participants, engine: null, currentMatch: null };
  launchMkMatch(ctx, room.modeState.mk_fight, activeHumans);
}

registerServerMode('mk_fight', {
  startMatch: startMkMatch,
  getEngine: room => (room.modeState.mk_fight ? room.modeState.mk_fight.engine : null),
  setInput: (room, id, inp) => { const st = room.modeState.mk_fight; if (st && st.engine) st.engine.setInput(id, inp); },
  onDisconnect: (room, id) => { const st = room.modeState.mk_fight; if (st && st.engine) st.engine.markDisconnected(id); },
  getHandshakeExtra: room => (room.modeState.mk_fight ? { mkBracket: room.modeState.mk_fight.bracket.getSummary(room.modeState.mk_fight.currentMatch) } : {}),
  getSnapshot: room => {
    const st = room.modeState.mk_fight;
    return st && st.engine ? { ...st.engine.getSnapshot(), bracket: st.bracket.getSummary(st.currentMatch) } : null;
  },
  getMapDims: () => ({ w: MK_CONST.W, h: MK_CONST.H })
});

module.exports = { startMkMatch };
