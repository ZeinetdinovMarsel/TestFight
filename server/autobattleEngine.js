'use strict';

const Shared = require('../shared/constants');
const { AUTOBATTLE_ARENA, AUTOBATTLE_FOOTWORK, AUTOBATTLE_ROLES, clamp } = Shared;
const { W, H } = AUTOBATTLE_ARENA;
const { hit, attack, explode } = require('./autoCombat');
const { triggerUltimate, updateZones } = require('./autoUltimates');

const rand = (a, b) => a + Math.random() * (b - a);

class AutobattleEngine {
  constructor(opts = {}) {
    this.duration = opts.duration || AUTOBATTLE_ARENA.DEFAULT_DURATION;
    this.timeLeft = this.duration;
    this.phase = 'IDLE'; // 'ACTIVE' | 'FINISHED'
    this.fighters = [];
    this.shots = [];
    this.zones = [];
    this.effects = [];
    this.fallenPlayerIds = [];
    this.timers = [];
  }

  schedule(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    this.timers.push(id);
    return id;
  }

  dispose() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  initRound(participants) {
    this.dispose();
    this.timeLeft = this.duration;
    this.phase = 'ACTIVE';
    this.shots = [];
    this.zones = [];
    this.effects = [];
    this.fallenPlayerIds = [];

    this.fighters = participants.map((p, i) => {
      const role = AUTOBATTLE_ROLES.find(r => r.id === p.roleId) || AUTOBATTLE_ROLES[i % AUTOBATTLE_ROLES.length];
      const str = (p.stats && p.stats.str) || 0;
      const agi = (p.stats && p.stats.agi) || 0;
      const int = (p.stats && p.stats.int) || 0;
      const maxHp = 130 + str * 20;
      const scale = 0.85 + str * 0.05;
      const a = (i * Math.PI * 2) / participants.length - Math.PI / 2;
      const r = Math.min(235, 120 + participants.length * 9);
      return {
        socketId: p.id, name: p.name, id: i, roleId: role.id, weapon: role,
        roleName: role.roleName, weaponName: role.weaponName,
        color: p.color || role.color,
        race: role.race, raceName: role.raceName, raceIcon: role.raceIcon,
        scale, radius: 21 * scale,
        dodgeCooldown: 3.8 / (1 + agi * 0.12), dodgeSpeed: 130 + agi * 15, dodgeChance: agi * 0.035,
        x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r,
        vx: rand(-20, 20), vy: rand(-20, 20), hp: maxHp, maxHp, alive: true,
        cd: rand(0.1, 0.6), dodge: rand(1.5, 3.5), angle: a + Math.PI,
        flash: 0, attack: 0, phase: rand(0, 6), kills: 0, guard: 0, slow: 0,
        combo: 0, specialGlow: 0, leap: null, ultCharge: 0, ultCooldown: 4,
        ultRate: 0.85 + int * 0.12, speedMult: 0.80 + agi * 0.06,
        cdMult: 1 / (1 + agi * 0.075), damageMult: (1 + str * 0.04) * (1 + int * 0.045),
        str, agi, int
      };
    });
  }

  markDisconnected(playerId) {
    const f = this.fighters.find(x => x.socketId === playerId);
    if (f && f.alive) {
      f.alive = false; f.hp = 0;
      if (!this.fallenPlayerIds.includes(playerId)) this.fallenPlayerIds.push(playerId);
      this.effects.push({ x: f.x, y: f.y, t: 1.0, max: 1.0, burst: true, color: f.color });
      this.effects.push({ x: f.x, y: f.y - 20, t: 1.5, max: 1.5, text: `${f.name} отключился!`, color: '#d33d46' });
    }
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.stepFighters(dt);
    this.stepProjectiles(dt);
    updateZones(this, dt);
    this.effects.forEach(e => { e.t -= dt; });
    this.effects = this.effects.filter(e => e.t > 0);

    const liveCount = this.fighters.filter(f => f.alive).length;
    const total = this.fighters.length;
    let ended = false;
    if (total === 2) ended = liveCount <= 1 || this.timeLeft <= 0;
    else if (total === 3) ended = liveCount <= 2 || this.timeLeft <= 0;
    else ended = (total - liveCount) >= Math.floor(total / 2) || this.timeLeft <= 0;
    if (ended) { this.phase = 'FINISHED'; this.dispose(); }
  }

  stepFighters(dt) {
    const live = this.fighters.filter(f => f.alive);
    for (const f of live) {
      f.guard = Math.max(0, (f.guard || 0) - dt);
      f.slow = Math.max(0, (f.slow || 0) - dt);
      f.hitGrace = Math.max(0, (f.hitGrace || 0) - dt);
      f.flash = Math.max(0, f.flash - dt);
      f.attack = Math.max(0, f.attack - dt);
      f.cd -= dt; f.dodge -= dt; f.phase += dt;
      if (f.ultCooldown > 0) f.ultCooldown -= dt;

      const targets = this.fighters.filter(x => x.alive && x !== f);
      if (!targets.length) continue;
      const b = targets.reduce((a, x) => Math.hypot(x.x - f.x, x.y - f.y) < Math.hypot(a.x - f.x, a.y - f.y) ? x : a);
      const dx = b.x - f.x, dy = b.y - f.y, dist = Math.hypot(dx, dy) || 1;
      f.angle = Math.atan2(dy, dx);

      const kind = f.weapon.kind;
      const style = AUTOBATTLE_FOOTWORK[f.roleId] || [0.65, 0.3, 1.2];
      const ranged = ['gun', 'bow', 'magic', 'bomb', 'dynamite', 'boomerang', 'lightning'].includes(kind);
      const desired = f.weapon.range * style[0];
      const dir = dist > desired ? 1 : dist < desired * 0.65 ? -0.75 : 0;
      const strafe = (kind === 'bow' || kind === 'saw' ? (f.id % 2 ? 1 : -1) : Math.sin(f.phase * style[2] + f.id)) * style[1];
      const speed = f.weapon.speed * f.speedMult * (f.slow > 0 ? 0.65 : 1) * (ranged && dir < 0 ? 0.65 : !ranged && dist > f.weapon.range ? 1.25 : 1);

      if (kind === 'axe' && dist < 170) { b.vx -= (dx / dist) * 90 * dt; b.vy -= (dy / dist) * 90 * dt; }
      f.vx += ((dx / dist) * dir - (dy / dist) * strafe) * speed * dt * 2.5;
      f.vy += ((dy / dist) * dir + (dx / dist) * strafe) * speed * dt * 2.5;

      for (const o of live) {
        if (o === f) continue;
        const cdx = f.x - o.x, cdy = f.y - o.y, cd = Math.hypot(cdx, cdy) || 1;
        if (cd < 100) { const rep = ((100 - cd) / 100) * 130; f.vx += (cdx / cd) * rep * dt; f.vy += (cdy / cd) * rep * dt; }
      }
      const damp = Math.exp(-2.8 * dt);
      f.vx *= damp; f.vy *= damp;

      if (f.dodge <= 0 && dist < 140) {
        const side = Math.random() < 0.5 ? -1 : 1;
        f.vx += (-dy / dist) * f.dodgeSpeed * side;
        f.vy += (dx / dist) * f.dodgeSpeed * side;
        f.dodge = f.dodgeCooldown * rand(0.85, 1.15);
        this.effects.push({ x: f.x, y: f.y, t: 0.25, max: 0.25, dash: true, color: f.color });
      }
      if (f.cd <= 0 && dist < f.weapon.range) attack(this, f, b, triggerUltimate);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < 30 || f.x > W - 30) { f.x = clamp(f.x, 30, W - 30); f.vx *= -0.7; }
      if (f.y < 42 || f.y > H - 30) { f.y = clamp(f.y, 42, H - 30); f.vy *= -0.7; }
    }

    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j], minD = (a.radius || 21) + (b.radius || 21) + 8;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d < minD) {
          const push = (minD - d) * 0.55;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
          a.vx -= (dx / d) * 45; a.vy -= (dy / d) * 45;
          b.vx += (dx / d) * 45; b.vy += (dy / d) * 45;
        }
      }
    }
  }

  stepProjectiles(dt) {
    for (const s of this.shots) {
      if (s.erased) continue;
      s.t -= dt;
      if (s.kind === 'boomerang' && s.t < 0.9) {
        if (!s.returning) { s.returning = true; s.hit.clear(); }
        const dx = s.owner.x - s.x, dy = s.owner.y - s.y, d = Math.hypot(dx, dy) || 1;
        s.vx += (dx / d) * 320 * dt; s.vy += (dy / d) * 320 * dt;
      }
      if (s.kind === 'bow') {
        if (!s.target || !s.target.alive) {
          const cand = this.fighters.filter(f => f.alive && f !== s.owner);
          s.target = cand.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0] || s.target;
        }
        if (s.target && s.target.alive) {
          const a = Math.atan2(s.target.y - s.y, s.target.x - s.x);
          s.vx += (Math.cos(a) * 200 - s.vx) * dt * 1.3; s.vy += (Math.sin(a) * 200 - s.vy) * dt * 1.3;
        }
      }
      if (s.kind === 'dynamite') {
        if (s.t < 0.4) { s.vx *= Math.exp(-12 * dt); s.vy *= Math.exp(-12 * dt); }
        for (const b of this.fighters) {
          if (b !== s.owner && b.alive) {
            const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy) || 1;
            if (d < 130) { b.vx += (dx / d) * 150 * dt; b.vy += (dy / d) * 150 * dt; }
          }
        }
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (!['bomb', 'dynamite'].includes(s.kind)) {
        for (const b of this.fighters) {
          if (b.alive && b !== s.owner && !s.hit.has(b.id) && Math.hypot(b.x - s.x, b.y - s.y) < 25) {
            hit(this, s.owner, b, s.damage, s.kind === 'boomerang' ? 75 : 45, s.isUlt || false, triggerUltimate);
            if (s.kind === 'magic') b.slow = 0.45;
            s.hit.add(b.id);
            if (s.kind !== 'boomerang') s.t = 0;
            break;
          }
        }
      }
      if (s.x < 0 || s.x > W || s.y < 0 || s.y > H) {
        if (s.kind === 'gun') {
          if (s.x < 0 || s.x > W) s.vx *= -1;
          if (s.y < 0 || s.y > H) s.vy *= -1;
          s.x = clamp(s.x, 1, W - 1); s.y = clamp(s.y, 1, H - 1);
        } else s.t = 0;
      }
      if (s.t <= 0 && ['bomb', 'dynamite'].includes(s.kind)) explode(this, s, triggerUltimate);
    }
    this.shots = this.shots.filter(s => s.t > 0);
  }

  getRankedFighters() {
    const aliveList = this.fighters.filter(f => f.alive).sort((a, b) => b.hp - a.hp);
    const deadList = this.fallenPlayerIds.map(sid => this.fighters.find(f => f.socketId === sid)).filter(Boolean).reverse();
    return [...aliveList, ...deadList];
  }

  getSnapshot() {
    return {
      mode: 'autobattle',
      roundTimeLeft: Math.ceil(this.timeLeft),
      fighters: this.fighters.map(f => ({
        id: f.id, socketId: f.socketId, name: f.name, roleId: f.roleId,
        weaponKind: f.weapon.kind, weaponName: f.weaponName, color: f.color,
        race: f.race, raceName: f.raceName, raceIcon: f.raceIcon, scale: f.scale,
        x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10,
        vx: Math.round(f.vx), vy: Math.round(f.vy),
        hp: Math.round(f.hp), maxHp: f.maxHp, alive: f.alive,
        angle: Number((f.angle || 0).toFixed(2)), flash: Number((f.flash || 0).toFixed(2)),
        attack: Number((f.attack || 0).toFixed(2)), guard: f.guard, slow: Number((f.slow || 0).toFixed(2)),
        ultCharge: Math.round(f.ultCharge || 0), kills: f.kills || 0, specialGlow: Number((f.specialGlow || 0).toFixed(2)), leap: Number((f.leap || 0).toFixed(2))
      })),
      shots: this.shots.map(s => ({
        x: Math.round(s.x), y: Math.round(s.y), vx: Math.round(s.vx), vy: Math.round(s.vy), kind: s.kind, small: s.small, color: s.owner ? s.owner.color : '#333'
      })),
      zones: this.zones.map(z => ({
        kind: z.kind, x: Math.round(z.x), y: Math.round(z.y), r: Math.round(z.r), t: Number(z.t.toFixed(2)), max: z.max, color: z.owner ? z.owner.color : '#333'
      })),
      effects: this.effects.map(e => ({ ...e }))
    };
  }
}

module.exports = { AutobattleEngine };
