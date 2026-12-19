'use strict';

const Shared = require('../shared/constants');
const { triggerTeslaChain, detonateBomb, spawnSplitShots } = require('./engineShooting');
const { damageEraser } = require('./engineMapFeatures');
const { ARENA, clamp, resolveObstacleCircle, pointHitsObstacle } = Shared;

function stepBoomerang(eng, p, idx, dt) {
  p.spin += dt * 15;
  const owner = eng.fighterById.get(p.ownerId);
  const w = eng.map.w, h = eng.map.h;

  if (p.phase === 'out') {
    const sx = p.vx * dt, sy = p.vy * dt;
    p.x += sx; p.y += sy; p.traveled += Math.hypot(sx, sy);
    const obsHit = pointHitsObstacle(p.x, p.y, p.radius * 0.65, eng.obstacles);
    if (obsHit.hit && obsHit.obs && obsHit.obs.kind === 'eraser') damageEraser(eng, obsHit.obs, p.damage * 0.8, p.ownerId);
    if (
      p.traveled >= p.maxDist || p.x < ARENA.WALL || p.x > w - ARENA.WALL ||
      p.y < ARENA.WALL || p.y > h - ARENA.WALL || obsHit.hit
    ) {
      p.phase = 'return'; p.hitIds = new Set();
    }
  } else {
    if (!owner || !owner.alive) { eng.projectiles.splice(idx, 1); return; }
    const dx = owner.x - p.x, dy = owner.y - p.y, dist = Math.hypot(dx, dy);
    if (dist <= ARENA.PLAYER_RADIUS + 14) { eng.projectiles.splice(idx, 1); return; }
    const retSpeed = p.speed * 1.15;
    p.vx = (dx / dist) * retSpeed; p.vy = (dy / dist) * retSpeed;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }

  for (const target of eng.fighters) {
    if (!target.alive || target.id === p.ownerId || p.hitIds.has(target.id)) continue;
    if (Math.hypot(target.x - p.x, target.y - p.y) <= p.radius + ARENA.PLAYER_RADIUS) {
      p.hitIds.add(target.id);
      const dmg = p.phase === 'out' ? p.damage : (p.returnDamage || p.damage);
      const ang = Math.atan2(p.vy, p.vx);
      eng.applyHit(p.ownerId, target, dmg, Math.cos(ang) * p.knockback, Math.sin(ang) * p.knockback, 'boomerang');
    }
  }
}

function handleProjectileStructures(eng, p) {
  for (const b of eng.barrels) {
    if (!b.alive) continue;
    if (Math.hypot(b.x - p.x, b.y - p.y) <= p.radius + b.r) {
      const barrelDmg = p.kind === 'builder' ? p.damage * 1.45 : p.damage;
      if (p.kind === 'bomber') {
        b.hp = 0; b.lastHitterId = p.ownerId;
        eng.detonateBarrel(b, p.ownerId); detonateBomb(eng, p);
      } else {
        b.hp -= barrelDmg; b.flashTimer = 0.12; b.lastHitterId = p.ownerId;
        eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: '#e2e8f0', t: 0.2, maxT: 0.2 });
        if (b.hp <= 0) eng.detonateBarrel(b, p.ownerId);
      }
      return !p.passThrough;
    }
  }

  for (const tr of eng.turrets) {
    if (tr.ownerId === p.ownerId) continue;
    if (Math.hypot(tr.x - p.x, tr.y - p.y) <= p.radius + tr.r) {
      tr.hp -= p.kind === 'builder' ? p.damage * 1.45 : p.damage;
      tr.flashTimer = 0.12;
      if (p.kind === 'bomber') detonateBomb(eng, p);
      if (tr.hp <= 0) {
        const killer = eng.fighterById.get(p.ownerId);
        if (killer) eng.addXp(killer, 14);
      }
      return !p.passThrough;
    }
  }

  for (const u of eng.units) {
    if (u.ownerId === p.ownerId || (p.hitIds && p.hitIds.has('u_' + u.id))) continue;
    if (Math.hypot(u.x - p.x, u.y - p.y) <= p.radius + u.r) {
      u.hp -= p.damage; u.flashTimer = 0.12;
      if (p.hitIds) p.hitIds.add('u_' + u.id);
      if (p.kind === 'bomber') detonateBomb(eng, p);
      if (u.hp <= 0) {
        const killer = eng.fighterById.get(p.ownerId);
        if (killer) eng.addXp(killer, 8);
      }
      return !p.passThrough;
    }
  }

  return false;
}

function applyFighterProjectileImpact(eng, p, target) {
  if (p.kind === 'bomber') { detonateBomb(eng, p); return; }
  let dmg = p.damage;
  if (p.kind === 'shotgun') dmg *= clamp(1 - (p.traveled / p.maxDist) * 0.30, 0.70, 1.0);
  else if (p.kind === 'sniper' && p.traveled > 340) dmg *= 1.18;

  const ang = Math.atan2(p.vy, p.vx);
  eng.applyHit(p.ownerId, target, dmg, Math.cos(ang) * p.knockback, Math.sin(ang) * p.knockback, p.kind);

  if (p.kind === 'freezer') target.slowTimer = Math.max(target.slowTimer, 0.85);
  else if (p.kind === 'flame') {
    target.burnTimer = 2.0;
    target.burnTick = Math.min(target.burnTick || 0.45, 0.45);
    target.burnDmg = 3.6 * (p.dmgMult || 1);
    target.burnOwnerId = p.ownerId;
  } else if (p.kind === 'vampire') {
    const owner = eng.fighterById.get(p.ownerId);
    if (owner && owner.alive) owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 0.18);
  } else if (p.kind === 'tesla') {
    triggerTeslaChain(eng, p.ownerId, target, dmg * 0.55);
  }
}

function steerHomingProjectile(eng, p, dt) {
  let best = null, bestD = 215;
  for (const target of eng.fighters) {
    if (!target.alive || target.id === p.ownerId) continue;
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    if (d < bestD) { bestD = d; best = target; }
  }
  if (!best) return;
  const cur = Math.atan2(p.vy, p.vx);
  const want = Math.atan2(best.y - p.y, best.x - p.x);
  let diff = want - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const next = cur + clamp(diff, -p.homing * dt, p.homing * dt);
  p.vx = Math.cos(next) * p.speed;
  p.vy = Math.sin(next) * p.speed;
}

function stepProjectiles(eng, dt) {
  const w = eng.map.w, h = eng.map.h;
  for (let i = eng.projectiles.length - 1; i >= 0; i--) {
    const p = eng.projectiles[i];
    if (p.kind === 'boomerang') { stepBoomerang(eng, p, i, dt); continue; }
    if (p.homing > 0) steerHomingProjectile(eng, p, dt);

    const stepX = p.vx * dt, stepY = p.vy * dt;
    p.x += stepX; p.y += stepY; p.traveled += Math.hypot(stepX, stepY);
    let removed = false;

    if (p.crushZones) {
      for (let zIdx = eng.zones.length - 1; zIdx >= 0; zIdx--) {
        const z = eng.zones[zIdx];
        if (z.ownerId !== p.ownerId && (z.kind === 'mine' || z.kind === 'tack') && Math.hypot(z.x - p.x, z.y - p.y) <= p.radius + (z.radius || z.r || 0)) {
          eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: z.x, y: z.y, color: '#92400e', t: 0.25, maxT: 0.25 });
          eng.zones.splice(zIdx, 1);
        }
      }
      for (const obs of eng.obstacles) {
        if (obs.kind === 'eraser' && obs.alive && !(p.hitIds && p.hitIds.has('obs_' + obs.id))) {
          const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
          if (Math.hypot(cx - p.x, cy - p.y) <= p.radius + Math.max(obs.w, obs.h) * 0.45) {
            p.hitIds.add('obs_' + obs.id);
            damageEraser(eng, obs, p.damage, p.ownerId);
          }
        }
      }
    }

    if (p.x < ARENA.WALL + p.radius || p.x > w - ARENA.WALL - p.radius) {
      if (p.bouncesLeft > 0) {
        p.bouncesLeft--; p.vx = -p.vx; p.x = clamp(p.x, ARENA.WALL + p.radius, w - ARENA.WALL - p.radius);
        eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.25, maxT: 0.25 });
      } else { if (p.kind === 'bomber') detonateBomb(eng, p); removed = true; }
    }
    if (!removed && (p.y < ARENA.WALL + p.radius || p.y > h - ARENA.WALL - p.radius)) {
      if (p.bouncesLeft > 0) {
        p.bouncesLeft--; p.vy = -p.vy; p.y = clamp(p.y, ARENA.WALL + p.radius, h - ARENA.WALL - p.radius);
        eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.25, maxT: 0.25 });
      } else { if (p.kind === 'bomber') detonateBomb(eng, p); removed = true; }
    }

    if (!removed && !p.ignoreObstacles) {
      if (p.bounceObstacles && p.bouncesLeft > 0) {
        const obsHit = resolveObstacleCircle(p, p.radius * 0.85, eng.obstacles);
        if (obsHit && obsHit.hit) {
          p.bouncesLeft--;
          const dot = p.vx * obsHit.nx + p.vy * obsHit.ny;
          if (dot < 0) { p.vx -= 2 * dot * obsHit.nx; p.vy -= 2 * dot * obsHit.ny; }
          p.x += obsHit.nx * 2; p.y += obsHit.ny * 2;
          if (obsHit.obs && obsHit.obs.kind === 'eraser') damageEraser(eng, obsHit.obs, p.damage, p.ownerId);
          eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.2, maxT: 0.2 });
        }
      } else {
        const obsHit = pointHitsObstacle(p.x, p.y, p.radius * 0.85, eng.obstacles);
        if (obsHit.hit) {
          if (p.kind === 'bomber') detonateBomb(eng, p);
          else {
            if (obsHit.obs && obsHit.obs.kind === 'eraser') damageEraser(eng, obsHit.obs, p.damage, p.ownerId);
            eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: '#6b7280', t: 0.2, maxT: 0.2 });
          }
          removed = true;
        }
      }
    }

    if (!removed) removed = handleProjectileStructures(eng, p);
    if (!removed && p.traveled >= p.maxDist) {
      if (p.kind === 'bomber') detonateBomb(eng, p);
      removed = true;
    }

    if (!removed) {
      for (const target of eng.fighters) {
        if (!target.alive || target.id === p.ownerId) continue;
        if (p.hitIds && p.hitIds.has(target.id)) continue;
        if (Math.hypot(target.x - p.x, target.y - p.y) <= p.radius + ARENA.PLAYER_RADIUS) {
          applyFighterProjectileImpact(eng, p, target);
          if (p.passThrough) p.hitIds.add(target.id);
          else { removed = true; break; }
        }
      }
    }

    if (removed) {
      if (p.splitCount > 0) spawnSplitShots(eng, p);
      if (p.kind === 'orb_roll') {
        const owner = eng.fighterById.get(p.ownerId);
        if (owner && owner.activeOrbId === p.id) { owner.activeOrbId = null; owner.specialCd = 5.5; owner.specialMaxCd = 5.5; }
      }
      eng.projectiles.splice(i, 1);
    }
  }
}

module.exports = { stepProjectiles };
