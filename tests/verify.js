'use strict';

const assert = require('assert');
const http = require('http');
const { WebSocket } = require('ws');

const Shared = require('../shared/constants');
const { GameEngine } = require('../server/gameEngine');
const { server, room } = require('../server');

const { ARENA, OBSTACLES, resolveObstacleCircle, stepPlayerMovement } = Shared;

function testEngineMechanics() {
  console.log('1. Checking shared physics & obstacle geometry...');
  // Pushing out from arena walls and obstacles
  const mover = {
    weaponId: 'rifle',
    weaponSpeedMult: 1.0,
    upgrades: { spd: 0 },
    coffeeTimer: 0,
    isLastPlace: false,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    x: OBSTACLES[0].x + 10,
    y: OBSTACLES[0].y + 10,
    vx: 0,
    vy: 0,
    kbVx: 0,
    kbVy: 0
  };
  resolveObstacleCircle(mover, ARENA.PLAYER_RADIUS);
  stepPlayerMovement(mover, -1, -1, 0.033);
  assert(Number.isFinite(mover.x) && Number.isFinite(mover.y), 'Movement must produce finite coords');
  assert(mover.x >= ARENA.WALL + ARENA.PLAYER_RADIUS, 'Must stay inside left boundary');

  console.log('2. Checking all 5 weapons firing, boomerang return, dash i-frames & upgrades...');
  const eng = new GameEngine({ duration: 60 });
  eng.initMatch([
    { id: 'u1', name: 'P1', color: '#111', weaponId: 'shotgun', isBot: false },
    { id: 'u2', name: 'P2', color: '#222', weaponId: 'boomerang', isBot: false },
    { id: 'u3', name: 'P3', color: '#333', weaponId: 'bomber', isBot: false },
    { id: 'u4', name: 'P4', color: '#444', weaponId: 'sniper', isBot: false }
  ]);

  const p1 = eng.fighterById.get('u1');
  const p2 = eng.fighterById.get('u2');
  const p3 = eng.fighterById.get('u3');
  const p4 = eng.fighterById.get('u4');
  p1.spawnShieldTimer = 0;
  p2.spawnShieldTimer = 0;
  p3.spawnShieldTimer = 0;
  p4.spawnShieldTimer = 0;

  // Fire Shotgun -> 5 pellets
  p1.fireCd = 0;
  eng.setInput('u1', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true, dash: false });
  eng.step(0.033);
  const shotgunCount = eng.projectiles.filter(p => p.ownerId === 'u1').length;
  assert.strictEqual(shotgunCount, 5, 'Shotgun must emit 5 pellets');

  // Fire Boomerang -> outbound then return phase
  p2.fireCd = 0;
  p2.x = 560; p2.y = 340;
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

  // Dash i-frames dodge damage
  p4.x = 400; p4.y = 340;
  eng.setInput('u4', { moveX: 0, moveY: 1, aimAngle: 0, shoot: false, dash: true });
  eng.step(0.033);
  assert(p4.dashIFrameTimer > 0, 'Dash must grant i-frame window');
  const hpBefore = p4.hp;
  eng.applyHit('u1', p4, 30, 50, 0, 'sniper');
  assert.strictEqual(p4.hp, hpBefore, 'Target mid-dash must dodge incoming hit');

  // Upgrade [4] increases maxHp and heals immediately
  p4.dashIFrameTimer = 0;
  eng.applyHit('u1', p4, 40, 0, 0, 'rifle');
  const woundedHp = p4.hp;
  p4.upgradePoints = 1;
  const maxBefore = p4.maxHp;
  assert.strictEqual(eng.applyUpgrade('u4', 'hp'), true, 'Upgrade hp must succeed');
  assert(p4.maxHp > maxBefore && p4.hp > woundedHp, 'Upgrade hp must raise maxHp and heal');

  console.log('2b. Checking new [E] specials, [Q] reflect, barrels, jump pads & 5/5 mastery...');
  // Rifle [E] overdrive + Reflect [Q] projectile ownership flip
  const duel = new GameEngine({ duration: 60 });
  duel.initMatch([
    { id: 'r1', name: 'Rifle', color: '#c33c70', weaponId: 'rifle', isBot: false },
    { id: 'sh', name: 'Shotgun', color: '#317bc0', weaponId: 'shotgun', isBot: false },
    { id: 'sn', name: 'Sniper', color: '#277c60', weaponId: 'sniper', isBot: false },
    { id: 'bm', name: 'Boom', color: '#d16c21', weaponId: 'boomerang', isBot: false },
    { id: 'bb', name: 'Bomb', color: '#7350b8', weaponId: 'bomber', isBot: false }
  ]);
  duel.fighters.forEach(f => { f.spawnShieldTimer = 0; });
  const r1 = duel.fighterById.get('r1');
  const sh = duel.fighterById.get('sh');
  const sn = duel.fighterById.get('sn');
  const bm = duel.fighterById.get('bm');
  const bb = duel.fighterById.get('bb');

  // Rifle E
  r1.fireCd = 0;
  duel.setInput('r1', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true, special: true });
  duel.step(0.033);
  assert(r1.overdriveTimer > 0, 'Rifle [E] must activate overdrive');
  const rifleShot = duel.projectiles.find(p => p.ownerId === 'r1');
  assert(rifleShot && rifleShot.bouncesLeft === 2, 'Overdrive rifle shots must have 2 bounces');

  // Reflect Q steals projectile near player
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

  // Shotgun E hook
  sh.specialCd = 0; sh.x = 400; sh.y = 300; sn.x = 520; sn.y = 300;
  duel.setInput('sh', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  for (let k = 0; k < 6; k++) duel.step(0.033);
  assert(sn.stunTimer > 0 || sn.x < 520, 'Shotgun [E] hook must stun and pull enemy');

  // Sniper E blink + tack trap
  sn.specialCd = 0; sn.stunTimer = 0;
  const snOldX = sn.x;
  duel.setInput('sn', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, special: true });
  duel.step(0.033);
  assert(sn.x > snOldX + 50, 'Sniper [E] must blink toward cursor');
  assert(duel.zones.some(z => z.kind === 'tack' && z.ownerId === 'sn'), 'Sniper [E] must drop tack trap');

  // Boomerang E 3-slice + cheese puddle
  bm.specialCd = 0;
  duel.setInput('bm', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 200, special: true });
  duel.step(0.033);
  assert(duel.zones.some(z => z.kind === 'cheese' && z.ownerId === 'bm'), 'Boomerang [E] must spawn cheese puddle');
  assert(duel.projectiles.filter(p => p.ownerId === 'bm' && p.kind === 'boomerang').length >= 3, 'Boomerang [E] must launch 3 pizzas');

  // Bomber E mine + airborne jump
  bb.specialCd = 0;
  duel.setInput('bb', { moveX: 1, moveY: 0, aimAngle: 0, special: true });
  duel.step(0.033);
  assert(bb.jumpFlyTimer > 0 && duel.zones.some(z => z.kind === 'mine' && z.ownerId === 'bb'), 'Bomber [E] must plant mine and launch jump');

  // Speed 5/5 Mastery unlocks 2 dash charges
  r1.upgradePoints = 5;
  for (let u = 0; u < 5; u++) duel.applyUpgrade('r1', 'spd');
  assert.strictEqual(r1.dashCharges, 2, 'Speed 5/5 mastery must grant 2 dash charges');

  // Jump pad launch + Whiteout barrel detonation
  const pad = Shared.JUMP_PADS[0];
  bm.jumpFlyTimer = 0; bm.padCooldown = 0; bm.x = pad.x; bm.y = pad.y;
  duel.step(0.033);
  assert(bm.jumpFlyTimer > 0, 'Stepping on diagonal Jump Pad must launch fighter');

  const barrel = duel.barrels[0];
  duel.detonateBarrel(barrel, 'r1');
  assert(!barrel.alive && duel.zones.some(z => z.kind === 'whiteout'), 'Barrel detonation must spawn whiteout zone');

  console.log('2c. Checking 5 new heroes (tesla, vampire, freezer, builder turret, cactus)...');
  const crew = new GameEngine({ duration: 60 });
  crew.initMatch([
    { id: 'ts', name: 'Tesla', color: '#0284c7', weaponId: 'tesla', isBot: false },
    { id: 'vm', name: 'Vamp', color: '#be123c', weaponId: 'vampire', isBot: false },
    { id: 'fr', name: 'Freeze', color: '#38bdf8', weaponId: 'freezer', isBot: false },
    { id: 'bd', name: 'Build', color: '#f59e0b', weaponId: 'builder', isBot: false },
    { id: 'cc', name: 'Cactus', color: '#16a34a', weaponId: 'cactus', isBot: false }
  ]);
  crew.fighters.forEach(f => { f.spawnShieldTimer = 0; });
  const ts = crew.fighterById.get('ts');
  const vm = crew.fighterById.get('vm');
  const fr = crew.fighterById.get('fr');
  const bd = crew.fighterById.get('bd');
  const cc = crew.fighterById.get('cc');

  // Tesla [E] hits nearby enemy & spawns chain lightning
  ts.x = 500; ts.y = 300; vm.x = 590; vm.y = 300;
  const vmHp0 = vm.hp;
  crew.setInput('ts', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew.step(0.033);
  assert(vm.hp < vmHp0 && crew.effects.some(e => e.kind === 'chain'), 'Tesla [E] must chain shock nearby enemies');

  // Vampire [E] lunges, bites and heals HP
  vm.stunTimer = 0;
  vm.hp = 60;
  vm.x = 400; vm.y = 300; fr.x = 520; fr.y = 300;
  crew.setInput('vm', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 160, special: true });
  crew.step(0.033);
  assert(vm.hp > 60 && fr.hp < fr.maxHp, 'Vampire [E] must bite enemy along lunge and heal');

  // Freezer [E] drops ice zone & slows enemies
  crew.setInput('fr', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 80, special: true });
  crew.step(0.033);
  assert(crew.zones.some(z => z.kind === 'ice' && z.ownerId === 'fr'), 'Freezer [E] must spawn ice zone');

  // Builder [E] drops working auto-turret that fires at enemies & credits damage
  bd.x = 500; bd.y = 450; cc.x = 640; cc.y = 450;
  const bdDmgBefore = bd.damageDealt;
  crew.setInput('bd', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 50, special: true });
  crew.step(0.033);
  assert(crew.turrets.length === 1, 'Builder [E] must spawn 1 turret');
  for (let k = 0; k < 20; k++) crew.step(0.033);
  assert(bd.damageDealt > bdDmgBefore || crew.projectiles.some(p => p.ownerId === 'bd'), 'Builder turret must fire and damage enemies');

  // Cactus [E] shields & launches 12 needles 360 deg + close thorns reflect
  cc.specialCd = 0; cc.shieldHp = 0;
  crew.setInput('cc', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew.step(0.033);
  assert(cc.shieldHp >= 18 && crew.projectiles.filter(p => p.ownerId === 'cc' && p.kind === 'cactus').length >= 12, 'Cactus [E] must shield and fire 360 needles');

  console.log('2d. Checking 8 newest heroes (log, gravity, orb, hive, flame, mirror, boulder, wind)...');
  const crew2 = new GameEngine({ duration: 60 });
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
  const lg = crew2.fighterById.get('lg');
  const gr = crew2.fighterById.get('gr');
  const ob = crew2.fighterById.get('ob');
  const hv = crew2.fighterById.get('hv');
  const fl = crew2.fighterById.get('fl');
  const mr = crew2.fighterById.get('mr');
  const bl = crew2.fighterById.get('bl');
  const wn = crew2.fighterById.get('wn');

  // 1) Log [E] rolls Giant Log, crushes enemy mines/tacks and hits enemies
  lg.x = 400; lg.y = 300; mr.x = 560; mr.y = 300;
  crew2.zones.push({ id: 9991, ownerId: 'mr', kind: 'tack', x: 500, y: 300, r: 20, ttl: 10, color: '#0284c7' });
  const mrHpBeforeLog = mr.hp;
  crew2.setInput('lg', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.projectiles.some(p => p.ownerId === 'lg' && p.kind === 'log_roll'), 'Log [E] must launch rolling log');
  for (let k = 0; k < 14; k++) crew2.step(0.033);
  assert(!crew2.zones.some(z => z.id === 9991), 'Log [E] must crush enemy mines/tacks in its path');
  assert(mr.hp < mrHpBeforeLog, 'Log [E] must damage enemies in its path');

  // 2) Gravity [E] drops blackhole that pulls enemies inward
  gr.x = 420; gr.y = 220; hv.x = 540; hv.y = 220;
  const hvStartX = hv.x;
  crew2.setInput('gr', { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 70, special: true });
  crew2.step(0.033);
  assert(crew2.zones.some(z => z.kind === 'blackhole' && z.ownerId === 'gr'), 'Gravity [E] must spawn blackhole');
  for (let k = 0; k < 12; k++) crew2.step(0.033);
  assert(hv.x < hvStartX - 10, 'Gravity blackhole must pull nearby enemy inward');

  // 3) Orb [E] 1st press shoots orb_roll, 2nd press teleports inside it & blasts nearby enemy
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

  // 4) Hive [E] spawns 2 live homing bees
  hv.specialCd = 0;
  crew2.setInput('hv', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.units.filter(u => u.ownerId === 'hv' && u.kind === 'bee').length >= 2, 'Hive [E] must spawn at least 2 homing bees');

  // 5) Flame primary sparks burn & [E] grants rushBoost + fire trail zones
  fl.hp = fl.maxHp; fl.burnTimer = 0; fl.stunTimer = 0; fl.specialCd = 0; fl.fireCd = 0;
  fl.x = 400; fl.y = 420; lg.x = 470; lg.y = 420; lg.hp = lg.maxHp; lg.alive = true; lg.burnTimer = 0;
  crew2.setInput('fl', { moveX: 1, moveY: 0, aimAngle: 0, shoot: true, special: true });
  crew2.step(0.033);
  assert(fl.rushBoostTimer > 0 && crew2.zones.some(z => z.kind === 'fire' && z.ownerId === 'fl'), 'Flame [E] must activate rushBoost and leave fire trail');
  for (let k = 0; k < 6; k++) crew2.step(0.033);
  assert(lg.burnTimer > 0, 'Flame sparks must inflict burn DoT');

  // 6) Mirror [E] spawns AI clone decoy
  mr.specialCd = 0;
  crew2.setInput('mr', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(crew2.units.some(u => u.ownerId === 'mr' && u.kind === 'clone'), 'Mirror [E] must spawn AI clone unit');

  // 7) Boulder [E] jump slam stuns enemy & primary projectile bounces off obstacles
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

  // 8) Wind [E] grants rushBoost and fires giant piercing wind_arrow
  wn.specialCd = 0; wn.stunTimer = 0; wn.rushBoostTimer = 0;
  crew2.setInput('wn', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  crew2.step(0.033);
  assert(wn.rushBoostTimer > 0 && crew2.projectiles.some(p => p.ownerId === 'wn' && p.kind === 'wind_arrow'), 'Wind [E] must grant rushBoost and launch piercing wind_arrow');

  // Check skipOvertime allows multi-round ties to complete normally without sudden death
  const skipOt = new GameEngine({ duration: 30, skipOvertime: true });
  skipOt.initMatch([
    { id: 'x', name: 'X', color: '#111', weaponId: 'rifle', isBot: false },
    { id: 'y', name: 'Y', color: '#222', weaponId: 'rifle', isBot: false }
  ]);
  skipOt.fighterById.get('x').score = 50;
  skipOt.fighterById.get('y').score = 50;
  skipOt.timeLeft = 0;
  skipOt.step(0.033);
  assert.strictEqual(skipOt.phase, 'FINISHED', 'Intermediate multi-round match with skipOvertime must finish cleanly without overtime');

  console.log('3. Checking tie-breaker Sudden Death Overtime & skipOvertime multi-round mode...');
  const ot = new GameEngine({ duration: 30 });
  ot.initMatch([
    { id: 'a', name: 'A', color: '#111', weaponId: 'rifle', isBot: false },
    { id: 'b', name: 'B', color: '#222', weaponId: 'rifle', isBot: false },
    { id: 'c', name: 'C', color: '#333', weaponId: 'rifle', isBot: false }
  ]);
  ot.fighterById.get('a').score = 100;
  ot.fighterById.get('b').score = 50;
  ot.fighterById.get('c').score = 50; // tied for last
  ot.timeLeft = 0;
  ot.step(0.033);
  assert.strictEqual(ot.phase, 'OVERTIME', 'Tie for last place must trigger OVERTIME');
  assert.strictEqual(ot.fighterById.get('a').alive, false, 'Saved top player must watch during overtime');
  assert.strictEqual(ot.fighterById.get('b').alive, true, 'Tied player B must fight in overtime');
  assert.strictEqual(ot.fighterById.get('c').alive, true, 'Tied player C must fight in overtime');
  ot.fighterById.get('c').alive = false;
  ot.fighterById.get('c').hp = 0;
  ot.step(0.033);
  assert.strictEqual(ot.phase, 'FINISHED', 'Overtime must finish once only 1 tied player remains');
  assert.strictEqual(ot.loser.id, 'c', 'Eliminated tied player must become the sole loser');
}

function httpGet(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

async function testLiveServerAndWebSocket() {
  console.log('4. Checking live HTTP & WebSocket server lifecycle...');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const htmlRes = await httpGet(port, '/');
    const sharedRes = await httpGet(port, '/shared/constants.js');
    assert.strictEqual(htmlRes.status, 200, 'GET / must return 200');
    assert(htmlRes.body.includes('/shared/constants.js'), 'HTML must reference shared constants');
    assert.strictEqual(sharedRes.status, 200, 'GET /shared/constants.js must return 200');

    const waitMsg = (ws, type) => new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error(`Timeout waiting for ${type}`)), 5000);
      const handler = raw => {
        const msg = JSON.parse(raw);
        if (msg.type === type) {
          clearTimeout(to);
          ws.off('message', handler);
          resolve(msg);
        }
      };
      ws.on('message', handler);
    });

    const ws1 = new WebSocket(`ws://127.0.0.1:${port}`);
    const ws2 = new WebSocket(`ws://127.0.0.1:${port}`);

    const [hs1, hs2] = await Promise.all([waitMsg(ws1, 'handshake'), waitMsg(ws2, 'handshake')]);
    assert(hs1.playerId && hs2.playerId && hs1.playerId !== hs2.playerId, 'Unique IDs assigned');

    ws1.send(JSON.stringify({ type: 'set_rounds', rounds: 3 }));
    ws1.send(JSON.stringify({ type: 'set_profile', name: 'Alice', weaponId: 'tesla', color: '#c33c70' }));
    ws2.send(JSON.stringify({ type: 'set_profile', name: 'Bob', weaponId: 'builder', color: '#317bc0' }));
    const lobby3 = await waitMsg(ws1, 'lobby_state');
    assert.strictEqual(lobby3.roundsTotal, 3, 'Lobby must accept round count setting');
    ws1.send(JSON.stringify({ type: 'set_rounds', rounds: 2 }));
    ws1.send(JSON.stringify({ type: 'toggle_ready' }));
    ws2.send(JSON.stringify({ type: 'toggle_ready' }));

    const countdownMsg = await waitMsg(ws1, 'match_countdown');
    assert.strictEqual(countdownMsg.left, 3, 'Auto-start triggers 3s countdown');
    assert.strictEqual(countdownMsg.roundsTotal, 2, 'Countdown must reflect configured roundsTotal');

    // Late joiner while countdown/match active must automatically become spectator
    const wsSpec = new WebSocket(`ws://127.0.0.1:${port}`);
    const hsSpec = await waitMsg(wsSpec, 'handshake');
    assert.strictEqual(hsSpec.isSpectator, true, 'Late joiner must automatically be spectator');

    // Wait for match_started + 1 live tick
    await waitMsg(ws1, 'match_started');
    ws1.send(JSON.stringify({ type: 'input', moveX: 1, moveY: 0, aimAngle: 0, shoot: true, dash: true }));
    const tickMsg = await waitMsg(ws1, 'tick');
    assert(tickMsg.snapshot && tickMsg.snapshot.fighters.length === 2, 'Live tick must contain 2 active fighters');

    ws1.close();
    ws2.close();
    wsSpec.close();
    console.log('All E2E checks passed cleanly!');
  } finally {
    room.players.clear();
    server.close();
  }
}

(async () => {
  try {
    testEngineMechanics();
    await testLiveServerAndWebSocket();
    process.exit(0);
  } catch (err) {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  }
})();
