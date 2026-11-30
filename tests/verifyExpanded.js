'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { GameEngine } = require('../server/gameEngine');

function runExpandedAndOvertimeTests() {
  console.log('2d. Checking 8 newest heroes (log, gravity, orb, hive, flame, mirror, boulder, wind) + adaptive random maps & eraser mechanics...');
  const defaultMap = {
    w: Shared.ARENA.W, h: Shared.ARENA.H,
    obstacles: Shared.OBSTACLES.map(o => ({ ...o, alive: true, hp: o.kind === 'eraser' ? 60 : undefined, maxHp: o.kind === 'eraser' ? 60 : undefined })),
    jumpPads: Shared.JUMP_PADS, barrelSpots: Shared.BARREL_SPOTS,
    boostPads: [{ id: 'bp_t', x: 560, y: 200, angle: 0, r: 24 }],
    portals: [{ id: 'pa', pairId: 'pb', x: 200, y: 500, r: 22, color: '#8b5cf6' }, { id: 'pb', pairId: 'pa', x: 920, y: 500, r: 22, color: '#06b6d4' }],
    spawnPoints: Shared.SPAWN_POINTS
  };
  const crew2 = new GameEngine({ duration: 60, map: defaultMap });
  crew2.initMatch([
    { id: 'lg', name: 'Log', color: '#92400e', weaponId: 'log', isBot: false },
    { id: 'gr', name: 'Grav', color: '#7e22ce', weaponId: 'gravity', isBot: false },
    { id: 'ob', name: 'Orb', color: '#0d9488', weaponId: 'orb', isBot: false },
    { id: 'hv', name: 'Hive', color: '#d97706', weaponId: 'hive', isBot: false },
    { id: 'fl', name: 'Flame', color: '#ea580c', weaponId: 'flame', isBot: false },
    { id: 'mr', name: 'Mirror', color: '#0284c7', weaponId: 'mirror', isBot: false },
    { id: 'bl', name: 'Boulder', color: '#475569', weaponId: 'boulder', isBot: false },
    { id: 'wn', name: 'Wind', color: '#059669', weaponId: 'wind', isBot: false }
  ]);
  crew2.fighters.forEach(f => { f.spawnShieldTimer = 0; f.hp = f.maxHp; });
  const lg = crew2.fighterById.get('lg'), gr = crew2.fighterById.get('gr'), ob = crew2.fighterById.get('ob');
  const hv = crew2.fighterById.get('hv'), fl = crew2.fighterById.get('fl'), mr = crew2.fighterById.get('mr');
  const bl = crew2.fighterById.get('bl'), wn = crew2.fighterById.get('wn');

  lg.x = 400; lg.y = 300; mr.x = 560; mr.y = 300;
  crew2.zones.push({ id: 9991, ownerId: 'mr', kind: 'tack', x: 500, y: 300, r: 20, ttl: 10, color: '#0284c7' });
  const mrHpBeforeLog = mr.hp;
  crew2.setInput('lg', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.projectiles.some(p => p.ownerId === 'lg' && p.kind === 'log_roll'), 'Log [E] must launch rolling log');
  for (let k = 0; k < 14; k++) crew2.step(0.033);
  assert(!crew2.zones.some(z => z.id === 9991), 'Log [E] must crush enemy mines/tacks in its path');
  assert(mr.hp < mrHpBeforeLog, 'Log [E] must damage enemies in its path');

  gr.x = 420; gr.y = 220; hv.x = 540; hv.y = 220;
  const hvStartX = hv.x;
  crew2.setInput('gr', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 70, special: true });
  crew2.step(0.033);
  assert(crew2.zones.some(z => z.kind === 'blackhole' && z.ownerId === 'gr'), 'Gravity [E] must spawn blackhole');
  for (let k = 0; k < 12; k++) crew2.step(0.033);
  assert(hv.x < hvStartX - 10, 'Gravity blackhole must pull nearby enemy inward');

  ob.x = 340; ob.y = 500; fl.x = 500; fl.y = 500;
  const flHpBeforeOrb = fl.hp;
  crew2.setInput('ob', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(ob.activeOrbId && crew2.projectiles.some(p => p.id === ob.activeOrbId && p.kind === 'orb_roll'), 'Orb [E] 1st press must launch active orb');
  crew2.setInput('ob', { moveX: 0, moveY: 0, aimAngle: 0, special: false });
  for (let k = 0; k < 12; k++) crew2.step(0.033);
  crew2.setInput('ob', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(!ob.activeOrbId && ob.x > 420 && fl.hp < flHpBeforeOrb, 'Orb [E] 2nd press must teleport to orb and blast nearby enemy');

  hv.specialCd = 0;
  crew2.setInput('hv', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.units.filter(u => u.ownerId === 'hv' && u.kind === 'bee').length >= 2, 'Hive [E] must spawn at least 2 homing bees');

  fl.hp = fl.maxHp; fl.burnTimer = 0; fl.stunTimer = 0; fl.specialCd = 0; fl.fireCd = 0;
  fl.x = 400; fl.y = 420; lg.x = 470; lg.y = 420; lg.hp = lg.maxHp; lg.alive = true; lg.burnTimer = 0;
  crew2.setInput('fl', { moveX: 1, moveY: 0, aimAngle: 0, shoot: true, special: true });
  crew2.step(0.033);
  assert(fl.rushBoostTimer > 0 && crew2.zones.some(z => z.kind === 'fire' && z.ownerId === 'fl'), 'Flame [E] must activate rushBoost and leave fire trail');
  for (let k = 0; k < 6; k++) crew2.step(0.033);
  assert(lg.burnTimer > 0, 'Flame sparks must inflict burn DoT');

  mr.specialCd = 0;
  crew2.setInput('mr', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.units.some(u => u.ownerId === 'mr' && u.kind === 'clone'), 'Mirror [E] must spawn AI clone unit');

  bl.x = 460; bl.y = 300; wn.x = 550; wn.y = 300; wn.stunTimer = 0;
  const wnHpBeforeSlam = wn.hp;
  crew2.setInput('bl', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 90, special: true });
  crew2.step(0.033);
  assert(bl.jumpFlyTimer > 0, 'Boulder [E] must launch airborne jump');
  for (let k = 0; k < 25 && bl.jumpFlyTimer > 0; k++) crew2.step(0.033);
  crew2.step(0.033);
  assert(wn.hp < wnHpBeforeSlam && wn.stunTimer > 0, 'Boulder landing slam must damage and stun nearby enemy');

  const obst = Shared.OBSTACLES[0];
  bl.fireCd = 0; bl.x = obst.x - 95; bl.y = obst.y + obst.h / 2;
  crew2.setInput('bl', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true });
  crew2.step(0.033);
  const bProj = crew2.projectiles.find(p => p.ownerId === 'bl' && p.kind === 'boulder');
  assert(bProj && bProj.vx > 0, 'Boulder shot must initially move toward obstacle');
  for (let k = 0; k < 8; k++) crew2.step(0.033);
  assert(bProj.vx < 0, 'Boulder projectile must bounce off interior obstacles');

  wn.specialCd = 0; wn.stunTimer = 0; wn.rushBoostTimer = 0;
  crew2.setInput('wn', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(wn.rushBoostTimer > 0 && crew2.projectiles.some(p => p.ownerId === 'wn' && p.kind === 'wind_arrow'), 'Wind [E] must grant rushBoost and launch piercing wind_arrow');

  // Dynamic map sizing + destructible eraser erasing nearby mines + boostPad + portal
  const mSmall = Shared.generateArenaMap(2);
  const mLarge = Shared.generateArenaMap(12);
  assert(mSmall.w < mLarge.w && mLarge.w >= 1500, 'Arena size must scale cleanly from 2 to 12 players');

  const eraser = crew2.obstacles.find(o => o.kind === 'eraser');
  assert(eraser && eraser.alive && eraser.hp > 0, 'Map must contain destructible eraser');
  const erCx = eraser.x + eraser.w / 2, erCy = eraser.y + eraser.h / 2;
  crew2.zones.push({ id: 9992, ownerId: 'mr', kind: 'tack', x: erCx + 30, y: erCy, r: 20, t: 0, maxT: 10 });
  const dropsBefore = crew2.pickups.filter(p => p.kind === 'drop').length;
  bl.fireCd = 0; bl.x = eraser.x - 55; bl.y = erCy;
  for (let s = 0; s < 5 && eraser.alive; s++) {
    bl.fireCd = 0;
    crew2.setInput('bl', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true });
    for (let k = 0; k < 4 && eraser.alive; k++) crew2.step(0.033);
  }
  assert(!eraser.alive, 'Destructible eraser must break when shot down to 0 HP');
  assert(!crew2.zones.some(z => z.id === 9992), 'Erased eraser must clear nearby traps');
  assert(crew2.pickups.filter(p => p.kind === 'drop').length >= dropsBefore + 2, 'Erased eraser must drop 2 bonus stars');

  crew2.units = []; crew2.zones = crew2.zones.filter(z => z.kind !== 'blackhole');
  wn.alive = true; wn.hp = wn.maxHp; wn.stunTimer = 0; wn.jumpFlyTimer = 0;
  wn.rushBoostTimer = 0; wn.boostPadCd = 0; wn.x = 560; wn.y = 200;
  crew2.step(0.033);
  assert(wn.rushBoostTimer > 0, 'Stepping on boost pad must trigger rushBoost');

  wn.portalCd = 0; wn.x = 200; wn.y = 500;
  crew2.step(0.033);
  assert(wn.x > 800, 'Entering paired portal must teleport to partner portal');

  console.log('3. Checking tie-breaker Sudden Death Overtime & skipOvertime multi-round mode...');
  const skipOt = new GameEngine({ duration: 30, skipOvertime: true });
  skipOt.initMatch([
    { id: 'x', name: 'X', color: '#111', weaponId: 'rifle', isBot: false },
    { id: 'y', name: 'Y', color: '#222', weaponId: 'rifle', isBot: false }
  ]);
  skipOt.fighterById.get('x').score = 50; skipOt.fighterById.get('y').score = 50; skipOt.timeLeft = 0;
  skipOt.step(0.033);
  assert.strictEqual(skipOt.phase, 'FINISHED', 'Intermediate multi-round match with skipOvertime must finish cleanly without overtime');

  const ot = new GameEngine({ duration: 30 });
  ot.initMatch([
    { id: 'a', name: 'A', color: '#111', weaponId: 'rifle', isBot: false },
    { id: 'b', name: 'B', color: '#222', weaponId: 'rifle', isBot: false },
    { id: 'c', name: 'C', color: '#333', weaponId: 'rifle', isBot: false }
  ]);
  ot.fighterById.get('a').score = 100; ot.fighterById.get('b').score = 50; ot.fighterById.get('c').score = 50;
  ot.timeLeft = 0; ot.step(0.033);
  assert.strictEqual(ot.phase, 'OVERTIME', 'Tie for last place must trigger OVERTIME');
  assert.strictEqual(ot.fighterById.get('a').alive, false, 'Saved top player must watch during overtime');
  assert.strictEqual(ot.fighterById.get('b').alive, true, 'Tied player B must fight in overtime');
  assert.strictEqual(ot.fighterById.get('c').alive, true, 'Tied player C must fight in overtime');
  ot.fighterById.get('c').alive = false; ot.fighterById.get('c').hp = 0;
  ot.step(0.033);
  assert.strictEqual(ot.phase, 'FINISHED', 'Overtime must finish once only 1 tied player remains');
  assert.strictEqual(ot.loser.id, 'c', 'Eliminated tied player must become the sole loser');
}

module.exports = { runExpandedAndOvertimeTests };
