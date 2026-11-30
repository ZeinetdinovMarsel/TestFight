'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { GameEngine } = require('../server/gameEngine');

function runMoreRoleTests() {
  console.log('2e. Checking 6 newest roles (magnet, ink, blades, chrono, brawler, bard)...');
  const map = {
    w: 1120, h: 680,
    obstacles: Shared.OBSTACLES.map(o => ({ ...o, alive: true, hp: o.kind === 'eraser' ? 60 : undefined, maxHp: o.kind === 'eraser' ? 60 : undefined })),
    jumpPads: [], barrelSpots: [], boostPads: [], portals: [], spawnPoints: Shared.SPAWN_POINTS
  };
  const eng = new GameEngine({ duration: 60, map });
  eng.initMatch([
    { id: 'mg', name: 'Magnet', color: '#dc2626', weaponId: 'magnet', isBot: false },
    { id: 'ik', name: 'Ink', color: '#4f46e5', weaponId: 'ink', isBot: false },
    { id: 'bl2', name: 'Blades', color: '#0284c7', weaponId: 'blades', isBot: false },
    { id: 'ch', name: 'Chrono', color: '#06b6d4', weaponId: 'chrono', isBot: false },
    { id: 'br', name: 'Brawler', color: '#b91c1c', weaponId: 'brawler', isBot: false },
    { id: 'bd2', name: 'Bard', color: '#059669', weaponId: 'bard', isBot: false }
  ]);
  eng.fighters.forEach(f => { f.spawnShieldTimer = 0; f.hp = f.maxHp; });
  const mg = eng.fighterById.get('mg'), ik = eng.fighterById.get('ik'), bl2 = eng.fighterById.get('bl2');
  const ch = eng.fighterById.get('ch'), br = eng.fighterById.get('br'), bd2 = eng.fighterById.get('bd2');

  // 1) Magnet [E] pulls stars closer, strips enemy shield & knocks back
  mg.x = 500; mg.y = 320; ik.x = 610; ik.y = 320; ik.shieldHp = 35;
  eng.spawnPickup('star', false, { x: 750, y: 320 });
  const farStar = eng.pickups[eng.pickups.length - 1];
  eng.setInput('mg', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  eng.step(0.033);
  assert(ik.shieldHp === 0 && farStar.x < 600, 'Magnet [E] must strip enemy shield and pull stars in range');

  // 2) Ink [E] grants inkDive invulnerability & bursts at end; primary splits into ink_drop
  ik.specialCd = 0; ik.fireCd = 0; ik.x = 420; ik.y = 500; ch.x = 460; ch.y = 500;
  eng.setInput('ik', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true });
  eng.step(0.033);
  assert(eng.projectiles.some(p => p.ownerId === 'ik' && p.kind === 'ink_drop'), 'Ink hit/expire must spawn ink_drop split pellets');
  eng.setInput('ik', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  eng.step(0.033);
  assert(ik.inkDiveTimer > 0 && ik.dashIFrameTimer > 0.5, 'Ink [E] must enter invulnerable inkDive');
  ik.x = 450; ch.x = 480;
  for (let k = 0; k < 35 && ik.inkDiveTimer > 0; k++) eng.step(0.033);
  assert(ch.slowTimer > 0, 'Ink dive eruption must damage and slow nearby enemies');

  // 3) Blades [E] spawns 3 orbiting blades hitting close enemy
  bl2.x = 520; bl2.y = 380; ch.x = 568; ch.y = 380; ch.stunTimer = 0; ch.dashIFrameTimer = 0;
  const chHpBeforeBlades = ch.hp;
  eng.setInput('bl2', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  for (let k = 0; k < 4; k++) eng.step(0.033);
  assert(bl2.orbitalTimer > 0 && ch.hp < chHpBeforeBlades, 'Blades [E] orbital saws must damage nearby enemies');

  // 4) Chrono [E] recalls back to older position & restores higher HP
  ch.x = 300; ch.y = 300; ch.hp = 95; ch.chronoHistory = [{ x: 300, y: 300, hp: 95 }];
  ch.x = 450; ch.y = 350; ch.hp = 40; ch.specialCd = 0;
  eng.setInput('ch', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  eng.step(0.033);
  assert(ch.x < 350 && ch.hp >= 90, 'Chrono [E] must rewind position and restore earlier higher HP');

  // 5) Brawler [E] charge slams and stuns target
  br.x = 500; br.y = 500; mg.x = 610; mg.y = 500; mg.stunTimer = 0;
  const mgHp0 = mg.hp;
  eng.setInput('br', { moveX: 0, moveY: 0, aimAngle: 0, special: true });
  for (let k = 0; k < 10; k++) eng.step(0.033);
  assert(mg.hp < mgHp0 && mg.stunTimer > 0, 'Brawler [E] charge must hit and stun enemy in path');

  // 6) Bard primary notes pass through interior obstacle & [E] spawns heal zone
  const obst = map.obstacles[0];
  bd2.fireCd = 0; bd2.specialCd = 0; bd2.hp = 50;
  bd2.x = obst.x - 45; bd2.y = obst.y + obst.h / 2;
  eng.setInput('bd2', { moveX: 0, moveY: 0, aimAngle: 0, shoot: true, special: true });
  eng.step(0.033);
  const note = eng.projectiles.find(p => p.ownerId === 'bd2' && p.kind === 'bard');
  assert(note, 'Bard must fire musical note projectile');
  for (let k = 0; k < 8; k++) eng.step(0.033);
  assert(eng.projectiles.some(p => p.id === note.id), 'Bard musical notes must pass through interior obstacles');
  assert(eng.zones.some(z => z.kind === 'bard' && z.ownerId === 'bd2') && bd2.hp > 50, 'Bard [E] must spawn heal aura and heal owner');
}

module.exports = { runMoreRoleTests };
