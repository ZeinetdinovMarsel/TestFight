'use strict';

const Shared = require('../shared/constants');
const { triggerReflectWave } = require('./specialsClassic');
const { handleJumpLanding, recastOrbTeleport, triggerWeaponSpecial } = require('./specialsExpanded');
const { fireWeapon } = require('./engineShooting');
const { applyHit, respawnFighter } = require('./engineCombat');
const { finishInkDive, stepBrawlerCharge, stepOrbitalBlades } = require('./specialsMore');
const { computeBotAI } = require('./engineBotAI');

const {
  ARENA, getWeaponById, dashCooldownForUpgrades, maxDashCharges,
  resolveObstacleCircle, clampToArena, stepPlayerMovement
} = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function createFighterState(p, sp, map) {
  const weapon = getWeaponById(p.weaponId);
  const w = (map && map.w) || ARENA.W;
  const h = (map && map.h) || ARENA.H;
  return {
    id: p.id, name: p.name, color: p.color, weaponId: weapon.id,
    weaponSpeedMult: weapon.speedMult || 1,
    isBot: Boolean(p.isBot), botBuild: p.botBuild || 'balanced',
    x: sp.x, y: sp.y, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
    aimAngle: Math.atan2(h / 2 - sp.y, w / 2 - sp.x), aimDist: 220,
    hp: weapon.hp, maxHp: weapon.hp, shieldHp: 0,
    alive: true, respawnTimer: 0, spawnShieldTimer: 2.2,
    fireCd: 0.25, shotsFired: 0,
    dashCd: 0, dashCharges: 1, dashTimer: 0, dashVx: 0, dashVy: 0, dashIFrameTimer: 0,
    specialCd: 0, specialMaxCd: weapon.specialCd || 6.0,
    reflectCd: 0, reflectMaxCd: ARENA.REFLECT_CD,
    overdriveTimer: 0, iceBoostTimer: 0, rushBoostTimer: 0, flameTrailTimer: 0, flameDropCd: 0,
    sharpenTimer: 0, sharpenCd: 0, boostPadCd: 0, portalCd: 0,
    inkDiveTimer: 0, orbitalTimer: 0, orbitalAngle: 0, orbitalHitCd: {},
    brawlerChargeTimer: 0, brawlerHitIds: new Set(), chronoHistory: [], chronoRecCd: 0,
    activeOrbId: null, orbRecastDelay: 0, onLandAction: null,
    stunTimer: 0, slowTimer: 0, burnTimer: 0, burnTick: 0, burnDmg: 3.0, burnOwnerId: null,
    jumpFlyTimer: 0, jumpVx: 0, jumpVy: 0, padCooldown: 0,
    coffeeTimer: 0, flashTimer: 0, recoil: 0,
    score: 0, kills: 0, deaths: 0, streak: 0, damageDealt: 0, starsCollected: 0,
    level: 1, xp: 0, xpNeeded: Shared.xpNeededForLevel(1),
    upgradePoints: 0, upgrades: { dmg: 0, rate: 0, spd: 0, hp: 0 },
    isLastPlace: false, lastDamagerId: null, lastDamagedAt: -10,
    input: { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 220, shoot: false, dash: false, special: false, reflect: false },
    botAi: { strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: rand(0.8, 2.0) }
  };
}

function tickFighterTimers(eng, f, dt) {
  f.fireCd = Math.max(0, f.fireCd - dt);
  f.dashIFrameTimer = Math.max(0, f.dashIFrameTimer - dt);
  f.spawnShieldTimer = Math.max(0, f.spawnShieldTimer - dt);
  f.coffeeTimer = Math.max(0, f.coffeeTimer - dt);
  f.overdriveTimer = Math.max(0, f.overdriveTimer - dt);
  f.iceBoostTimer = Math.max(0, f.iceBoostTimer - dt);
  f.rushBoostTimer = Math.max(0, f.rushBoostTimer - dt);
  f.sharpenTimer = Math.max(0, f.sharpenTimer - dt);
  f.sharpenCd = Math.max(0, f.sharpenCd - dt);
  f.boostPadCd = Math.max(0, f.boostPadCd - dt);
  f.portalCd = Math.max(0, f.portalCd - dt);
  f.orbRecastDelay = Math.max(0, f.orbRecastDelay - dt);
  f.stunTimer = Math.max(0, f.stunTimer - dt);
  f.slowTimer = Math.max(0, f.slowTimer - dt);
  f.padCooldown = Math.max(0, f.padCooldown - dt);
  f.flashTimer = Math.max(0, f.flashTimer - dt);
  f.recoil = Math.max(0, f.recoil - dt * 4.5);

  if (f.inkDiveTimer > 0) {
    f.inkDiveTimer = Math.max(0, f.inkDiveTimer - dt);
    if (f.inkDiveTimer <= 0) finishInkDive(eng, f);
  }
  if (f.brawlerChargeTimer > 0) stepBrawlerCharge(eng, f, dt);
  if (f.orbitalTimer > 0) stepOrbitalBlades(eng, f, dt);

  f.chronoRecCd -= dt;
  if (f.chronoRecCd <= 0) {
    f.chronoRecCd = 0.25;
    f.chronoHistory.push({ x: f.x, y: f.y, hp: f.hp });
    if (f.chronoHistory.length > 10) f.chronoHistory.shift();
  }

  if (f.flameTrailTimer > 0) {
    f.flameTrailTimer = Math.max(0, f.flameTrailTimer - dt);
    f.flameDropCd -= dt;
    if (f.flameDropCd <= 0) {
      f.flameDropCd = 0.22;
      eng.zones.push({
        id: eng.nextEntityId++, ownerId: f.id, kind: 'fire', x: f.x, y: f.y, radius: 35, color: '#f97316',
        t: 0, maxT: 2.2, tickTimer: 0.15, dmg: 7.2 * (1 + (f.upgrades.dmg || 0) * 0.13)
      });
    }
  }
  if (f.burnTimer > 0) {
    f.burnTimer = Math.max(0, f.burnTimer - dt);
    f.burnTick -= dt;
    if (f.burnTick <= 0) {
      f.burnTick = 0.45;
      applyHit(eng, f.burnOwnerId, f, f.burnDmg || 3.6, 0, 0, 'burn');
      if (!f.alive) return false;
    }
  }
  return true;
}

function stepFighter(eng, f, dt) {
  if (!f.alive) {
    f.input.dash = false; f.input.special = false; f.input.reflect = false; f.input.shoot = false;
    if (eng.phase === 'OVERTIME') return;
    f.respawnTimer -= dt;
    if (f.respawnTimer <= 0) respawnFighter(eng, f);
    return;
  }
  if (f.isBot) computeBotAI(eng, f, dt);
  if (!tickFighterTimers(eng, f, dt)) return;

  const abilityRate = (f.upgrades.rate || 0) >= 5 ? 1.33 : 1.0;
  if (!f.activeOrbId) f.specialCd = Math.max(0, f.specialCd - dt * abilityRate);
  f.reflectCd = Math.max(0, f.reflectCd - dt * abilityRate);

  const maxCharges = maxDashCharges(f.upgrades.spd);
  const fullDashCd = dashCooldownForUpgrades(f.upgrades.spd);
  if (f.dashCharges < maxCharges) {
    f.dashCd -= dt;
    if (f.dashCd <= 0) { f.dashCharges++; f.dashCd = f.dashCharges < maxCharges ? fullDashCd : 0; }
  } else f.dashCd = 0;

  if ((f.upgrades.hp || 0) >= 5 && eng.elapsed - f.lastDamagedAt >= 3.0 && f.hp < f.maxHp) {
    f.hp = Math.min(f.maxHp, f.hp + 4.5 * dt);
  }

  f.aimAngle = f.input.aimAngle;
  f.aimDist = f.input.aimDist;

  if (f.input.dash) {
    f.input.dash = false;
    if (f.stunTimer <= 0 && f.dashCharges > 0 && f.dashTimer <= 0) {
      let dx = f.input.moveX, dy = f.input.moveY;
      const mlen = Math.hypot(dx, dy);
      if (mlen > 0.05) { dx /= mlen; dy /= mlen; }
      else { dx = Math.cos(f.aimAngle); dy = Math.sin(f.aimAngle); }
      f.dashVx = dx * 600; f.dashVy = dy * 600; f.dashTimer = 0.16; f.dashIFrameTimer = 0.21; f.dashCharges--;
      if (f.dashCd <= 0) f.dashCd = fullDashCd;
      eng.effects.push({ id: eng.nextEntityId++, kind: 'dash', x: f.x, y: f.y, angle: Math.atan2(dy, dx), color: f.color, t: 0.3, maxT: 0.3 });
      eng.events.push({ kind: 'dash', playerId: f.id, x: f.x, y: f.y });
    }
  }
  if (f.input.special) {
    f.input.special = false;
    if (f.stunTimer <= 0) {
      if (f.activeOrbId) { if (f.orbRecastDelay <= 0) recastOrbTeleport(eng, f); }
      else if (f.specialCd <= 0) triggerWeaponSpecial(eng, f);
    }
  }
  if (f.input.reflect) {
    f.input.reflect = false;
    if (f.stunTimer <= 0 && f.reflectCd <= 0) triggerReflectWave(eng, f);
  }

  const wasAirborne = f.jumpFlyTimer > 0;
  stepPlayerMovement(f, f.input.moveX, f.input.moveY, dt, eng.map);
  if (wasAirborne && f.jumpFlyTimer <= 0 && f.onLandAction) handleJumpLanding(eng, f);

  if (f.input.shoot && f.fireCd <= 0 && f.stunTimer <= 0 && f.jumpFlyTimer <= 0 && f.inkDiveTimer <= 0) fireWeapon(eng, f);
}

function separateAliveFighters(fighters, map) {
  const obstacles = (map && map.obstacles) || undefined;
  const aliveList = fighters.filter(f => f.alive && f.jumpFlyTimer <= 0);
  for (let i = 0; i < aliveList.length; i++) {
    for (let j = i + 1; j < aliveList.length; j++) {
      const a = aliveList[i], b = aliveList[j];
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 0.001, minDist = ARENA.PLAYER_RADIUS * 2;
      if (dist < minDist) {
        const push = (minDist - dist) * 0.5, nx = dx / dist, ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        resolveObstacleCircle(a, ARENA.PLAYER_RADIUS, obstacles);
        resolveObstacleCircle(b, ARENA.PLAYER_RADIUS, obstacles);
        clampToArena(a, ARENA.PLAYER_RADIUS, map);
        clampToArena(b, ARENA.PLAYER_RADIUS, map);
      }
    }
  }
}

module.exports = { createFighterState, stepFighter, separateAliveFighters };
