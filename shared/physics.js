(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const cfg = require('./arenaConfig');
    module.exports = factory(cfg, () => [...require('./weaponsCore'), ...require('./weaponsExpanded'), ...require('./weaponsMore')]);
  } else {
    root.PencilPhysics = factory(
      root.PencilArenaConfig,
      () => [...(root.PencilWeaponsCore || []), ...(root.PencilWeaponsExpanded || []), ...(root.PencilWeaponsMore || [])]
    );
  }
})(typeof self !== 'undefined' ? self : this, function (cfg, getWeapons) {
  'use strict';

  const { ARENA, OBSTACLES, clamp } = cfg;

  function rectPenetrationNormal(x, y, obs) {
    const leftPen = x - obs.x;
    const rightPen = (obs.x + obs.w) - x;
    const topPen = y - obs.y;
    const botPen = (obs.y + obs.h) - y;
    const minPen = Math.min(leftPen, rightPen, topPen, botPen);
    if (minPen === leftPen) return { axis: 'left', nx: -1, ny: 0 };
    if (minPen === rightPen) return { axis: 'right', nx: 1, ny: 0 };
    if (minPen === topPen) return { axis: 'top', nx: 0, ny: -1 };
    return { axis: 'bot', nx: 0, ny: 1 };
  }

  function resolveSingleObstacleCircle(entity, radius, obs) {
    if (obs.alive === false) return { hit: false };
    if (obs.shape === 'circle') {
      const dx = entity.x - obs.cx;
      const dy = entity.y - obs.cy;
      const dist = Math.hypot(dx, dy);
      const minDist = radius + obs.radius;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        entity.x = obs.cx + nx * minDist;
        entity.y = obs.cy + ny * minDist;
        return { hit: true, nx, ny, obs };
      }
      return { hit: false };
    }

    const closestX = clamp(entity.x, obs.x, obs.x + obs.w);
    const closestY = clamp(entity.y, obs.y, obs.y + obs.h);
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        entity.x = closestX + nx * radius;
        entity.y = closestY + ny * radius;
        return { hit: true, nx, ny, obs };
      }
      const pen = rectPenetrationNormal(entity.x, entity.y, obs);
      if (pen.axis === 'left') entity.x = obs.x - radius;
      else if (pen.axis === 'right') entity.x = obs.x + obs.w + radius;
      else if (pen.axis === 'top') entity.y = obs.y - radius;
      else entity.y = obs.y + obs.h + radius;
      return { hit: true, nx: pen.nx, ny: pen.ny, obs };
    }
    return { hit: false };
  }

  function resolveObstacleCircle(entity, radius, obstacles = OBSTACLES) {
    let anyHit = null;
    for (let i = 0; i < obstacles.length; i++) {
      const res = resolveSingleObstacleCircle(entity, radius, obstacles[i]);
      if (res.hit) anyHit = res;
    }
    return anyHit;
  }

  function clampToArena(entity, radius, arena = ARENA) {
    const w = arena.w || arena.W;
    const h = arena.h || arena.H;
    const minX = ARENA.WALL + radius;
    const maxX = w - ARENA.WALL - radius;
    const minY = ARENA.WALL + radius;
    const maxY = h - ARENA.WALL - radius;
    let bouncedX = false;
    let bouncedY = false;

    if (entity.x < minX) { entity.x = minX; bouncedX = true; }
    else if (entity.x > maxX) { entity.x = maxX; bouncedX = true; }

    if (entity.y < minY) { entity.y = minY; bouncedY = true; }
    else if (entity.y > maxY) { entity.y = maxY; bouncedY = true; }

    return { bouncedX, bouncedY };
  }

  function pointHitsObstacle(x, y, radius, obstacles = OBSTACLES) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.alive === false) continue;
      if (obs.shape === 'circle') {
        const dx = x - obs.cx;
        const dy = y - obs.cy;
        const r = radius + obs.radius;
        if (dx * dx + dy * dy <= r * r) {
          const d = Math.hypot(dx, dy) || 1;
          return { hit: true, nx: dx / d, ny: dy / d, obs };
        }
      } else {
        const cx = clamp(x, obs.x, obs.x + obs.w);
        const cy = clamp(y, obs.y, obs.y + obs.h);
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) {
          const d = Math.hypot(dx, dy);
          if (d > 0.0001) return { hit: true, nx: dx / d, ny: dy / d, obs };
          const pen = rectPenetrationNormal(x, y, obs);
          return { hit: true, nx: pen.nx, ny: pen.ny, obs };
        }
      }
    }
    return { hit: false };
  }

  function stepPlayerMovement(p, inputMoveX, inputMoveY, dt, mapCtx = null) {
    if ((p.stunTimer || 0) > 0) {
      p.vx = 0;
      p.vy = 0;
      return;
    }

    const obstacles = (mapCtx && mapCtx.obstacles) || OBSTACLES;
    const arena = mapCtx || ARENA;

    const weapons = getWeapons();
    const weapon = weapons.find(w => w.id === p.weaponId) || weapons[0];
    const spdRank = (p.upgrades && p.upgrades.spd) || 0;
    const coffeeBoost = (p.coffeeTimer || 0) > 0 ? 1.30 : 1.0;
    const overdriveBoost = (p.overdriveTimer || 0) > 0 ? 1.16 : 1.0;
    const frostBoost = (p.iceBoostTimer || 0) > 0 ? 1.24 : 1.0;
    const rushBoost = (p.rushBoostTimer || 0) > 0 ? 1.32 : 1.0;
    const lastBoost = p.isLastPlace ? 1.08 : 1.0;
    const slowMult = (p.slowTimer || 0) > 0 ? 0.56 : 1.0;
    const targetSpeed = 235 * (weapon.speedMult || 1) * (1 + spdRank * 0.09) * coffeeBoost * overdriveBoost * frostBoost * rushBoost * lastBoost * slowMult;

    const len = Math.hypot(inputMoveX, inputMoveY);
    const mx = len > 0.01 ? inputMoveX / Math.max(1, len) : 0;
    const my = len > 0.01 ? inputMoveY / Math.max(1, len) : 0;

    if ((p.jumpFlyTimer || 0) > 0) {
      p.vx = p.jumpVx || 0;
      p.vy = p.jumpVy || 0;
      p.jumpFlyTimer = Math.max(0, p.jumpFlyTimer - dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampToArena(p, ARENA.PLAYER_RADIUS, arena);
      if (p.jumpFlyTimer <= 0) resolveObstacleCircle(p, ARENA.PLAYER_RADIUS, obstacles);
      return;
    }

    if ((p.dashTimer || 0) > 0) {
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      p.dashTimer = Math.max(0, p.dashTimer - dt);
    } else {
      const accel = 1 - Math.exp(-22 * dt);
      p.vx += (mx * targetSpeed - p.vx) * accel;
      p.vy += (my * targetSpeed - p.vy) * accel;
    }

    p.x += (p.vx + (p.kbVx || 0)) * dt;
    p.y += (p.vy + (p.kbVy || 0)) * dt;

    const kbDamp = Math.exp(-10 * dt);
    p.kbVx = (p.kbVx || 0) * kbDamp;
    p.kbVy = (p.kbVy || 0) * kbDamp;
    if (Math.abs(p.kbVx) < 1.5) p.kbVx = 0;
    if (Math.abs(p.kbVy) < 1.5) p.kbVy = 0;

    resolveObstacleCircle(p, ARENA.PLAYER_RADIUS, obstacles);
    clampToArena(p, ARENA.PLAYER_RADIUS, arena);
  }

  return {
    resolveObstacleCircle,
    clampToArena,
    pointHitsObstacle,
    stepPlayerMovement
  };
});
