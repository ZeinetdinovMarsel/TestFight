'use strict';

const Shared = require('../shared/constants');
const { FALL_COURSES, PLAYER_COLORS, WEAPONS, ORDER_SUGGESTIONS } = Shared;
const { FallGuysEngine } = require('./fallguysEngine');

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
  const ranked = room.fallEngine.getRankedContenders();
  const total = ranked.length;
  const pickSuggestion = () => ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];

  if (total <= 2) {
    const champion = ranked[0];
    const loserRunner = ranked[1] || ranked[0];
    const loser = {
      id: loserRunner.id, name: loserRunner.name, color: loserRunner.color, weaponId: loserRunner.weaponId
    };
    room.fallBracket.push({
      round: room.currentRound, title: 'Финал', courseName: room.fallEngine.course.name,
      saved: champion ? [champion.name] : [], danger: loserRunner ? [loserRunner.name] : []
    });
    room.status = 'GAME_OVER';
    room.lastResult = {
      mode: 'fallguys', champion, loser, bracketHistory: room.fallBracket,
      standings: ranked.map((r, i) => ({ rank: i + 1, name: r.name, color: r.color, weaponId: r.weaponId, finished: r.finished, finishTime: r.finishTime, pct: Math.min(100, Math.round((r.x / room.fallEngine.course.finishX) * 100)), isLoser: r.id === loser.id })),
      orderSuggestion: pickSuggestion()
    };
    broadcast({ type: 'game_over', result: room.lastResult });
    return;
  }

  const saveCount = computeQualifyLimit(total);
  const saved = ranked.slice(0, saveCount);
  const danger = ranked.slice(saveCount);
  room.fallActiveIds = danger.map(r => r.id);
  room.fallBracket.push({
    round: room.currentRound, title: `Раунд ${room.currentRound}`, courseName: room.fallEngine.course.name,
    saved: saved.map(r => r.name), danger: danger.map(r => r.name)
  });

  room.status = 'INTERMISSION';
  room.intermissionSec = 4;
  const payload = {
    mode: 'fallguys',
    round: room.currentRound,
    roundsTotal: room.fallTotalRounds,
    courseName: room.fallEngine.course.name,
    saved: saved.map(r => ({ name: r.name, color: r.color, time: r.finishTime })),
    danger: danger.map(r => ({ name: r.name, color: r.color })),
    nextRound: room.currentRound + 1,
    left: room.intermissionSec
  };
  room.lastIntermission = payload;
  broadcast({ type: 'round_intermission', ...payload });

  room.intermissionTimer = setInterval(() => {
    room.intermissionSec--;
    if (room.intermissionSec <= 0) {
      clearInterval(room.intermissionTimer);
      room.intermissionTimer = null;
      startFallRound(room.currentRound + 1);
    } else {
      broadcast({ type: 'intermission_tick', left: room.intermissionSec });
    }
  }, 1000);
}

function startFallMatch({ room, broadcast, clearTimers, resetToLobby, botNames }, activeHumans, effectiveBots) {
  const participants = activeHumans.map(p => ({
    id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || WEAPONS[0].id, isBot: false
  }));
  for (let b = 0; b < effectiveBots; b++) {
    const usedWeapons = participants.map(x => x.weaponId);
    const w = WEAPONS.find(x => !usedWeapons.includes(x.id)) || WEAPONS[b % WEAPONS.length];
    const usedColors = new Set(participants.map(x => x.color));
    const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    participants.push({
      id: `bot_${b + 1}`, name: botNames[b % botNames.length], color, weaponId: w.id, isBot: true
    });
  }

  room.participants = participants;
  room.fallActiveIds = participants.map(p => p.id);
  room.fallTotalRounds = computeFallTotalRounds(participants.length);
  room.fallCourseOrder = Array.from({ length: Math.max(8, room.fallTotalRounds + 3) }, (_, i) => `procedural_${i + 1}`);
  room.fallBracket = [];
  room.lastResult = null;
  room.lastIntermission = null;

  function beginFallLoop() {
    if (!room.fallEngine) return;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    const coursePayload = buildClientCoursePayload(room.fallEngine.course);
    room.fallCoursePayload = coursePayload;
    broadcast({
      type: 'match_started', mode: 'fallguys',
      round: room.currentRound, roundsTotal: room.fallTotalRounds,
      course: coursePayload, map: { w: 1120, h: 660 }, snapshot: room.fallEngine.getSnapshot()
    });

    room.tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
      room.lastTickAt = now;
      room.fallEngine.step(dt);
      broadcast({ type: 'tick', mode: 'fallguys', snapshot: room.fallEngine.getSnapshot() });

      if (room.fallEngine.phase === 'FINISHED') {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
        handleFallCompletion({ room, broadcast, startFallRound });
      }
    }, 33);
  }

  function startFallRound(roundNum) {
    clearTimers();
    room.currentRound = roundNum;
    const active = room.participants.filter(p => room.fallActiveIds.includes(p.id) && (p.isBot || room.players.has(p.id)));
    if (active.length < 2) { resetToLobby('Недостаточно бегунов для продолжения'); return; }

    const courseId = room.fallCourseOrder[(roundNum - 1) % room.fallCourseOrder.length];
    const qLimit = computeQualifyLimit(active.length);
    room.fallEngine = new FallGuysEngine({
      round: roundNum, roundsTotal: room.fallTotalRounds,
      duration: Math.max(55, room.duration), qualifyLimit: qLimit, courseId
    });
    room.fallEngine.initRound(active);
    const coursePayload = buildClientCoursePayload(room.fallEngine.course);
    room.fallCoursePayload = coursePayload;
    room.status = 'COUNTDOWN';
    room.countdownSec = 3;

    broadcast({
      type: 'match_countdown', mode: 'fallguys', left: room.countdownSec, duration: room.duration,
      round: room.currentRound, roundsTotal: room.fallTotalRounds,
      course: coursePayload, map: { w: 1120, h: 660 },
      participants: active.map(p => ({ id: p.id, name: p.name, color: p.color })),
      spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator || !room.fallActiveIds.includes(p.id)).map(p => p.id)
    });

    room.countdownTimer = setInterval(() => {
      room.countdownSec--;
      if (room.countdownSec <= 0) {
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
        beginFallLoop();
      } else {
        broadcast({ type: 'countdown_tick', left: room.countdownSec, round: room.currentRound, roundsTotal: room.fallTotalRounds });
      }
    }, 1000);
  }

  startFallRound(1);
}

module.exports = { computeQualifyLimit, computeFallTotalRounds, buildClientCoursePayload, handleFallCompletion, startFallMatch };
