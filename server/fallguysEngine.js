'use strict';

const Shared = require('../shared/constants');
const { buildFallCourse, clamp } = Shared;
const { stepCourseHazards, stepRunnerHazards, inRect } = require('./fallguysHazards');
const { computeFallBotInput } = require('./fallguysBot');

class FallGuysEngine {
  constructor(opts = {}) {
    this.round = opts.round || 1;
    this.roundsTotal = opts.roundsTotal || 2;
    this.duration = clamp(Number(opts.duration) || 75, 40, 180);
    this.qualifyLimit = Math.max(1, opts.qualifyLimit || 1);
    this.course = buildFallCourse(opts.courseId || 'procedural_1', opts.seed || (Date.now() + this.round * 97));
    this.elapsed = 0;
    this.timeLeft = this.duration;
    this.phase = 'ACTIVE'; // 'ACTIVE' | 'FINISHED'
    this.finishedCount = 0;
    this.runners = [];
    this.balls = [];
    this.effects = [];
    this.events = [];
    this.inputs = new Map();
    this.nextId = 1;
  }

  initRound(participants) {
    this.elapsed = 0;
    this.timeLeft = this.duration;
    this.phase = 'ACTIVE';
    this.finishedCount = 0;
    this.balls = [];
    this.effects = [];
    this.events = [];
    this.inputs.clear();

    const cols = Math.min(4, Math.ceil(participants.length / 2));
    this.runners = participants.map((p, i) => {
      const col = i % Math.max(1, cols);
      const row = Math.floor(i / Math.max(1, cols));
      const sx = 95 + row * 48;
      const sy = 135 + ((col + 0.5) / Math.max(1, cols)) * (this.course.h - 270);
      return {
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || 'rifle', isBot: Boolean(p.isBot),
        x: sx, y: sy, z: 0, vz: 0, groundZ: 0, slopeFactor: 1, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
        aimAngle: 0, checkpointX: 110,
        jumpTimer: 0, diveTimer: 0, jumpCd: 0, landRecoverT: 0, shoveCd: 0, boostTimer: 0, hoopCd: 0, stunTimer: 0, airRespawn: 0,
        flashTimer: 0, finished: false, finishOrder: 0, finishTime: 0, progress: sx,
        aiSeed: Math.random() * 10
      };
    });
  }

  setInput(id, msg) {
    if (!msg) return;
    const prev = this.inputs.get(id) || {};
    this.inputs.set(id, {
      moveX: clamp(Number(msg.moveX ?? msg.steer ?? 0), -1, 1),
      moveY: clamp(Number(msg.moveY ?? 0), -1, 1),
      jump: Boolean(prev.jump || msg.jump || msg.dash),
      shove: Boolean(prev.shove || msg.shove || msg.special)
    });
  }

  computeBotInput(r) {
    return computeFallBotInput(this, r);
  }

  triggerShove(r) {
    if (r.shoveCd > 0 || r.stunTimer > 0) return;
    r.shoveCd = 1.65;
    let hitAny = false;
    for (const o of this.runners) {
      if (o.id === r.id || o.finished || o.airRespawn > 0) continue;
      const dx = o.x - r.x, dy = o.y - r.y, d = Math.hypot(dx, dy) || 1;
      if (d <= 58) {
        const nx = dx / d, ny = dy / d;
        o.kbVx = clamp(o.kbVx + nx * 310, -450, 450);
        o.kbVy = clamp(o.kbVy + ny * 310, -450, 450);
        o.stunTimer = Math.max(o.stunTimer, 0.24);
        o.flashTimer = 0.16;
        hitAny = true;
      }
    }
    engEffect(this, { kind: 'ring', x: r.x, y: r.y, radius: 52, color: '#f59e0b', t: 0.28, maxT: 0.28 });
    if (hitAny) this.events.push({ kind: 'shove', playerId: r.id, x: r.x, y: r.y });
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.events = [];
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    stepCourseHazards(this, dt);

    for (const r of this.runners) {
      if (r.finished) continue;
      r.jumpCd = Math.max(0, r.jumpCd - dt);
      r.landRecoverT = Math.max(0, (r.landRecoverT || 0) - dt);
      r.shoveCd = Math.max(0, r.shoveCd - dt);
      r.boostTimer = Math.max(0, r.boostTimer - dt);
      r.hoopCd = Math.max(0, r.hoopCd - dt);
      r.stunTimer = Math.max(0, r.stunTimer - dt);
      r.flashTimer = Math.max(0, r.flashTimer - dt);
      r.jumpTimer = Math.max(0, r.jumpTimer - dt);
      r.diveTimer = Math.max(0, r.diveTimer - dt);

      if (r.airRespawn > 0) {
        const deadInp = !r.isBot && this.inputs.get(r.id);
        if (deadInp) { deadInp.jump = false; deadInp.shove = false; }
        r.airRespawn -= dt;
        r.z = Math.max(-78, r.z - 220 * dt);
        if (r.airRespawn <= 0) {
          r.x = r.checkpointX; r.y = this.course.h * 0.5 + (Math.random() - 0.5) * 120;
          r.z = 0; r.vz = 0; r.groundZ = 0; r.vx = 0; r.vy = 0; r.kbVx = 0; r.kbVy = 0; r.flashTimer = 0.25;
        }
        continue;
      }

      const inp = r.isBot ? this.computeBotInput(r) : (this.inputs.get(r.id) || {});
      let mx = r.stunTimer > 0 ? 0 : (inp.moveX || 0);
      let my = r.stunTimer > 0 ? 0 : (inp.moveY || 0);
      const ml = Math.hypot(mx, my);
      if (ml > 1) { mx /= ml; my /= ml; }
      if (ml > 0.08) r.aimAngle = Math.atan2(my, mx);

      const inLowGrav = this.course.lowGravZones.some(gz => inRect(r.x, r.y, gz));
      if (inp) {
        if (inp.jump && r.jumpCd <= 0 && r.z <= r.groundZ + 2 && r.vz <= 25 && r.stunTimer <= 0) {
          r.jumpTimer = inLowGrav ? 0.92 : 0.44; r.vz = inLowGrav ? 390 : 288; r.diveTimer = 0.36; r.jumpCd = inLowGrav ? 1.45 : 1.18;
          if (!r.isBot) this.events.push({ kind: 'dash', playerId: r.id, x: r.x, y: r.y });
        }
        if (inp.shove) this.triggerShove(r);
        if (!r.isBot) { inp.jump = false; inp.shove = false; }
      }

      const grav = inLowGrav ? 420 : 950;
      const prevVz = r.vz;
      r.vz -= grav * dt;
      r.z += r.vz * dt;
      const onIce = this.course.iceZones.some(iz => inRect(r.x, r.y, iz));
      const onSticky = r.z <= r.groundZ + 5 && this.course.stickyZones.some(sz => inRect(r.x, r.y, sz));
      const inAir = r.z > r.groundZ + 4;
      const landK = (r.landRecoverT || 0) > 0 ? 0.80 : 1;
      const baseSpd = (inAir ? (inLowGrav ? 245 : 212) : (onSticky ? 132 : 238)) * (r.boostTimer > 0 ? 1.38 : 1) * (r.slopeFactor || 1) * landK;
      const lerp = inAir ? 4.5 : (onIce ? 3.5 : 14);
      r.vx += (mx * baseSpd - r.vx) * Math.min(1, dt * lerp);
      r.vy += (my * baseSpd - r.vy) * Math.min(1, dt * lerp);
      r.x += (r.vx + r.kbVx) * dt;
      r.y += (r.vy + r.kbVy) * dt;
      r.kbVx *= Math.exp(-7 * dt);
      r.kbVy *= Math.exp(-7 * dt);

      stepRunnerHazards(this, r, dt);
      if (r.z <= r.groundZ) {
        if (prevVz < -110) r.landRecoverT = 0.18;
        r.z = r.groundZ; if (r.vz < 0) r.vz = 0;
      }
      r.x = clamp(r.x, 42, this.course.w - 38);
      r.y = clamp(r.y, 48, this.course.h - 48);

      for (const cpX of this.course.checkpoints) {
        if (r.x >= cpX && r.checkpointX < cpX) r.checkpointX = cpX;
      }
      r.progress = r.x;

      if (r.x >= this.course.finishX) {
        r.finished = true;
        r.finishOrder = ++this.finishedCount;
        r.finishTime = Number(this.elapsed.toFixed(1));
        r.progress = 1e6 - r.finishOrder * 100;
        engEffect(this, { kind: 'text', x: r.x - 20, y: r.y - 28, color: '#16a34a', text: ` #${r.finishOrder}!`, t: 1.4, maxT: 1.4 });
        this.events.push({ kind: 'pickup', playerId: r.id, x: r.x, y: r.y });
      }
    }

    this.stepRunnerCollisions();
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].t -= dt;
      if (this.effects[i].t <= 0) this.effects.splice(i, 1);
    }

    if (this.finishedCount >= this.qualifyLimit || this.timeLeft <= 0) {
      this.phase = 'FINISHED';
    }
  }

  stepRunnerCollisions() {
    for (let i = 0; i < this.runners.length; i++) {
      for (let j = i + 1; j < this.runners.length; j++) {
        const a = this.runners[i], b = this.runners[j];
        if (a.finished || b.finished || a.airRespawn > 0 || b.airRespawn > 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d < 34) {
          const push = (34 - d) * 0.55;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }

  markDisconnected(playerId) {
    const r = this.runners.find(x => x.id === playerId);
    if (r) r.isBot = true;
  }

  getRankedContenders() {
    return [...this.runners].sort((a, b) => b.progress - a.progress);
  }

  getSnapshot() {
    return {
      mode: 'fallguys',
      round: this.round,
      roundsTotal: this.roundsTotal,
      courseId: this.course.id,
      timeLeft: Math.ceil(this.timeLeft),
      finishedCount: this.finishedCount,
      qualifyLimit: this.qualifyLimit,
      runners: this.runners.map(r => ({
        id: r.id, name: r.name, color: r.color, weaponId: r.weaponId,
        x: Math.round(r.x), y: Math.round(r.y), z: Math.round(r.z), groundZ: Math.round(r.groundZ),
        aimAngle: Number(r.aimAngle.toFixed(2)),
        airborne: r.jumpTimer > 0 || r.z > r.groundZ + 4, falling: r.airRespawn > 0, stunned: r.stunTimer > 0,
        flash: r.flashTimer > 0, shoveCd: Number(r.shoveCd.toFixed(1)),
        finished: r.finished, finishOrder: r.finishOrder, finishTime: r.finishTime,
        pct: clamp(Math.round((r.x / this.course.finishX) * 100), 0, 100)
      })),
      spinners: this.course.spinners.map(s => ({ id: s.id, x: s.x, y: s.y, arm: s.arm, angle: Number(s.angle.toFixed(3)) })),
      platforms: this.course.platforms.map(pl => ({ id: pl.id, x: Math.round(pl.x), y: Math.round(pl.y), w: pl.w, h: pl.h })),
      lilies: this.course.lilies.map(l => ({ id: l.id, x: l.x, y: l.y, r: l.r, bounceT: l.bounceT })),
      punchers: this.course.punchers.map(pn => ({ id: pn.id, x: pn.x, y: pn.y, armX: Math.round(pn.armX || pn.x), armY: Math.round(pn.armY || pn.y), ext: pn.ext })),
      rollers: this.course.rollers.map(rl => ({ id: rl.id, x: Math.round(rl.x), y1: rl.y1, y2: rl.y2 })),
      seesaws: this.course.seesaws.map(sw => ({ id: sw.id, x: sw.x, y: sw.y, w: sw.w, h: sw.h, tilt: Number(sw.tilt.toFixed(2)) })),
      pendulums: this.course.pendulums.map(pd => ({ id: pd.id, px: pd.px, py: pd.py, bx: Math.round(pd.bx), by: Math.round(pd.by), r: pd.r })),
      lasers: this.course.lasers.map(ls => ({ id: ls.id, x: ls.x, y1: ls.y1, y2: ls.y2, active: ls.active, warn: ls.warn })),
      flippers: this.course.flippers.map(fl => ({ id: fl.id, x: fl.x, y: fl.y, r: fl.r, snapT: fl.snapT })),
      turntables: this.course.turntables.map(tb => ({ id: tb.id, x: tb.x, y: tb.y, r: tb.r, speed: tb.speed, angle: Number(tb.angle.toFixed(3)) })),
      yeetuses: this.course.yeetuses.map(yt => ({ id: yt.id, x: yt.x, y: yt.y, arm: yt.arm, angle: Number(yt.angle.toFixed(3)) })),
      turnstiles: this.course.turnstiles.map(ts => ({ id: ts.id, x: ts.x, y: ts.y, arm: ts.arm, angle: Number(ts.angle.toFixed(3)) })),
      crushers: this.course.crushers.map(cr => ({ id: cr.id, x: cr.x, gapY: cr.gapY, minY: cr.minY ?? 32, maxY: cr.maxY ?? (this.course.h - 32), w: cr.w, curGap: Math.round(cr.curGap), warn: cr.warn, closed: cr.closed })),
      geysers: this.course.geysers.map(gs => ({ id: gs.id, x: gs.x, y: gs.y, r: gs.r, warn: gs.warn, active: gs.active })),
      rollBoulders: this.course.rollBoulders.map(rb => ({ id: rb.id, x: Math.round(rb.x), y: Math.round(rb.y), r: rb.r, kind: rb.kind, angle: Number(rb.angle.toFixed(2)) })),
      shockwaves: this.course.shockwaves.map(sw => ({ id: sw.id, x: sw.x, y: sw.y, maxR: sw.maxR, ringR: Math.round(sw.ringR), active: sw.active })),
      popSpikes: (this.course.popSpikes || []).map(pk => ({ id: pk.id, x: pk.x, y: pk.y, w: pk.w, h: pk.h, warn: pk.warn, active: pk.active })),
      trampolines: (this.course.trampolines || []).map(tr => ({ id: tr.id, x: tr.x, y: tr.y, r: tr.r, bounceT: tr.bounceT })),
      thiccBonkus: (this.course.thiccBonkus || []).map(tb => ({ id: tb.id, x: tb.x, y: tb.y, arm: tb.arm, r: tb.r || 22, angle: Number(tb.angle.toFixed(3)) })),
      rhinos: (this.course.rhinos || []).map(rh => ({ id: rh.id, x: Math.round(rh.x), y: Math.round(rh.y), r: rh.r, state: rh.state, aimAngle: Number(rh.aimAngle.toFixed(2)) })),
      sawblades: (this.course.sawblades || []).map(sb => ({ id: sb.id, x1: sb.x1, y1: sb.y1, x2: sb.x2, y2: sb.y2, x: Math.round(sb.x), y: Math.round(sb.y), r: sb.r, angle: Number(sb.angle.toFixed(2)) })),
      sweeperBars: (this.course.sweeperBars || []).map(sw => ({ id: sw.id, x: sw.x, y: sw.y, arm: sw.arm, zBase: sw.zBase || 0, lowA: Number(sw.lowA.toFixed(3)), highA: Number(sw.highA.toFixed(3)) })),
      slidingBlocks: (this.course.slidingBlocks || []).map(sb => ({ id: sb.id, x: sb.x, y: Math.round(sb.curY), w: sb.w, h: sb.h, zH: sb.zH || 48 })),
      sliders: this.course.sliders.map(sl => ({ id: sl.id, x: sl.x, y: Math.round(sl.curY), w: sl.w, h: sl.h })),
      doors: this.course.doors.map(d => ({ id: d.id, x: d.x, y: d.y, w: d.w, h: d.h, broken: d.broken, revealFake: d.revealFake })),
      tiles: this.course.tiles.map(t => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h, state: t.state })),
      balls: this.balls.map(b => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), r: b.r })),
      effects: this.effects.map(e => ({ ...e })),
      events: this.events
    };
  }
}

function engEffect(eng, eff) { eng.effects.push({ id: eng.nextId++, ...eff }); }

module.exports = { FallGuysEngine };
