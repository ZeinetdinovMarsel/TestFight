'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { GameEngine } = require('../server/gameEngine');

const { ARENA, OBSTACLES, resolveObstacleCircle, stepPlayerMovement } = Shared;

function makeFixedMap() {
  return {
    w: ARENA.W, h: ARENA.H,
    obstacles: OBSTACLES.map(o => ({ ...o, alive: true, hp: o.kind === 'eraser' ? 60 : undefined, maxHp: o.kind === 'eraser' ? 60 : undefined })),
    jumpPads: Shared.JUMP_PADS, barrelSpots: Shared.BARREL_SPOTS, boostPads: [], portals: [], spawnPoints: Shared.SPAWN_POINTS
  };
}

function runCoreTests() {
  console.log('1. Checking shared physics & obstacle geometry...');
  const mover = {
    weaponId: 'rifle', weaponSpeedMult: 1.0, upgrades: { spd: 0 }, coffeeTimer: 0, isLastPlace: false,
    dashTimer: 0, dashVx: 0, dashVy: 0, x: OBSTACLES[0].x + 10, y: OBSTACLES[0].y + 10,
    vx: 0, vy: 0, kbVx: 0, kbVy: 0
  };
  resolveObstacleCircle(mover, ARENA.PLAYER_RADIUS);
  stepPlayerMovement(mover, -1, -1, 0.033);
  assert(Number.isFinite(mover.x) && Number.isFinite(mover.y), 'Movement must produce finite coords');
  assert(mover.x >= ARENA.WALL + ARENA.PLAYER_RADIUS, 'Must stay inside left boundary');

  assert(Shared.PLAYER_COLORS.length >= 18, 'Palette must offer at least 18 distinct ink colors');
  assert.strictEqual(Shared.normalizeHexColor('#aBc'), '#aabbcc', 'Short hex must normalize');
  assert.strictEqual(Shared.normalizeHexColor(' #FF2A85 '), '#ff2a85', 'Full hex must normalize lowercase');
  assert.strictEqual(Shared.normalizeHexColor('#ffffff'), '#d7d7d7', 'Pure white must stay visible on paper');
  assert.strictEqual(Shared.normalizeHexColor('red; background:url(x)'), null, 'Unsafe color string must be rejected');

  console.log('2. Checking all 5 weapons firing, boomerang return, dash i-frames & upgrades...');
  const eng = new GameEngine({ duration: 60, map: makeFixedMap() });
  eng.initMatch([
    { id: 'u1', name: 'P1', color: '#111', weaponId: 'shotgun', isBot: false },
    { id: 'u2', name: 'P2', color: '#222', weaponId: 'boomerang', isBot: false },
    { id: 'u3', name: 'P3', color: '#333', weaponId: 'bomber', isBot: false },
    { id: 'u4', name: 'P4', color: '#444', weaponId: 'sniper', isBot: false }
  ]);
  const p1 = eng.fighterById.get('u1');
  const p2 = eng.fighterById.get('u2');
  const p4 = eng.fighterById.get('u4');
  eng.fighters.forEach(f => { f.spawnShieldTimer = 0; });

  p1.fireCd = 0;
  eng.setInput('u1', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true, dash: false });
  eng.step(0.033);
  assert.strictEqual(eng.projectiles.filter(p => p.ownerId === 'u1').length, 5, 'Shotgun must emit 5 pellets');

  p2.fireCd = 0; p2.x = 560; p2.y = 340;
  eng.setInput('u2', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, shoot: true, dash: false });
  eng.step(0.033);
  let boomProj = eng.projectiles.find(p => p.ownerId === 'u2' && p.kind === 'boomerang');
  assert(boomProj && boomProj.phase === 'out', 'Boomerang must start in outbound phase');
  eng.setInput('u2', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, shoot: false, dash: false });
  for (let i = 0; i < 16; i++) eng.step(0.033);
  boomProj = eng.projectiles.find(p => p.ownerId === 'u2' && p.kind === 'boomerang');
  assert(boomProj && boomProj.phase === 'return', 'Boomerang must flip to return phase');
  for (let i = 0; i < 30; i++) eng.step(0.033);
  assert(!eng.projectiles.some(p => p.id === boomProj.id), 'Boomerang must return cleanly to owner');

  p4.x = 400; p4.y = 340;
  eng.setInput('u4', { moveX: 0, moveY: 1, aimAngle: 0, shoot: false, dash: true });
  eng.step(0.033);
  assert(p4.dashIFrameTimer > 0, 'Dash must grant i-frame window');
  const hpBefore = p4.hp;
  eng.applyHit('u1', p4, 30, 50, 0, 'sniper');
  assert.strictEqual(p4.hp, hpBefore, 'Target mid-dash must dodge incoming hit');

  p4.dashIFrameTimer = 0;
  eng.applyHit('u1', p4, 40, 0, 0, 'rifle');
  const woundedHp = p4.hp;
  p4.upgradePoints = 1;
  const maxBefore = p4.maxHp;
  assert.strictEqual(eng.applyUpgrade('u4', 'hp'), true, 'Upgrade hp must succeed');
  assert(p4.maxHp > maxBefore && p4.hp > woundedHp, 'Upgrade hp must raise maxHp and heal');

  console.log('2b. Checking new [E] specials, [Q] reflect, barrels, jump pads & 5/5 mastery...');
  const duel = new GameEngine({ duration: 60, map: makeFixedMap() });
  duel.initMatch([
    { id: 'r1', name: 'Rifle', color: '#c33c70', weaponId: 'rifle', isBot: false },
    { id: 'sh', name: 'Shotgun', color: '#317bc0', weaponId: 'shotgun', isBot: false },
    { id: 'sn', name: 'Sniper', color: '#277c60', weaponId: 'sniper', isBot: false },
    { id: 'bm', name: 'Boom', color: '#d16c21', weaponId: 'boomerang', isBot: false },
    { id: 'bb', name: 'Bomb', color: '#7350b8', weaponId: 'bomber', isBot: false }
  ]);
  duel.fighters.forEach(f => { f.spawnShieldTimer = 0; });
  const r1 = duel.fighterById.get('r1'), sh = duel.fighterById.get('sh'), sn = duel.fighterById.get('sn');
  const bm = duel.fighterById.get('bm'), bb = duel.fighterById.get('bb');

  r1.fireCd = 0;
  duel.setInput('r1', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true, special: true });
  duel.step(0.033);
  assert(r1.overdriveTimer > 0, 'Rifle [E] must activate overdrive');
  const rifleShot = duel.projectiles.find(p => p.ownerId === 'r1');
  assert(rifleShot && rifleShot.bouncesLeft === 2, 'Overdrive rifle shots must have 2 bounces');

  duel.projectiles.push({
    id: 9999, ownerId: 'r1', kind: 'rifle', color: '#c33c70',
    x: sh.x + 30, y: sh.y, vx: -400, vy: 0, speed: 400,
    radius: 5, damage: 20, knockback: 10, traveled: 50, maxDist: 400, bouncesLeft: 0, hitIds: new Set()
  });
  sh.reflectCd = 0;
  duel.setInput('sh', { moveX: 0, moveY: 0, aimAngle: 0, reflect: true });
  duel.step(0.033);
  const stolen = duel.projectiles.find(p => p.id === 9999);
  assert(stolen && stolen.ownerId === 'sh' && stolen.damage > 20, 'Reflect [Q] must flip projectile owner and boost dmg');

  sh.specialCd = 0; sh.x = 400; sh.y = 300; sn.x = 520; sn.y = 300;
  duel.setInput('sh', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  for (let k = 0; k < 6; k++) duel.step(0.033);
  assert(sn.stunTimer > 0 || sn.x < 520, 'Shotgun [E] hook must stun and pull enemy');

  sn.specialCd = 0; sn.stunTimer = 0;
  const snOldX = sn.x;
  duel.setInput('sn', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, special: true });
  duel.step(0.033);
  assert(sn.x > snOldX + 50, 'Sniper [E] must blink toward cursor');
  assert(duel.zones.some(z => z.kind === 'tack' && z.ownerId === 'sn'), 'Sniper [E] must drop tack trap');

  bm.specialCd = 0;
  duel.setInput('bm', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 200, special: true });
  duel.step(0.033);
  assert(duel.zones.some(z => z.kind === 'cheese' && z.ownerId === 'bm'), 'Boomerang [E] must spawn cheese puddle');
  assert(duel.projectiles.filter(p => p.ownerId === 'bm' && p.kind === 'boomerang').length >= 3, 'Boomerang [E] must launch 3 pizzas');

  bb.specialCd = 0;
  duel.setInput('bb', { moveX: 1, moveY: 0, aimAngle: 0, special: true });
  duel.step(0.033);
  assert(bb.jumpFlyTimer > 0 && duel.zones.some(z => z.kind === 'mine' && z.ownerId === 'bb'), 'Bomber [E] must plant mine and launch jump');

  r1.upgradePoints = 5;
  for (let u = 0; u < 5; u++) duel.applyUpgrade('r1', 'spd');
  assert.strictEqual(r1.dashCharges, 2, 'Speed 5/5 mastery must grant 2 dash charges');

  const pad = Shared.JUMP_PADS[0];
  bm.jumpFlyTimer = 0; bm.padCooldown = 0; bm.x = pad.x; bm.y = pad.y;
  duel.step(0.033);
  assert(bm.jumpFlyTimer > 0, 'Stepping on diagonal Jump Pad must launch fighter');

  const barrel = duel.barrels[0];
  duel.detonateBarrel(barrel, 'r1');
  assert(!barrel.alive && duel.zones.some(z => z.kind === 'whiteout'), 'Barrel detonation must spawn whiteout zone');

  console.log('2c. Checking 5 new heroes (tesla, vampire, freezer, builder turret, cactus)...');
  const crew = new GameEngine({ duration: 60, map: makeFixedMap() });
  crew.initMatch([
    { id: 'ts', name: 'Tesla', color: '#0284c7', weaponId: 'tesla', isBot: false },
    { id: 'vm', name: 'Vamp', color: '#be123c', weaponId: 'vampire', isBot: false },
    { id: 'fr', name: 'Freeze', color: '#38bdf8', weaponId: 'freezer', isBot: false },
    { id: 'bd', name: 'Build', color: '#f59e0b', weaponId: 'builder', isBot: false },
    { id: 'cc', name: 'Cactus', color: '#16a34a', weaponId: 'cactus', isBot: false }
  ]);
  crew.fighters.forEach(f => { f.spawnShieldTimer = 0; });
  const ts = crew.fighterById.get('ts'), vm = crew.fighterById.get('vm'), fr = crew.fighterById.get('fr');
  const bd = crew.fighterById.get('bd'), cc = crew.fighterById.get('cc');

  ts.x = 500; ts.y = 300; vm.x = 590; vm.y = 300;
  const vmHp0 = vm.hp;
  crew.setInput('ts', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew.step(0.033);
  assert(vm.hp < vmHp0 && crew.effects.some(e => e.kind === 'chain'), 'Tesla [E] must chain shock nearby enemies');

  vm.stunTimer = 0; vm.hp = 60; vm.x = 400; vm.y = 300; fr.x = 520; fr.y = 300;
  crew.setInput('vm', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, special: true });
  crew.step(0.033);
  assert(vm.hp > 60 && fr.hp < fr.maxHp, 'Vampire [E] must bite enemy along lunge and heal');

  crew.setInput('fr', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 80, special: true });
  crew.step(0.033);
  assert(crew.zones.some(z => z.kind === 'ice' && z.ownerId === 'fr'), 'Freezer [E] must spawn ice zone');

  bd.x = 500; bd.y = 450; cc.x = 640; cc.y = 450;
  const bdDmgBefore = bd.damageDealt;
  crew.setInput('bd', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 50, special: true });
  crew.step(0.033);
  assert(crew.turrets.length === 1, 'Builder [E] must spawn 1 turret');
  for (let k = 0; k < 20; k++) crew.step(0.033);
  assert(bd.damageDealt > bdDmgBefore || crew.projectiles.some(p => p.ownerId === 'bd'), 'Builder turret must fire and damage enemies');

  cc.specialCd = 0; cc.shieldHp = 0;
  crew.setInput('cc', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew.step(0.033);
  assert(cc.shieldHp >= 18 && crew.projectiles.filter(p => p.ownerId === 'cc' && p.kind === 'cactus').length >= 12, 'Cactus [E] must shield and fire 360 needles');
}

module.exports = { runCoreTests };
