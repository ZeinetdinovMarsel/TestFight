'use strict';

const Shared = require('../shared/constants');
const {
  ARENA,
  WEAPONS,
  UPGRADES,
  OBSTACLES,
  JUMP_PADS,
  BARREL_SPOTS,
  SPAWN_POINTS,
  ORDER_SUGGESTIONS,
  getWeaponById,
  xpNeededForLevel,
  dashCooldownForUpgrades,
  maxDashCharges,
  clamp,
  resolveObstacleCircle,
  clampToArena,
  pointHitsObstacle,
  stepPlayerMovement
} = Shared;

const rand = (a, b) => a + Math.random() * (b - a);

function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

class GameEngine {
  constructor(options = {}) {
    this.duration = clamp(Number(options.duration) || ARENA.DEFAULT_DURATION, 30, 180);
    this.skipOvertime = Boolean(options.skipOvertime);
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'PLAYING'; // 'PLAYING' | 'OVERTIME' | 'FINISHED'
    this.overtimePlayers = new Set();

    this.fighters = [];
    this.fighterById = new Map();
    this.projectiles = [];
    this.hooks = [];
    this.zones = [];
    this.turrets = [];
    this.units = []; // bees (hive) and mirror clones (mirror)
    this.barrels = [];
    this.pickups = [];
    this.effects = [];
    this.events = [];

    this.nextEntityId = 1;
    this.starSpawnTimer = 0.5;
    this.powerupSpawnTimer = 6.0;
    this.pizzaCycleTimer = 11.0;
    this.pizzaBeacon = null;
    this.megaPizzaSpawned = false;
    this.starShowerTriggered = false;

    this.leaderId = null;
    this.lastPlaceId = null;
    this.loser = null;
    this.standings = [];
  }

  initMatch(participants) {
    this.fighters = participants.map((p, idx) => {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      const weapon = getWeaponById(p.weaponId);
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        weaponId: weapon.id,
        weaponSpeedMult: weapon.speedMult || 1,
        isBot: Boolean(p.isBot),
        botBuild: p.botBuild || 'balanced',

        x: sp.x, y: sp.y,
        vx: 0, vy: 0, kbVx: 0, kbVy: 0,
        aimAngle: Math.atan2(ARENA.H / 2 - sp.y, ARENA.W / 2 - sp.x),
        aimDist: 220,

        hp: weapon.hp, maxHp: weapon.hp, shieldHp: 0,
        alive: true, respawnTimer: 0, spawnShieldTimer: 1.6,

        fireCd: 0.25, shotsFired: 0,
        dashCd: 0, dashCharges: 1, dashTimer: 0, dashVx: 0, dashVy: 0, dashIFrameTimer: 0,

        specialCd: 0, specialMaxCd: weapon.specialCd || 6.0,
        reflectCd: 0, reflectMaxCd: ARENA.REFLECT_CD,

        overdriveTimer: 0,
        iceBoostTimer: 0,
        rushBoostTimer: 0,
        flameTrailTimer: 0,
        flameDropCd: 0,
        activeOrbId: null,
        orbRecastDelay: 0,
        onLandAction: null,
        stunTimer: 0,
        slowTimer: 0,
        burnTimer: 0,
        burnTick: 0,
        burnDmg: 3.0,
        burnOwnerId: null,
        jumpFlyTimer: 0, jumpVx: 0, jumpVy: 0, padCooldown: 0,

        coffeeTimer: 0, flashTimer: 0, recoil: 0,

        score: 0, kills: 0, deaths: 0, streak: 0, damageDealt: 0, starsCollected: 0,
        level: 1, xp: 0, xpNeeded: xpNeededForLevel(1),
        upgradePoints: 0, upgrades: { dmg: 0, rate: 0, spd: 0, hp: 0 },

        isLastPlace: false, lastDamagerId: null, lastDamagedAt: -10,
        input: { moveX: 0, moveY: 0, aimAngle: 0, aimDist: 220, shoot: false, dash: false, special: false, reflect: false },
        botAi: { strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: rand(0.8, 2.0) }
      };
    });

    this.fighterById.clear();
    this.fighters.forEach(f => this.fighterById.set(f.id, f));

    this.barrels = BARREL_SPOTS.map(b => ({
      id: b.id, x: b.x, y: b.y, r: b.r,
      hp: 30, maxHp: 30, alive: true, respawnTimer: 0, flashTimer: 0, lastHitterId: null
    }));

    for (let i = 0; i < 7; i++) this.spawnPickup('star', true);
    this.updateRankFlags();
  }

  isHotTime() {
    return this.phase === 'PLAYING' && this.timeLeft <= ARENA.HOT_TIME_SEC;
  }

  getScoreMultiplier() {
    return this.isHotTime() ? 2 : 1;
  }

  setInput(id, input) {
    const f = this.fighterById.get(id);
    if (!f || f.isBot) return;
    f.input.moveX = clamp(Number(input.moveX) || 0, -1, 1);
    f.input.moveY = clamp(Number(input.moveY) || 0, -1, 1);
    if (Number.isFinite(input.aimAngle)) f.input.aimAngle = input.aimAngle;
    if (Number.isFinite(input.aimDist)) f.input.aimDist = clamp(input.aimDist, 40, 600);
    f.input.shoot = Boolean(input.shoot);
    if (input.dash) f.input.dash = true;
    if (input.special) f.input.special = true;
    if (input.reflect) f.input.reflect = true;
  }

  applyUpgrade(id, upgradeId) {
    const f = this.fighterById.get(id);
    if (!f || f.upgradePoints <= 0) return false;
    const def = UPGRADES.find(u => u.id === upgradeId);
    if (!def) return false;

    const currentRank = f.upgrades[upgradeId] || 0;
    if (currentRank >= def.max) return false;

    f.upgrades[upgradeId] = currentRank + 1;
    f.upgradePoints--;

    if (upgradeId === 'hp') {
      f.maxHp += 24;
      if (f.alive) f.hp = Math.min(f.maxHp, f.hp + 35);
    }
    if (upgradeId === 'spd' && f.upgrades.spd >= 5) {
      f.dashCharges = Math.min(2, f.dashCharges + 1);
    }

    const isMastery = f.upgrades[upgradeId] >= 5;
    this.effects.push({
      id: this.nextEntityId++, kind: 'levelup', x: f.x, y: f.y,
      color: isMastery ? '#ca8a04' : f.color,
      text: isMastery ? `★ МАСТЕР: ${def.name}!` : `${def.icon} ${def.name} ${f.upgrades[upgradeId]}!`,
      t: 1.15, maxT: 1.15
    });
    this.events.push({ kind: 'upgrade', playerId: f.id });
    return true;
  }

  findFreePoint(radius = 22, preferCenter = false) {
    for (let tries = 0; tries < 25; tries++) {
      let x, y;
      if (preferCenter) {
        x = ARENA.W / 2 + rand(-220, 220);
        y = ARENA.H / 2 + rand(-140, 140);
      } else {
        x = rand(ARENA.WALL + 65, ARENA.W - ARENA.WALL - 65);
        y = rand(ARENA.WALL + 65, ARENA.H - ARENA.WALL - 65);
      }
      if (!pointHitsObstacle(x, y, radius + 14).hit) return { x, y };
    }
    return { x: ARENA.W / 2, y: ARENA.H / 2 };
  }

  spawnPickup(kind, preferCenter = false, customPos = null) {
    const pos = customPos || this.findFreePoint(18, preferCenter);
    clampToArena(pos, 32);
    resolveObstacleCircle(pos, 26);

    const ttl = kind === 'drop' ? 10 : kind === 'pizza' ? 14 : 24;
    this.pickups.push({ id: this.nextEntityId++, kind, x: pos.x, y: pos.y, t: 0, ttl, radius: kind === 'pizza' ? 18 : 13 });
  }

  addXp(f, amount) {
    if (!f || amount <= 0) return;
    f.xp += amount;
    while (f.xp >= f.xpNeeded && f.level < 22) {
      f.xp -= f.xpNeeded;
      f.level++;
      f.upgradePoints++;
      f.xpNeeded = xpNeededForLevel(f.level);
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 26, color: '#216933', text: `УР. ${f.level}! (+1)`, t: 1.1, maxT: 1.1 });
      this.events.push({ kind: 'levelup', playerId: f.id });
    }
  }

  addScore(f, points) {
    if (!f || points <= 0) return;
    f.score += Math.round(points);
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;

    this.events = [];
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.phase === 'PLAYING') this.stepSpawners(dt);

    for (const f of this.fighters) this.stepFighter(f, dt);

    const aliveList = this.fighters.filter(f => f.alive && f.jumpFlyTimer <= 0);
    for (let i = 0; i < aliveList.length; i++) {
      for (let j = i + 1; j < aliveList.length; j++) {
        const a = aliveList[i], b = aliveList[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = ARENA.PLAYER_RADIUS * 2;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          resolveObstacleCircle(a, ARENA.PLAYER_RADIUS); resolveObstacleCircle(b, ARENA.PLAYER_RADIUS);
          clampToArena(a, ARENA.PLAYER_RADIUS); clampToArena(b, ARENA.PLAYER_RADIUS);
        }
      }
    }

    this.stepHooks(dt);
    this.stepTurrets(dt);
    this.stepUnits(dt);
    this.stepBarrels(dt);
    this.stepZones(dt);
    this.stepProjectiles(dt);
    this.stepPickups(dt);
    this.stepEffects(dt);
    this.updateRankFlags();

    if (this.phase === 'OVERTIME') {
      const aliveOT = this.fighters.filter(f => this.overtimePlayers.has(f.id) && f.alive);
      if (aliveOT.length <= 1 || this.timeLeft <= 0) this.finishOvertime();
      return;
    }

    if (this.phase === 'PLAYING' && this.timeLeft <= 0) this.resolveMatchEnd();
  }

  stepSpawners(dt) {
    if (!this.starShowerTriggered && this.elapsed >= this.duration * 0.5 && this.duration >= 50) {
      this.starShowerTriggered = true;
      for (let s = 0; s < 8; s++) this.spawnPickup('star', true);
      this.effects.push({ id: this.nextEntityId++, kind: 'banner', x: ARENA.W / 2, y: 85, color: '#d97706', text: '🌠 ЗВЕЗДОПАД НА ЛИСТКЕ!', t: 2.2, maxT: 2.2 });
      this.events.push({ kind: 'beacon', mega: true });
    }

    const hot = this.isHotTime();
    const maxStars = hot ? 12 : 9;
    const starCount = this.pickups.filter(p => p.kind === 'star').length;

    this.starSpawnTimer -= dt;
    if (this.starSpawnTimer <= 0 && starCount < maxStars) {
      this.spawnPickup('star', Math.random() < 0.65);
      this.starSpawnTimer = hot ? 1.15 : 1.7;
    }

    const powerCount = this.pickups.filter(p => p.kind === 'coffee' || p.kind === 'shield').length;
    this.powerupSpawnTimer -= dt;
    if (this.powerupSpawnTimer <= 0 && powerCount < 2) {
      this.spawnPickup(Math.random() < 0.52 ? 'coffee' : 'shield', false);
      this.powerupSpawnTimer = 9.5;
    }

    if (hot && !this.megaPizzaSpawned && this.timeLeft <= 12.5 && !this.pizzaBeacon) {
      this.megaPizzaSpawned = true;
      this.pizzaBeacon = { x: ARENA.W / 2, y: ARENA.H / 2, timer: 2.5, maxTimer: 2.5, mega: true };
      this.events.push({ kind: 'beacon', mega: true });
    } else if (!this.pizzaBeacon && this.timeLeft > 15) {
      this.pizzaCycleTimer -= dt;
      if (this.pizzaCycleTimer <= 0) {
        const pos = this.findFreePoint(24, true);
        this.pizzaBeacon = { x: pos.x, y: pos.y, timer: 3.0, maxTimer: 3.0, mega: false };
        this.pizzaCycleTimer = 15.0;
        this.events.push({ kind: 'beacon', mega: false });
      }
    }

    if (this.pizzaBeacon) {
      this.pizzaBeacon.timer -= dt;
      if (this.pizzaBeacon.timer <= 0) {
        this.spawnPickup('pizza', true, { x: this.pizzaBeacon.x, y: this.pizzaBeacon.y });
        this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: this.pizzaBeacon.x, y: this.pizzaBeacon.y, radius: 56, color: '#d97706', t: 0.45, maxT: 0.45 });
        this.pizzaBeacon = null;
      }
    }
  }

  stepFighter(f, dt) {
    if (!f.alive) {
      if (this.phase === 'OVERTIME') return;
      f.respawnTimer -= dt;
      if (f.respawnTimer <= 0) this.respawnFighter(f);
      return;
    }

    if (f.isBot) this.computeBotAI(f, dt);

    f.fireCd = Math.max(0, f.fireCd - dt);
    f.dashIFrameTimer = Math.max(0, f.dashIFrameTimer - dt);
    f.spawnShieldTimer = Math.max(0, f.spawnShieldTimer - dt);
    f.coffeeTimer = Math.max(0, f.coffeeTimer - dt);
    f.overdriveTimer = Math.max(0, f.overdriveTimer - dt);
    f.iceBoostTimer = Math.max(0, f.iceBoostTimer - dt);
    f.rushBoostTimer = Math.max(0, f.rushBoostTimer - dt);
    f.orbRecastDelay = Math.max(0, f.orbRecastDelay - dt);
    f.stunTimer = Math.max(0, f.stunTimer - dt);
    f.slowTimer = Math.max(0, f.slowTimer - dt);
    f.padCooldown = Math.max(0, f.padCooldown - dt);
    f.flashTimer = Math.max(0, f.flashTimer - dt);
    f.recoil = Math.max(0, f.recoil - dt * 4.5);

    // Flame trail drop while Flame Dash is active
    if (f.flameTrailTimer > 0) {
      f.flameTrailTimer = Math.max(0, f.flameTrailTimer - dt);
      f.flameDropCd -= dt;
      if (f.flameDropCd <= 0) {
        f.flameDropCd = 0.22;
        this.zones.push({
          id: this.nextEntityId++, ownerId: f.id, kind: 'fire',
          x: f.x, y: f.y, radius: 35, color: '#f97316', t: 0, maxT: 2.2, tickTimer: 0.15,
          dmg: 7.2 * (1 + (f.upgrades.dmg || 0) * 0.13)
        });
      }
    }

    // Burn DoT damage tick
    if (f.burnTimer > 0) {
      f.burnTimer = Math.max(0, f.burnTimer - dt);
      f.burnTick -= dt;
      if (f.burnTick <= 0) {
        f.burnTick = 0.45;
        this.applyHit(f.burnOwnerId, f, f.burnDmg || 3.6, 0, 0, 'burn');
        if (!f.alive) return;
      }
    }

    const abilityRate = (f.upgrades.rate || 0) >= 5 ? 1.33 : 1.0;
    if (!f.activeOrbId) {
      f.specialCd = Math.max(0, f.specialCd - dt * abilityRate);
    }
    f.reflectCd = Math.max(0, f.reflectCd - dt * abilityRate);

    const maxCharges = maxDashCharges(f.upgrades.spd);
    const fullDashCd = dashCooldownForUpgrades(f.upgrades.spd);
    if (f.dashCharges < maxCharges) {
      f.dashCd -= dt;
      if (f.dashCd <= 0) {
        f.dashCharges++;
        f.dashCd = f.dashCharges < maxCharges ? fullDashCd : 0;
      }
    } else {
      f.dashCd = 0;
    }

    if ((f.upgrades.hp || 0) >= 5 && this.elapsed - f.lastDamagedAt >= 3.0 && f.hp < f.maxHp) {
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
        f.dashVx = dx * 600; f.dashVy = dy * 600;
        f.dashTimer = 0.16; f.dashIFrameTimer = 0.21; f.dashCharges--;
        if (f.dashCd <= 0) f.dashCd = fullDashCd;
        this.effects.push({ id: this.nextEntityId++, kind: 'dash', x: f.x, y: f.y, angle: Math.atan2(dy, dx), color: f.color, t: 0.3, maxT: 0.3 });
        this.events.push({ kind: 'dash', playerId: f.id, x: f.x, y: f.y });
      }
    }

    // Active [E]: allow Puck Orb teleport recast cleanly even while specialCd is zero
    if (f.input.special) {
      f.input.special = false;
      if (f.stunTimer <= 0) {
        if (f.activeOrbId) {
          if (f.orbRecastDelay <= 0) this.recastOrbTeleport(f);
        } else if (f.specialCd <= 0) {
          this.triggerWeaponSpecial(f);
        }
      }
    }

    if (f.input.reflect) {
      f.input.reflect = false;
      if (f.stunTimer <= 0 && f.reflectCd <= 0) this.triggerReflectWave(f);
    }

    const wasAirborne = f.jumpFlyTimer > 0;
    stepPlayerMovement(f, f.input.moveX, f.input.moveY, dt);
    if (wasAirborne && f.jumpFlyTimer <= 0 && f.onLandAction) {
      this.handleJumpLanding(f);
    }

    if (f.padCooldown <= 0 && f.jumpFlyTimer <= 0 && f.stunTimer <= 0) {
      for (const pad of JUMP_PADS) {
        if (Math.hypot(f.x - pad.x, f.y - pad.y) <= pad.r + ARENA.PLAYER_RADIUS * 0.6) {
          const dx = pad.targetX - f.x, dy = pad.targetY - f.y, flyDur = 0.44;
          f.jumpFlyTimer = flyDur; f.jumpVx = dx / flyDur; f.jumpVy = dy / flyDur;
          f.dashIFrameTimer = Math.max(f.dashIFrameTimer, flyDur);
          f.padCooldown = 2.4;
          this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: pad.x, y: pad.y, radius: 42, color: '#0284c7', t: 0.4, maxT: 0.4 });
          this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 22, color: '#0284c7', text: '🌀 ПРЫЖОК!', t: 0.65, maxT: 0.65 });
          this.events.push({ kind: 'spring', playerId: f.id, x: pad.x, y: pad.y });
          break;
        }
      }
    }

    if (f.input.shoot && f.fireCd <= 0 && f.stunTimer <= 0 && f.jumpFlyTimer <= 0) {
      this.fireWeapon(f);
    }
  }

  handleJumpLanding(f) {
    const action = f.onLandAction;
    f.onLandAction = null;
    if (action === 'boulderSlam') {
      const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
      const slamR = 104;
      this.effects.push({ id: this.nextEntityId++, kind: 'boom', x: f.x, y: f.y, radius: slamR, color: f.color, t: 0.4, maxT: 0.4 });
      this.events.push({ kind: 'boom', x: f.x, y: f.y });
      for (const target of this.fighters) {
        if (!target.alive || target.id === f.id) continue;
        const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
        if (d <= slamR + ARENA.PLAYER_RADIUS) {
          const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
          target.stunTimer = Math.max(target.stunTimer, 0.4);
          this.applyHit(f.id, target, 22 * dmgMult, nx * 240, ny * 240, 'boulder');
        }
      }
    }
  }

  recastOrbTeleport(f) {
    const idx = this.projectiles.findIndex(p => p.id === f.activeOrbId);
    const w = getWeaponById('orb');
    f.activeOrbId = null;
    f.specialCd = w.specialCd;
    f.specialMaxCd = w.specialCd;

    if (idx === -1) return;
    const orb = this.projectiles[idx];
    this.projectiles.splice(idx, 1);

    this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 36, color: '#a855f7', t: 0.35, maxT: 0.35 });
    f.x = orb.x;
    f.y = orb.y;
    resolveObstacleCircle(f, ARENA.PLAYER_RADIUS);
    clampToArena(f, ARENA.PLAYER_RADIUS);
    f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);

    const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
    for (const target of this.fighters) {
      if (!target.alive || target.id === f.id) continue;
      if (Math.hypot(target.x - f.x, target.y - f.y) <= 90) {
        this.applyHit(f.id, target, 16 * dmgMult, 0, 0, 'orb');
      }
    }
    this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 90, color: '#7c3aed', t: 0.35, maxT: 0.35 });
    this.events.push({ kind: 'blink', playerId: f.id, x: f.x, y: f.y });
  }

  triggerWeaponSpecial(f) {
    const w = getWeaponById(f.weaponId);
    f.specialCd = w.specialCd || 6.0;
    f.specialMaxCd = f.specialCd;
    if (f.spawnShieldTimer > 0.15) f.spawnShieldTimer = 0;

    const dmgMult = 1 + (f.upgrades.dmg || 0) * 0.13;
    const sizeMult = 1 + (f.upgrades.dmg || 0) * 0.08;

    if (w.id === 'rifle') {
      f.overdriveTimer = 2.0;
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#2563eb', text: '⚡ ШКВАЛ-РИКОШЕТ!', t: 0.9, maxT: 0.9 });
      this.events.push({ kind: 'special', weaponId: w.id, playerId: f.id });
    } else if (w.id === 'shotgun') {
      const ang = f.aimAngle;
      this.hooks.push({
        id: this.nextEntityId++, ownerId: f.id, color: f.color,
        x: f.x + Math.cos(ang) * 26, y: f.y + Math.sin(ang) * 26,
        vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900,
        traveled: 0, maxDist: 420, state: 'out', targetId: null, anchorX: 0, anchorY: 0, timer: 0
      });
      this.events.push({ kind: 'hook', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'sniper') {
      this.zones.push({ id: this.nextEntityId++, ownerId: f.id, kind: 'tack', x: f.x, y: f.y, radius: 25, color: f.color, t: 0, maxT: 6.5 });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 36, color: '#7c3aed', t: 0.35, maxT: 0.35 });
      const blinkDist = clamp(f.aimDist || 220, 70, 245);
      f.x += Math.cos(f.aimAngle) * blinkDist;
      f.y += Math.sin(f.aimAngle) * blinkDist;
      resolveObstacleCircle(f, ARENA.PLAYER_RADIUS);
      clampToArena(f, ARENA.PLAYER_RADIUS);
      f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 40, color: '#38bdf8', t: 0.4, maxT: 0.4 });
      this.events.push({ kind: 'blink', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'boomerang') {
      this.zones.push({ id: this.nextEntityId++, ownerId: f.id, kind: 'cheese', x: f.x, y: f.y, radius: 68, color: '#facc15', t: 0, maxT: 3.6, tickTimer: 0.1 });
      [-0.32, 0, 0.32].forEach(offset => {
        const ang = f.aimAngle + offset;
        this.projectiles.push({
          id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'boomerang',
          x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
          vx: Math.cos(ang) * w.projSpeed, vy: Math.sin(ang) * w.projSpeed, speed: w.projSpeed,
          radius: w.projRadius * sizeMult, damage: w.damage * 0.88 * dmgMult, returnDamage: w.returnDamage * 0.88 * dmgMult,
          knockback: w.knockback, traveled: 0, maxDist: clamp(f.aimDist || 270, 150, 310),
          phase: 'out', spin: 0, bouncesLeft: 0, hitIds: new Set()
        });
      });
      this.events.push({ kind: 'shoot', weaponId: 'boomerang', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'bomber') {
      this.zones.push({ id: this.nextEntityId++, ownerId: f.id, kind: 'mine', x: f.x, y: f.y, radius: 36, splashRadius: 76, color: f.color, t: 0, maxT: 8.5, armTimer: 0.45 });
      let jx = f.input.moveX, jy = f.input.moveY;
      const len = Math.hypot(jx, jy);
      if (len > 0.05) { jx /= len; jy /= len; }
      else { jx = Math.cos(f.aimAngle); jy = Math.sin(f.aimAngle); }
      f.jumpFlyTimer = 0.28; f.jumpVx = jx * 540; f.jumpVy = jy * 540;
      f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.28);
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 44, color: '#f59e0b', t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'mine', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'tesla') {
      const radius = 225;
      f.iceBoostTimer = Math.max(f.iceBoostTimer, 1.5); f.slowTimer = 0;
      let hitAny = 0;
      for (const target of this.fighters) {
        if (!target.alive || target.id === f.id) continue;
        if (Math.hypot(target.x - f.x, target.y - f.y) <= radius) {
          hitAny++;
          this.effects.push({ id: this.nextEntityId++, kind: 'chain', x: f.x, y: f.y, x2: target.x, y2: target.y, color: '#0ea5e9', t: 0.32, maxT: 0.32 });
          target.stunTimer = Math.max(target.stunTimer, 0.35);
          this.applyHit(f.id, target, 18 * dmgMult, 0, 0, 'tesla');
        }
      }
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius, color: '#0ea5e9', t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'tesla', playerId: f.id, count: hitAny, x: f.x, y: f.y });
    } else if (w.id === 'vampire') {
      const startX = f.x, startY = f.y;
      const lungeDist = clamp(f.aimDist || 210, 90, 230);
      f.x += Math.cos(f.aimAngle) * lungeDist; f.y += Math.sin(f.aimAngle) * lungeDist;
      resolveObstacleCircle(f, ARENA.PLAYER_RADIUS); clampToArena(f, ARENA.PLAYER_RADIUS);
      f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.22);
      this.effects.push({ id: this.nextEntityId++, kind: 'chain', x: startX, y: startY, x2: f.x, y2: f.y, color: '#be123c', t: 0.32, maxT: 0.32 });

      let totalHeal = 0;
      for (const target of this.fighters) {
        if (!target.alive || target.id === f.id) continue;
        if (pointToSegDist(target.x, target.y, startX, startY, f.x, f.y) <= 38) {
          this.applyHit(f.id, target, 20 * dmgMult, 0, 0, 'vampire');
          totalHeal += 15;
        }
      }
      if (totalHeal > 0) {
        const healAmt = Math.min(22, totalHeal);
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#16a34a', text: `🦇 +${healAmt} HP`, t: 0.9, maxT: 0.9 });
      }
      this.events.push({ kind: 'bite', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'freezer') {
      const dropDist = clamp(f.aimDist || 190, 0, 275);
      const pos = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
      clampToArena(pos, 40);
      this.zones.push({ id: this.nextEntityId++, ownerId: f.id, kind: 'ice', x: pos.x, y: pos.y, radius: 92, color: '#38bdf8', t: 0, maxT: 3.4, tickTimer: 0.2 });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 92, color: '#7dd3fc', t: 0.4, maxT: 0.4 });
      this.events.push({ kind: 'ice', playerId: f.id, x: pos.x, y: pos.y });
    } else if (w.id === 'builder') {
      for (let i = this.turrets.length - 1; i >= 0; i--) {
        if (this.turrets[i].ownerId === f.id) {
          this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: this.turrets[i].x, y: this.turrets[i].y, color: f.color, t: 0.3, maxT: 0.3 });
          this.turrets.splice(i, 1);
        }
      }
      const placeDist = clamp(f.aimDist || 95, 35, 145);
      const pos = { x: f.x + Math.cos(f.aimAngle) * placeDist, y: f.y + Math.sin(f.aimAngle) * placeDist };
      resolveObstacleCircle(pos, 20); clampToArena(pos, 28);
      this.turrets.push({
        id: this.nextEntityId++, ownerId: f.id, color: f.color, x: pos.x, y: pos.y,
        r: 17, hp: 48, maxHp: 48, aimAngle: f.aimAngle, fireCd: 0.35, ttl: 8.5, dmgMult, flashTimer: 0
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 34, color: f.color, t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'turret', playerId: f.id, x: pos.x, y: pos.y });
    } else if (w.id === 'cactus') {
      f.shieldHp = Math.min(60, f.shieldHp + 18);
      for (let k = 0; k < 12; k++) {
        const ang = (k * Math.PI * 2) / 12;
        this.projectiles.push({
          id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'cactus',
          x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24,
          vx: Math.cos(ang) * 650, vy: Math.sin(ang) * 650, speed: 650,
          radius: 4.8 * sizeMult, damage: 15.0 * dmgMult, knockback: 24,
          traveled: 0, maxDist: 300, bouncesLeft: 0, hitIds: new Set()
        });
      }
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 60, color: '#22c55e', t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'special', weaponId: 'cactus', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'log') {
      // Clash Royale The Log: huge rolling log smashing enemies, turrets & clearing zones!
      const ang = f.aimAngle;
      this.projectiles.push({
        id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'log_roll',
        x: f.x + Math.cos(ang) * 32, y: f.y + Math.sin(ang) * 32,
        vx: Math.cos(ang) * 465, vy: Math.sin(ang) * 465, speed: 465,
        radius: 39 * sizeMult, damage: 32 * dmgMult, knockback: 340,
        traveled: 0, maxDist: 500, bouncesLeft: 0, hitIds: new Set(),
        passThrough: true, ignoreObstacles: true, crushZones: true
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 42, color: '#92400e', t: 0.3, maxT: 0.3 });
      this.events.push({ kind: 'log', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'gravity') {
      // Dota Enigma Black Hole at cursor!
      const dropDist = clamp(f.aimDist || 190, 0, 260);
      const pos = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
      clampToArena(pos, 55);
      this.zones.push({
        id: this.nextEntityId++, ownerId: f.id, kind: 'blackhole',
        x: pos.x, y: pos.y, radius: 122, color: '#6d28d9', t: 0, maxT: 2.1, tickTimer: 0.24,
        dmg: 8.2 * dmgMult
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 122, color: '#6d28d9', t: 0.45, maxT: 0.45 });
      this.events.push({ kind: 'blackhole', playerId: f.id, x: pos.x, y: pos.y });
    } else if (w.id === 'orb') {
      // Dota Puck Illusory Orb (no cooldown until recast or orb expires!)
      f.specialCd = 0;
      f.orbRecastDelay = 0.22;
      const ang = f.aimAngle;
      const orbProj = {
        id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'orb_roll',
        x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
        vx: Math.cos(ang) * 435, vy: Math.sin(ang) * 435, speed: 435,
        radius: 19 * sizeMult, damage: 17 * dmgMult, knockback: 28,
        traveled: 0, maxDist: 540, bouncesLeft: 0, hitIds: new Set(),
        passThrough: true, ignoreObstacles: true
      };
      this.projectiles.push(orbProj);
      f.activeOrbId = orbProj.id;
      this.events.push({ kind: 'special', weaponId: 'orb', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'hive') {
      // Clash Royale Bee Barrel -> spawns 2 live homing bees (max 3 total)!
      const dropDist = clamp(f.aimDist || 160, 40, 235);
      const center = { x: f.x + Math.cos(f.aimAngle) * dropDist, y: f.y + Math.sin(f.aimAngle) * dropDist };
      resolveObstacleCircle(center, 22); clampToArena(center, 32);

      // Keep total <= 3 bees per owner
      const existingBees = this.units.filter(u => u.ownerId === f.id && u.kind === 'bee');
      while (existingBees.length >= 2) {
        const oldest = existingBees.shift();
        const idx = this.units.indexOf(oldest);
        if (idx !== -1) this.units.splice(idx, 1);
      }

      [-22, 22].forEach(off => {
        const bx = clamp(center.x + off, ARENA.WALL + 20, ARENA.W - ARENA.WALL - 20);
        const by = clamp(center.y + (off * 0.4), ARENA.WALL + 20, ARENA.H - ARENA.WALL - 20);
        this.units.push({
          id: this.nextEntityId++, ownerId: f.id, kind: 'bee', color: f.color, name: '🐝',
          x: bx, y: by, vx: 0, vy: 0, r: 11, hp: 16, maxHp: 16, ttl: 5.8,
          hitCd: 0.26, dmgMult, flashTimer: 0, aimAngle: f.aimAngle
        });
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: center.x, y: center.y, radius: 42, color: '#eab308', t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'hive', playerId: f.id, x: center.x, y: center.y });
    } else if (w.id === 'flame') {
      // Deadlock Infernus Flame Dash!
      f.flameTrailTimer = 2.2;
      f.rushBoostTimer = Math.max(f.rushBoostTimer, 2.2);
      f.flameDropCd = 0.22;
      f.slowTimer = 0;
      this.zones.push({
        id: this.nextEntityId++, ownerId: f.id, kind: 'fire',
        x: f.x, y: f.y, radius: 35, color: '#f97316', t: 0, maxT: 2.2, tickTimer: 0.15,
        dmg: 7.2 * dmgMult
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#ea580c', text: '🔥 ФОРСАЖ!', t: 0.85, maxT: 0.85 });
      this.events.push({ kind: 'flame', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'mirror') {
      // Dota PL / Deadlock Mirage Clone! Replaces any old clone
      for (let i = this.units.length - 1; i >= 0; i--) {
        if (this.units[i].ownerId === f.id && this.units[i].kind === 'clone') this.units.splice(i, 1);
      }
      const pos = { x: f.x - Math.cos(f.aimAngle) * 38, y: f.y - Math.sin(f.aimAngle) * 38 };
      resolveObstacleCircle(pos, ARENA.PLAYER_RADIUS); clampToArena(pos, ARENA.PLAYER_RADIUS);
      this.units.push({
        id: this.nextEntityId++, ownerId: f.id, kind: 'clone', color: f.color, name: f.name, weaponId: 'mirror',
        x: pos.x, y: pos.y, vx: 0, vy: 0, r: ARENA.PLAYER_RADIUS, hp: 38, maxHp: 38, ttl: 6.5,
        fireCd: 0.35, dmgMult, flashTimer: 0, aimAngle: f.aimAngle, phase: rand(0, 6)
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: pos.x, y: pos.y, radius: 44, color: f.color, t: 0.35, maxT: 0.35 });
      this.events.push({ kind: 'clone', playerId: f.id, x: pos.x, y: pos.y });
    } else if (w.id === 'boulder') {
      // Clash Royale Mega Knight Leap + Slam on Landing!
      const jumpDist = clamp(f.aimDist || 220, 70, 275);
      const targetPos = { x: f.x + Math.cos(f.aimAngle) * jumpDist, y: f.y + Math.sin(f.aimAngle) * jumpDist };
      clampToArena(targetPos, ARENA.PLAYER_RADIUS);
      const flyDur = 0.34;
      f.jumpFlyTimer = flyDur;
      f.jumpVx = (targetPos.x - f.x) / flyDur;
      f.jumpVy = (targetPos.y - f.y) / flyDur;
      f.dashIFrameTimer = Math.max(f.dashIFrameTimer, flyDur);
      f.onLandAction = 'boulderSlam';
      this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 40, color: '#475569', t: 0.3, maxT: 0.3 });
      this.events.push({ kind: 'spring', playerId: f.id, x: f.x, y: f.y });
    } else if (w.id === 'wind') {
      // Dota Windranger Powershot + Windrun!
      f.rushBoostTimer = Math.max(f.rushBoostTimer, 1.6);
      f.slowTimer = 0;
      const ang = f.aimAngle;
      this.projectiles.push({
        id: this.nextEntityId++, ownerId: f.id, color: '#0d9488', kind: 'wind_arrow',
        x: f.x + Math.cos(ang) * 28, y: f.y + Math.sin(ang) * 28,
        vx: Math.cos(ang) * 960, vy: Math.sin(ang) * 960, speed: 960,
        radius: 15 * sizeMult, damage: 30 * dmgMult, knockback: 95,
        traveled: 0, maxDist: 680, bouncesLeft: 0, hitIds: new Set(),
        passThrough: true
      });
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 26, color: '#0d9488', text: '🏹 ПОТОК ВЕТРА!', t: 0.85, maxT: 0.85 });
      this.events.push({ kind: 'special', weaponId: 'wind', playerId: f.id, x: f.x, y: f.y });
    }
  }

  triggerReflectWave(f) {
    f.reflectCd = ARENA.REFLECT_CD;
    f.reflectMaxCd = ARENA.REFLECT_CD;
    f.slowTimer = 0;

    const R = ARENA.REFLECT_RADIUS;
    let reflectedCount = 0;

    for (const p of this.projectiles) {
      if (p.ownerId === f.id || p.kind === 'log_roll' || p.kind === 'orb_roll') continue;
      if (Math.hypot(p.x - f.x, p.y - f.y) <= R) {
        const prevOwner = this.fighterById.get(p.ownerId);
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

    for (const enemy of this.fighters) {
      if (!enemy.alive || enemy.id === f.id) continue;
      const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
      if (d <= R + ARENA.PLAYER_RADIUS) {
        enemy.kbVx = clamp((enemy.kbVx || 0) + (dx / d) * 320, -450, 450);
        enemy.kbVy = clamp((enemy.kbVy || 0) + (dy / d) * 320, -450, 450);
      }
    }

    this.effects.push({ id: this.nextEntityId++, kind: 'reflect', x: f.x, y: f.y, radius: R, color: '#7c3aed', t: 0.35, maxT: 0.35 });
    if (reflectedCount > 0) {
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 28, color: '#6d28d9', text: `🛡️ ОТРАЖЕНО (${reflectedCount})!`, t: 0.9, maxT: 0.9 });
    }
    this.events.push({ kind: 'reflect', playerId: f.id, count: reflectedCount, x: f.x, y: f.y });
  }

  stepTurrets(dt) {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const tr = this.turrets[i];
      tr.ttl -= dt;
      tr.flashTimer = Math.max(0, tr.flashTimer - dt);
      tr.fireCd -= dt;

      const owner = this.fighterById.get(tr.ownerId);
      if (tr.ttl <= 0 || tr.hp <= 0 || !owner || !owner.alive) {
        this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: tr.x, y: tr.y, color: tr.color, t: 0.35, maxT: 0.35 });
        this.turrets.splice(i, 1);
        continue;
      }

      let target = null, minDist = 365;
      for (const f of this.fighters) {
        if (!f.alive || f.id === tr.ownerId) continue;
        const d = Math.hypot(f.x - tr.x, f.y - tr.y);
        if (d < minDist) { minDist = d; target = f; }
      }

      if (target) {
        tr.aimAngle = Math.atan2(target.y - tr.y, target.x - tr.x);
        if (tr.fireCd <= 0) {
          tr.fireCd = 0.46;
          this.projectiles.push({
            id: this.nextEntityId++, ownerId: tr.ownerId, color: tr.color, kind: 'builder',
            x: tr.x + Math.cos(tr.aimAngle) * 20, y: tr.y + Math.sin(tr.aimAngle) * 20,
            vx: Math.cos(tr.aimAngle) * 650, vy: Math.sin(tr.aimAngle) * 650, speed: 650,
            radius: 4.5, damage: 9.2 * (tr.dmgMult || 1), knockback: 18,
            traveled: 0, maxDist: 375, bouncesLeft: 0, hitIds: new Set()
          });
        }
      }
    }
  }

  stepUnits(dt) {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      u.ttl -= dt;
      u.flashTimer = Math.max(0, (u.flashTimer || 0) - dt);
      const owner = this.fighterById.get(u.ownerId);
      if (u.ttl <= 0 || u.hp <= 0 || !owner || !owner.alive) {
        this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: u.x, y: u.y, color: u.color, t: 0.3, maxT: 0.3 });
        this.units.splice(i, 1);
        continue;
      }

      let target = null, minDist = Infinity;
      for (const f of this.fighters) {
        if (!f.alive || f.id === u.ownerId) continue;
        const d = Math.hypot(f.x - u.x, f.y - u.y);
        if (d < minDist) { minDist = d; target = f; }
      }

      if (u.kind === 'bee') {
        u.hitCd = Math.max(0, (u.hitCd || 0) - dt);
        if (target) {
          const ang = Math.atan2(target.y - u.y, target.x - u.x);
          u.aimAngle = ang;
          const spd = 235;
          u.x += Math.cos(ang) * spd * dt;
          u.y += Math.sin(ang) * spd * dt;
          clampToArena(u, u.r);

          if (u.hitCd <= 0 && minDist <= u.r + ARENA.PLAYER_RADIUS) {
            u.hitCd = 0.72;
            this.applyHit(u.ownerId, target, 12.5 * (u.dmgMult || 1), Math.cos(ang) * 35, Math.sin(ang) * 35, 'bee');
            // Recoil back slightly after sting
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
          resolveObstacleCircle(u, u.r);
          clampToArena(u, u.r);

          if (u.fireCd <= 0 && d <= 410) {
            u.fireCd = 0.48;
            this.projectiles.push({
              id: this.nextEntityId++, ownerId: u.ownerId, color: u.color, kind: 'mirror',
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

  stepHooks(dt) {
    for (let i = this.hooks.length - 1; i >= 0; i--) {
      const h = this.hooks[i];
      const owner = this.fighterById.get(h.ownerId);
      if (!owner || !owner.alive) { this.hooks.splice(i, 1); continue; }

      if (h.state === 'out') {
        const sx = h.vx * dt, sy = h.vy * dt;
        h.x += sx; h.y += sy; h.traveled += Math.hypot(sx, sy);

        let hitEnemy = null;
        for (const target of this.fighters) {
          if (!target.alive || target.id === h.ownerId) continue;
          if (Math.hypot(target.x - h.x, target.y - h.y) <= ARENA.PLAYER_RADIUS + 8) { hitEnemy = target; break; }
        }
        if (hitEnemy) {
          this.applyHit(h.ownerId, hitEnemy, 16, 0, 0, 'hook');
          hitEnemy.stunTimer = Math.max(hitEnemy.stunTimer, 0.55);
          h.state = 'pullEnemy'; h.targetId = hitEnemy.id; h.timer = 0.45;
          continue;
        }
        if (pointHitsObstacle(h.x, h.y, 7).hit) {
          h.state = 'pullSelf'; h.anchorX = h.x; h.anchorY = h.y; h.timer = 0.38; continue;
        }
        if (h.traveled >= h.maxDist || h.x < ARENA.WALL || h.x > ARENA.W - ARENA.WALL || h.y < ARENA.WALL || h.y > ARENA.H - ARENA.WALL) {
          h.state = 'retract'; h.timer = 0.14;
        }
      } else if (h.state === 'pullEnemy') {
        h.timer -= dt;
        const target = this.fighterById.get(h.targetId);
        if (!target || !target.alive || h.timer <= 0) { this.hooks.splice(i, 1); continue; }
        const dx = owner.x - target.x, dy = owner.y - target.y, dist = Math.hypot(dx, dy) || 1;
        if (dist <= 48) { this.hooks.splice(i, 1); continue; }
        const pullStep = Math.min(dist - 46, 920 * dt);
        target.x += (dx / dist) * pullStep; target.y += (dy / dist) * pullStep;
        resolveObstacleCircle(target, ARENA.PLAYER_RADIUS); clampToArena(target, ARENA.PLAYER_RADIUS);
        h.x = target.x; h.y = target.y;
      } else if (h.state === 'pullSelf') {
        h.timer -= dt;
        const dx = h.anchorX - owner.x, dy = h.anchorY - owner.y, dist = Math.hypot(dx, dy) || 1;
        if (dist <= 46 || h.timer <= 0) { this.hooks.splice(i, 1); continue; }
        const stepDist = Math.min(dist - 44, 780 * dt);
        owner.x += (dx / dist) * stepDist; owner.y += (dy / dist) * stepDist;
        resolveObstacleCircle(owner, ARENA.PLAYER_RADIUS); clampToArena(owner, ARENA.PLAYER_RADIUS);
      } else {
        h.timer -= dt;
        if (h.timer <= 0) this.hooks.splice(i, 1);
      }
    }
  }

  stepBarrels(dt) {
    for (const b of this.barrels) {
      if (!b.alive) {
        if (this.phase === 'PLAYING') {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) { b.alive = true; b.hp = b.maxHp; b.lastHitterId = null; }
        }
        continue;
      }
      b.flashTimer = Math.max(0, b.flashTimer - dt);
    }
  }

  detonateBarrel(b, attackerId) {
    if (!b.alive) return;
    b.alive = false; b.hp = 0; b.respawnTimer = 14.0;

    const r = 102;
    this.effects.push({ id: this.nextEntityId++, kind: 'boom', x: b.x, y: b.y, radius: r, color: '#e2e8f0', t: 0.42, maxT: 0.42 });
    this.zones.push({ id: this.nextEntityId++, ownerId: attackerId || null, kind: 'whiteout', x: b.x, y: b.y, radius: 78, color: '#f8fafc', t: 0, maxT: 3.6 });
    this.events.push({ kind: 'boom', x: b.x, y: b.y });

    for (const target of this.fighters) {
      if (!target.alive) continue;
      const dx = target.x - b.x, dy = target.y - b.y, dist = Math.hypot(dx, dy);
      if (dist <= r + ARENA.PLAYER_RADIUS) {
        const nx = dist > 0.01 ? dx / dist : 1, ny = dist > 0.01 ? dy / dist : 0;
        if (target.id === attackerId) {
          target.kbVx = clamp((target.kbVx || 0) + nx * 190, -420, 420);
          target.kbVy = clamp((target.kbVy || 0) + ny * 190, -420, 420);
        } else {
          this.applyHit(attackerId, target, 28, nx * 240, ny * 240, 'barrel');
        }
      }
    }
  }

  stepZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      if (z.t >= z.maxT) { this.zones.splice(i, 1); continue; }

      if (z.kind === 'cheese' || z.kind === 'ice' || z.kind === 'fire') {
        z.tickTimer -= dt;
        const doTick = z.tickTimer <= 0;
        if (doTick) z.tickTimer = 0.48;
        for (const f of this.fighters) {
          if (!f.alive) continue;
          if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.5) {
            if (f.id === z.ownerId) {
              if (z.kind === 'ice') f.iceBoostTimer = Math.max(f.iceBoostTimer, 0.25);
            } else {
              if (z.kind === 'cheese' || z.kind === 'ice') f.slowTimer = Math.max(f.slowTimer, 0.28);
              if (doTick) this.applyHit(z.ownerId, f, z.dmg || (z.kind === 'ice' ? 5 : 6), 0, 0, z.kind);
            }
          }
        }
      } else if (z.kind === 'blackhole') {
        z.tickTimer -= dt;
        const doTick = z.tickTimer <= 0;
        if (doTick) z.tickTimer = 0.40;
        for (const f of this.fighters) {
          if (!f.alive || f.id === z.ownerId) continue;
          const dx = z.x - f.x, dy = z.y - f.y, d = Math.hypot(dx, dy);
          if (d <= z.radius + 18) {
            f.slowTimer = Math.max(f.slowTimer, 0.25);
            if (d > 14 && f.dashTimer <= 0 && f.jumpFlyTimer <= 0) {
              const pull = 185 * dt;
              f.x += (dx / d) * pull; f.y += (dy / d) * pull;
              resolveObstacleCircle(f, ARENA.PLAYER_RADIUS);
              clampToArena(f, ARENA.PLAYER_RADIUS);
            }
            if (doTick) this.applyHit(z.ownerId, f, z.dmg || 8.2, 0, 0, 'gravity');
          }
        }
      } else if (z.kind === 'whiteout') {
        for (const f of this.fighters) {
          if (!f.alive || f.id === z.ownerId) continue;
          if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.5) {
            f.slowTimer = Math.max(f.slowTimer, 0.25);
          }
        }
      } else if (z.kind === 'tack') {
        let triggered = false;
        for (const f of this.fighters) {
          if (!f.alive || f.id === z.ownerId) continue;
          if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.7) {
            this.applyHit(z.ownerId, f, 24, 0, 0, 'tack');
            f.slowTimer = Math.max(f.slowTimer, 1.6);
            triggered = true; break;
          }
        }
        if (triggered) this.zones.splice(i, 1);
      } else if (z.kind === 'mine') {
        if (z.t < (z.armTimer || 0.45)) continue;
        let triggered = false;
        for (const f of this.fighters) {
          if (!f.alive || f.id === z.ownerId) continue;
          if (Math.hypot(f.x - z.x, f.y - z.y) <= z.radius + ARENA.PLAYER_RADIUS * 0.6) { triggered = true; break; }
        }
        if (triggered) {
          this.detonateBomb({ ownerId: z.ownerId, x: z.x, y: z.y, color: z.color, damage: 25, splashRadius: z.splashRadius || 68, knockback: 210 });
          this.zones.splice(i, 1);
        }
      }
    }
  }

  fireWeapon(f) {
    const w = getWeaponById(f.weaponId);

    if (w.id === 'boomerang') {
      const activeBooms = this.projectiles.filter(p => p.ownerId === f.id && p.kind === 'boomerang').length;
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
    const dmgMult = (1 + (f.upgrades.dmg || 0) * 0.13) * (isCrit ? 1.35 : 1.0) * cactusRage;
    const sizeMult = (1 + (f.upgrades.dmg || 0) * 0.08) * (isCrit ? 1.15 : 1.0);
    const muzzleDist = ARENA.PLAYER_RADIUS + 8;
    const sx = f.x + Math.cos(f.aimAngle) * muzzleDist;
    const sy = f.y + Math.sin(f.aimAngle) * muzzleDist;

    if (w.id === 'shotgun' || w.id === 'cactus') {
      const count = w.pellets || 3;
      for (let i = 0; i < count; i++) {
        const frac = count > 1 ? (i / (count - 1)) - 0.5 : 0;
        const ang = f.aimAngle + frac * (w.spread * 2) + rand(-0.02, 0.02);
        this.spawnProjectile(f, w, sx, sy, ang, w.damage * dmgMult, sizeMult, isCrit);
      }
    } else if (w.id === 'mirror') {
      // Twin parallel ink quills
      const perpX = -Math.sin(f.aimAngle) * 7;
      const perpY = Math.cos(f.aimAngle) * 7;
      this.spawnProjectile(f, w, sx + perpX, sy + perpY, f.aimAngle, w.damage * dmgMult, sizeMult, isCrit);
      this.spawnProjectile(f, w, sx - perpX, sy - perpY, f.aimAngle, w.damage * dmgMult, sizeMult, isCrit);
    } else if (w.id === 'boomerang') {
      const targetRange = clamp(f.aimDist || w.range, 130, w.range);
      this.projectiles.push({
        id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'boomerang', x: sx, y: sy,
        vx: Math.cos(f.aimAngle) * w.projSpeed, vy: Math.sin(f.aimAngle) * w.projSpeed, speed: w.projSpeed,
        radius: w.projRadius * sizeMult, damage: w.damage * dmgMult, returnDamage: w.returnDamage * dmgMult,
        knockback: w.knockback, traveled: 0, maxDist: targetRange, phase: 'out', spin: 0, bouncesLeft: 0, hitIds: new Set(), crit: isCrit
      });
    } else if (w.id === 'bomber') {
      const targetDist = clamp(f.aimDist || 240, 85, w.range);
      const ang = f.aimAngle + rand(-w.spread, w.spread);
      this.projectiles.push({
        id: this.nextEntityId++, ownerId: f.id, color: f.color, kind: 'bomber', x: sx, y: sy,
        vx: Math.cos(ang) * w.projSpeed, vy: Math.sin(ang) * w.projSpeed, speed: w.projSpeed,
        radius: w.projRadius * sizeMult, damage: w.damage * dmgMult, splashRadius: w.splashRadius * sizeMult,
        knockback: w.knockback, traveled: 0, maxDist: targetDist, bouncesLeft: 0, hitIds: new Set(), crit: isCrit
      });
    } else {
      const ang = f.aimAngle + (w.spread ? rand(-w.spread, w.spread) : 0);
      const bounces = (w.id === 'rifle' && f.overdriveTimer > 0) ? 2 : (w.bounces || 0);
      this.spawnProjectile(f, w, sx, sy, ang, w.damage * dmgMult, sizeMult, isCrit, bounces);
    }

    this.events.push({ kind: 'shoot', weaponId: w.id, playerId: f.id, x: sx, y: sy });
  }

  spawnProjectile(owner, w, x, y, angle, damage, sizeMult, isCrit = false, overrideBounces = null) {
    this.projectiles.push({
      id: this.nextEntityId++, ownerId: owner.id, color: owner.color, kind: w.id, x, y,
      vx: Math.cos(angle) * w.projSpeed, vy: Math.sin(angle) * w.projSpeed, speed: w.projSpeed,
      radius: w.projRadius * sizeMult, damage, knockback: w.knockback || 18,
      traveled: 0,
      maxDist: overrideBounces && overrideBounces > 0 && w.id === 'rifle' ? w.range * 1.35 : w.range,
      bouncesLeft: overrideBounces !== null ? overrideBounces : (w.bounces || 0),
      bounceObstacles: Boolean(w.bounceObstacles),
      hitIds: new Set(), crit: isCrit, dmgMult: 1 + ((owner.upgrades && owner.upgrades.dmg) || 0) * 0.13
    });
  }

  stepProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      if (p.kind === 'boomerang') {
        p.spin += dt * 16;
        const owner = this.fighterById.get(p.ownerId);

        if (p.phase === 'out') {
          const stepX = p.vx * dt, stepY = p.vy * dt;
          p.x += stepX; p.y += stepY; p.traveled += Math.hypot(stepX, stepY);

          const wallHit =
            p.x < ARENA.WALL + p.radius || p.x > ARENA.W - ARENA.WALL - p.radius ||
            p.y < ARENA.WALL + p.radius || p.y > ARENA.H - ARENA.WALL - p.radius;
          const obsHit = pointHitsObstacle(p.x, p.y, p.radius * 0.8);

          if (p.traveled >= p.maxDist || wallHit || obsHit.hit) { p.phase = 'return'; p.hitIds.clear(); }
        } else {
          if (!owner || !owner.alive) { this.projectiles.splice(i, 1); continue; }
          const dx = owner.x - p.x, dy = owner.y - p.y, dist = Math.hypot(dx, dy) || 1;
          if (dist < 24) { this.projectiles.splice(i, 1); continue; }
          const retSpeed = p.speed * 1.06;
          p.vx = (dx / dist) * retSpeed; p.vy = (dy / dist) * retSpeed;
          p.x += p.vx * dt; p.y += p.vy * dt;
        }

        for (const b of this.barrels) {
          if (!b.alive) continue;
          if (Math.hypot(b.x - p.x, b.y - p.y) <= p.radius + b.r) {
            b.hp -= p.damage; b.flashTimer = 0.12; b.lastHitterId = p.ownerId;
            if (b.hp <= 0) this.detonateBarrel(b, p.ownerId);
          }
        }

        for (const target of this.fighters) {
          if (!target.alive || target.id === p.ownerId || p.hitIds.has(target.id)) continue;
          if (Math.hypot(target.x - p.x, target.y - p.y) <= p.radius + ARENA.PLAYER_RADIUS) {
            p.hitIds.add(target.id);
            const dmg = p.phase === 'return' ? p.returnDamage : p.damage;
            const ang = Math.atan2(p.vy, p.vx);
            this.applyHit(p.ownerId, target, dmg, Math.cos(ang) * p.knockback, Math.sin(ang) * p.knockback, 'boomerang');
          }
        }
        continue;
      }

      const stepX = p.vx * dt, stepY = p.vy * dt;
      p.x += stepX; p.y += stepY; p.traveled += Math.hypot(stepX, stepY);

      let removed = false;

      if (p.crushZones) {
        for (let zIdx = this.zones.length - 1; zIdx >= 0; zIdx--) {
          const z = this.zones[zIdx];
          if (z.ownerId !== p.ownerId && (z.kind === 'mine' || z.kind === 'tack') && Math.hypot(z.x - p.x, z.y - p.y) <= p.radius + z.r) {
            this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: z.x, y: z.y, color: '#92400e', t: 0.25, maxT: 0.25 });
            this.zones.splice(zIdx, 1);
          }
        }
      }

      if (p.x < ARENA.WALL + p.radius || p.x > ARENA.W - ARENA.WALL - p.radius) {
        if (p.bouncesLeft > 0) {
          p.bouncesLeft--; p.vx = -p.vx;
          p.x = clamp(p.x, ARENA.WALL + p.radius, ARENA.W - ARENA.WALL - p.radius);
          this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.25, maxT: 0.25 });
        } else if (p.kind === 'bomber') { this.detonateBomb(p); removed = true; }
        else removed = true;
      }
      if (!removed && (p.y < ARENA.WALL + p.radius || p.y > ARENA.H - ARENA.WALL - p.radius)) {
        if (p.bouncesLeft > 0) {
          p.bouncesLeft--; p.vy = -p.vy;
          p.y = clamp(p.y, ARENA.WALL + p.radius, ARENA.H - ARENA.WALL - p.radius);
          this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.25, maxT: 0.25 });
        } else if (p.kind === 'bomber') { this.detonateBomb(p); removed = true; }
        else removed = true;
      }

      if (!removed && !p.ignoreObstacles) {
        if (p.bounceObstacles && p.bouncesLeft > 0) {
          const obsHit = resolveObstacleCircle(p, p.radius * 0.85);
          if (obsHit && obsHit.hit) {
            p.bouncesLeft--;
            const dot = p.vx * obsHit.nx + p.vy * obsHit.ny;
            if (dot < 0) {
              p.vx -= 2 * dot * obsHit.nx;
              p.vy -= 2 * dot * obsHit.ny;
            }
            p.x += obsHit.nx * 2;
            p.y += obsHit.ny * 2;
            this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.2, maxT: 0.2 });
          }
        } else if (pointHitsObstacle(p.x, p.y, p.radius * 0.85).hit) {
          if (p.kind === 'bomber') this.detonateBomb(p);
          else this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: '#6b7280', t: 0.2, maxT: 0.2 });
          removed = true;
        }
      }

      if (!removed) {
        for (const b of this.barrels) {
          if (!b.alive) continue;
          if (Math.hypot(b.x - p.x, b.y - p.y) <= p.radius + b.r) {
            const barrelDmg = p.kind === 'builder' ? p.damage * 1.45 : p.damage;
            if (p.kind === 'bomber') {
              b.hp = 0; b.lastHitterId = p.ownerId;
              this.detonateBarrel(b, p.ownerId); this.detonateBomb(p);
            } else {
              b.hp -= barrelDmg; b.flashTimer = 0.12; b.lastHitterId = p.ownerId;
              this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: p.x, y: p.y, color: '#e2e8f0', t: 0.2, maxT: 0.2 });
              if (b.hp <= 0) this.detonateBarrel(b, p.ownerId);
            }
            if (!p.passThrough) removed = true;
            break;
          }
        }
      }

      if (!removed) {
        for (const tr of this.turrets) {
          if (tr.ownerId === p.ownerId) continue;
          if (Math.hypot(tr.x - p.x, tr.y - p.y) <= p.radius + tr.r) {
            const tDmg = p.kind === 'builder' ? p.damage * 1.45 : p.damage;
            tr.hp -= tDmg; tr.flashTimer = 0.12;
            if (p.kind === 'bomber') this.detonateBomb(p);
            if (tr.hp <= 0) {
              const killer = this.fighterById.get(p.ownerId);
              if (killer) this.addXp(killer, 14);
            }
            if (!p.passThrough) removed = true;
            break;
          }
        }
      }

      if (!removed) {
        for (const u of this.units) {
          if (u.ownerId === p.ownerId || (p.hitIds && p.hitIds.has('u_' + u.id))) continue;
          if (Math.hypot(u.x - p.x, u.y - p.y) <= p.radius + u.r) {
            u.hp -= p.damage; u.flashTimer = 0.12;
            if (p.hitIds) p.hitIds.add('u_' + u.id);
            if (p.kind === 'bomber') this.detonateBomb(p);
            if (u.hp <= 0) {
              const killer = this.fighterById.get(p.ownerId);
              if (killer) this.addXp(killer, 8);
            }
            if (!p.passThrough) removed = true;
            break;
          }
        }
      }

      if (!removed && p.traveled >= p.maxDist) {
        if (p.kind === 'bomber') this.detonateBomb(p);
        removed = true;
      }

      if (!removed) {
        for (const target of this.fighters) {
          if (!target.alive || target.id === p.ownerId) continue;
          if (p.hitIds && p.hitIds.has(target.id)) continue;
          if (Math.hypot(target.x - p.x, target.y - p.y) <= p.radius + ARENA.PLAYER_RADIUS) {
            if (p.kind === 'bomber') {
              this.detonateBomb(p);
            } else {
              let dmg = p.damage;
              if (p.kind === 'shotgun') dmg *= clamp(1 - (p.traveled / p.maxDist) * 0.30, 0.70, 1.0);
              else if (p.kind === 'sniper' && p.traveled > 340) dmg *= 1.18;

              const ang = Math.atan2(p.vy, p.vx);
              const kbX = Math.cos(ang) * p.knockback;
              const kbY = Math.sin(ang) * p.knockback;
              this.applyHit(p.ownerId, target, dmg, kbX, kbY, p.kind);

              if (p.kind === 'freezer') target.slowTimer = Math.max(target.slowTimer, 0.85);
              else if (p.kind === 'flame') {
                target.burnTimer = 2.0;
                target.burnTick = Math.min(target.burnTick || 0.45, 0.45);
                target.burnDmg = 3.6 * (p.dmgMult || 1);
                target.burnOwnerId = p.ownerId;
              } else if (p.kind === 'vampire') {
                const owner = this.fighterById.get(p.ownerId);
                if (owner && owner.alive) owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 0.18);
              } else if (p.kind === 'tesla') {
                this.triggerTeslaChain(p.ownerId, target, dmg * 0.55);
              }
            }

            if (p.passThrough) {
              p.hitIds.add(target.id);
            } else {
              removed = true;
              break;
            }
          }
        }
      }

      if (removed) {
        if (p.kind === 'orb_roll') {
          const owner = this.fighterById.get(p.ownerId);
          if (owner && owner.activeOrbId === p.id) {
            owner.activeOrbId = null;
            owner.specialCd = 5.5;
            owner.specialMaxCd = 5.5;
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  triggerTeslaChain(ownerId, firstTarget, chainDmg) {
    let best = null, minDist = 170;
    for (const other of this.fighters) {
      if (!other.alive || other.id === ownerId || other.id === firstTarget.id) continue;
      const d = Math.hypot(other.x - firstTarget.x, other.y - firstTarget.y);
      if (d < minDist) { minDist = d; best = other; }
    }
    if (best) {
      this.effects.push({ id: this.nextEntityId++, kind: 'chain', x: firstTarget.x, y: firstTarget.y, x2: best.x, y2: best.y, color: '#38bdf8', t: 0.28, maxT: 0.28 });
      this.applyHit(ownerId, best, chainDmg, 0, 0, 'tesla');
    }
  }

  detonateBomb(p) {
    const r = p.splashRadius || 70;
    this.effects.push({ id: this.nextEntityId++, kind: 'boom', x: p.x, y: p.y, radius: r, color: p.color, t: 0.38, maxT: 0.38 });
    this.events.push({ kind: 'boom', x: p.x, y: p.y });

    for (const b of this.barrels) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - p.x, b.y - p.y) <= r + b.r) {
        b.hp -= p.damage; b.lastHitterId = p.ownerId;
        if (b.hp <= 0) this.detonateBarrel(b, p.ownerId);
      }
    }

    for (const target of this.fighters) {
      if (!target.alive || target.id === p.ownerId) continue;
      const dx = target.x - p.x, dy = target.y - p.y, dist = Math.hypot(dx, dy);
      if (dist <= r + ARENA.PLAYER_RADIUS) {
        const falloff = clamp(1 - (dist / (r + ARENA.PLAYER_RADIUS)) * 0.5, 0.5, 1.0);
        const dmg = p.damage * falloff;
        const nx = dist > 0.01 ? dx / dist : 1, ny = dist > 0.01 ? dy / dist : 0;
        const kb = (p.knockback || 210) * falloff;
        this.applyHit(p.ownerId, target, dmg, nx * kb, ny * kb, 'bomber');
      }
    }
  }

  applyHit(attackerId, target, rawDamage, kbX, kbY, weaponKind) {
    if (!target.alive) return;

    if (target.spawnShieldTimer > 0) {
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: target.x, y: target.y - 24, color: '#3b82f6', text: 'ЩИТ!', t: 0.45, maxT: 0.45 });
      return;
    }

    if (target.dashIFrameTimer > 0) {
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: target.x, y: target.y - 24, color: '#0d9488', text: 'УВОРОТ!', t: 0.55, maxT: 0.55 });
      this.events.push({ kind: 'dodge', playerId: target.id });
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
    target.lastDamagedAt = this.elapsed;

    const attacker = attackerId ? this.fighterById.get(attackerId) : null;
    const mult = this.getScoreMultiplier();

    if (attacker && attacker.id !== target.id) {
      attacker.damageDealt += dmg;
      this.addXp(attacker, dmg * 0.46);
      const bountyFactor = target.id === this.leaderId ? 1.4 : target.isLastPlace ? 0.75 : 1.0;
      if (this.phase === 'PLAYING') {
        this.addScore(attacker, dmg * 0.42 * bountyFactor * mult);
      }

      if (
        target.weaponId === 'cactus' &&
        weaponKind !== 'thorns' &&
        attacker.alive &&
        Math.hypot(attacker.x - target.x, attacker.y - target.y) <= 105
      ) {
        const thornDmg = Math.max(2, dmg * 0.15);
        this.applyHit(target.id, attacker, thornDmg, 0, 0, 'thorns');
      }
    }

    this.effects.push({ id: this.nextEntityId++, kind: 'spark', x: target.x, y: target.y, color: attacker ? attacker.color : '#e11d48', t: 0.25, maxT: 0.25 });
    this.effects.push({ id: this.nextEntityId++, kind: 'dmg', x: target.x + rand(-8, 8), y: target.y - 22, color: dmg >= 28 ? '#dc2626' : '#334155', text: `-${Math.round(dmg)}`, t: 0.65, maxT: 0.65 });
    this.events.push({ kind: 'hit', targetId: target.id, attackerId, dmg, x: target.x, y: target.y });

    if (target.hp <= 0) this.knockoutFighter(target, attacker);
  }

  knockoutFighter(target, attacker) {
    const targetWasStreak = target.streak >= 3;
    target.alive = false; target.hp = 0; target.deaths++; target.streak = 0;
    target.respawnTimer = 2.0; target.coffeeTimer = 0; target.overdriveTimer = 0;
    target.iceBoostTimer = 0; target.rushBoostTimer = 0; target.flameTrailTimer = 0;
    target.burnTimer = 0; target.stunTimer = 0; target.slowTimer = 0; target.shieldHp = 0;
    target.onLandAction = null;

    if (target.activeOrbId) {
      const idx = this.projectiles.findIndex(p => p.id === target.activeOrbId);
      if (idx !== -1) this.projectiles.splice(idx, 1);
      target.activeOrbId = null;
      target.specialCd = 5.5;
    }

    if (this.phase === 'PLAYING') {
      const mult = this.getScoreMultiplier();
      const lost = target.score >= 25 ? Math.min(40, Math.round(target.score * 0.2)) : 0;
      target.score = Math.max(0, target.score - lost);

      const dropCount = target.id === this.leaderId ? 3 : 2;
      for (let d = 0; d < dropCount; d++) {
        const ang = (d * Math.PI * 2) / dropCount + rand(-0.4, 0.4);
        this.spawnPickup('drop', false, { x: target.x + Math.cos(ang) * 24, y: target.y + Math.sin(ang) * 24 });
      }

      if (attacker && attacker.id !== target.id) {
        attacker.kills++; attacker.streak++;
        const isLeaderKill = target.id === this.leaderId;
        const baseKill = isLeaderKill ? 45 : targetWasStreak ? 40 : 28;
        const killPts = baseKill * mult;
        this.addScore(attacker, killPts);
        this.addXp(attacker, 24);
        this.effects.push({
          id: this.nextEntityId++, kind: 'text', x: attacker.x, y: attacker.y - 32, color: '#b45309',
          text: isLeaderKill ? `👑 КОРОЛЬ СВЕРГНУТ! +${killPts}★` : attacker.streak >= 3 ? `🔥 СЕРИЯ x${attacker.streak}! +${killPts}★` : `💥 +${killPts}★`,
          t: 1.25, maxT: 1.25
        });
      }
    } else if (attacker && attacker.id !== target.id) {
      attacker.kills++; attacker.streak++;
    }

    this.effects.push({ id: this.nextEntityId++, kind: 'ko', x: target.x, y: target.y, color: target.color, t: 0.75, maxT: 0.75 });
    this.events.push({ kind: 'ko', targetId: target.id, attackerId: attacker ? attacker.id : null, x: target.x, y: target.y });
  }

  respawnFighter(f) {
    let best = SPAWN_POINTS[0], bestScore = -Infinity;
    const aliveEnemies = this.fighters.filter(o => o.alive && o.id !== f.id);
    for (const sp of SPAWN_POINTS) {
      let minDist = 9999;
      for (const e of aliveEnemies) { const d = Math.hypot(e.x - sp.x, e.y - sp.y); if (d < minDist) minDist = d; }
      const jitter = rand(0, 40);
      if (minDist + jitter > bestScore) { bestScore = minDist + jitter; best = sp; }
    }
    f.x = best.x; f.y = best.y; f.vx = 0; f.vy = 0; f.kbVx = 0; f.kbVy = 0;
    f.hp = f.maxHp; f.alive = true; f.spawnShieldTimer = 1.6;
    f.fireCd = 0.2; f.stunTimer = 0; f.slowTimer = 0; f.burnTimer = 0; f.jumpFlyTimer = 0; f.onLandAction = null;
    this.effects.push({ id: this.nextEntityId++, kind: 'ring', x: f.x, y: f.y, radius: 30, color: f.color, t: 0.4, maxT: 0.4 });
  }

  stepPickups(dt) {
    const mult = this.getScoreMultiplier();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      if (pk.t >= pk.ttl) { this.pickups.splice(i, 1); continue; }

      let pickedBy = null;
      for (const f of this.fighters) {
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
          this.addScore(pickedBy, pts); this.addXp(pickedBy, pk.kind === 'drop' ? 10 : 12); pickedBy.starsCollected++;
          this.effects.push({ id: this.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 12, color: '#d97706', text: `+${pts} ★`, t: 0.75, maxT: 0.75 });
        } else if (pk.kind === 'pizza') {
          const pts = 35 * mult;
          this.addScore(pickedBy, pts); this.addXp(pickedBy, 20); pickedBy.starsCollected += 2;
          pickedBy.hp = Math.min(pickedBy.maxHp, pickedBy.hp + 35);
          this.effects.push({ id: this.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 16, color: '#ea580c', text: `🍕 +${pts}★ +HP!`, t: 1.15, maxT: 1.15 });
        } else if (pk.kind === 'coffee') {
          pickedBy.coffeeTimer = 5.5; this.addXp(pickedBy, 8);
          this.effects.push({ id: this.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 14, color: '#78350f', text: '☕ ТУРБО!', t: 0.95, maxT: 0.95 });
        } else if (pk.kind === 'shield') {
          pickedBy.shieldHp = Math.min(60, pickedBy.shieldHp + 45); this.addXp(pickedBy, 8);
          this.effects.push({ id: this.nextEntityId++, kind: 'text', x: pk.x, y: pk.y - 14, color: '#0284c7', text: '🫧 +ЩИТ!', t: 0.95, maxT: 0.95 });
        }
        this.events.push({ kind: 'pickup', pickupKind: pk.kind, playerId: pickedBy.id });
        this.pickups.splice(i, 1);
      }
    }
  }

  stepEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].t -= dt;
      if (this.effects[i].t <= 0) this.effects.splice(i, 1);
    }
  }

  updateRankFlags() {
    if (this.fighters.length === 0) return;
    const sorted = [...this.fighters].sort((a, b) => b.score - a.score || b.kills - a.kills || b.damageDealt - a.damageDealt);
    this.leaderId = sorted[0].score > 0 ? sorted[0].id : null;
    const minScore = sorted[sorted.length - 1].score;
    const bottomTied = sorted.filter(f => f.score === minScore);
    this.lastPlaceId = bottomTied.length === 1 && sorted.length >= 2 ? bottomTied[0].id : null;
    this.fighters.forEach(f => {
      f.isLastPlace = (this.fighters.length >= 3 && bottomTied.some(b => b.id === f.id) && f.score < sorted[0].score);
    });
  }

  getContenders() {
    const humans = this.fighters.filter(f => !f.isBot);
    return humans.length >= 2 ? humans : this.fighters;
  }

  startOvertimeForIds(tiedIds) {
    this.phase = 'OVERTIME';
    this.timeLeft = ARENA.OVERTIME_DURATION;
    this.overtimePlayers = new Set(tiedIds);
    this.projectiles = []; this.hooks = []; this.zones = []; this.turrets = []; this.units = []; this.pickups = []; this.pizzaBeacon = null;

    let slot = 0;
    for (const f of this.fighters) {
      if (this.overtimePlayers.has(f.id)) {
        const sp = SPAWN_POINTS[slot % SPAWN_POINTS.length]; slot++;
        f.x = sp.x; f.y = sp.y; f.vx = 0; f.vy = 0; f.kbVx = 0; f.kbVy = 0;
        f.alive = true; f.maxHp = 65; f.hp = 65; f.shieldHp = 0;
        f.spawnShieldTimer = 1.0; f.fireCd = 0.25; f.activeOrbId = null; f.burnTimer = 0;
        f.dashCharges = maxDashCharges(f.upgrades.spd); f.dashCd = 0;
        f.specialCd = 0; f.reflectCd = 0;
      } else {
        f.alive = false;
      }
    }
    this.events.push({ kind: 'overtime', tiedIds });
  }

  resolveMatchEnd() {
    const contenders = this.getContenders();
    const sorted = [...contenders].sort((a, b) => a.score - b.score);
    const minScore = sorted[0].score;
    const tied = sorted.filter(f => f.score === minScore);
    if (tied.length > 1 && contenders.length >= 2 && !this.skipOvertime) {
      this.startOvertimeForIds(tied.map(t => t.id)); return;
    }
    this.finalizeWinnerAndLoser(tied[0]);
  }

  finishOvertime() {
    const tiedContenders = this.fighters.filter(f => this.overtimePlayers.has(f.id));
    tiedContenders.sort((a, b) => {
      const aHp = a.alive ? a.hp : -1, bHp = b.alive ? b.hp : -1;
      if (aHp !== bHp) return aHp - bHp;
      if (a.kills !== b.kills) return a.kills - b.kills;
      if (Math.abs(a.damageDealt - b.damageDealt) > 1) return a.damageDealt - b.damageDealt;
      return Math.random() - 0.5;
    });
    this.finalizeWinnerAndLoser(tiedContenders[0]);
  }

  finalizeWinnerAndLoser(loserFighter) {
    this.phase = 'FINISHED';
    const contenders = this.getContenders();
    const ranked = [...contenders].sort((a, b) => {
      if (a.id === loserFighter.id) return 1;
      if (b.id === loserFighter.id) return -1;
      if (b.score !== a.score) return b.score - a.score;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return b.damageDealt - a.damageDealt;
    });

    this.loser = loserFighter;
    this.standings = ranked.map((f, idx) => ({
      rank: idx + 1, id: f.id, name: f.name, color: f.color, weaponId: f.weaponId,
      weaponName: getWeaponById(f.weaponId).name, weaponIcon: getWeaponById(f.weaponId).icon,
      isBot: f.isBot, score: f.score, kills: f.kills, deaths: f.deaths,
      damageDealt: Math.round(f.damageDealt), starsCollected: f.starsCollected, level: f.level,
      isLoser: f.id === loserFighter.id
    }));

    const suggestion = ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
    this.events.push({ kind: 'finished', loserId: loserFighter.id, orderSuggestion: suggestion });
    this.orderSuggestion = suggestion;
  }

  computeBotAI(f, dt) {
    if (f.upgradePoints > 0) {
      const orders = {
        balanced: ['dmg', 'rate', 'spd', 'hp'], dmg: ['dmg', 'rate', 'hp', 'spd'],
        rate: ['rate', 'dmg', 'spd', 'hp'], spd: ['spd', 'rate', 'dmg', 'hp'], hp: ['hp', 'dmg', 'spd', 'rate']
      };
      const pref = orders[f.botBuild] || orders.balanced;
      if (f.hp < f.maxHp * 0.45 && (f.upgrades.hp || 0) < 5) this.applyUpgrade(f.id, 'hp');
      else {
        let bestUp = pref.find(id => (f.upgrades[id] || 0) < (f.botBuild === 'balanced' ? 2 : 5)) || pref.find(id => (f.upgrades[id] || 0) < 5);
        if (bestUp) this.applyUpgrade(f.id, bestUp);
      }
    }

    f.botAi.strafeTimer -= dt;
    if (f.botAi.strafeTimer <= 0) {
      f.botAi.strafeDir = Math.random() < 0.5 ? 1 : -1;
      f.botAi.strafeTimer = rand(0.7, 1.8);
    }

    const enemies = this.fighters.filter(o => o.alive && o.id !== f.id);
    const w = getWeaponById(f.weaponId);

    let enemy = null, enemyDist = Infinity;
    for (const e of enemies) { const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < enemyDist) { enemyDist = d; enemy = e; } }

    let bestPk = null, bestPkScore = -Infinity;
    for (const pk of this.pickups) {
      const d = Math.hypot(pk.x - f.x, pk.y - f.y);
      const sc = (pk.kind === 'pizza' ? 320 : (pk.kind === 'coffee' || pk.kind === 'shield') ? 210 : 140) - d;
      if (sc > bestPkScore) { bestPkScore = sc; bestPk = pk; }
    }

    let moveX = 0, moveY = 0;
    const idealDist = w.id === 'shotgun' ? 85 : (w.id === 'vampire' || w.id === 'flame') ? 135 : w.id === 'sniper' ? 350 : 225;

    if (bestPk && (bestPk.kind === 'pizza' || bestPkScore > -90) && (!enemy || enemyDist > 150 || f.hp > 50)) {
      const dx = bestPk.x - f.x, dy = bestPk.y - f.y, d = Math.hypot(dx, dy) || 1;
      moveX += dx / d; moveY += dy / d;
    } else if (enemy) {
      const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
      const nx = dx / d, ny = dy / d;
      if (d > idealDist + 35) { moveX += nx; moveY += ny; }
      else if (d < idealDist - 40) { moveX -= nx * 0.85; moveY -= ny * 0.85; }
      moveX += -ny * f.botAi.strafeDir * 0.8; moveY += nx * f.botAi.strafeDir * 0.8;
    }

    if (f.x < 100) moveX += 0.9; if (f.x > ARENA.W - 100) moveX -= 0.9;
    if (f.y < 100) moveY += 0.9; if (f.y > ARENA.H - 100) moveY -= 0.9;

    for (const obs of OBSTACLES) {
      const ox = obs.shape === 'circle' ? obs.cx : obs.x + obs.w / 2;
      const oy = obs.shape === 'circle' ? obs.cy : obs.y + obs.h / 2;
      const or = obs.shape === 'circle' ? obs.radius : Math.max(obs.w, obs.h) * 0.55;
      const dx = f.x - ox, dy = f.y - oy, d = Math.hypot(dx, dy) || 1;
      if (d < or + 44) {
        moveX += (dx / d) * 1.4 - (dy / d) * 0.6 * f.botAi.strafeDir;
        moveY += (dy / d) * 1.4 + (dx / d) * 0.6 * f.botAi.strafeDir;
      }
    }

    let shouldDash = false, shouldReflect = false, incomingCount = 0;
    for (const proj of this.projectiles) {
      if (proj.ownerId === f.id) continue;
      if (Math.hypot(proj.x - f.x, proj.y - f.y) < 105) incomingCount++;
    }
    if (incomingCount >= 1 && f.reflectCd <= 0 && Math.random() < 0.35) shouldReflect = true;
    else if (incomingCount >= 1 && f.dashCharges > 0) shouldDash = true;
    else if ((w.id === 'shotgun' || w.id === 'vampire') && enemy && enemyDist > 130 && enemyDist < 240 && f.dashCharges > 0 && Math.random() < 0.04) shouldDash = true;

    let shouldSpecial = false, aimAngle = f.aimAngle, aimDist = 220, shoot = false;

    if (f.activeOrbId && f.orbRecastDelay <= 0 && enemy) {
      const orb = this.projectiles.find(p => p.id === f.activeOrbId);
      if (orb && Math.hypot(orb.x - enemy.x, orb.y - enemy.y) < 95 && Math.hypot(f.x - orb.x, f.y - orb.y) > 120) {
        shouldSpecial = true;
      }
    }

    if (enemy) {
      const leadT = clamp(enemyDist / (w.projSpeed || 600), 0, 0.45);
      const tx = enemy.x + enemy.vx * leadT * 0.75, ty = enemy.y + enemy.vy * leadT * 0.75;
      aimAngle = Math.atan2(ty - f.y, tx - f.x) + rand(-0.04, 0.04);
      aimDist = Math.hypot(tx - f.x, ty - f.y);
      shoot = enemyDist <= (w.range + 45);

      if (!shouldSpecial && !f.activeOrbId && f.specialCd <= 0) {
        if (w.id === 'shotgun' && enemyDist > 140 && enemyDist < 380) shouldSpecial = true;
        else if (w.id === 'rifle' && enemyDist < 420) shouldSpecial = true;
        else if (w.id === 'sniper' && enemyDist < 170) { shouldSpecial = true; aimAngle = Math.atan2(f.y - enemy.y, f.x - enemy.x); }
        else if (w.id === 'boomerang' && enemyDist < 310) shouldSpecial = true;
        else if (w.id === 'bomber' && enemyDist < 180) shouldSpecial = true;
        else if (w.id === 'tesla' && enemyDist < 210) shouldSpecial = true;
        else if (w.id === 'vampire' && enemyDist > 90 && enemyDist < 240) shouldSpecial = true;
        else if (w.id === 'freezer' && enemyDist < 280) shouldSpecial = true;
        else if (w.id === 'builder' && enemyDist < 340) shouldSpecial = true;
        else if (w.id === 'cactus' && (enemyDist < 190 || f.hp < f.maxHp * 0.5)) shouldSpecial = true;
        else if (w.id === 'log' && enemyDist < 400) shouldSpecial = true;
        else if (w.id === 'gravity' && enemyDist < 260) shouldSpecial = true;
        else if (w.id === 'orb' && enemyDist < 420) shouldSpecial = true;
        else if (w.id === 'hive' && enemyDist < 340) shouldSpecial = true;
        else if (w.id === 'flame' && enemyDist < 280) shouldSpecial = true;
        else if (w.id === 'mirror' && enemyDist < 380) shouldSpecial = true;
        else if (w.id === 'boulder' && enemyDist > 100 && enemyDist < 280) shouldSpecial = true;
        else if (w.id === 'wind' && enemyDist < 520) shouldSpecial = true;
      }
    }

    f.input.moveX = moveX; f.input.moveY = moveY;
    f.input.aimAngle = aimAngle; f.input.aimDist = aimDist; f.input.shoot = shoot;
    if (shouldDash) f.input.dash = true;
    if (shouldSpecial) f.input.special = true;
    if (shouldReflect) f.input.reflect = true;
  }

  getSnapshot() {
    return {
      t: Math.round(this.elapsed * 1000) / 1000,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      phase: this.phase,
      hotTime: this.isHotTime(),
      leaderId: this.leaderId,
      lastPlaceId: this.lastPlaceId,
      pizzaBeacon: this.pizzaBeacon ? {
        x: Math.round(this.pizzaBeacon.x), y: Math.round(this.pizzaBeacon.y),
        timer: Math.round(this.pizzaBeacon.timer * 10) / 10, maxTimer: this.pizzaBeacon.maxTimer, mega: this.pizzaBeacon.mega
      } : null,
      fighters: this.fighters.map(f => ({
        id: f.id, name: f.name, color: f.color, weaponId: f.weaponId, isBot: f.isBot,
        x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10,
        vx: Math.round(f.vx), vy: Math.round(f.vy),
        aimAngle: Math.round(f.aimAngle * 100) / 100,
        hp: Math.round(f.hp), maxHp: Math.round(f.maxHp), shieldHp: Math.round(f.shieldHp),
        alive: f.alive, respawnTimer: Math.round(f.respawnTimer * 10) / 10,
        spawnShield: f.spawnShieldTimer > 0, coffee: f.coffeeTimer > 0,
        overdrive: f.overdriveTimer > 0, iceBoost: f.iceBoostTimer > 0,
        rushBoost: f.rushBoostTimer > 0, burning: f.burnTimer > 0,
        orbActive: Boolean(f.activeOrbId),
        stunned: f.stunTimer > 0, slowed: f.slowTimer > 0, airborne: f.jumpFlyTimer > 0, flash: f.flashTimer > 0,
        dashCd: Math.round(f.dashCd * 10) / 10, dashMaxCd: Math.round(dashCooldownForUpgrades(f.upgrades.spd) * 10) / 10,
        dashCharges: f.dashCharges, maxDashCharges: maxDashCharges(f.upgrades.spd),
        specialCd: Math.round(f.specialCd * 10) / 10, specialMaxCd: Math.round(f.specialMaxCd * 10) / 10,
        reflectCd: Math.round(f.reflectCd * 10) / 10, reflectMaxCd: Math.round(f.reflectMaxCd * 10) / 10,
        recoil: Math.round(f.recoil * 100) / 100,
        score: f.score, kills: f.kills, streak: f.streak,
        level: f.level, xp: Math.round(f.xp), xpNeeded: f.xpNeeded,
        upgradePoints: f.upgradePoints, upgrades: f.upgrades, isLastPlace: f.isLastPlace
      })),
      projectiles: this.projectiles.map(p => ({
        id: p.id, ownerId: p.ownerId, kind: p.kind, color: p.color,
        x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx), vy: Math.round(p.vy), r: Math.round(p.radius * 10) / 10,
        spin: Math.round((p.spin || 0) * 100) / 100, crit: Boolean(p.crit)
      })),
      hooks: this.hooks.map(h => ({ id: h.id, ownerId: h.ownerId, x: Math.round(h.x), y: Math.round(h.y), color: h.color })),
      turrets: this.turrets.map(t => ({
        id: t.id, ownerId: t.ownerId, color: t.color, x: Math.round(t.x), y: Math.round(t.y),
        r: t.r, hp: Math.round(t.hp), maxHp: t.maxHp, aimAngle: Math.round(t.aimAngle * 100) / 100, flash: t.flashTimer > 0
      })),
      units: this.units.map(u => ({
        id: u.id, ownerId: u.ownerId, kind: u.kind, color: u.color, name: u.name, weaponId: u.weaponId,
        x: Math.round(u.x), y: Math.round(u.y), r: u.r, hp: Math.round(u.hp), maxHp: u.maxHp,
        aimAngle: Math.round((u.aimAngle || 0) * 100) / 100, flash: u.flashTimer > 0
      })),
      zones: this.zones.map(z => ({
        id: z.id, ownerId: z.ownerId, kind: z.kind, x: Math.round(z.x), y: Math.round(z.y),
        r: z.radius, color: z.color, armed: z.kind !== 'mine' || z.t >= (z.armTimer || 0.45)
      })),
      barrels: this.barrels.map(b => ({
        id: b.id, x: b.x, y: b.y, r: b.r, hp: Math.round(b.hp), maxHp: b.maxHp, alive: b.alive, flash: b.flashTimer > 0
      })),
      pickups: this.pickups.map(pk => ({ id: pk.id, kind: pk.kind, x: Math.round(pk.x), y: Math.round(pk.y), r: pk.radius })),
      effects: this.effects.map(e => ({
        id: e.id, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y),
        x2: e.x2 !== undefined ? Math.round(e.x2) : undefined,
        y2: e.y2 !== undefined ? Math.round(e.y2) : undefined,
        radius: e.radius, angle: e.angle, color: e.color, text: e.text,
        t: Math.round(e.t * 100) / 100, maxT: e.maxT
      })),
      events: this.events
    };
  }
}

module.exports = { GameEngine };
