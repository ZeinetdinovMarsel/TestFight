'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { RaceEngine } = require('../server/raceEngine');

const { RACE_KARTS, RACE_TRACKS, buildTrackGeometry, nearestTrackInfo } = Shared;

function runRaceTests() {
  console.log('2g. Checking Mario-Kart 17-car pool, 10 tracks, dynamic track events, drift mini-turbo, nitro, boxes & skills...');
  assert.strictEqual(RACE_KARTS.length, 17, 'Must define all 17 balanced race vehicles');
  assert(['tesla_roadster', 'changan_uni', 'skoda_octavia'].every(id => RACE_KARTS.some(k => k.id === id)), 'Pool must include Tesla Roadster, Changan and Octavia');
  assert.strictEqual(RACE_TRACKS.length, 10, 'Must provide a 10-track race pool');
  assert.strictEqual(new Set(RACE_TRACKS.map(t => t.eventType)).size, 10, 'All 10 tracks must have distinct dynamic events');

  for (const k of RACE_KARTS) {
    const skEng = new RaceEngine({ lapsTotal: 1, duration: 60, trackIndex: 0 });
    skEng.initRace([{ id: 'u1', name: k.name, color: '#2563eb', kartId: k.id, isBot: false }, { id: 'b1', name: 'B1', color: '#ef4444', kartId: 'pencil_f1', isBot: true }]);
    skEng.racers[0].skillCd = 0;
    skEng.setInput('u1', { throttle: 1, steer: 0, useSkill: true });
    skEng.step(0.033);
    assert(skEng.racers[0].skillCd > 4, `Car ${k.id} [Q] skill must fire and enter cooldown`);
  }

  for (const t of RACE_TRACKS) {
    const geom = buildTrackGeometry(t);
    assert(geom.samples.length >= 90, `Track ${t.id} spline must be finely sampled`);
    assert(geom.itemBoxes.length >= 9, 'Track must spawn item boxes');
    assert(geom.boostPads.length >= 4, 'Track must have boost pads');
    assert(geom.jumpRamps.length >= 2, 'Track must have jump ramps');
    assert(geom.coins.length >= 16, 'Track must spawn collectable star coins');
    assert(geom.bumpers.length >= 2, 'Track must have pinball bumpers');
    assert(geom.spinners.length >= 2, 'Track must have rotating spinners');
    assert(geom.portal && geom.portal.exitSec !== undefined, 'Track must have portal shortcut');
    assert(geom.palette && geom.palette.asphalt && geom.palette.curbA, 'Track must define theme palette');

    const evEng = new RaceEngine({ lapsTotal: 2, duration: 90, trackId: t.id });
    evEng.initRace([{ id: 't1', name: 'Test1', color: '#e11d48', kartId: 'pencil_f1', isBot: true }, { id: 't2', name: 'Test2', color: '#2563eb', kartId: 'eraser_drift', isBot: true }]);
    for (let s = 0; s < 140; s++) evEng.step(0.033);
    assert.strictEqual(evEng.getSnapshot().trackEvent.type, t.eventType, `Track ${t.id} must emit live event state`);
  }

  const eng = new RaceEngine({ lapsTotal: 2, duration: 90, trackIndex: 0 });
  eng.initRace([
    { id: 'r1', name: 'Гонщик1', color: '#e11d48', kartId: 'pencil_f1', isBot: false },
    { id: 'r2', name: 'Гонщик2', color: '#2563eb', kartId: 'eraser_drift', isBot: true },
    { id: 'r3', name: 'Гонщик3', color: '#059669', kartId: 'pen_rocket', isBot: true },
    { id: 'r4', name: 'Гонщик4', color: '#d97706', kartId: 'magnet_kart', isBot: true }
  ]);
  const r1 = eng.racers[0];

  // Test acceleration, drift charge, and Mini-Turbo release boost
  for (let i = 0; i < 40; i++) {
    eng.setInput('r1', { throttle: 1, steer: 0, drift: false, nitro: false });
    eng.step(0.033);
  }
  assert(r1.speed > 180, 'Kart must accelerate cleanly on W');

  for (let i = 0; i < 24; i++) {
    eng.setInput('r1', { throttle: 1, steer: i < 12 ? 0.5 : -0.2, drift: true, nitro: false });
    eng.step(0.033);
  }
  assert(r1.driftLevel >= 1, 'Holding drift while steering must charge mini-turbo');
  eng.setInput('r1', { throttle: 1, steer: 0, drift: false, nitro: true });
  eng.step(0.033);
  assert(r1.boostTimer > 0.5 && r1.nitroActive, 'Releasing drift must grant turbo boost and Shift must engage nitro');

  // Test item box trigger and kart [Q] skill
  r1.item = 'rocket';
  r1.skillCd = 0;
  eng.setInput('r1', { throttle: 1, steer: 0, useItem: true, useSkill: true });
  eng.step(0.033);
  assert(eng.projectiles.some(p => p.ownerId === 'r1' && p.kind === 'rocket') || eng.racers.some(x => x.id !== 'r1' && x.spinTimer > 0), 'Rocket item must launch homing missile');
  assert(r1.skillCd > 5, 'Kart [Q] skill must trigger cooldown');

  // Step full bot AI briefly to verify boundary safety & snapshot
  for (let i = 0; i < 60; i++) eng.step(0.033);
  for (const r of eng.racers) {
    const info = nearestTrackInfo(eng.track.samples, r.x, r.y);
    assert(info.dist <= eng.track.roadHalfWidth + 36, 'Racers must remain bounded on the track');
  }
  const snap = eng.getSnapshot();
  assert.strictEqual(snap.mode, 'race');
  assert.strictEqual(snap.racers.length, 4);
}

module.exports = { runRaceTests };
