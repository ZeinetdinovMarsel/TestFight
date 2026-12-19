'use strict';

const Shared = require('../shared/constants');
const { MARBLE_CFG, MARBLE_PROFIT_RULES, evaluateProfitScores, sortRankedContenders, clamp } = Shared;
const { buildMarbleCourse } = require('./marbleTrackGen');
const { bindCourseBarriersToPlayers } = require('./marbleBarriers');
const { stepDynamicObstacles, stepBallEnvironment, stepBallCollisionsAndUnstick } = require('./marblePhysics');
const { tryUseSkill, stepMarbleBot } = require('./marbleSkills');

const SUBSTEPS = 3;

class MarbleRaceEngine {
  constructor(opts = {}) {
    this.seed = opts.seed || Date.now();
    this.skillsEnabled = opts.skillsEnabled !== false;
    this.course = buildMarbleCourse(this.seed);
    this.phase = 'ROLL'; // ROLL -> PROFIT_REVEAL -> RACE -> FINISHED
    this.phaseTimer = MARBLE_CFG.ROLL_SEC;
    this.raceLimit = clamp(Number(opts.duration) || MARBLE_CFG.MAX_RACE_SEC, 95, 195);
    this.elapsed = 0;
    this.leaderY = 175;
    this.finishedCount = 0;
    this.nextId = 1000;
    this.lastClackT = 0;
    this.rule = MARBLE_PROFIT_RULES[Math.floor(Math.random() * MARBLE_PROFIT_RULES.length)];
    this.profitTarget = 16 + Math.floor(Math.random() * 70);
    this.marbles = [];
    this.fx = [];
    this.events = [];
  }

  initMatch(participants) {
    const W = this.course.w;
    const cols = Math.min(8, Math.max(2, participants.length));
    this.marbles = participants.map((p, idx) => {
      const lane = cols > 1 ? ((idx % cols) + 0.5) / cols : 0.5;
      const sx = 120 + lane * (W - 240) + ((idx % 2 === 0 ? -1 : 1) * 10);
      const sy = 115 - Math.floor(idx / cols) * 32;
      return {
        idx, id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), disconnected: false,
        roll: Math.floor(Math.random() * 101),
        profitRank: 1, profitNorm: 0.5, skillMult: 1, speedBonus: 1.05, kbResist: 0.12,
        shields: 1, shieldT: 0, energy: 50,
        x: sx, y: sy, vx: 0, vy: 0, spin: 0, maxY: sy, stuckT: 0, noProgT: 0, hopped: false, ghostT: 0,
        waitingBarrier: false, clackCd: 0,
        turboT: 0, tubeCd: 0, bhOrbitT: 0, bhImmT: 0, slimeHitCd: 0, sndCd: 0,
        gotCoins: new Set(), skillCds: { impulse: 0, blast: 0, shield: 0, sabotage: 0 },
        finished: false, finishOrder: 0, finishTime: 0, aiCd: 1.2 + Math.random() * 1.4
      };
    });
    bindCourseBarriersToPlayers(this.course, this.marbles);

    const evals = evaluateProfitScores(this.marbles, this.rule.id, this.profitTarget);
    const byId = new Map(evals.map(e => [e.id, e]));
    this.marbles.forEach(b => {
      const ev = byId.get(b.id);
      if (!ev) return;
      b.profitRank = ev.profitRank; b.profitNorm = ev.profitNorm;
      b.skillMult = ev.skillMult; b.speedBonus = ev.speedBonus; b.kbResist = ev.kbResist;
      b.energy = this.skillsEnabled ? ev.startEnergy : 0;
      b.shields = this.skillsEnabled ? ev.startShields : 0;
    });
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'RACE' || !this.skillsEnabled) return;
    const b = this.marbles.find(m => m.id === id);
    if (!b || b.finished) return;
    if (msg.skill) tryUseSkill(this, b, String(msg.skill), msg.tx, msg.ty);
  }

  markDisconnected(id) {
    const b = this.marbles.find(m => m.id === id);
    if (b) b.disconnected = true;
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.events = [];
    this.elapsed += dt;
    this.phaseTimer -= dt;
    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].t -= dt;
      if (this.fx[i].t <= 0) this.fx.splice(i, 1);
    }

    if (this.phase === 'ROLL') {
      if (this.phaseTimer <= 0) {
        this.phase = 'PROFIT_REVEAL';
        this.phaseTimer = MARBLE_CFG.PROFIT_SEC;
        this.events.push({ kind: 'wheel_tick' });
      }
      return;
    }
    if (this.phase === 'PROFIT_REVEAL') {
      if (this.phaseTimer <= 0) {
        this.phase = 'RACE';
        this.phaseTimer = this.raceLimit;
        this.events.push({ kind: 'derby_whistle' });
      }
      return;
    }

    for (const b of this.marbles) {
      b.energy = Math.min(MARBLE_CFG.ENERGY_MAX, b.energy + MARBLE_CFG.ENERGY_REGEN * dt);
      b.shieldT = Math.max(0, b.shieldT - dt);
      b.tubeCd = Math.max(0, b.tubeCd - dt);
      b.bhImmT = Math.max(0, b.bhImmT - dt);
      b.sndCd = Math.max(0, b.sndCd - dt);
      b.clackCd = Math.max(0, b.clackCd - dt);
      Object.keys(b.skillCds).forEach(k => { if (b.skillCds[k] > 0) b.skillCds[k] = Math.max(0, b.skillCds[k] - dt); });
      if (!b.finished && (b.isBot || b.disconnected)) stepMarbleBot(this, b, dt);
    }

    const subDt = dt / SUBSTEPS;
    const rad = MARBLE_CFG.BALL_R;
    for (let s = 0; s < SUBSTEPS; s++) {
      stepDynamicObstacles(this, subDt, this.elapsed - dt + (s + 1) * subDt);
      for (const b of this.marbles) {
        if (!b.finished) stepBallEnvironment(this, b, subDt, rad);
      }
      stepBallCollisionsAndUnstick(this, subDt, rad);
    }

    let maxY = 0;
    for (const b of this.marbles) {
      if (b.y > maxY) maxY = b.y;
      if (!b.finished && b.y >= this.course.finishY) {
        b.finished = true;
        b.finishOrder = ++this.finishedCount;
        b.finishTime = Number((this.raceLimit - Math.max(0, this.phaseTimer)).toFixed(1));
        this.events.push({ kind: 'finish', playerId: b.id, x: b.x, y: b.y });
        this.fx.push({ id: this.nextId++, kind: 'text', x: b.x, y: b.y - 26, col: '#16a34a', text: `#${b.finishOrder}!`, t: 1.5, maxT: 1.5 });
      }
    }
    this.leaderY = maxY;

    if (this.finishedCount >= this.marbles.length || this.phaseTimer <= 0) {
      this.phase = 'FINISHED';
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.marbles, m => (m.finished ? 1e6 - m.finishOrder * 1000 : m.y), null);
  }

  getInitPayload() {
    const c = this.course;
    return {
      marbleTrack: {
        seed: c.seed, w: c.w, h: c.h, finishY: c.finishY, skillsEnabled: this.skillsEnabled,
        rule: this.phase === 'ROLL' ? null : { ...this.rule, target: this.profitTarget },
        segments: c.segments, pegs: c.pegs, bumpers: c.bumpers, boosts: c.boosts,
        fans: c.fans.map(f => ({ id: f.id, x: f.x, y: f.y, r: f.r, fx: f.fx, fy: f.fy })),
        tubes: c.tubes, slimes: c.slimes, ices: c.ices, blackholes: c.blackholes, coins: c.coins, forks: c.forks,
        gates: c.gates.map(g => ({ id: g.id, x: g.x, y: g.y, w: g.w })),
        spinners: c.spinners.map(s => ({ id: s.id, x: s.x, y: s.y, arm: s.arm, blades: s.blades })),
        pendulums: c.pendulums.map(p => ({ id: p.id, px: p.px, py: p.py, len: p.len, r: p.r })),
        flipGates: c.flipGates.map(fg => ({ id: fg.id, x: fg.x, y: fg.y, len: fg.len })),
        movers: (c.movers || []).map(m => ({ id: m.id, x: m.x, y: m.y, w: m.w, h: m.h, amp: m.amp })),
        barriers: (c.barriers || []).map(br => ({
          id: br.id, kind: br.kind, x1: br.x1, y1: br.y1, x2: br.x2, y2: br.y2,
          maxHp: br.maxHp, reqCount: br.reqCount, speedReq: br.speedReq, ownerIdx: br.ownerIdx, linkId: br.linkId
        })),
        switches: (c.switches || []).map(sw => ({ id: sw.id, x: sw.x, y: sw.y, r: sw.r, linkId: sw.linkId })),
        racers: this.marbles.map(m => ({ id: m.id, name: m.name, color: m.color, roll: m.roll, ...(this.phase === 'ROLL' ? {} : { profitRank: m.profitRank, skillMult: m.skillMult, speedBonus: m.speedBonus, startShields: m.shields }) }))
      }
    };
  }

  getSnapshot(viewerId = null) {
    const hideMeta = this.phase === 'ROLL';
    return {
      mode: 'marble_race',
      phase: this.phase,
      skillsEnabled: this.skillsEnabled,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      elapsed: Number(this.elapsed.toFixed(1)),
      rule: hideMeta ? null : { id: this.rule.id, name: this.rule.name, short: this.rule.short, target: this.profitTarget },
      racerMeta: hideMeta ? null : this.marbles.map(m => [m.idx, m.profitRank, m.skillMult, m.speedBonus, m.shields]),
      m: this.marbles.map(b => [
        b.idx, Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy),
        Number(b.spin.toFixed(2)), clamp(Math.round((b.y / this.course.finishY) * 100), 0, 100),
        b.finishOrder, (b.shieldT > 0 ? 1 : 0) | (b.turboT > 0 ? 2 : 0) | (b.finished ? 4 : 0),
        Math.round(b.energy), b.shields
      ]),
      dyn: [
        ...this.course.spinners.map(s => Number((s.angle || 0).toFixed(2))),
        ...this.course.pendulums.map(p => [Math.round(Number.isFinite(p.bx) ? p.bx : p.px), Math.round(Number.isFinite(p.by) ? p.by : (p.py + p.len))]),
        ...this.course.flipGates.map(fg => fg.dir),
        ...this.course.gates.map(g => (g.closed ? 1 : 0)),
        ...this.course.fans.map(fn => (fn.revT > 0 ? -1 : 1))
      ],
      mov: (this.course.movers || []).map(m => Math.round(Number.isFinite(m.curX) ? m.curX : m.x)),
      bar: (this.course.barriers || []).map(br => [
        br.opened ? 1 : 0, Math.round(br.kind === 'break_hp' ? br.hp : br.curVal), br.ownerIdx, Math.round((br.lockTimer || 0) * 10)
      ]),
      sw: (this.course.switches || []).map(s => (s.pressed ? 1 : 0)),
      meCds: viewerId ? ((this.marbles.find(x => x.id === viewerId) || {}).skillCds || null) : null,
      fx: this.fx.map(e => ({ kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), r: e.r || 0, col: e.col, text: e.text, t: Number(e.t.toFixed(2)), maxT: e.maxT })),
      events: this.events
    };
  }
}

module.exports = { MarbleRaceEngine };
