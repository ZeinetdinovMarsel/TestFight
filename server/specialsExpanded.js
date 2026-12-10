'use strict';

const Shared = require('../shared/constants');
const { triggerClassicSpecial } = require('./specialsClassic');
const { triggerMoreSpecial } = require('./specialsMore');

const { ARENA, getWeaponById, clamp, resolveObstacleCircle, clampToArena } = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function handleJumpLanding(eng, f) {
  const action = f.onLandAction;
  f.onLandAction = null;
  if (action !== 'boulderSlam') return;

  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
  const slamR = 104;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'boom', x: f.x, y: f.y, radius: slamR, color: f.color, t: 0.4, maxT: 0.4 });
  eng.events.push({ kind: 'boom', x: f.x, y: f.y });
  for (const target of eng.fighters) {
    if (!target.alive || target.id === f.id) continue;
    const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
    if (d <= slamR + ARENA.PLAYER_RADIUS) {
      const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
      target.stunTimer = Math.max(target.stunTimer, 0.4);
      eng.applyHit(f.id, target, 22 * dmgMult, nx * 240, ny * 240, 'boulder');
    }
  }
}

function recastOrbTeleport(eng, f) {
  const idx = eng.projectiles.findIndex(p => p.id === f.activeOrbId);
  const w = getWeaponById('orb');
  f.activeOrbId = null;
  f.specialCd = w.specialCd;
  f.specialMaxCd = w.specialCd;

  if (idx === -1) return;
  const orb = eng.projectiles[idx];
  eng.projectiles.splice(idx, 1);

  eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 36, color: '#a855f7', t: 0.35, maxT: 0.35 });
  f.x = orb.x;
  f.y = orb.y;
  resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles);
  clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
  f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);

  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
  for (const target of eng.fighters) {
    if (!target.alive || target.id === f.id) continue;
    if (Math.hypot(target.x - f.x, target.y - f.y) <= 90) {
      eng.applyHit(f.id, target, 16 * dmgMult, 0, 0, 'orb');
    }
  }
  eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 90, color: '#7c3aed', t: 0.35, maxT: 0.35 });
  eng.events.push({ kind: 'blink', playerId: f.id, x: f.x, y: f.y });
}

function triggerExpandedSpecial(eng, f, w, dmgMult, sizeMult) {
  if (w.id === 'log') {
    const ang = f.aimAngle;
    eng.projectiles.push({
      id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'log_roll',
      x: f.x + Math.cos(ang) * 32, y: f.y + Math.sin(ang) * 32,
      vx: Math.cos(ang) * 465, vy: Math.sin(ang) * 465, speed: 465,
      radius: 39 * sizeMult, damage: 32 * dmgMult, knockback: 340,
      traveled: 0, maxDist: 500, bouncesLeft: 0, hitIds: new Set(),
      passThrough: true, ignoreObstacles: true, crushZones: true
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 42, color: '#92400e', t: 0.3, maxT: 0.3 });
    eng.events.push({ kind: 'log', playerId: f.id, x: f.x, y: f.y });
  } else if (w.id === 'gravity') {
    const dropDist = clamp(f.aimDist || 190, 0, 260);
    const pos = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
    clampToArena(pos, 55, eng.map);
    eng.zones.push({
      id: eng.nextEntityId++, ownerId: f.id, kind: 'blackhole',
      x: pos.x, y: pos.y, radius: 122, color: '#6d28d9', t: 0, maxT: 2.1, tickTimer: 0.24,
      dmg: 8.2 * dmgMult
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 122, color: '#6d28d9', t: 0.45, maxT: 0.45 });
    eng.events.push({ kind: 'blackhole', playerId: f.id, x: pos.x, y: pos.y });
  } else if (w.id === 'orb') {
    f.specialCd = 0;
    f.orbRecastDelay = 0.22;
    const ang = f.aimAngle;
    const orbProj = {
      id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'orb_roll',
      x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
      vx: Math.cos(ang) * 435, vy: Math.sin(ang) * 435, speed: 435,
      radius: 19 * sizeMult, damage: 17 * dmgMult, knockback: 28,
      traveled: 0, maxDist: 540, bouncesLeft: 0, hitIds: new Set(),
      passThrough: true, ignoreObstacles: true
    };
    eng.projectiles.push(orbProj);
    f.activeOrbId = orbProj.id;
    eng.events.push({ kind: 'special', weaponId: 'orb', playerId: f.id, x: f.x, y: f.y });
  } else if (w.id === 'hive') {
    const dropDist = clamp(f.aimDist || 160, 40, 235);
    const center = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
    resolveObstacleCircle(center, 22, eng.obstacles); clampToArena(center, 32, eng.map);

    const existingBees = eng.units.filter(u => u.ownerId === f.id && u.kind === 'bee');
    while (existingBees.length >= 2) {
      const oldest = existingBees.shift();
      const idx = eng.units.indexOf(oldest);
      if (idx !== -1) eng.units.splice(idx, 1);
    }

    [-22, 22].forEach(off => {
      const bx = clamp(center.x + off, ARENA.WALL + 20, eng.map.w - ARENA.WALL - 20);
      const by = clamp(center.y + (off * 0.4), ARENA.WALL + 20, eng.map.h - ARENA.WALL - 20);
      eng.units.push({
        id: eng.nextEntityId++, ownerId: f.id, kind: 'bee', color: f.color, name: '',
        x: bx, y: by, vx: 0, vy: 0, r: 11, hp: 16, maxHp: 16, ttl: 5.8,
        hitCd: 0.26, dmgMult, flashTimer: 0, aimAngle: f.aimAngle
      });
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: center.x, y: center.y, radius: 42, color: '#eab308', t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'hive', playerId: f.id, x: center.x, y: center.y });
  } else if (w.id === 'flame') {
    f.flameTrailTimer = 2.2;
    f.rushBoostTimer = Math.max(f.rushBoostTimer, 2.2);
    f.flameDropCd = 0.22;
    f.slowTimer = 0;
    eng.zones.push({
      id: eng.nextEntityId++, ownerId: f.id, kind: 'fire',
      x: f.x, y: f.y, radius: 35, color: '#f97316', t: 0, maxT: 2.2, tickTimer: 0.15,
      dmg: 7.2 * dmgMult
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#ea580c', text: '[x2] ФОРСАЖ!', t: 0.85, maxT: 0.85 });
    eng.events.push({ kind: 'flame', playerId: f.id, x: f.x, y: f.y });
  } else if (w.id === 'mirror') {
    for (let i = eng.units.length - 1; i >= 0; i--) {
      if (eng.units[i].ownerId === f.id && eng.units[i].kind === 'clone') eng.units.splice(i, 1);
    }
    const pos = { x: f.x - Math.cos(f.aimAngle) * 38, y: f.y - Math.sin(f.aimAngle) * 38 };
    resolveObstacleCircle(pos, ARENA.PLAYER_RADIUS, eng.obstacles); clampToArena(pos, ARENA.PLAYER_RADIUS, eng.map);
    eng.units.push({
      id: eng.nextEntityId++, ownerId: f.id, kind: 'clone', color: f.color, name: f.name, weaponId: 'mirror',
      x: pos.x, y: pos.y, vx: 0, vy: 0, r: ARENA.PLAYER_RADIUS, hp: 38, maxHp: 38, ttl: 6.5,
      fireCd: 0.35, dmgMult, flashTimer: 0, aimAngle: f.aimAngle, phase: rand(0, 6)
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 44, color: f.color, t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'clone', playerId: f.id, x: pos.x, y: pos.y });
  } else if (w.id === 'boulder') {
    const jumpDist = clamp(f.aimDist || 220, 70, 275);
    const targetPos = { x: f.x + Math.cos(f.aimAngle) * jumpDist, y: f.y + Math.sin(f.aimAngle) * jumpDist };
    clampToArena(targetPos, ARENA.PLAYER_RADIUS, eng.map);
    const flyDur = 0.34;
    f.jumpFlyTimer = flyDur;
    f.jumpVx = (targetPos.x - f.x) / flyDur;
    f.jumpVy = (targetPos.y - f.y) / flyDur;
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, flyDur);
    f.onLandAction = 'boulderSlam';
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 40, color: '#475569', t: 0.3, maxT: 0.3 });
    eng.events.push({ kind: 'spring', playerId: f.id, x: f.x, y: f.y });
  } else if (w.id === 'wind') {
    f.rushBoostTimer = Math.max(f.rushBoostTimer, 1.6);
    f.slowTimer = 0;
    const ang = f.aimAngle;
    eng.projectiles.push({
      id: eng.nextEntityId++, ownerId: f.id, color: '#0d9488', kind: 'wind_arrow',
      x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
      vx: Math.cos(ang) * 960, vy: Math.sin(ang) * 960, speed: 960,
      radius: 15 * sizeMult, damage: 30 * dmgMult, knockback: 95,
      traveled: 0, maxDist: 680, bouncesLeft: 0, hitIds: new Set(),
      passThrough: true
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 26, color: '#0d9488', text: ' ПОТОК ВЕТРА!', t: 0.85, maxT: 0.85 });
    eng.events.push({ kind: 'special', weaponId: 'wind', playerId: f.id, x: f.x, y: f.y });
  }
}

function triggerWeaponSpecial(eng, f) {
  const w = getWeaponById(f.weaponId);
  f.specialCd = w.specialCd || 6.0;
  f.specialMaxCd = f.specialCd;
  if (f.spawnShieldTimer > 0.15) f.spawnShieldTimer = 0;

  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
  const sizeMult = 1 + (f.upgrades.dmg || 0) * 0.08;
  if (!triggerClassicSpecial(eng, f, w, dmgMult, sizeMult) && !triggerMoreSpecial(eng, f, w, dmgMult)) {
    triggerExpandedSpecial(eng, f, w, dmgMult, sizeMult);
  }
}

module.exports = { handleJumpLanding, recastOrbTeleport, triggerWeaponSpecial };
