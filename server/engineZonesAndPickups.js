'use strict';

const Shared = require('../shared/constants');
const { detonateBomb } = require('./engineShooting');
const { ARENA, resolveObstacleCircle, clampToArena, pointHitsObstacle } = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function findFreePoint(eng, radius = 22, preferCenter = false) {
  const w = (eng.map && eng.map.w) || ARENA.W;
  const h = (eng.map && eng.map.h) || ARENA.H;
  const obstacles = eng.obstacles || undefined;
  for (let tries = 0; tries < 25; tries++) {
    let x, y;
    if (preferCenter) {
      x = w / 2 + rand(-w * 0.2, w * 0.2);
      y = h / 2 + rand(-h * 0.2, h * 0.2);
    } else {
      x = rand(ARENA.WALL + 65, w - ARENA.WALL - 65);
      y = rand(ARENA.WALL + 65, h - ARENA.WALL - 65);
    }
    if (!pointHitsObstacle(x, y, radius + 14, obstacles).hit) return { x, y };
  }
  return { x: w / 2, y: h / 2 };
}

function spawnPickup(eng, kind, preferCenter = false, customPos = null) {
  const pos = customPos || findFreePoint(eng, 18, preferCenter);
  clampToArena(pos, 32, eng.map);
  resolveObstacleCircle(pos, 26, eng.obstacles);

  const ttl = kind === 'drop' ? 10 : kind === 'pizza' ? 14 : 24;
  eng.pickups.push({ id: eng.nextEntityId++, kind, x: pos.x, y: pos.y, t: 0, ttl, radius: kind === 'pizza' ? 18 : 13 });
}

function stepSpawners(eng, dt) {
  const w = eng.map.w, h = eng.map.h;
  const largeMult = eng.fighters.length >= 8 ? 1.45 : 1.0;
  if (!eng.starShowerTriggered && eng.elapsed >= eng.duration * 0.5 && eng.duration >= 50) {
    eng.starShowerTriggered = true;
    const showerCount = eng.fighters.length >= 8 ? 12 : 8;
    for (let s = 0; s < showerCount; s++) spawnPickup(eng, 'star', true);
    eng.effects.push({ id: eng.nextEntityId++, kind: 'banner', x: w / 2, y: 85, color: '#d97706', text: ' ЗВЕЗДОПАД НА ЛИСТКЕ!', t: 2.2, maxT: 2.2 });
    eng.events.push({ kind: 'beacon', mega: true });
  }

  const hot = eng.isHotTime();
  const maxStars = Math.round((hot ? 12 : 9) * largeMult);
  const starCount = eng.pickups.filter(p => p.kind === 'star').length;

  eng.starSpawnTimer -= dt;
  if (eng.starSpawnTimer <= 0 && starCount < maxStars) {
    spawnPickup(eng, 'star', Math.random() < 0.65);
    eng.starSpawnTimer = (hot ? 1.15 : 1.7) / largeMult;
  }

  const powerCount = eng.pickups.filter(p => p.kind === 'coffee' || p.kind === 'shield').length;
  eng.powerupSpawnTimer -= dt;
  if (eng.powerupSpawnTimer <= 0 && powerCount < 2) {
    spawnPickup(eng, Math.random() < 0.52 ? 'coffee' : 'shield', false);
    eng.powerupSpawnTimer = 9.5;
  }

  if (hot && !eng.megaPizzaSpawned && eng.timeLeft <= 12.5 && !eng.pizzaBeacon) {
    eng.megaPizzaSpawned = true;
    eng.pizzaBeacon = { x: w / 2, y: h / 2, timer: 2.5, maxTimer: 2.5, mega: true };
    eng.events.push({ kind: 'beacon', mega: true });
  } else if (!eng.pizzaBeacon && eng.timeLeft > 15) {
    eng.pizzaCycleTimer -= dt;
    if (eng.pizzaCycleTimer <= 0) {
      const pos = findFreePoint(eng, 24, true);
      eng.pizzaBeacon = { x: pos.x, y: pos.y, timer: 3.0, maxTimer: 3.0, mega: false };
      eng.pizzaCycleTimer = 15.0;
      eng.events.push({ kind: 'beacon', mega: false });
    }
  }

  if (eng.pizzaBeacon) {
    eng.pizzaBeacon.timer -= dt;
    if (eng.pizzaBeacon.timer <= 0) {
      spawnPickup(eng, 'pizza', true, { x: eng.pizzaBeacon.x, y: eng.pizzaBeacon.y });
      eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: eng.pizzaBeacon.x, y: eng.pizzaBeacon.y, radius: 56, color: '#d97706', t: 0.45, maxT: 0.45 });
      eng.pizzaBeacon = null;
    }
  }
}

function stepZones(eng, dt) {
  for (let i = eng.zones.length - 1; i >= 0; i--) {
    const z = eng.zones[i];
    z.t += dt;
    if (z.t >= z.maxT) { eng.zones.splice(i, 1); continue; }

    if (z.kind === 'cheese' || z.kind === 'ice' || z.kind === 'fire' || z.kind === 'bard') {
      z.tickTimer -= dt;
      const doTick = z.tickTimer <= 0;
      if (doTick) z.tickTimer = 0.48;
      for (const f of eng.fighters) {
        if (!f.alive) continue;
        const d = Math.hypot(f.x - z.x, f.y - z.y);
        if (d <= z.radius + ARENA.PLAYER_RADIUS * 0.5) {
          if (f.id === z.ownerId) {
            if (z.kind === 'ice' || z.kind === 'bard') f.iceBoostTimer = Math.max(f.iceBoostTimer, 0.25);
            if (z.kind === 'bard' && doTick) f.hp = Math.min(f.maxHp, f.hp + 4.8);
          } else {
            if (z.kind === 'cheese' || z.kind === 'ice') f.slowTimer = Math.max(f.slowTimer, 0.28);
            if (doTick) {
              const nx = z.kind === 'bard' && d > 1 ? ((f.x - z.x) / d) * 140 : 0;
              const ny = z.kind === 'bard' && d > 1 ? ((f.y - z.y) / d) * 140 : 0;
              eng.applyHit(z.ownerId, f, z.dmg || (z.kind === 'ice' ? 5 : 6), nx, ny, z.kind);
            }
          }
        }
      }
    } else if (z.kind === 'blackhole') {
      z.tickTimer -= dt;
      const doTick = z.tickTimer <= 0;
      if (doTick) z.tickTimer = 0.40;
      for (const f of eng.fighters) {
        if (!f.alive || f.id === z.ownerId) continue;
        const dx = z.x - f.x, dy = z.y - f.y, d = Math.hypot(dx, dy);
        if (d <= z.radius + 18) {
          f.slowTimer = Math.max(f.slowTimer, 0.25);
          if (d > 14 && f.dashTimer <= 0 && f.jumpFlyTimer <= 0) {
            const pull = 185 * dt;
            f.x += (dx / d) * pull; f.y += (dy / d) * pull;
            resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles);
            clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
          }
          if (doTick) eng.applyHit(z.ownerId, f, z.dmg || 8.2, 0, 0, 'gravity');
        }
      }
    } else if (z.kind === 'whiteout') {
      for (const f of eng.fighters) {
        if (!f.alive || f.id === z.ownerId) continue;
        if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.5) {
          f.slowTimer = Math.max(f.slowTimer, 0.25);
        }
      }
    } else if (z.kind === 'tack') {
      let triggered = false;
      for (const f of eng.fighters) {
        if (!f.alive || f.id === z.ownerId) continue;
        if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.7) {
          eng.applyHit(z.ownerId, f, 24, 0, 0, 'tack');
          f.slowTimer = Math.max(f.slowTimer, 1.6);
          triggered = true; break;
        }
      }
      if (triggered) eng.zones.splice(i, 1);
    } else if (z.kind === 'mine') {
      if (z.t < (z.armTimer || 0.45)) continue;
      let triggered = false;
      for (const f of eng.fighters) {
        if (!f.alive || f.id === z.ownerId) continue;
        if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.6) { triggered = true; break; }
      }
      if (triggered) {
        detonateBomb(eng, { ownerId: z.ownerId, x: z.x, y: z.y, color: z.color, damage: 25, splashRadius: z.splashRadius || 68, knockback: 210 });
        eng.zones.splice(i, 1);
      }
    }
  }
}

function stepPickups(eng, dt) {
  const mult = eng.getScoreMultiplier();
  for (let i = eng.pickups.length - 1; i >= 0; i--) {
    const pk = eng.pickups[i];
    pk.t += dt;
    if (pk.t >= pk.ttl) { eng.pickups.splice(i, 1); continue; }

    let pickedBy = null;
    for (const f of eng.fighters) {
      if (!f.alive) continue;
      const magnetBonus = (f.upgrades.spd || 0) * 14;
      const d = Math.hypot(f.x - pk.x, f.y - pk.y);
      if (d <= ARENA.PLAYER_RADIUS + pk.radius + magnetBonus * 0.45) { pickedBy = f; break; }
      if (magnetBonus > 0 && d < ARENA.PLAYER_RADIUS + pk.radius + magnetBonus * 2.2) {
        const pull = (120 + magnetBonus * 4) * dt;
        pk.x += ((f.x - pk.x) / (d || 1)) * pull; pk.y += ((f.y - pk.y) / (d || 1)) * pull;
      }
    }

    if (pickedBy) {
      if (pk.kind === 'star' || pk.kind === 'drop') {
        const pts = (pk.kind === 'drop' ? 12 : 15) * mult;
        eng.addScore(pickedBy, pts); eng.addXp(pickedBy, pk.kind === 'drop' ? 10 : 12); pickedBy.starsCollected++;
        eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 12, color: '#d97706', text: `+${pts}  зв.`, t: 0.75, maxT: 0.75 });
      } else if (pk.kind === 'pizza') {
        const pts = 35 * mult;
        eng.addScore(pickedBy, pts); eng.addXp(pickedBy, 20); pickedBy.starsCollected += 2;
        pickedBy.hp = Math.min(pickedBy.maxHp, pickedBy.hp + 35);
        eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 16, color: '#ea580c', text: `[Заказ] +${pts} зв. +HP!`, t: 1.15, maxT: 1.15 });
      } else if (pk.kind === 'coffee') {
        pickedBy.coffeeTimer = 5.5; eng.addXp(pickedBy, 8);
        eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 14, color: '#78350f', text: ' ТУРБО!', t: 0.95, maxT: 0.95 });
      } else if (pk.kind === 'shield') {
        pickedBy.shieldHp = Math.min(60, pickedBy.shieldHp + 45); eng.addXp(pickedBy, 8);
        eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 14, color: '#0284c7', text: ' +ЩИТ!', t: 0.95, maxT: 0.95 });
      }
      eng.events.push({ kind: 'pickup', pickupKind: pk.kind, playerId: pickedBy.id });
      eng.pickups.splice(i, 1);
    }
  }
}

module.exports = { findFreePoint, spawnPickup, stepSpawners, stepZones, stepPickups };
