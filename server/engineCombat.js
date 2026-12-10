'use strict';

const Shared = require('../shared/constants');
const { ARENA, SPAWN_POINTS, clamp } = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function stepBarrels(eng, dt) {
  for (const b of eng.barrels) {
    if (!b.alive) {
      if (eng.phase === 'PLAYING') {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) { b.alive = true; b.hp = b.maxHp; b.lastHitterId = null; }
      }
      continue;
    }
    b.flashTimer = Math.max(0, b.flashTimer - dt);
  }
}

function detonateBarrel(eng, b, attackerId) {
  if (!b.alive) return;
  b.alive = false; b.hp = 0; b.respawnTimer = 14.0;

  const r = 102;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'boom', x: b.x, y: b.y, radius: r, color: '#e2e8f0', t: 0.42, maxT: 0.42 });
  eng.zones.push({ id: eng.nextEntityId++, ownerId: attackerId || null, kind: 'whiteout', x: b.x, y: b.y, radius: 78, color: '#f8fafc', t: 0, maxT: 3.6 });
  eng.events.push({ kind: 'boom', x: b.x, y: b.y });

  for (const target of eng.fighters) {
    if (!target.alive) continue;
    const dx = target.x - b.x, dy = target.y - b.y, dist = Math.hypot(dx, dy);
    if (dist <= r + ARENA.PLAYER_RADIUS) {
      const nx = dist > 0.01 ? dx / dist : 1, ny = dist > 0.01 ? dy / dist : 0;
      if (target.id === attackerId) {
        target.kbVx = clamp((target.kbVx || 0) + nx * 190, -420, 420);
        target.kbVy = clamp((target.kbVy || 0) + ny * 190, -420, 420);
      } else {
        applyHit(eng, attackerId, target, 28, nx * 240, ny * 240, 'barrel');
      }
    }
  }
}

function knockoutFighter(eng, target, attacker) {
  const targetWasStreak = target.streak >= 3;
  target.alive = false; target.hp = 0; target.deaths++; target.streak = 0;
  target.respawnTimer = 2.0; target.coffeeTimer = 0; target.overdriveTimer = 0;
  target.iceBoostTimer = 0; target.rushBoostTimer = 0; target.flameTrailTimer = 0;
  target.sharpenTimer = 0; target.inkDiveTimer = 0; target.orbitalTimer = 0; target.brawlerChargeTimer = 0; target.chronoHistory = [];
  target.burnTimer = 0; target.stunTimer = 0; target.slowTimer = 0; target.shieldHp = 0;
  target.onLandAction = null;

  if (target.activeOrbId) {
    const idx = eng.projectiles.findIndex(p => p.id === target.activeOrbId);
    if (idx !== -1) eng.projectiles.splice(idx, 1);
    target.activeOrbId = null;
    target.specialCd = 5.5;
  }

  if (eng.phase === 'PLAYING') {
    const mult = eng.getScoreMultiplier();
    const lost = target.score >= 25 ? Math.min(40, Math.round(target.score * 0.2)) : 0;
    target.score = Math.max(0, target.score - lost);

    const dropCount = target.id === eng.leaderId ? 3 : 2;
    for (let d = 0; d < dropCount; d++) {
      const ang = (d * Math.PI * 2) / dropCount + rand(-0.4, 0.4);
      eng.spawnPickup('drop', false, { x: target.x + Math.cos(ang) * 24, y: target.y + Math.sin(ang) * 24 });
    }

    if (attacker && attacker.id !== target.id) {
      attacker.kills++; attacker.streak++;
      const isLeaderKill = target.id === eng.leaderId;
      const baseKill = isLeaderKill ? 45 : targetWasStreak ? 40 : 28;
      const killPts = baseKill * mult;
      eng.addScore(attacker, killPts);
      eng.addXp(attacker, 24);
      eng.effects.push({
        id: eng.nextEntityId++, kind: 'text', x: attacker.x, y: attacker.y - 32, color: '#b45309',
        text: isLeaderKill ? `[1] КОРОЛЬ СВЕРГНУТ! +${killPts} зв.` : attacker.streak >= 3 ? `[x2] СЕРИЯ x${attacker.streak}! +${killPts} зв.` : ` +${killPts} зв.`,
        t: 1.25, maxT: 1.25
      });
    }
  } else if (attacker && attacker.id !== target.id) {
    attacker.kills++; attacker.streak++;
  }

  eng.effects.push({ id: eng.nextEntityId++, kind: 'ko', x: target.x, y: target.y, color: target.color, t: 0.75, maxT: 0.75 });
  eng.events.push({ kind: 'ko', targetId: target.id, attackerId: attacker ? attacker.id : null, x: target.x, y: target.y });
}

function applyHit(eng, attackerId, target, rawDamage, kbX, kbY, weaponKind) {
  if (!target.alive) return;

  if (target.spawnShieldTimer > 0) {
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: target.x, y: target.y - 24, color: '#3b82f6', text: 'ЩИТ!', t: 0.45, maxT: 0.45 });
    return;
  }

  if (target.dashIFrameTimer > 0) {
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: target.x, y: target.y - 24, color: '#0d9488', text: 'УВОРОТ!', t: 0.55, maxT: 0.55 });
    eng.events.push({ kind: 'dodge', playerId: target.id });
    return;
  }

  const dmg = Math.max(1, rawDamage);
  let remaining = dmg;
  if (target.shieldHp > 0) {
    const absorbed = Math.min(target.shieldHp, remaining);
    target.shieldHp -= absorbed;
    remaining -= absorbed;
  }

  target.hp = Math.max(0, target.hp - remaining);
  target.flashTimer = 0.16;
  target.kbVx = clamp((target.kbVx || 0) + kbX, -440, 440);
  target.kbVy = clamp((target.kbVy || 0) + kbY, -440, 440);
  target.lastDamagerId = attackerId;
  target.lastDamagedAt = eng.elapsed;

  const attacker = attackerId ? eng.fighterById.get(attackerId) : null;
  const mult = eng.getScoreMultiplier();

  if (attacker && attacker.id !== target.id) {
    attacker.damageDealt += dmg;
    eng.addXp(attacker, dmg * 0.46);
    const bountyFactor = target.id === eng.leaderId ? 1.4 : target.isLastPlace ? 0.75 : 1.0;
    if (eng.phase === 'PLAYING') eng.addScore(attacker, dmg * 0.42 * bountyFactor * mult);

    if (
      target.weaponId === 'cactus' &&
      weaponKind !== 'thorns' &&
      attacker.alive &&
      Math.hypot(attacker.x - target.x, attacker.y - target.y) <= 105
    ) {
      const thornDmg = Math.max(2, dmg * 0.15);
      applyHit(eng, target.id, attacker, thornDmg, 0, 0, 'thorns');
    }
  }

  eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: target.x, y: target.y, color: attacker ? attacker.color : '#e11d48', t: 0.25, maxT: 0.25 });
  eng.effects.push({ id: eng.nextEntityId++, kind: 'dmg', x: target.x + rand(-8, 8), y: target.y - 22, color: dmg >= 28 ? '#dc2626' : '#334155', text: `-${Math.round(dmg)}`, t: 0.65, maxT: 0.65 });
  eng.events.push({ kind: 'hit', targetId: target.id, attackerId, dmg, x: target.x, y: target.y });

  if (target.hp <= 0) knockoutFighter(eng, target, attacker);
}

function respawnFighter(eng, f) {
  const spawns = (eng.map && eng.map.spawnPoints) || SPAWN_POINTS;
  let best = spawns[0], bestScore = -Infinity;
  const aliveEnemies = eng.fighters.filter(o => o.alive && o.id !== f.id);
  for (const sp of spawns) {
    let minDist = 9999;
    for (const e of aliveEnemies) { const d = Math.hypot(e.x - sp.x, e.y - sp.y); if (d < minDist) minDist = d; }
    const jitter = rand(0, 40);
    if (minDist + jitter > bestScore) { bestScore = minDist + jitter; best = sp; }
  }
  f.x = best.x; f.y = best.y; f.vx = 0; f.vy = 0; f.kbVx = 0; f.kbVy = 0;
  f.hp = f.maxHp; f.alive = true; f.spawnShieldTimer = 2.2;
  f.fireCd = 0.2; f.stunTimer = 0; f.slowTimer = 0; f.burnTimer = 0; f.sharpenTimer = 0; f.jumpFlyTimer = 0; f.onLandAction = null;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 56, color: f.color, t: 0.55, maxT: 0.55 });
}

module.exports = { stepBarrels, detonateBarrel, applyHit, knockoutFighter, respawnFighter };
