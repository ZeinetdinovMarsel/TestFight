'use strict';

const Shared = require('../shared/constants');
const { ARENA, clamp, resolveObstacleCircle, clampToArena } = Shared;

function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function triggerClassicSpecial(eng, f, w, dmgMult, sizeMult) {
  if (w.id === 'rifle') {
    f.overdriveTimer = 2.0;
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#2563eb', text: '[!] ШКВАЛ-РИКОШЕТ!', t: 0.9, maxT: 0.9 });
    eng.events.push({ kind: 'special', weaponId: w.id, playerId: f.id });
    return true;
  }

  if (w.id === 'shotgun') {
    const ang = f.aimAngle;
    eng.hooks.push({
      id: eng.nextEntityId++, ownerId: f.id, color: f.color,
      x: f.x + Math.cos(ang) * 26, y: f.y + Math.sin(ang) * 26,
      vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900,
      traveled: 0, maxDist: 420, state: 'out', targetId: null, anchorX: 0, anchorY: 0, timer: 0
    });
    eng.events.push({ kind: 'hook', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'sniper') {
    eng.zones.push({ id: eng.nextEntityId++, ownerId: f.id, kind: 'tack', x: f.x, y: f.y, radius: 25, color: f.color, t: 0, maxT: 6.5 });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 36, color: '#7c3aed', t: 0.35, maxT: 0.35 });
    const blinkDist = clamp(f.aimDist || 220, 70, 245);
    f.x += Math.cos(f.aimAngle) * blinkDist;
    f.y += Math.sin(f.aimAngle) * blinkDist;
    resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles);
    clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 40, color: '#38bdf8', t: 0.4, maxT: 0.4 });
    eng.events.push({ kind: 'blink', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'boomerang') {
    eng.zones.push({ id: eng.nextEntityId++, ownerId: f.id, kind: 'cheese', x: f.x, y: f.y, radius: 68, color: '#facc15', t: 0, maxT: 3.6, tickTimer: 0.1 });
    [-0.32, 0, 0.32].forEach(offset => {
      const ang = f.aimAngle + offset;
      eng.projectiles.push({
        id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'boomerang',
        x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
        vx: Math.cos(ang) * w.projSpeed, vy: Math.sin(ang) * w.projSpeed, speed: w.projSpeed,
        radius: w.projRadius * sizeMult, damage: w.damage * 0.88 * dmgMult, returnDamage: w.returnDamage * 0.88 * dmgMult,
        knockback: w.knockback, traveled: 0, maxDist: clamp(f.aimDist || 270, 150, 310),
        phase: 'out', spin: 0, bouncesLeft: 0, hitIds: new Set()
      });
    });
    eng.events.push({ kind: 'shoot', weaponId: 'boomerang', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'bomber') {
    eng.zones.push({ id: eng.nextEntityId++, ownerId: f.id, kind: 'mine', x: f.x, y: f.y, radius: 36, splashRadius: 76, color: f.color, t: 0, maxT: 8.5, armTimer: 0.45 });
    let jx = f.input.moveX, jy = f.input.moveY;
    const len = Math.hypot(jx, jy);
    if (len > 0.05) { jx /= len; jy /= len; }
    else { jx = Math.cos(f.aimAngle); jy = Math.sin(f.aimAngle); }
    f.jumpFlyTimer = 0.28; f.jumpVx = jx * 540; f.jumpVy = jy * 540;
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.28);
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 44, color: '#f59e0b', t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'mine', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'tesla') {
    const radius = 225;
    f.iceBoostTimer = Math.max(f.iceBoostTimer, 1.5); f.slowTimer = 0;
    let hitAny = 0;
    for (const target of eng.fighters) {
      if (!target.alive || target.id === f.id) continue;
      if (Math.hypot(target.x - f.x, target.y - f.y) <= radius) {
        hitAny++;
        eng.effects.push({ id: eng.nextEntityId++, kind: 'chain', x: f.x, y: f.y, x2: target.x, y2: target.y, color: '#0ea5e9', t: 0.32, maxT: 0.32 });
        target.stunTimer = Math.max(target.stunTimer, 0.35);
        eng.applyHit(f.id, target, 18 * dmgMult, 0, 0, 'tesla');
      }
    }
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius, color: '#0ea5e9', t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'tesla', playerId: f.id, count: hitAny, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'vampire') {
    const startX = f.x, startY = f.y;
    const lungeDist = clamp(f.aimDist || 210, 90, 230);
    f.x += Math.cos(f.aimAngle) * lungeDist; f.y += Math.sin(f.aimAngle) * lungeDist;
    resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles); clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);
    eng.effects.push({ id: eng.nextEntityId++, kind: 'chain', x: startX, y: startY, x2: f.x, y2: f.y, color: '#be123c', t: 0.32, maxT: 0.32 });

    let totalHeal = 0;
    for (const target of eng.fighters) {
      if (!target.alive || target.id === f.id) continue;
      if (pointToSegDist(target.x, target.y, startX, startY, f.x, f.y) <= 38) {
        eng.applyHit(f.id, target, 20 * dmgMult, 0, 0, 'vampire');
        totalHeal += 15;
      }
    }
    if (totalHeal > 0) {
      const healAmt = Math.min(22, totalHeal);
      f.hp = Math.min(f.maxHp, f.hp + healAmt);
      eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#16a34a', text: ` +${healAmt} HP`, t: 0.9, maxT: 0.9 });
    }
    eng.events.push({ kind: 'bite', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'freezer') {
    const dropDist = clamp(f.aimDist || 190, 0, 275);
    const pos = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
    clampToArena(pos, 40, eng.map);
    eng.zones.push({ id: eng.nextEntityId++, ownerId: f.id, kind: 'ice', x: pos.x, y: pos.y, radius: 92, color: '#38bdf8', t: 0, maxT: 3.4, tickTimer: 0.2 });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 92, color: '#7dd3fc', t: 0.4, maxT: 0.4 });
    eng.events.push({ kind: 'ice', playerId: f.id, x: pos.x, y: pos.y });
    return true;
  }

  if (w.id === 'builder') {
    for (let i = eng.turrets.length - 1; i >= 0; i--) {
      if (eng.turrets[i].ownerId === f.id) {
        eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: eng.turrets[i].x, y: eng.turrets[i].y, color: f.color, t: 0.3, maxT: 0.3 });
        eng.turrets.splice(i, 1);
      }
    }
    const placeDist = clamp(f.aimDist || 95, 35, 145);
    const pos = { x: f.x + Math.cos(f.aimAngle) * placeDist, y: f.y + Math.sin(f.aimAngle) * placeDist };
    resolveObstacleCircle(pos, 20, eng.obstacles); clampToArena(pos, 28, eng.map);
    eng.turrets.push({
      id: eng.nextEntityId++, ownerId: f.id, color: f.color, x: pos.x, y: pos.y,
      r: 17, hp: 48, maxHp: 48, aimAngle: f.aimAngle, fireCd: 0.35, ttl: 8.5, dmgMult, flashTimer: 0
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 34, color: f.color, t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'turret', playerId: f.id, x: pos.x, y: pos.y });
    return true;
  }

  if (w.id === 'cactus') {
    f.shieldHp = Math.min(60, f.shieldHp + 18);
    for (let k = 0; k < 12; k++) {
      const ang = (k * Math.PI * 2) / 12;
      eng.projectiles.push({
        id: eng.nextEntityId++, ownerId: f.id, color: f.color, kind: 'cactus',
        x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * 650, vy: Math.sin(ang) * 650, speed: 650,
        radius: 4.8 * sizeMult, damage: 15.0 * dmgMult, knockback: 24,
        traveled: 0, maxDist: 300, bouncesLeft: 0, hitIds: new Set()
      });
    }
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 60, color: '#22c55e', t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'special', weaponId: 'cactus', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  return false;
}

function triggerReflectWave(eng, f) {
  f.reflectCd = ARENA.REFLECT_CD;
  f.reflectMaxCd = ARENA.REFLECT_CD;
  f.slowTimer = 0;

  const R = ARENA.REFLECT_RADIUS;
  let reflectedCount = 0;

  for (const p of eng.projectiles) {
    if (p.ownerId === f.id || p.kind === 'log_roll' || p.kind === 'orb_roll') continue;
    if (Math.hypot(p.x - f.x, p.y - f.y) <= R) {
      const prevOwner = eng.fighterById.get(p.ownerId);
      p.ownerId = f.id;
      p.color = f.color;
      p.traveled = 0;
      p.hitIds = new Set();
      p.damage *= 1.25;
      if (p.returnDamage) p.returnDamage *= 1.25;
      if (p.kind === 'boomerang') p.phase = 'out';
      if (prevOwner && prevOwner.alive) {
        const ang = Math.atan2(prevOwner.y - p.y, prevOwner.x - p.x);
        const spd = Math.hypot(p.vx, p.vy) * 1.2;
        p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd;
      } else {
        p.vx = -p.vx * 1.2; p.vy = -p.vy * 1.2;
      }
      reflectedCount++;
    }
  }

  for (const enemy of eng.fighters) {
    if (!enemy.alive || enemy.id === f.id) continue;
    const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
    if (d <= R + ARENA.PLAYER_RADIUS) {
      enemy.kbVx = clamp((enemy.kbVx || 0) + (dx / d) * 320, -450, 450);
      enemy.kbVy = clamp((enemy.kbVy || 0) + (dy / d) * 320, -450, 450);
    }
  }

  eng.effects.push({ id: eng.nextEntityId++, kind: 'reflect', x: f.x, y: f.y, radius: R, color: '#7c3aed', t: 0.35, maxT: 0.35 });
  if (reflectedCount > 0) {
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#6d28d9', text: `[Щит] ОТРАЖЕНО (${reflectedCount})!`, t: 0.9, maxT: 0.9 });
  }
  eng.events.push({ kind: 'reflect', playerId: f.id, count: reflectedCount, x: f.x, y: f.y });
}

module.exports = { triggerClassicSpecial, triggerReflectWave };
