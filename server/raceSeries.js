'use strict';

const Shared = require('../shared/constants');
const { RACE_KARTS, PLAYER_COLORS, ORDER_SUGGESTIONS } = Shared;
const { RaceEngine } = require('./raceEngine');

function buildClientTrackPayload(track) {
  return {
    id: track.id,
    name: track.name,
    icon: track.icon,
    eventType: track.eventType,
    eventBadge: track.eventBadge,
    eventDesc: track.eventDesc,
    palette: track.palette,
    w: track.w,
    h: track.h,
    roadHalfWidth: track.roadHalfWidth,
    samples: track.samples.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), nx: Number(s.nx.toFixed(3)), ny: Number(s.ny.toFixed(3)), angle: Number(s.angle.toFixed(3)) })),
    boostPads: track.boostPads,
    jumpRamps: track.jumpRamps,
    bumpers: track.bumpers,
    portal: track.portal,
    inkPatches: track.inkPatches,
    turnSigns: track.turnSigns
  };
}

function startRaceMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  clearTimers();
  const participants = activeHumans.map(p => ({
    id: p.id, name: p.name, color: p.color, kartId: p.kartId || RACE_KARTS[0].id, isBot: false
  }));
  for (let b = 0; b < effectiveBots; b++) {
    const usedKarts = new Set(participants.map(x => x.kartId));
    const kart = RACE_KARTS.find(k => !usedKarts.has(k.id)) || RACE_KARTS[b % RACE_KARTS.length];
    const usedColors = new Set(participants.map(x => x.color));
    const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    participants.push({
      id: `bot_${b + 1}`, name: botNames[b % botNames.length], color, kartId: kart.id, isBot: true
    });
  }

  room.participants = participants;
  room.currentRound = 1;
  room.lastResult = null;
  room.lastIntermission = null;
  room.raceEngine = new RaceEngine({ lapsTotal: room.roundsTotal || 2, duration: Math.max(60, room.duration), trackId: room.raceTrackId });
  room.raceEngine.initRace(participants);

  const trackPayload = buildClientTrackPayload(room.raceEngine.track);
  room.raceTrackPayload = trackPayload;
  room.status = 'COUNTDOWN';
  room.countdownSec = 3;

  function beginRaceLoop() {
    if (!room.raceEngine) return;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    broadcast({
      type: 'match_started', mode: 'race', round: 1, roundsTotal: room.raceEngine.lapsTotal,
      track: trackPayload, map: { w: 1120, h: 680 }, snapshot: room.raceEngine.getSnapshot()
    });

    room.tickTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
      room.lastTickAt = now;
      room.raceEngine.step(dt);
      broadcast({ type: 'tick', mode: 'race', snapshot: room.raceEngine.getSnapshot() });

      if (room.raceEngine.phase === 'FINISHED') {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
        room.status = 'GAME_OVER';
        const pick = ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
        room.lastResult = {
          mode: 'race',
          trackName: room.raceEngine.track.name,
          lapsTotal: room.raceEngine.lapsTotal,
          loser: room.raceEngine.loser,
          standings: room.raceEngine.standings,
          orderSuggestion: pick
        };
        broadcast({ type: 'game_over', result: room.lastResult });
      }
    }, 33);
  }

  broadcast({
    type: 'match_countdown', mode: 'race', left: room.countdownSec, duration: room.duration,
    round: 1, roundsTotal: room.raceEngine.lapsTotal,
    track: trackPayload, map: { w: 1120, h: 680 },
    participants: participants.map(p => ({ id: p.id, name: p.name, color: p.color, kartId: p.kartId, isBot: p.isBot })),
    spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
  });

  room.countdownTimer = setInterval(() => {
    room.countdownSec--;
    if (room.countdownSec <= 0) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      beginRaceLoop();
    } else {
      broadcast({ type: 'countdown_tick', left: room.countdownSec, round: 1, roundsTotal: room.raceEngine.lapsTotal });
    }
  }, 1000);
}

module.exports = { buildClientTrackPayload, startRaceMatch };
