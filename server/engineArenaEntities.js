'use strict';

const Shared = require('../shared/constants');
const { ARENA, resolveObstacleCircle, clampToArena, pointHitsObstacle } = Shared;

function stepTurrets(eng, dt) {
  for (let i = eng.turrets.length - 1; i >= 0; i--) {
    const tr = eng.turrets[i];
    tr.ttl -= dt;
    tr.flashTimer = Math.max(0, tr.flashTimer - dt);
    tr.fireCd -= dt;

    const owner = eng.fighterById.get(tr.ownerId);
    if (tr.ttl <= 0 || tr.hp <= 0 || !owner || !owner.alive) {
      eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: tr.x, y: tr.y, color: tr.color, t: 0.35, maxT: 0.35 });
      eng.turrets.splice(i, 1);
      continue;
    }

    let target = null, minDist = 365;
    for (const f of eng.fighters) {
      if (!f.alive || f.id === tr.ownerId) continue;
      const d = Math.hypot(f.x - tr.x, f.y - tr.y);
      if (d < minDist) { minDist = d; target = f; }
    }

    if (target) {
      tr.aimAngle = Math.atan2(target.y - tr.y, target.x - tr.x);
      if (tr.fireCd <= 0) {
        tr.fireCd = 0.46;
        eng.projectiles.push({
          id: eng.nextEntityId++, ownerId: tr.ownerId, color: tr.color, kind: 'builder',
          x: tr.x + Math.cos(tr.aimAngle) * 20, y: tr.y + Math.sin(tr.aimAngle) * 20,
          vx: Math.cos(tr.aimAngle) * 650, vy: Math.sin(tr.aimAngle) * 650, speed: 650,
          radius: 4.5, damage: 9.2 * (tr.dmgMult || 1), knockback: 18,
          traveled: 0, maxDist: 375, bouncesLeft: 0, hitIds: new Set()
        });
      }
    }
  }
}

function stepUnits(eng, dt) {
  for (let i = eng.units.length - 1; i >= 0; i--) {
    const u = eng.units[i];
    u.ttl -= dt;
    u.flashTimer = Math.max(0, (u.flashTimer || 0) - dt);
    const owner = eng.fighterById.get(u.ownerId);
    if (u.ttl <= 0 || u.hp <= 0 || !owner || !owner.alive) {
      eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: u.x, y: u.y, color: u.color, t: 0.3, maxT: 0.3 });
      eng.units.splice(i, 1);
      continue;
    }

    let target = null, minDist = Infinity;
    for (const f of eng.fighters) {
      if (!f.alive || f.id === u.ownerId) continue;
      const d = Math.hypot(f.x - u.x, f.y - u.y);
      if (d < minDist) { minDist = d; target = f; }
    }

    if (u.kind === 'bee') {
      u.hitCd = Math.max(0, (u.hitCd || 0) - dt);
      if (target) {
        const ang = Math.atan2(target.y - u.y, target.x - u.x);
        u.aimAngle = ang;
        u.x += Math.cos(ang) * 235 * dt;
        u.y += Math.sin(ang) * 235 * dt;
        clampToArena(u, u.r, eng.map);

        if (u.hitCd <= 0 && minDist <= u.r + ARENA.PLAYER_RADIUS) {
          u.hitCd = 0.72;
          eng.applyHit(u.ownerId, target, 12.5 * (u.dmgMult || 1), Math.cos(ang) * 35, Math.sin(ang) * 35, 'bee');
          u.x -= Math.cos(ang) * 26;
          u.y -= Math.sin(ang) * 26;
        }
      }
    } else if (u.kind === 'clone') {
      u.phase = (u.phase || 0) + dt;
      u.fireCd = Math.max(0, (u.fireCd || 0) - dt);
      if (target) {
        const dx = target.x - u.x, dy = target.y - u.y;
        const d = Math.hypot(dx, dy) || 1;
        u.aimAngle = Math.atan2(dy, dx);
        const dir = d > 240 ? 1 : d < 160 ? -0.8 : 0;
        const strafe = Math.sin(u.phase * 2.4);
        const mx = (dx / d) * dir - (dy / d) * strafe;
        const my = (dy / d) * dir + (dx / d) * strafe;
        const mlen = Math.hypot(mx, my) || 1;
        u.x += (mx / mlen) * 215 * dt;
        u.y += (my / mlen) * 215 * dt;
        resolveObstacleCircle(u, u.r, eng.obstacles);
        clampToArena(u, u.r, eng.map);

        if (u.fireCd <= 0 && d <= 410) {
          u.fireCd = 0.48;
          eng.projectiles.push({
            id: eng.nextEntityId++, ownerId: u.ownerId, color: u.color, kind: 'mirror',
            x: u.x + Math.cos(u.aimAngle) * 24, y: u.y + Math.sin(u.aimAngle) * 24,
            vx: Math.cos(u.aimAngle) * 660, vy: Math.sin(u.aimAngle) * 660, speed: 660,
            radius: 4.5, damage: 7.5 * (u.dmgMult || 1), knockback: 14,
            traveled: 0, maxDist: 400, bouncesLeft: 0, hitIds: new Set()
          });
        }
      }
    }
  }
}

function stepHooks(eng, dt) {
  for (let i = eng.hooks.length - 1; i >= 0; i--) {
    const h = eng.hooks[i];
    const owner = eng.fighterById.get(h.ownerId);
    if (!owner || !owner.alive) { eng.hooks.splice(i, 1); continue; }

    if (h.state === 'out') {
      const sx = h.vx * dt, sy = h.vy * dt;
      h.x += sx; h.y += sy; h.traveled += Math.hypot(sx, sy);

      let hitEnemy = null;
      for (const target of eng.fighters) {
        if (!target.alive || target.id === h.ownerId) continue;
        if (Math.hypot(target.x - h.x, target.y - h.y) <= ARENA.PLAYER_RADIUS + 8) { hitEnemy = target; break; }
      }
      if (hitEnemy) {
        eng.applyHit(h.ownerId, hitEnemy, 16, 0, 0, 'hook');
        hitEnemy.stunTimer = Math.max(hitEnemy.stunTimer, 0.55);
        h.state = 'pullEnemy'; h.targetId = hitEnemy.id; h.timer = 0.45;
        continue;
      }
      if (pointHitsObstacle(h.x, h.y, 7, eng.obstacles).hit) {
        h.state = 'pullSelf'; h.anchorX = h.x; h.anchorY = h.y; h.timer = 0.38; continue;
      }
      if (h.traveled >= h.maxDist || h.x < ARENA.WALL || h.x > eng.map.w - ARENA.WALL || h.y < ARENA.WALL || h.y > eng.map.h - ARENA.WALL) {
        h.state = 'retract'; h.timer = 0.14;
      }
    } else if (h.state === 'pullEnemy') {
      h.timer -= dt;
      const target = eng.fighterById.get(h.targetId);
      if (!target || !target.alive || h.timer <= 0) { eng.hooks.splice(i, 1); continue; }
      const dx = owner.x - target.x, dy = owner.y - target.y, dist = Math.hypot(dx, dy) || 1;
      if (dist <= 48) { eng.hooks.splice(i, 1); continue; }
      const pullStep = Math.min(dist - 46, 920 * dt);
      target.x += (dx / dist) * pullStep; target.y += (dy / dist) * pullStep;
      resolveObstacleCircle(target, ARENA.PLAYER_RADIUS, eng.obstacles); clampToArena(target, ARENA.PLAYER_RADIUS, eng.map);
      h.x = target.x; h.y = target.y;
    } else if (h.state === 'pullSelf') {
      h.timer -= dt;
      const dx = h.anchorX - owner.x, dy = h.anchorY - owner.y, dist = Math.hypot(dx, dy) || 1;
      if (dist <= 46 || h.timer <= 0) { eng.hooks.splice(i, 1); continue; }
      const stepDist = Math.min(dist - 44, 780 * dt);
      owner.x += (dx / dist) * stepDist; owner.y += (dy / dist) * stepDist;
      resolveObstacleCircle(owner, ARENA.PLAYER_RADIUS, eng.obstacles); clampToArena(owner, ARENA.PLAYER_RADIUS, eng.map);
    } else {
      h.timer -= dt;
      if (h.timer <= 0) eng.hooks.splice(i, 1);
    }
  }
}

function stepEffects(eng, dt) {
  for (let i = eng.effects.length - 1; i >= 0; i--) {
    eng.effects[i].t -= dt;
    if (eng.effects[i].t <= 0) eng.effects.splice(i, 1);
  }
}

module.exports = { stepTurrets, stepUnits, stepHooks, stepEffects };
