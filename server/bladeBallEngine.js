'use strict';

const Shared = require('../shared/constants');
const { BLADE_CFG, BLADE_EVENTS, clamp, sortRankedContenders } = Shared;

const C = BLADE_CFG;
const rand = (a, b) => a + Math.random() * (b - a);

class BladeBallEngine {
  constructor(opts = {}) {
    this.duration = clamp(Number(opts.duration) || C.DURATION, 35, 180);
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'IDLE';
    this.players = [];
    this.balls = [];
    this.popups = [];
    this.events = [];
    this.inputs = new Map();
    this.deathSeq = 0;
    this.nextId = 1;
    this.eventCd = C.EVENT_INTERVAL;
    this.activeEvent = null;
    this.activeEventT = 0;
    this.hitstopT = 0;
    this.banner = 'Отбивай мяч в тайминг [Пробел / ЛКМ]!';
  }

  initMatch(participants) {
    this.timeLeft = this.duration; this.elapsed = 0; this.phase = 'ACTIVE';
    this.balls = []; this.popups = []; this.events = []; this.inputs.clear();
    this.deathSeq = 0; this.eventCd = C.EVENT_INTERVAL; this.activeEvent = null; this.activeEventT = 0; this.hitstopT = 0;

    const n = Math.max(1, participants.length);
    this.players = participants.map((p, idx) => {
      const a = -Math.PI * 0.5 + (idx * Math.PI * 2) / n;
      const dist = Math.min(C.ARENA_R - 58, 175);
      return {
        id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot),
        x: C.CX + Math.cos(a) * dist, y: C.CY + Math.sin(a) * dist,
        alive: true, disconnected: false, parryWindow: 0, parryCd: 0,
        parries: 0, perfects: 0, kills: 0, score: 0, deathOrder: 0,
        flashT: 0, botReact: rand(0.18, 0.36), botWanderA: a + Math.PI * 0.5
      };
    });
    this._spawnBall(null, false);
    this.banner = 'Лови тайминг — жми [Пробел / ЛКМ] перед ударом мяча!';
  }

  _alive() { return this.players.filter(p => p.alive); }

  _pickTarget(excludeId = null, preferAim = null, origin = null) {
    const cands = this._alive().filter(p => p.id !== excludeId);
    if (!cands.length) return this._alive()[0] || null;
    if (preferAim && origin && Math.hypot(preferAim.x, preferAim.y) > 0.2) {
      const alen = Math.hypot(preferAim.x, preferAim.y);
      const ax = preferAim.x / alen;
      const ay = preferAim.y / alen;
      let best = cands[0], bestScore = -9;
      for (const p of cands) {
        const dx = p.x - origin.x, dy = p.y - origin.y, d = Math.hypot(dx, dy) || 1;
        const sc = (dx / d) * ax + (dy / d) * ay - d / 1400;
        if (sc > bestScore) { bestScore = sc; best = p; }
      }
      return best;
    }
    return cands[Math.floor(Math.random() * cands.length)];
  }

  _spawnBall(excludeId = null, isExtra = false) {
    const tgt = this._pickTarget(excludeId);
    if (!tgt) return;
    this.balls.push({
      id: this.nextId++, x: C.CX + (isExtra ? rand(-55, 55) : 0), y: C.CY + (isExtra ? rand(-55, 55) : 0),
      vx: 0, vy: 0, speed: C.BALL_BASE_SPEED + (isExtra ? 25 : 0),
      targetId: tgt.id, lastHitterId: null, trail: [], extra: isExtra,
      graceT: 0.55, parryCount: 0, ghost: false, curve: 0
    });
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'ACTIVE') return;
    const prev = this.inputs.get(id) || { mx: 0, my: 0, parry: false, ax: 0, ay: 0 };
    const mx = Number.isFinite(msg.mx) ? clamp(msg.mx, -1, 1) : 0;
    const my = Number.isFinite(msg.my) ? clamp(msg.my, -1, 1) : 0;
    const ax = Number.isFinite(msg.ax) ? clamp(msg.ax, -1, 1) : 0;
    const ay = Number.isFinite(msg.ay) ? clamp(msg.ay, -1, 1) : 0;
    this.inputs.set(id, { mx, my, ax, ay, parry: Boolean(msg.parry || prev.parry) });
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) { p.disconnected = true; if (p.alive) this._eliminate(p, null); }
  }

  _triggerParry(p, aim = null) {
    if (!p.alive || p.parryCd > 0) return false;
    p.parryWindow = C.PARRY_WINDOW_SEC;
    p.parryCd = C.PARRY_CD_SEC;
    this._checkImmediateDeflect(p, aim);
    return true;
  }

  _checkImmediateDeflect(p, aim = null) {
    let hitAny = false;
    for (const b of this.balls) {
      if (b.targetId !== p.id || b.graceT > 0) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d <= C.PARRY_RANGE) {
        const perfect = d <= C.PERFECT_RANGE;
        this._deflectBall(b, p, aim, perfect);
        hitAny = true;
      }
    }
    return hitAny;
  }

  _deflectBall(b, p, aim, perfect) {
    p.parryWindow = 0; p.parryCd = 0; p.parries++; p.flashT = 0.25;
    if (perfect) p.perfects++;
    p.score += perfect ? 35 : 20;
    const nextTgt = this._pickTarget(p.id, aim, p);
    b.lastHitterId = p.id;
    b.targetId = nextTgt ? nextTgt.id : p.id;
    b.parryCount++;
    const step = perfect ? C.BALL_SPEED_STEP * 1.45 : C.BALL_SPEED_STEP;
    b.speed = Math.min(C.BALL_MAX_SPEED, b.speed + step);
    b.graceT = C.HIT_GRACE_SEC;
    b.curve = perfect ? (Math.random() < 0.5 ? -1 : 1) * 1.8 : 0;
    this.hitstopT = perfect ? 0.055 : 0.03;
    this.popups.push({ x: p.x, y: p.y - 28, text: perfect ? 'ИДЕАЛ!' : 'ПАРРИ!', color: perfect ? '#d97706' : '#0284c7', ttl: 0.7 });
    this.events.push({ type: perfect ? 'special' : 'reflect', x: p.x, y: p.y, playerId: p.id });
    this.banner = `${p.name}: ${perfect ? 'ИДЕАЛЬНЫЙ ОТБИВ' : 'ПАРРИ'} · скорость ${Math.round(b.speed)}!`;
  }

  _eliminate(p, killer) {
    if (!p.alive) return;
    p.alive = false;
    p.deathOrder = ++this.deathSeq;
    this.popups.push({ x: p.x, y: p.y - 24, text: 'ВЫБИТ!', color: '#dc2626', ttl: 1.0 });
    this.events.push({ type: 'boom', x: p.x, y: p.y, playerId: p.id });
    if (killer && killer.id !== p.id) {
      killer.kills++; killer.score += 100;
      this.banner = `${killer.name} выбил ${p.name}!`;
    } else this.banner = `${p.name} не успел отбить мяч!`;
    // Retarget any balls aimed at eliminated victim
    for (const b of this.balls) {
      if (b.targetId === p.id) {
        const nt = this._pickTarget(p.id);
        b.targetId = nt ? nt.id : null;
        b.speed = Math.max(C.BALL_BASE_SPEED, b.speed * 0.78);
        b.graceT = 0.45;
      }
    }
  }

  _triggerRandomEvent() {
    const ev = BLADE_EVENTS[Math.floor(Math.random() * BLADE_EVENTS.length)];
    this.activeEvent = ev.id;
    this.activeEventT = 10;
    this.banner = `${ev.name} ${ev.desc}`;
    this.events.push({ type: 'sync_alarm', x: C.CX, y: C.CY });
    if (ev.id === 'multiball' && this.balls.length < 2 && this._alive().length >= 3) this._spawnBall(null, true);
    else if (ev.id === 'turbo') this.balls.forEach(b => { b.speed = Math.min(C.BALL_MAX_SPEED, b.speed * 1.28); });
    else if (ev.id === 'ghost') this.balls.forEach(b => { b.ghost = true; });
    else if (ev.id === 'swap') {
      this.balls.forEach(b => {
        const nt = this._pickTarget(b.targetId);
        if (nt) { b.targetId = nt.id; b.graceT = 0.4; }
      });
    }
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; pp.y -= 24 * dt; return pp.ttl > 0; });
    if (this.hitstopT > 0) { this.hitstopT = Math.max(0, this.hitstopT - dt); return; }

    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.eventCd -= dt;
    if (this.eventCd <= 0 && this._alive().length >= 2) { this.eventCd = C.EVENT_INTERVAL; this._triggerRandomEvent(); }
    if (this.activeEventT > 0) {
      this.activeEventT -= dt;
      if (this.activeEventT <= 0) {
        this.activeEvent = null;
        this.balls.forEach(b => { b.ghost = false; });
        this.balls = this.balls.filter((b, i) => !b.extra || i === 0);
      }
    }

    // Move players & handle parry timing
    for (const p of this.players) {
      if (!p.alive) continue;
      if (p.parryWindow > 0) p.parryWindow = Math.max(0, p.parryWindow - dt);
      if (p.parryCd > 0) p.parryCd = Math.max(0, p.parryCd - dt);
      if (p.flashT > 0) p.flashT = Math.max(0, p.flashT - dt);

      let mx = 0, my = 0, aim = null;
      if (p.isBot) {
        p.botWanderA += (Math.random() - 0.5) * dt * 2.2;
        const nearestBall = this.balls.find(b => b.targetId === p.id) || this.balls[0];
        if (nearestBall && nearestBall.targetId === p.id) {
          const d = Math.hypot(nearestBall.x - p.x, nearestBall.y - p.y);
          // Slightly imperfect bot parry window based on ball speed
          const triggerD = clamp(nearestBall.speed * p.botReact, 54, C.PARRY_RANGE - 6);
          if (d <= triggerD && d > 18 && p.parryCd <= 0) {
            const missChance = Math.min(0.28, Math.max(0.03, (nearestBall.speed - 360) / 1400));
            if (Math.random() > missChance) this._triggerParry(p, null);
            p.botReact = rand(0.16, 0.30);
          }
          mx = Math.cos(p.botWanderA) * 0.65; my = Math.sin(p.botWanderA) * 0.65;
        } else {
          mx = Math.cos(p.botWanderA) * 0.5; my = Math.sin(p.botWanderA) * 0.5;
        }
      } else {
        const inp = this.inputs.get(p.id) || { mx: 0, my: 0, parry: false, ax: 0, ay: 0 };
        mx = inp.mx; my = inp.my; aim = { x: inp.ax, y: inp.ay };
        if (inp.parry) { this._triggerParry(p, aim); inp.parry = false; }
      }
      const mag = Math.hypot(mx, my);
      if (mag > 0.05) {
        const spd = C.PLAYER_SPEED * Math.min(1, mag);
        p.x += (mx / mag) * spd * dt;
        p.y += (my / mag) * spd * dt;
      }
      const dx = p.x - C.CX, dy = p.y - C.CY, dist = Math.hypot(dx, dy);
      const maxR = C.ARENA_R - C.PLAYER_R - 6;
      if (dist > maxR) { p.x = C.CX + (dx / dist) * maxR; p.y = C.CY + (dy / dist) * maxR; }
    }

    // Update homing balls
    for (const b of this.balls) {
      if (b.graceT > 0) b.graceT = Math.max(0, b.graceT - dt);
      const tgt = this.players.find(p => p.id === b.targetId && p.alive) || this._pickTarget(null);
      if (!tgt) continue;
      b.targetId = tgt.id;
      const dx = tgt.x - b.x, dy = tgt.y - b.y, d = Math.hypot(dx, dy) || 1;
      let dirX = dx / d, dirY = dy / d;
      if (b.curve && d > 110) {
        const perpX = -dirY, perpY = dirX;
        dirX += perpX * b.curve * 0.25; dirY += perpY * b.curve * 0.25;
        const l = Math.hypot(dirX, dirY) || 1; dirX /= l; dirY /= l;
      }
      b.vx = dirX * b.speed; b.vy = dirY * b.speed;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.trail.push([Math.round(b.x), Math.round(b.y)]);
      if (b.trail.length > 12) b.trail.shift();

      if (b.graceT <= 0 && d <= C.PLAYER_R + C.BALL_R + 4) {
        if (tgt.parryWindow > 0) this._deflectBall(b, tgt, null, d <= C.PERFECT_RANGE * 0.7);
        else this._eliminate(tgt, this.players.find(x => x.id === b.lastHitterId));
      } else if (b.graceT <= 0 && d <= C.PARRY_RANGE && tgt.parryWindow > 0) {
        this._deflectBall(b, tgt, null, d <= C.PERFECT_RANGE);
      }
    }

    if (this._alive().length <= 1 || this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => (p.alive ? 100000 : p.deathOrder * 1000) + p.score + p.parries * 15, null);
  }

  getSnapshot() {
    return {
      mode: 'blade_ball', phase: this.phase, timeLeft: Number(this.timeLeft.toFixed(1)),
      banner: this.banner, activeEvent: this.activeEvent,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, isBot: p.isBot, alive: p.alive,
        x: Math.round(p.x), y: Math.round(p.y), parryOn: p.parryWindow > 0,
        parryCd: Number(p.parryCd.toFixed(2)), flash: p.flashT > 0,
        parries: p.parries, kills: p.kills, score: p.score
      })),
      balls: this.balls.map(b => ({
        id: b.id, x: Math.round(b.x), y: Math.round(b.y), speed: Math.round(b.speed),
        targetId: b.targetId, ghost: b.ghost, parryCount: b.parryCount, trail: b.trail
      })),
      popups: this.popups.map(pp => ({ x: Math.round(pp.x), y: Math.round(pp.y), text: pp.text, color: pp.color, ttl: Number(pp.ttl.toFixed(2)) })),
      events: this.events
    };
  }
}

module.exports = { BladeBallEngine };
