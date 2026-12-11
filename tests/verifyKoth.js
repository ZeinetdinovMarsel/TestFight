const assert = require('assert');
const Shared = require('../shared/constants');
const { KothEngine } = require('../server/kothEngine');
const { FpsEngine } = require('../server/fpsEngine');

function runKothAndInfectTests() {
  console.log('4c. Checking King of the Hill 3D & Ink Virus Infection 3D...');

  assert(Shared.GAME_MODES_BY_ID.koth, 'koth registered in GAME_MODES');
  assert(Shared.GAME_MODES_BY_ID.fps_infect, 'fps_infect registered in GAME_MODES');

  // 1. KothEngine physics, crown points, knockback, collapse, bots & outcome
  const eng = new KothEngine({ duration: 60 });
  eng.initMatch([
    { id: 'h1', name: 'King', color: '#2563eb', isBot: false },
    { id: 'h2', name: 'Challenger', color: '#dc2626', isBot: false },
    { id: 'b1', name: 'Bot1', color: '#16a34a', isBot: true },
    { id: 'b2', name: 'Bot2', color: '#eab308', isBot: true }
  ]);
  const p1 = eng.playersById.get('h1');
  const p2 = eng.playersById.get('h2');
  p1.x = 0; p1.y = 0; p1.z = Shared.KOTH_CONST.CROWN_Z;
  p2.x = 30; p2.y = 0; p2.z = Shared.KOTH_CONST.CROWN_Z;
  for (let s = 0; s < 30; s++) eng.step(1 / 30);
  assert(p1.score >= 8, 'Standing on Crown Summit earns crown points (~12 pts/sec)');

  p1.alive = true; p1.x = 0; p1.y = 0; p1.z = Shared.KOTH_CONST.CROWN_Z; p1.waveCd = 0;
  p2.alive = true; p2.shield = false; p2.x = 35; p2.y = 0; p2.z = Shared.KOTH_CONST.CROWN_Z; p2.vx = 0; p2.vy = 0; p2.vz = 0;
  eng.setInput('h1', { mx: 1, my: 0, yaw: 0, wave: true });
  eng.step(1 / 30);
  assert(p2.vx > 100 && p2.lastHitBy === 'h1', 'Wave [Q] must knock nearby enemies back');

  // Outer collapse + KO tracking
  eng.timeLeft = 25;
  eng.step(1 / 30);
  assert.strictEqual(eng.outerGone, true, 'Outer ring collapses below 35s');

  p2.alive = true; p2.shield = false; p2.falls = 0; p1.kos = 0;
  p2.x = 395; p2.y = 0; p2.z = -100; p2.vz = -100; p2.lastHitBy = 'h1'; p2.lastHitAt = eng.elapsed;
  eng.step(1 / 30);
  assert(!p2.alive && p2.falls === 1 && p1.kos === 1, 'Ringout fall grants KO credit');
  for (let s = 0; s < 55; s++) eng.step(1 / 30);
  assert(p2.alive && p2.parachuteT > 0, 'Fallen player respawns by parachute');

  p2.alive = false; p2.respawnLeft = 0.05;
  eng.markDisconnected('h2');
  for (let s = 0; s < 15; s++) eng.step(1 / 30);
  assert.strictEqual(p2.alive, false, 'Disconnected KOTH player must never respawn');
  while (eng.phase !== 'FINISHED') eng.step(0.1);
  const res = eng.getFinalOutcome();
  assert(res.champion && res.loser, 'Koth match finishes with valid champion & loser');

  // 2. fps_infect survival & mutant conversion
  const inf = new FpsEngine({ modeId: 'fps_infect', duration: 60, mapId: 'dust2' });
  inf.initMatch([
    { id: 'm1', name: 'Zero', color: '#7e22ce', isBot: false },
    { id: 's1', name: 'Surv1', color: '#2563eb', isBot: false },
    { id: 's2', name: 'Surv2', color: '#16a34a', isBot: false }
  ]);
  const mutants = inf.players.filter(p => p.team === 'T');
  const survs = inf.players.filter(p => p.team === 'CT');
  assert.strictEqual(mutants.length, 1, 'Exactly 1 initial patient-zero Mutant');
  assert.strictEqual(survs.length, 2, 'Remaining players start as CT Survivors');
  assert(mutants[0].wIdx === 0 && mutants[0].hp === 1000, 'Mutant must spawn melee-only with 1000 HP');
  mutants[0].hp = 700;
  const m0 = mutants[0], v0 = survs[0];
  m0.spawnShield = 0; v0.spawnShield = 0;
  m0.x = inf.map.sites.A.x; m0.y = inf.map.sites.A.y; m0.z = 0; m0.yaw = 0; m0.pitch = 0; m0.fireCd = 0; m0.drawCd = 0;
  v0.x = m0.x + 36; v0.y = m0.y; v0.z = 0; v0.hp = 20; v0.armor = 0;
  inf.setInput(m0.id, { cmds: [{ seq: 1, yaw: 0, pitch: 0, fire: true }] });
  inf.step(1 / 30);
  assert.strictEqual(v0.team, 'T', 'Killed survivor converts to Mutant team T');
  assert.strictEqual(m0.hp, 850, 'Mutant kill heal must grant +150 HP up to 1000');
  assert(inf.tickEvents.some(ev => ev[0] === 11 && ev[1] === v0.idx), 'Infection event [11] emitted');

  m0.x = inf.map.sites.A.x; m0.y = inf.map.sites.A.y;
  inf.groundItems.push({ id: 55, kindCode: 0, itemIdx: 5, ammo: 30, x: m0.x, y: m0.y, z: 4, vx: 0, vy: 0, vz: 0, ownerId: null, lockUntil: 0 });
  inf.step(1 / 30);
  assert.strictEqual(m0.wIdx, 0, 'Mutant must not pick up dropped firearms');

  const lastSurv = survs[1];
  lastSurv.spawnShield = 0; lastSurv.x = m0.x + 32; lastSurv.y = m0.y; lastSurv.z = 0; lastSurv.hp = 20; lastSurv.armor = 0;
  inf.lagComp.clear();
  m0.fireCd = 0; m0.drawCd = 0; m0.yaw = 0; m0.pitch = 0;
  inf.setInput(m0.id, { cmds: [{ seq: 2, yaw: 0, pitch: 0, fire: true }] });
  inf.step(1 / 30);
  assert.strictEqual(inf.phase, 'FINISHED', 'Infecting last survivor ends match immediately');

  console.log('KOTH 3D & Ink Virus Infection 3D passed!');
}

module.exports = { runKothAndInfectTests };
