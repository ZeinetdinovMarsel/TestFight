'use strict';

const Shared = require('../shared/constants');
const { createFighterState, stepFighter, separateAliveFighters } = require('./engineFighter');
const { stepProjectiles } = require('./engineProjectiles');
const { stepBarrels, detonateBarrel, applyHit } = require('./engineCombat');
const { stepTurrets, stepUnits, stepHooks, stepEffects } = require('./engineArenaEntities');
const { spawnPickup, stepSpawners, stepZones, stepPickups } = require('./engineZonesAndPickups');
const { stepMapFeatures } = require('./engineMapFeatures');
const { finalizeWinnerAndLoser, buildSnapshot } = require('./engineSnapshot');

const { ARENA, UPGRADES, OBSTACLES, JUMP_PADS, BARREL_SPOTS, SPAWN_POINTS, xpNeededForLevel, maxDashCharges, clamp, generateArenaMap } = Shared;

class GameEngine {
  constructor(options = {}) {
    this.duration = clamp(Number(options.duration) || ARENA.DEFAULT_DURATION, 30, 180);
    this.skipOvertime = Boolean(options.skipOvertime);
    this.customMap = options.map || null;
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'PLAYING'; // 'PLAYING' | 'OVERTIME' | 'FINISHED'
    this.overtimePlayers = new Set();

    this.map = {
      w: ARENA.W, h: ARENA.H,
      obstacles: OBSTACLES.map(o => ({ ...o, alive: true, hp: o.kind === 'eraser' ? 60 : undefined, maxHp: o.kind === 'eraser' ? 60 : undefined })),
      jumpPads: JUMP_PADS, barrelSpots: BARREL_SPOTS, boostPads: [], portals: [], spawnPoints: SPAWN_POINTS
    };
    this.obstacles = this.map.obstacles;
    this.fighters = [];
    this.fighterById = new Map();
    this.projectiles = [];
    this.hooks = [];
    this.zones = [];
    this.turrets = [];
    this.units = [];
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
    this.map = this.customMap ? {
      ...this.customMap,
      obstacles: this.customMap.obstacles.map(o => ({ ...o }))
    } : generateArenaMap(participants.length);
    this.obstacles = this.map.obstacles;

    const spawns = this.map.spawnPoints || SPAWN_POINTS;
    this.fighters = participants.map((p, idx) => createFighterState(p, spawns[idx % spawns.length], this.map));
    this.fighterById.clear();
    this.fighters.forEach(f => this.fighterById.set(f.id, f));
    this.barrels = (this.map.barrelSpots || BARREL_SPOTS).map(b => ({
      id: b.id, x: b.x, y: b.y, r: b.r,
      hp: 30, maxHp: 30, alive: true, respawnTimer: 0, flashTimer: 0, lastHitterId: null
    }));

    const initStars = participants.length >= 8 ? 10 : 7;
    for (let i = 0; i < initStars; i++) spawnPickup(this, 'star', true);
    this.updateRankFlags();
  }

  isHotTime() { return this.phase === 'PLAYING' && this.timeLeft <= ARENA.HOT_TIME_SEC; }
  getScoreMultiplier() { return this.isHotTime() ? 2 : 1; }
  addScore(f, points) { if (f && points > 0) f.score += Math.round(points); }
  applyHit(attackerId, target, rawDamage, kbX, kbY, weaponKind) { applyHit(this, attackerId, target, rawDamage, kbX, kbY, weaponKind); }
  detonateBarrel(b, attackerId) { detonateBarrel(this, b, attackerId); }
  spawnPickup(kind, preferCenter = false, customPos = null) { spawnPickup(this, kind, preferCenter, customPos); }

  setInput(id, input) {
    const f = this.fighterById.get(id);
    if (!f || f.isBot) return;
    f.input.moveX = clamp(Number(input.moveX) || 0, -1, 1);
    f.input.moveY = clamp(Number(input.moveY) || 0, -1, 1);
    if (Number.isFinite(input.aimAngle)) f.input.aimAngle = input.aimAngle;
    if (Number.isFinite(input.aimDist)) f.input.aimDist = clamp(input.aimDist, 40, 600);
    if (input.shoot && f.alive) f.input.shoot = true; else if (!input.shoot) f.input.shoot = false;
    if (f.alive) {
      if (input.dash) f.input.dash = true;
      if (input.special) f.input.special = true;
      if (input.reflect) f.input.reflect = true;
    }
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
    if (upgradeId === 'hp') { f.maxHp += 24; if (f.alive) f.hp = Math.min(f.maxHp, f.hp + 35); }
    if (upgradeId === 'spd' && f.upgrades.spd >= 5) f.dashCharges = Math.min(2, f.dashCharges + 1);

    const isMastery = f.upgrades[upgradeId] >= 5;
    this.effects.push({
      id: this.nextEntityId++, kind: 'levelup', x: f.x, y: f.y,
      color: isMastery ? '#ca8a04' : f.color,
      text: isMastery ? ` зв. МАСТЕР: ${def.name}!` : `${def.icon} ${def.name} ${f.upgrades[upgradeId]}!`,
      t: 1.15, maxT: 1.15
    });
    this.events.push({ kind: 'upgrade', playerId: f.id });
    return true;
  }

  addXp(f, amount) {
    if (!f || amount <= 0) return;
    f.xp += amount;
    while (f.xp >= f.xpNeeded && f.level < 22) {
      f.xp -= f.xpNeeded; f.level++; f.upgradePoints++; f.xpNeeded = xpNeededForLevel(f.level);
      this.effects.push({ id: this.nextEntityId++, kind: 'text', x: f.x, y: f.y - 26, color: '#216933', text: `УР. ${f.level}! (+1)`, t: 1.1, maxT: 1.1 });
      this.events.push({ kind: 'levelup', playerId: f.id });
    }
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.events = [];
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.phase === 'PLAYING') stepSpawners(this, dt);
    for (const f of this.fighters) stepFighter(this, f, dt);
    separateAliveFighters(this.fighters, this.map);
    stepMapFeatures(this, dt);

    stepHooks(this, dt);
    stepTurrets(this, dt);
    stepUnits(this, dt);
    stepBarrels(this, dt);
    stepZones(this, dt);
    stepProjectiles(this, dt);
    stepPickups(this, dt);
    stepEffects(this, dt);
    this.updateRankFlags();

    if (this.phase === 'OVERTIME') {
      const aliveOT = this.fighters.filter(f => this.overtimePlayers.has(f.id) && f.alive);
      if (aliveOT.length <= 1 || this.timeLeft <= 0) this.finishOvertime();
      return;
    }
    if (this.phase === 'PLAYING' && this.timeLeft <= 0) this.resolveMatchEnd();
  }

  updateRankFlags() {
    if (this.fighters.length === 0) return;
    const sorted = [...this.fighters].sort((a, b) => b.score - a.score || b.kills - a.kills || b.damageDealt - a.damageDealt);
    this.leaderId = sorted[0].score > 0 ? sorted[0].id : null;
    const minScore = sorted[sorted.length - 1].score, bottomTied = sorted.filter(f => f.score === minScore);
    this.lastPlaceId = bottomTied.length === 1 && sorted.length >= 2 ? bottomTied[0].id : null;
    this.fighters.forEach(f => { f.isLastPlace = (this.fighters.length >= 3 && bottomTied.some(b => b.id === f.id) && f.score < sorted[0].score); });
  }

  getContenders() { const humans = this.fighters.filter(f => !f.isBot); return humans.length >= 2 ? humans : this.fighters; }

  startOvertimeForIds(tiedIds) {
    this.phase = 'OVERTIME'; this.timeLeft = ARENA.OVERTIME_DURATION; this.overtimePlayers = new Set(tiedIds);
    this.projectiles = []; this.hooks = []; this.zones = []; this.turrets = []; this.units = []; this.pickups = []; this.pizzaBeacon = null;
    const spawns = (this.map && this.map.spawnPoints) || SPAWN_POINTS;
    let slot = 0;
    for (const f of this.fighters) {
      if (this.overtimePlayers.has(f.id)) {
        const sp = spawns[slot % spawns.length]; slot++;
        f.x = sp.x; f.y = sp.y; f.vx = 0; f.vy = 0; f.kbVx = 0; f.kbVy = 0;
        f.alive = true; f.maxHp = 65; f.hp = 65; f.shieldHp = 0;
        f.spawnShieldTimer = 1.0; f.fireCd = 0.25; f.activeOrbId = null; f.burnTimer = 0;
        f.stunTimer = 0; f.slowTimer = 0; f.jumpFlyTimer = 0; f.onLandAction = null;
        f.dashTimer = 0; f.dashIFrameTimer = 0; f.portalCd = 0; f.padCooldown = 0; f.boostPadCd = 0;
        f.inkDiveTimer = 0; f.orbitalTimer = 0; f.brawlerChargeTimer = 0; f.flameTrailTimer = 0;
        f.overdriveTimer = 0; f.iceBoostTimer = 0; f.rushBoostTimer = 0; f.coffeeTimer = 0; f.sharpenTimer = 0;
        if (Array.isArray(f.chronoHistory)) f.chronoHistory = [];
        if (f.orbitalHitCd && f.orbitalHitCd.clear) f.orbitalHitCd.clear();
        f.input.dash = false; f.input.special = false; f.input.reflect = false; f.input.shoot = false;
        f.dashCharges = maxDashCharges(f.upgrades.spd); f.dashCd = 0; f.specialCd = 0; f.reflectCd = 0;
      } else f.alive = false;
    }
    this.events.push({ kind: 'overtime', tiedIds });
  }

  resolveMatchEnd() {
    const contenders = this.getContenders(), sorted = [...contenders].sort((a, b) => a.score - b.score);
    if (!sorted.length) { this.phase = 'FINISHED'; return; }
    const minScore = sorted[0].score, tied = sorted.filter(f => f.score === minScore);
    if (tied.length > 1 && contenders.length >= 2 && !this.skipOvertime) { this.startOvertimeForIds(tied.map(t => t.id)); return; }
    finalizeWinnerAndLoser(this, tied[0]);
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
    finalizeWinnerAndLoser(this, tiedContenders[0]);
  }

  getSnapshot() { return buildSnapshot(this); }
}

module.exports = { GameEngine };
