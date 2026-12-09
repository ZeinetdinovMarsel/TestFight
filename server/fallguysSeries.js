'use strict';

const Shared = require('../shared/constants');
const { WEAPONS } = Shared;
const { FallGuysEngine } = require('./fallguysEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop, runIntermission } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function computeQualifyLimit(n) {
  return n <= 3 ? 1 : Math.ceil(n / 2);
}

function computeFallTotalRounds(n) {
  let c = Math.max(1, n), r = 1;
  while (c > 2) { c -= computeQualifyLimit(c); r++; }
  return r;
}

function buildClientCoursePayload(course) {
  return {
    id: course.id, name: course.name, icon: course.icon, desc: course.desc, palette: course.palette || null,
    w: course.w, h: course.h, finishX: course.finishX,
    checkpoints: course.checkpoints, walls: course.walls, pits: course.pits, pads: course.pads,
    lilies: course.lilies, fans: course.fans, hoops: course.hoops,
    conveyors: course.conveyors, bumpers: course.bumpers, cannons: course.cannons,
    iceZones: course.iceZones, lowGravZones: course.lowGravZones, stickyZones: course.stickyZones,
    flippers: course.flippers, tubes: course.tubes, turntables: course.turntables,
    elevations: course.elevations, ramps: course.ramps, trampolines: course.trampolines
  };
}

function handleFallCompletion({ room, broadcast, startFallRound }) {
  const eng = room.fallEngine || room.activeEngine;
  const ranked = eng.getRankedContenders();
  const total = ranked.length;

  if (total <= 2) {
    const champion = ranked[0];
    const loserRunner = ranked[1] || ranked[0];
    const loser = { id: loserRunner.id, name: loserRunner.name, color: loserRunner.color, weaponId: loserRunner.weaponId };
    room.fallBracket.push({
      round: room.currentRound, title: 'Финал', courseName: eng.course.name,
      saved: champion ? [champion.name] : [], danger: loserRunner ? [loserRunner.name] : []
    });
    finishMatch({
      room, broadcast,
      result: {
        mode: 'fallguys', champion, loser, bracketHistory: room.fallBracket,
        standings: ranked.map((r, i) => ({
          rank: i + 1, name: r.name, color: r.color, weaponId: r.weaponId,
          finished: r.finished, finishTime: r.finishTime,
          pct: Math.min(100, Math.round((r.x / eng.course.finishX) * 100)), isLoser: r.id === loser.id
        }))
      }
    });
    return;
  }

  const saveCount = computeQualifyLimit(total);
  const saved = ranked.slice(0, saveCount);
  const danger = ranked.slice(saveCount);
  room.fallActiveIds = danger.map(r => r.id);
  room.fallBracket.push({
    round: room.currentRound, title: `Раунд ${room.currentRound}`, courseName: eng.course.name,
    saved: saved.map(r => r.name), danger: danger.map(r => r.name)
  });

  runIntermission({
    room, broadcast, sec: 4,
    payload: {
      mode: 'fallguys', round: room.currentRound, roundsTotal: room.fallTotalRounds,
      courseName: eng.course.name,
      saved: saved.map(r => ({ name: r.name, color: r.color, time: r.finishTime })),
      danger: danger.map(r => ({ name: r.name, color: r.color })),
      nextRound: room.currentRound + 1
    },
    onComplete: () => startFallRound(room.currentRound + 1)
  });
}

function startFallMatch({ room, broadcast, clearTimers, resetToLobby, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ weaponId: p.weaponId || WEAPONS[0].id }),
    pickBot: b => ({ weaponId: WEAPONS[b % WEAPONS.length].id })
  });

  room.participants = participants;
  room.fallActiveIds = participants.map(p => p.id);
  room.fallTotalRounds = computeFallTotalRounds(participants.length);
  room.fallCourseOrder = Array.from({ length: Math.max(8, room.fallTotalRounds + 3) }, (_, i) => `procedural_${i + 1}`);
  room.fallBracket = [];
  room.lastResult = null;
  room.lastIntermission = null;

  function startFallRound(roundNum) {
    room.currentRound = roundNum;
    const active = room.participants.filter(p => room.fallActiveIds.includes(p.id) && (p.isBot || room.players.has(p.id)));
    if (active.length < 2) { resetToLobby('Недостаточно бегунов для продолжения'); return; }

    const courseId = room.fallCourseOrder[(roundNum - 1) % room.fallCourseOrder.length];
    room.fallEngine = new FallGuysEngine({
      round: roundNum, roundsTotal: room.fallTotalRounds,
      duration: Math.max(55, room.duration), qualifyLimit: computeQualifyLimit(active.length), courseId
    });
    room.fallEngine.initRound(active);
    room.activeEngine = room.fallEngine;
    const coursePayload = buildClientCoursePayload(room.fallEngine.course);
    room.fallCoursePayload = coursePayload;
    const spectatorIds = Array.from(room.players.values()).filter(p => p.isSpectator || !room.fallActiveIds.includes(p.id)).map(p => p.id);

    runCountdownAndLoop({
      room, broadcast, clearTimers, mode: 'fallguys',
      round: room.currentRound, roundsTotal: room.fallTotalRounds, map: { w: 1120, h: 660 },
      participants: active, spectatorIds, extraPayload: { course: coursePayload },
      getSnapshot: () => room.fallEngine.getSnapshot(),
      onStep: dt => { room.fallEngine.step(dt); return room.fallEngine.phase !== 'FINISHED'; },
      onFinished: () => handleFallCompletion({ room, broadcast, startFallRound })
    });
  }

  startFallRound(1);
}

registerServerMode('fallguys', {
  startMatch: startFallMatch,
  getEngine: room => room.fallEngine,
  setInput: (room, id, msg) => room.fallEngine && room.fallEngine.setInput(id, msg),
  onDisconnect: (room, id) => { if (room.fallEngine) room.fallEngine.markDisconnected(id); },
  getHandshakeExtra: room => ({ course: room.fallCoursePayload || null }),
  getSnapshot: room => (room.fallEngine ? room.fallEngine.getSnapshot() : null),
  getMapDims: () => ({ w: 1120, h: 660 })
});

module.exports = { computeQualifyLimit, computeFallTotalRounds, buildClientCoursePayload, handleFallCompletion, startFallMatch };
