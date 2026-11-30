'use strict';

const Shared = require('../shared/constants');
const { ORDER_SUGGESTIONS, getWeaponById, dashCooldownForUpgrades, maxDashCharges } = Shared;

function finalizeWinnerAndLoser(eng, loserFighter) {
  eng.phase = 'FINISHED';
  const contenders = eng.getContenders();
  const ranked = [...contenders].sort((a, b) => {
    if (a.id === loserFighter.id) return 1;
    if (b.id === loserFighter.id) return -1;
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return b.damageDealt - a.damageDealt;
  });

  eng.loser = loserFighter;
  eng.standings = ranked.map((f, idx) => ({
    rank: idx + 1, id: f.id, name: f.name, color: f.color, weaponId: f.weaponId,
    weaponName: getWeaponById(f.weaponId).name, weaponIcon: getWeaponById(f.weaponId).icon,
    isBot: f.isBot, score: f.score, kills: f.kills, deaths: f.deaths,
    damageDealt: Math.round(f.damageDealt), starsCollected: f.starsCollected, level: f.level,
    isLoser: f.id === loserFighter.id
  }));

  const suggestion = ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
  eng.events.push({ kind: 'finished', loserId: loserFighter.id, orderSuggestion: suggestion });
  eng.orderSuggestion = suggestion;
}

function buildSnapshot(eng) {
  return {
    t: Math.round(eng.elapsed * 1000) / 1000,
    timeLeft: Math.round(eng.timeLeft * 10) / 10,
    phase: eng.phase,
    hotTime: eng.isHotTime(),
    leaderId: eng.leaderId,
    lastPlaceId: eng.lastPlaceId,
    mapSize: eng.map ? { w: eng.map.w, h: eng.map.h } : null,
    pizzaBeacon: eng.pizzaBeacon ? {
      x: Math.round(eng.pizzaBeacon.x), y: Math.round(eng.pizzaBeacon.y),
      timer: Math.round(eng.pizzaBeacon.timer * 10) / 10, maxTimer: eng.pizzaBeacon.maxTimer, mega: eng.pizzaBeacon.mega
    } : null,
    fighters: eng.fighters.map(f => ({
      id: f.id, name: f.name, color: f.color, weaponId: f.weaponId, isBot: f.isBot,
      x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10,
      vx: Math.round(f.vx), vy: Math.round(f.vy),
      aimAngle: Math.round(f.aimAngle * 100) / 100,
      hp: Math.round(f.hp), maxHp: Math.round(f.maxHp), shieldHp: Math.round(f.shieldHp),
      alive: f.alive, respawnTimer: Math.round(f.respawnTimer * 10) / 10,
      spawnShield: f.spawnShieldTimer > 0, coffee: f.coffeeTimer > 0,
      overdrive: f.overdriveTimer > 0, iceBoost: f.iceBoostTimer > 0,
      rushBoost: f.rushBoostTimer > 0, sharpened: f.sharpenTimer > 0, burning: f.burnTimer > 0,
      inkDive: f.inkDiveTimer > 0, orbitalAngle: f.orbitalTimer > 0 ? Math.round(f.orbitalAngle * 100) / 100 : null,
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
    projectiles: eng.projectiles.map(p => ({
      id: p.id, ownerId: p.ownerId, kind: p.kind, color: p.color,
      x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
      vx: Math.round(p.vx), vy: Math.round(p.vy), r: Math.round(p.radius * 10) / 10,
      spin: Math.round((p.spin || 0) * 100) / 100, crit: Boolean(p.crit)
    })),
    hooks: eng.hooks.map(h => ({ id: h.id, ownerId: h.ownerId, x: Math.round(h.x), y: Math.round(h.y), color: h.color })),
    turrets: eng.turrets.map(t => ({
      id: t.id, ownerId: t.ownerId, color: t.color, x: Math.round(t.x), y: Math.round(t.y),
      r: t.r, hp: Math.round(t.hp), maxHp: t.maxHp, aimAngle: Math.round(t.aimAngle * 100) / 100, flash: t.flashTimer > 0
    })),
    units: eng.units.map(u => ({
      id: u.id, ownerId: u.ownerId, kind: u.kind, color: u.color, name: u.name, weaponId: u.weaponId,
      x: Math.round(u.x), y: Math.round(u.y), r: u.r, hp: Math.round(u.hp), maxHp: u.maxHp,
      aimAngle: Math.round((u.aimAngle || 0) * 100) / 100, flash: u.flashTimer > 0
    })),
    zones: eng.zones.map(z => ({
      id: z.id, ownerId: z.ownerId, kind: z.kind, x: Math.round(z.x), y: Math.round(z.y),
      r: z.radius, color: z.color, armed: z.kind !== 'mine' || z.t >= (z.armTimer || 0.45)
    })),
    barrels: eng.barrels.map(b => ({
      id: b.id, x: b.x, y: b.y, r: b.r, hp: Math.round(b.hp), maxHp: b.maxHp, alive: b.alive, flash: b.flashTimer > 0
    })),
    erasers: (eng.obstacles || []).filter(o => o.kind === 'eraser').map(o => ({
      id: o.id, alive: o.alive, hp: Math.round(o.hp), maxHp: o.maxHp, flash: o.flashTimer > 0
    })),
    pickups: eng.pickups.map(pk => ({ id: pk.id, kind: pk.kind, x: Math.round(pk.x), y: Math.round(pk.y), r: pk.radius })),
    effects: eng.effects.map(e => ({
      id: e.id, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y),
      x2: e.x2 !== undefined ? Math.round(e.x2) : undefined,
      y2: e.y2 !== undefined ? Math.round(e.y2) : undefined,
      radius: e.radius, angle: e.angle, color: e.color, text: e.text,
      t: Math.round(e.t * 100) / 100, maxT: e.maxT
    })),
    events: eng.events
  };
}

module.exports = { finalizeWinnerAndLoser, buildSnapshot };
