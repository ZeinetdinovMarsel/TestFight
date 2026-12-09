'use strict';

const Shared = require('../shared/constants');
const { RACE_KARTS } = Shared;
const { RaceEngine } = require('./raceEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function buildClientTrackPayload(track) {
  return {
    id: track.id, name: track.name, icon: track.icon,
    eventType: track.eventType, eventBadge: track.eventBadge, eventDesc: track.eventDesc, palette: track.palette,
    w: track.w, h: track.h, roadHalfWidth: track.roadHalfWidth,
    samples: track.samples.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), nx: Number(s.nx.toFixed(3)), ny: Number(s.ny.toFixed(3)), angle: Number(s.angle.toFixed(3)) })),
    boostPads: track.boostPads, jumpRamps: track.jumpRamps, bumpers: track.bumpers,
    portal: track.portal, inkPatches: track.inkPatches, turnSigns: track.turnSigns
  };
}

function startRaceMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
    pickHuman: p => ({ kartId: p.kartId || RACE_KARTS[0].id }),
    pickBot: (b, list) => {
      const used = new Set(list.map(x => x.kartId));
      const kart = RACE_KARTS.find(k => !used.has(k.id)) || RACE_KARTS[b % RACE_KARTS.length];
      return { kartId: kart.id };
    }
  });

  room.participants = participants;
  room.currentRound = 1;
  room.lastResult = null;
  room.lastIntermission = null;
  room.raceEngine = new RaceEngine({ lapsTotal: room.roundsTotal || 2, duration: Math.max(60, room.duration), trackId: room.raceTrackId });
  room.raceEngine.initRace(participants);
  room.activeEngine = room.raceEngine;

  const trackPayload = buildClientTrackPayload(room.raceEngine.track);
  room.raceTrackPayload = trackPayload;

  runCountdownAndLoop({
    room, broadcast, clearTimers, mode: 'race',
    round: 1, roundsTotal: room.raceEngine.lapsTotal, map: { w: 1120, h: 680 },
    participants, extraPayload: { track: trackPayload },
    getSnapshot: () => room.raceEngine.getSnapshot(),
    onStep: dt => { room.raceEngine.step(dt); return room.raceEngine.phase !== 'FINISHED'; },
    onFinished: () => finishMatch({
      room, broadcast,
      result: {
        mode: 'race',
        trackName: room.raceEngine.track.name,
        lapsTotal: room.raceEngine.lapsTotal,
        loser: room.raceEngine.loser,
        standings: room.raceEngine.standings
      }
    })
  });
}

registerServerMode('race', {
  startMatch: startRaceMatch,
  getEngine: room => room.raceEngine,
  setInput: (room, id, msg) => room.raceEngine && room.raceEngine.setInput(id, msg),
  onDisconnect: (room, id) => {
    if (!room.raceEngine) return;
    const rr = room.raceEngine.racers.find(x => x.id === id);
    if (rr) rr.isBot = true;
  },
  getHandshakeExtra: room => ({ track: room.raceTrackPayload || null }),
  getSnapshot: room => (room.raceEngine ? room.raceEngine.getSnapshot() : null),
  getMapDims: () => ({ w: 1120, h: 680 })
});

module.exports = { buildClientTrackPayload, startRaceMatch };
