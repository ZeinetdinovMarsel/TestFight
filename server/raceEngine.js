'use strict';

const Shared = require('../shared/constants');
const { RACE_KARTS, RACE_TRACKS, buildTrackGeometry, clamp, resolveLoserContenders } = Shared;
const { hitRacer, triggerRaceItem, triggerKartSkill, stepRaceEntities } = require('./raceItemsAndSkills');
const { computeBotInput, stepRacerPhysics, clampRacerToTrack } = require('./racePhysics');
const { initTrackEvent, stepTrackEvent, getClientTrackEvent } = require('./raceEventsEngine');

class RaceEngine {
  constructor(opts = {}) {
    this.lapsTotal = clamp(Math.floor(opts.lapsTotal || 2), 1, 3);
    this.duration = clamp(Number(opts.duration) || 120, 45, 240);
    const byIdIdx = opts.trackId && opts.trackId !== 'random'
      ? RACE_TRACKS.findIndex(t => t.id === opts.trackId)
      : -1;
    const trackIdx = byIdIdx >= 0
      ? byIdIdx
      : typeof opts.trackIndex === 'number'
        ? opts.trackIndex % RACE_TRACKS.length
        : Math.floor(Math.random() * RACE_TRACKS.length);
    this.track = buildTrackGeometry(RACE_TRACKS[trackIdx]);
    this.nextId = 1;
    this.trackEvent = null;
    initTrackEvent(this);
    this.elapsed = 0;
    this.timeLeft = this.duration;
    this.finishCountdown = null;
    this.phase = 'IDLE'; // 'ACTIVE' | 'FINISHED'
    this.racers = [];
    this.traps = [];
    this.projectiles = [];
    this.effects = [];
    this.events = [];
    this.inputs = new Map();
    this.nextId = 1;
    this.finishCounter = 0;
  }

  initRace(participants) {
    this.elapsed = 0;
    this.timeLeft = this.duration;
    this.finishCountdown = null;
    this.phase = 'ACTIVE';
    this.traps = [];
    this.projectiles = [];
    this.effects = [];
    this.events = [];
    this.inputs.clear();
    this.finishCounter = 0;
    this.elapsed = 0;
    initTrackEvent(this);

    const len = this.track.samples.length;
    this.racers = participants.map((p, i) => {
      const kart = RACE_KARTS.find(k => k.id === p.kartId) || RACE_KARTS[i % RACE_KARTS.length];
      const backIdx = (len - 2 - Math.floor(i / 2) * 2 + len) % len;
      const sp = this.track.samples[backIdx];
      const laneOff = (i % 2 === 0 ? -22 : 22);
      return {
        id: p.id, name: p.name, color: p.color, kartId: kart.id, kart, isBot: Boolean(p.isBot),
        x: sp.x + sp.nx * laneOff, y: sp.y + sp.ny * laneOff,
        angle: sp.angle, speed: 0, vx: 0, vy: 0, steerVisual: 0, coins: 0,
        nitro: 50, nitroActive: false,
        driftDir: 0, driftCharge: 0, driftLevel: 0,
        boostTimer: 0, slowTimer: 0, spinTimer: 0, shieldTimer: 0, ramTimer: 0,
        airTimer: 0, hopTimer: 0, offroadImmuneTimer: 0, offroad: false, portalCd: 0,
        slipstream: false, slipTimer: 0,
        skillCd: 3.5, item: null,
        lap: 1, sector: 7, maxIdx: backIdx, hasStarted: false, cpMask: 0, progress: -40, place: i + 1,
        finished: false, finishOrder: 0, finishTime: 0,
        aiSeed: Math.random() * 10
      };
    });
    this.updateStandings();
  }

  setInput(id, msg) {
    if (!msg) return;
    const prev = this.inputs.get(id) || {};
    this.inputs.set(id, {
      throttle: clamp(Number(msg.throttle ?? msg.moveY ?? 0), -1, 1),
      steer: clamp(Number(msg.steer ?? msg.moveX ?? 0), -1, 1),
      drift: Boolean(msg.drift),
      nitro: Boolean(msg.nitro),
      useItem: Boolean(prev.useItem || msg.useItem || msg.special),
      useSkill: Boolean(prev.useSkill || msg.useSkill || msg.reflect)
    });
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.events = [];
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.finishCountdown !== null) this.finishCountdown = Math.max(0, this.finishCountdown - dt);

    for (const b of this.track.itemBoxes) if (b.respawn > 0) b.respawn = Math.max(0, b.respawn - dt);
    for (const c of this.track.coins) if (c.respawn > 0) c.respawn = Math.max(0, c.respawn - dt);
    for (const sp of this.track.spinners || []) sp.angle += sp.speed * dt;

    for (const r of this.racers) {
      if (r.finished) { r.speed *= Math.exp(-3 * dt); r.x += Math.cos(r.angle) * r.speed * dt; r.y += Math.sin(r.angle) * r.speed * dt; continue; }
      const inp = r.isBot ? computeBotInput(this, r) : (this.inputs.get(r.id) || {});
      if (!r.isBot && inp) {
        if (inp.useItem) { triggerRaceItem(this, r); inp.useItem = false; }
        if (inp.useSkill) { triggerKartSkill(this, r); inp.useSkill = false; }
      } else {
        if (inp.useItem) triggerRaceItem(this, r);
        if (inp.useSkill) triggerKartSkill(this, r);
      }
      stepRacerPhysics(this, r, inp, dt);
    }

    this.stepKartCollisions();
    for (const r of this.racers) if (!r.finished) clampRacerToTrack(this.track, r, dt);
    stepRaceEntities(this, dt);
    stepTrackEvent(this, dt);
    this.updateStandings();

    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].t -= dt;
      if (this.effects[i].t <= 0) this.effects.splice(i, 1);
    }

    const unfinished = this.racers.filter(r => !r.finished);
    const onlyBotsLeft = unfinished.every(r => r.isBot) && this.racers.some(r => !r.isBot && r.finished);
    if (unfinished.length <= 1 || onlyBotsLeft || this.timeLeft <= 0 || (this.finishCountdown !== null && this.finishCountdown <= 0)) {
      this.phase = 'FINISHED';
    }
  }

  stepKartCollisions() {
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i], b = this.racers[j];
        if (a.finished || b.finished || a.airTimer > 0 || b.airTimer > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d < 30) {
          const wA = a.kart.weight || 1, wB = b.kart.weight || 1, wSum = wA + wB;
          const overlap = 30 - d;
          a.x -= (dx / d) * overlap * (wB / wSum); a.y -= (dy / d) * overlap * (wB / wSum);
          b.x += (dx / d) * overlap * (wA / wSum); b.y += (dy / d) * overlap * (wA / wSum);
          if (a.ramTimer > 0 && b.ramTimer <= 0) {
            if (a.kartId === 'cyber_pickup' && b.coins > 0 && b.shieldTimer <= 0) { b.coins--; a.coins = Math.min(10, (a.coins || 0) + 1); }
            hitRacer(this, b, 0.7, ' ТАРАН!', a.id);
          } else if (b.ramTimer > 0 && a.ramTimer <= 0) {
            if (b.kartId === 'cyber_pickup' && a.coins > 0 && a.shieldTimer <= 0) { a.coins--; b.coins = Math.min(10, (b.coins || 0) + 1); }
            hitRacer(this, a, 0.7, ' ТАРАН!', b.id);
          }
        }
      }
    }
  }

  updateStandings() {
    const contenders = resolveLoserContenders(this.racers, true);
    const cIds = new Set(contenders.map(r => r.id));
    const sorted = [...this.racers].sort((a, b) => b.progress - a.progress);
    sorted.forEach((r, idx) => { r.place = idx + 1; });
    const loserObj = contenders.length ? [...contenders].sort((a, b) => a.progress - b.progress)[0] : sorted[sorted.length - 1];
    const loserId = loserObj ? loserObj.id : null;
    this.standings = sorted.map((r, idx) => ({
      rank: idx + 1, id: r.id, name: r.name, color: r.color, kartId: r.kartId,
      kartIcon: r.kart.icon, kartName: r.kart.name, isBot: r.isBot, inContention: cIds.has(r.id),
      lap: Math.min(r.lap, this.lapsTotal), finished: r.finished,
      finishTime: r.finishTime ? Number(r.finishTime.toFixed(1)) : null,
      isLoser: r.id === loserId
    }));
    this.loser = loserObj ? {
      id: loserObj.id, name: loserObj.name, color: loserObj.color, kartId: loserObj.kartId,
      kartIcon: loserObj.kart.icon, kartName: loserObj.kart.name, isBot: loserObj.isBot
    } : null;
  }

  getSnapshot() {
    return {
      mode: 'race',
      trackId: this.track.id,
      timeLeft: Math.ceil(this.timeLeft),
      finishCountdown: this.finishCountdown !== null ? Math.ceil(this.finishCountdown) : null,
      lapsTotal: this.lapsTotal,
      racers: this.racers.map(r => ({
        id: r.id, name: r.name, color: r.color, kartId: r.kartId, kartIcon: r.kart.icon,
        x: Math.round(r.x), y: Math.round(r.y), angle: Number(r.angle.toFixed(3)),
        steer: Number((r.steerVisual || 0).toFixed(2)),
        speed: Math.round(r.speed), coins: r.coins || 0, nitro: Math.round(r.nitro), nitroActive: r.nitroActive,
        driftDir: r.driftDir, driftLevel: r.driftLevel,
        boost: r.boostTimer > 0, slowed: r.slowTimer > 0, spinning: r.spinTimer > 0,
        shield: r.shieldTimer > 0, airborne: r.airTimer > 0, slipstream: r.slipstream,
        skillCd: Number(r.skillCd.toFixed(1)), skillMaxCd: r.kart.skillCd, item: r.item,
        lap: Math.min(r.lap, this.lapsTotal), place: r.place, finished: r.finished
      })),
      boxes: this.track.itemBoxes.map(b => ({ id: b.id, x: b.x, y: b.y, ready: b.respawn <= 0 })),
      coins: this.track.coins.map(c => ({ id: c.id, x: c.x, y: c.y, ready: c.respawn <= 0 })),
      spinners: (this.track.spinners || []).map(s => ({ id: s.id, x: s.x, y: s.y, arm: s.arm, angle: Number(s.angle.toFixed(3)) })),
      traps: this.traps.map(t => ({ id: t.id, kind: t.kind, x: Math.round(t.x), y: Math.round(t.y) })),
      projectiles: this.projectiles.map(p => ({ id: p.id, kind: p.kind, color: p.color, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy) })),
      effects: this.effects.map(e => ({ ...e })),
      trackEvent: getClientTrackEvent(this),
      events: this.events
    };
  }
}

module.exports = { RaceEngine };
