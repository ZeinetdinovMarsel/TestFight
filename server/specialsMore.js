'use strict';

const Shared = require('../shared/constants');
const { damageEraser } = require('./engineMapFeatures');
const { ARENA, clamp, resolveObstacleCircle, clampToArena } = Shared;

function finishInkDive(eng, f) {
  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
  const radius = 82;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'boom', x: f.x, y: f.y, radius, color: f.color, t: 0.35, maxT: 0.35 });
  eng.events.push({ kind: 'ink', playerId: f.id, x: f.x, y: f.y });
  for (const target of eng.fighters) {
    if (!target.alive || target.id === f.id) continue;
    const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
    if (d <= radius + ARENA.PLAYER_RADIUS) {
      target.slowTimer = Math.max(target.slowTimer, 1.0);
      const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
      eng.applyHit(f.id, target, 15 * dmgMult, nx * 150, ny * 150, 'ink');
    }
  }
}

function stepBrawlerCharge(eng, f, dt) {
  f.brawlerChargeTimer = Math.max(0, f.brawlerChargeTimer - dt);
  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
  for (const obs of eng.obstacles) {
    if (obs.kind !== 'eraser' || !obs.alive) continue;
    const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
    if (Math.hypot(f.x - cx, f.y - cy) <= Math.max(obs.w, obs.h) * 0.5 + ARENA.PLAYER_RADIUS + 6) {
      damageEraser(eng, obs, 60, f.id);
    }
  }
  for (const target of eng.fighters) {
    if (!target.alive || target.id === f.id || f.brawlerHitIds.has(target.id)) continue;
    const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
    if (d <= ARENA.PLAYER_RADIUS * 2 + 10) {
      f.brawlerHitIds.add(target.id);
      target.stunTimer = Math.max(target.stunTimer, 0.52);
      const nx = d > 0.01 ? dx / d : Math.cos(f.aimAngle);
      const ny = d > 0.01 ? dy / d : Math.sin(f.aimAngle);
      eng.applyHit(f.id, target, 17.5 * dmgMult, nx * 260, ny * 260, 'brawler');
    }
  }
}

function stepOrbitalBlades(eng, f, dt) {
  if ((f.orbitalTimer || 0) <= 0) return;
  f.orbitalTimer = Math.max(0, f.orbitalTimer - dt);
  f.orbitalAngle = (f.orbitalAngle || 0) + dt * 5.2;
  const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;

  for (const [tid, cd] of Object.entries(f.orbitalHitCd)) {
    f.orbitalHitCd[tid] = Math.max(0, cd - dt);
  }
  for (let k = 0; k < 3; k++) {
    const a = f.orbitalAngle + (k * Math.PI * 2) / 3;
    const bx = f.x + Math.cos(a) * 48;
    const by = f.y + Math.sin(a) * 48;
    for (const target of eng.fighters) {
      if (!target.alive || target.id === f.id || (f.orbitalHitCd[target.id] || 0) > 0) continue;
      if (Math.hypot(target.x - bx, target.y - by) <= ARENA.PLAYER_RADIUS + 14) {
        f.orbitalHitCd[target.id] = 0.38;
        eng.applyHit(f.id, target, 13.8 * dmgMult, Math.cos(a) * 90, Math.sin(a) * 90, 'blades');
      }
    }
  }
}

function triggerMoreSpecial(eng, f, w, dmgMult) {
  if (w.id === 'magnet') {
    for (const pk of eng.pickups) {
      if (Math.hypot(pk.x - f.x, pk.y - f.y) <= 310) {
        pk.x = f.x + (pk.x - f.x) * 0.25;
        pk.y = f.y + (pk.y - f.y) * 0.25;
      }
    }
    for (const target of eng.fighters) {
      if (!target.alive || target.id === f.id) continue;
      const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
      if (d <= 205) {
        target.shieldHp = 0;
        const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
        eng.applyHit(f.id, target, 14.5 * dmgMult, nx * 315, ny * 315, 'magnet');
      }
    }
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 205, color: '#ef4444', t: 0.38, maxT: 0.38 });
    eng.events.push({ kind: 'magnet', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'ink') {
    f.inkDiveTimer = 0.85;
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.85);
    f.rushBoostTimer = Math.max(f.rushBoostTimer, 0.85);
    f.slowTimer = 0;
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 24, color: '#1e293b', text: '🎨 В КЛЯКСУ!', t: 0.8, maxT: 0.8 });
    eng.events.push({ kind: 'ink', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'blades') {
    f.orbitalTimer = 4.2;
    f.orbitalAngle = 0;
    f.orbitalHitCd = {};
    f.rushBoostTimer = Math.max(f.rushBoostTimer, 2.2);
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 52, color: f.color, t: 0.35, maxT: 0.35 });
    eng.events.push({ kind: 'blades', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'chrono') {
    const snapPt = (f.chronoHistory && f.chronoHistory[0]) || { x: f.x, y: f.y, hp: f.hp };
    eng.effects.push({ id: eng.nextEntityId++, kind: 'chain', x: f.x, y: f.y, x2: snapPt.x, y2: snapPt.y, color: '#06b6d4', t: 0.4, maxT: 0.4 });
    f.x = snapPt.x; f.y = snapPt.y;
    resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles);
    clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
    const healed = Math.max(0, Math.min(f.maxHp, snapPt.hp) - f.hp);
    f.hp = Math.min(f.maxHp, Math.max(f.hp, snapPt.hp));
    f.stunTimer = 0; f.slowTimer = 0; f.burnTimer = 0;
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.3);
    const msg = healed >= 5 ? `⌛ +${Math.round(healed)} HP` : '⌛ ПЕРЕМОТКА!';
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 26, color: '#0284c7', text: msg, t: 0.9, maxT: 0.9 });
    eng.events.push({ kind: 'chrono', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'brawler') {
    const ang = f.aimAngle;
    const flyDur = 0.27;
    f.jumpFlyTimer = flyDur;
    f.jumpVx = Math.cos(ang) * 775;
    f.jumpVy = Math.sin(ang) * 775;
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, flyDur);
    f.brawlerChargeTimer = flyDur;
    f.brawlerHitIds = new Set();
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 24, color: '#dc2626', text: '🥊 ТАРАН!', t: 0.7, maxT: 0.7 });
    eng.events.push({ kind: 'dash', playerId: f.id, x: f.x, y: f.y });
    return true;
  }

  if (w.id === 'bard') {
    const pos = { x: f.x + Math.cos(f.aimAngle) * 45, y: f.y + Math.sin(f.aimAngle) * 45 };
    clampToArena(pos, 40, eng.map);
    eng.zones.push({
      id: eng.nextEntityId++, ownerId: f.id, kind: 'bard',
      x: pos.x, y: pos.y, radius: 112, color: '#10b981', t: 0, maxT: 3.3, tickTimer: 0.2,
      dmg: 8.6 * dmgMult
    });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 112, color: '#10b981', t: 0.4, maxT: 0.4 });
    eng.events.push({ kind: 'bard', playerId: f.id, x: pos.x, y: pos.y });
    return true;
  }

  return false;
}

module.exports = { finishInkDive, stepBrawlerCharge, stepOrbitalBlades, triggerMoreSpecial };
