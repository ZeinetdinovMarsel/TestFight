'use strict';

const Shared = require('../shared/constants');
const { damageEraser } = require('./engineMapFeatures');
const { ARENA, getWeaponById, clamp } = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function spawnProjectile(eng, owner, w, x, y, angle, damage, sizeMult, isCrit = false, overrideBounces = null, speedMult = 1.0) {
  const spd = w.projSpeed * speedMult;
  eng.projectiles.push({
    id: eng.nextEntityId++, ownerId: owner.id, color: owner.color, kind: w.id, x, y,
    vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, speed: spd,
    radius: w.projRadius * sizeMult, damage, knockback: w.knockback || 18,
    traveled: 0,
    maxDist: overrideBounces && overrideBounces > 0 && w.id === 'rifle' ? w.range * 1.35 : w.range,
    bouncesLeft: overrideBounces !== null ? overrideBounces : (w.bounces || 0),
    bounceObstacles: Boolean(w.bounceObstacles),
    ignoreObstacles: Boolean(w.ignoreObstacles),
    homing: w.homing || 0,
    splitCount: w.splitCount || 0,
    hitIds: new Set(), crit: isCrit, dmgMult: 1 + ((owner.upgrades && owner.upgrades.dmg) || 0) * 0.13
  });
}

function spawnSplitShots(eng, p) {
  const baseAng = Math.atan2(p.vy, p.vx);
  const count = p.splitCount || 3;
  for (let k = 0; k < count; k++) {
    const off = count > 1 ? ((k / (count - 1)) - 0.5) * 0.9 : 0;
    const ang = baseAng + off;
    eng.projectiles.push({
      id: eng.nextEntityId++, ownerId: p.ownerId, color: p.color, kind: 'ink_drop', x: p.x, y: p.y,
      vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520, speed: 520,
      radius: 4.5, damage: 5.5 * (p.dmgMult || 1), knockback: 10,
      traveled: 0, maxDist: 125, bouncesLeft: 0, hitIds: new Set(p.hitIds || [])
    });
  }
}

function fireWeapon(eng, f) {
  const w = getWeaponById(f.weaponId);

  if (w.id === 'boomerang') {
    const activeBooms = eng.projectiles.filter(p => p.ownerId === f.id && p.kind === 'boomerang').length;
    if (activeBooms >= (w.maxActive || 2)) return;
  }

  if (f.spawnShieldTimer > 0.15) f.spawnShieldTimer = 0;

  const overdriveRate = (w.id === 'rifle' && f.overdriveTimer > 0) ? 1.22 : 1.0;
  const rateMult = (1 + (f.upgrades.rate || 0) * 0.13) * (f.coffeeTimer > 0 ? 1.25 : 1.0) * (f.isLastPlace ? 1.05 : 1.0) * overdriveRate;
  f.fireCd = w.cd / rateMult;
  f.recoil = 1.0;
  f.shotsFired++;

  const isCrit = (f.upgrades.dmg || 0) >= 5 && (f.shotsFired % 4 === 0);
  const cactusRage = w.id === 'cactus' ? (1 + (1 - clamp(f.hp / f.maxHp, 0, 1)) * 0.28) : 1.0;
  const sharpenDmg = (f.sharpenTimer || 0) > 0 ? 1.15 : 1.0;
  const sharpenSpd = (f.sharpenTimer || 0) > 0 ? 1.18 : 1.0;
  const dmgMult = (1 + (f.upgrades.dmg || 0) * 0.13) * (isCrit ? 1.35 : 1.0) * cactusRage * sharpenDmg;
  const sizeMult = (1 + (f.upgrades.dmg || 0) * 0.08) * (isCrit ? 1.15 : 1.0);
  const muzzleDist = ARENA.PLAYER_RADIUS + 8;
  const sx = f.x + Math.cos(f.aimAngle) * muzzleDist;
  const sy = f.y + Math.sin(f.aimAngle) * muzzleDist;

  if (w.id === 'shotgun' || w.id === 'cactus' || w.id === 'chrono') {
    const count = w.pellets || 3;
    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? (i / (count - 1)) - 0.5 : 0;
      const ang = f.aimAngle + frac * (w.spread * 2) + rand(-0.02, 0.02);
      spawnProjectile(eng, f, w, sx, sy, ang, w.damage * dmgMult, sizeMult, isCrit, null, sharpenSpd);
    }
  } else if (w.id === 'mirror') {
    const perpX = -Math.sin(f.aimAngle) * 7;
    const perpY = Math.cos(f.aimAngle) * 7;
    spawnProjectile(eng, f, w, sx + perpX, sy + perpY, f.aimAngle, w.damage * dmgMult, sizeMult, isCrit, null, sharpenSpd);
    spawnProjectile(eng, f, w, sx - perpX, sy - perpY, f.aimAngle, w.damage * dmgMult, sizeMult, isCrit, null, sharpenSpd);
  } else if (w.id === 'boomerang') {
    const targetRange = clamp(f.aimDist || w.range, 130, w.range);
    const spd = w.projSpeed * sharpenSpd;
    eng.projectiles.push({
      id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'boomerang', x: sx, y: sy,
      vx: Math.cos(f.aimAngle) * spd, vy: Math.sin(f.aimAngle) * spd, speed: spd,
      radius: w.projRadius * sizeMult, damage: w.damage * dmgMult, returnDamage: w.returnDamage * dmgMult,
      knockback: w.knockback, traveled: 0, maxDist: targetRange, phase: 'out', spin: 0, bouncesLeft: 0, hitIds: new Set(), crit: isCrit
    });
  } else if (w.id === 'bomber') {
    const targetDist = clamp(f.aimDist || 240, 85, w.range);
    const ang = f.aimAngle + rand(-w.spread, w.spread);
    const spd = w.projSpeed * sharpenSpd;
    eng.projectiles.push({
      id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'bomber', x: sx, y: sy,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, speed: spd,
      radius: w.projRadius * sizeMult, damage: w.damage * dmgMult, splashRadius: w.splashRadius * sizeMult,
      knockback: w.knockback, traveled: 0, maxDist: targetDist, bouncesLeft: 0, hitIds: new Set(), crit: isCrit
    });
  } else {
    const ang = f.aimAngle + (w.spread ? rand(-w.spread, w.spread) : 0);
    const bounces = (w.id === 'rifle' && f.overdriveTimer > 0) ? 2 : (w.bounces || 0);
    spawnProjectile(eng, f, w, sx, sy, ang, w.damage * dmgMult, sizeMult, isCrit, bounces, sharpenSpd);
  }

  eng.events.push({ kind: 'shoot', weaponId: w.id, playerId: f.id, x: sx, y: sy });
}

function triggerTeslaChain(eng, ownerId, firstTarget, chainDmg) {
  let best = null, minDist = 170;
  for (const other of eng.fighters) {
    if (!other.alive || other.id === ownerId || other.id === firstTarget.id) continue;
    const d = Math.hypot(other.x - firstTarget.x, other.y - firstTarget.y);
    if (d < minDist) { minDist = d; best = other; }
  }
  if (best) {
    eng.effects.push({ id: eng.nextEntityId++, kind: 'chain', x: firstTarget.x, y: firstTarget.y, x2: best.x, y2: best.y, color: '#38bdf8', t: 0.28, maxT: 0.28 });
    eng.applyHit(ownerId, best, chainDmg, 0, 0, 'tesla');
  }
}

function detonateBomb(eng, p) {
  const r = p.splashRadius || 70;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'boom', x: p.x, y: p.y, radius: r, color: p.color, t: 0.38, maxT: 0.38 });
  eng.events.push({ kind: 'boom', x: p.x, y: p.y });

  for (const obs of eng.obstacles) {
    if (obs.kind !== 'eraser' || !obs.alive) continue;
    const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
    if (Math.hypot(cx - p.x, cy - p.y) <= r + Math.max(obs.w, obs.h) * 0.4) {
      damageEraser(eng, obs, p.damage, p.ownerId);
    }
  }

  for (const b of eng.barrels) {
    if (!b.alive) continue;
    if (Math.hypot(b.x - p.x, b.y - p.y) <= r + b.r) {
      b.hp -= p.damage; b.lastHitterId = p.ownerId;
      if (b.hp <= 0) eng.detonateBarrel(b, p.ownerId);
    }
  }

  for (const target of eng.fighters) {
    if (!target.alive || target.id === p.ownerId) continue;
    const dx = target.x - p.x, dy = target.y - p.y, dist = Math.hypot(dx, dy);
    if (dist <= r + ARENA.PLAYER_RADIUS) {
      const falloff = clamp(1 - (dist / (r + ARENA.PLAYER_RADIUS)) * 0.5, 0.5, 1.0);
      const dmg = p.damage * falloff;
      const nx = dist > 0.01 ? dx / dist : 1, ny = dist > 0.01 ? dy / dist : 0;
      const kb = (p.knockback || 210) * falloff;
      eng.applyHit(p.ownerId, target, dmg, nx * kb, ny * kb, 'bomber');
    }
  }
}

module.exports = { fireWeapon, spawnProjectile, spawnSplitShots, triggerTeslaChain, detonateBomb };
