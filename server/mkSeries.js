'use strict';

const Shared = require('../shared/constants');
const { MK_FIGHTERS, MK_CONST, pickFinalChampionAndLoser, sortRankedContenders } = Shared;
const { MkBracket } = require('./mkBracket');
const { MkEngine } = require('./mkEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop, runIntermission } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function summarizeArena(w) {
  const [fA, fB] = w.eng.fighters;
  return {
    idx: w.idx, tag: w.m.tag, phase: w.eng.phase,
    winnerName: w.eng.winnerId ? (fA.id === w.eng.winnerId ? fA.name : fB.name) : '',
    aName: fA.name, bName: fB.name, aHp: fA.hp, aMaxHp: fA.maxHp, bHp: fB.hp, bMaxHp: fB.maxHp,
    aWins: fA.roundWins, bWins: fB.roundWins
  };
}

function buildWaveSnapshot(st, viewerId) {
  const list = st.wave || [];
  if (!list.length) return null;
  const own = viewerId ? st.arenaByPlayer.get(viewerId) : null;
  let shown = list[0];
  if (st.watchArena.has(viewerId)) {
    shown = list[st.watchArena.get(viewerId)] || list[0];
  } else if (own) {
    if (own.eng.phase === 'FINISHED' && own.doneAt && (Date.now() - own.doneAt) > 1600) {
      shown = list.find(w => w.eng.phase !== 'FINISHED') || own;
    } else {
      shown = own;
    }
  } else {
    shown = list.find(w => w.eng.phase !== 'FINISHED') || list[0];
  }
  return {
    ...shown.eng.getSnapshot(),
    bracket: st.bracket.getSummary(shown.m),
    waveNo: st.waveNo,
    arenaIdx: shown.idx,
    totalArenas: list.length,
    myArenaFinished: Boolean(own && own.eng.phase === 'FINISHED'),
    arenas: list.map(summarizeArena)
  };
}

function launchMkWave(ctx, st, activeHumans) {
  const { room, broadcast, clearTimers } = ctx;
  const waveMatches = st.bracket.nextWave();
  if (!waveMatches.length) {
    const raw = st.bracket.getStandings();
    const ranked = sortRankedContenders(raw, s => (s.id === st.bracket.championId ? 999 : 0) + (s.status !== 'ELIM' ? 200 : s.elimOrder * 10) + s.wins, null);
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

  st.waveNo = (st.waveNo || 0) + 1;
  st.wave = waveMatches.map((m, idx) => ({ m, idx, eng: new MkEngine(m), doneAt: 0 }));
  st.engineByPlayer = new Map();
  st.arenaByPlayer = new Map();
  st.watchArena = new Map();
  const fightingIds = new Set();
  st.wave.forEach(w => {
    [w.m.pA.id, w.m.pB.id].forEach(pid => {
      fightingIds.add(pid);
      st.engineByPlayer.set(pid, w.eng);
      st.arenaByPlayer.set(pid, w);
    });
  });

  const spectatorIds = Array.from(room.players.values())
    .filter(p => p.isSpectator || !fightingIds.has(p.id))
    .map(p => p.id);

  room.activeEngine = st.wave[0].eng;
  room.currentRound = st.waveNo;
  const waveTag = waveMatches.length > 1 ? `Волна #${st.waveNo} (${waveMatches.length} арены сразу!)` : waveMatches[0].tag;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'mk_fight',
    round: st.waveNo, roundsTotal: Math.max(1, st.participants.length),
    map: { w: MK_CONST.W, h: MK_CONST.H }, participants: st.participants, spectatorIds,
    extraPayload: { mkBracket: st.bracket.getSummary(waveMatches[0]) },
    countdownOnlyPayload: { mkBracket: st.bracket.getSummary({ tag: waveTag }) },
    getSnapshot: () => buildWaveSnapshot(st, null),
    getSnapshotFor: vid => buildWaveSnapshot(st, vid),
    onStep: dt => {
      let anyRunning = false;
      const now = Date.now();
      st.wave.forEach(w => {
        w.eng.step(dt);
        if (w.eng.phase === 'FINISHED' && !w.doneAt) w.doneAt = now;
        if (w.eng.phase !== 'FINISHED') anyRunning = true;
      });
      return anyRunning;
    },
    onFinished: () => {
      const waveResults = [];
      st.wave.forEach(w => {
        st.bracket.recordResult(w.eng.winnerId, w.eng.loserId, w.m.tier, w.m.tag, w.m.seq);
        const winP = st.bracket.byId.get(w.eng.winnerId), loseP = st.bracket.byId.get(w.eng.loserId);
        waveResults.push({ tag: w.m.tag, winnerName: winP ? winP.name : '—', loserName: loseP ? loseP.name : '—' });
      });
      const nxt = st.bracket.nextWave(false);
      if (!nxt.length) {
        launchMkWave(ctx, st, activeHumans);
        return;
      }
      const nextTag = nxt.length > 1 ? `Волна #${st.waveNo + 1}: ${nxt.map(n => `${n.pA.name} vs ${n.pB.name}`).join('  |  ')}` : `${nxt[0].pA.name} vs ${nxt[0].pB.name}`;
      runIntermission({
        room, broadcast, sec: MK_CONST.INTERMISSION_SEC,
        payload: { mode: 'mk_fight', waveResults, mkWinner: waveResults[0] && { name: waveResults.map(r => r.winnerName).join(', ') }, nextMatch: nextTag, mkBracket: st.bracket.getSummary(nxt[0]) },
        onComplete: () => launchMkWave(ctx, st, activeHumans)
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
  room.modeState.mk_fight = {
    bracket, participants, waveNo: 0, wave: [],
    engineByPlayer: new Map(), arenaByPlayer: new Map(), watchArena: new Map()
  };
  launchMkWave(ctx, room.modeState.mk_fight, activeHumans);
}

registerServerMode('mk_fight', {
  startMatch: startMkMatch,
  getEngine: room => { const st = room.modeState.mk_fight; return st && st.wave[0] ? st.wave[0].eng : null; },
  setInput: (room, id, inp) => { const st = room.modeState.mk_fight; const eng = st && st.engineByPlayer.get(id); if (eng) eng.setInput(id, inp); },
  handleAction: (room, player, msg) => {
    const st = room.modeState.mk_fight;
    if (!st || !st.wave.length || msg.action !== 'watch_arena') return;
    const idx = Math.max(0, Math.min(st.wave.length - 1, Math.floor(Number(msg.idx) || 0)));
    st.watchArena.set(player.id, idx);
  },
  onDisconnect: (room, id) => { const st = room.modeState.mk_fight; const eng = st && st.engineByPlayer.get(id); if (eng) eng.markDisconnected(id); },
  getHandshakeExtra: room => (room.modeState.mk_fight ? { mkBracket: room.modeState.mk_fight.bracket.getSummary(room.modeState.mk_fight.wave[0] && room.modeState.mk_fight.wave[0].m) } : {}),
  getSnapshot: room => (room.modeState.mk_fight ? buildWaveSnapshot(room.modeState.mk_fight, null) : null),
  getSnapshotFor: (room, viewerId) => (room.modeState.mk_fight ? buildWaveSnapshot(room.modeState.mk_fight, viewerId) : null),
  getMapDims: () => ({ w: MK_CONST.W, h: MK_CONST.H })
});

module.exports = { startMkMatch };
