'use strict';

const Shared = require('../shared/constants');
const { PAPER_CFG, PAPER_SPAWNS, encodeRle, clamp, sortRankedContenders } = Shared;

const C = PAPER_CFG;
const TOTAL = C.COLS * C.ROWS;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ci = (c, r) => r * C.COLS + c;
const inBounds = (c, r) => c >= 0 && r >= 0 && c < C.COLS && r < C.ROWS;

class PaperIoEngine {
  constructor(opts = {}) {
    this.duration = clamp(Number(opts.duration) || C.DURATION, 35, 180);
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'IDLE';
    this.owner = new Array(TOTAL).fill(0);
    this.trail = new Array(TOTAL).fill(0);
    this.players = [];
    this.pickups = [];
    this.events = [];
    this.inputs = new Map();
    this.nextId = 1;
    this.banner = 'Выбегай, замыкай петлю и режь чужие хвосты!';
  }

  initMatch(participants) {
    this.timeLeft = this.duration; this.elapsed = 0; this.phase = 'ACTIVE';
    this.owner = new Array(TOTAL).fill(0); this.trail = new Array(TOTAL).fill(0);
    this.pickups = []; this.events = []; this.inputs.clear();

    this.players = participants.map((p, idx) => {
      const slot = idx + 1;
      const sp = PAPER_SPAWNS[idx % PAPER_SPAWNS.length];
      const pl = {
        id: p.id, slot, name: p.name, color: p.color, isBot: Boolean(p.isBot),
        fx: sp[0] + 0.5, fy: sp[1] + 0.5, c: sp[0], r: sp[1],
        dx: idx % 2 === 0 ? 1 : -1, dy: 0, wantDx: idx % 2 === 0 ? 1 : -1, wantDy: 0,
        alive: true, disconnected: false, respawnT: 0, hasTrail: false,
        area: 0, bestArea: 0, kills: 0, deaths: 0, sprintT: 0, shieldT: 0,
        botStepCd: 0, botHomeC: sp[0], botHomeR: sp[1], botLoopLen: 0
      };
      this._paintPatch(pl, sp[0], sp[1], 1);
      return pl;
    });
    for (let i = 0; i < 3; i++) this._spawnPickup();
    this._recalcAreas();
  }

  _paintPatch(p, cx, cy, rad) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const nc = cx + dc, nr = cy + dr;
        if (inBounds(nc, nr)) {
          this.owner[ci(nc, nr)] = p.slot;
          if (this.trail[ci(nc, nr)] === p.slot) this.trail[ci(nc, nr)] = 0;
        }
      }
    }
  }

  _spawnPickup() {
    if (this.pickups.length >= C.MAX_PICKUPS) return;
    const c = 2 + Math.floor(Math.random() * (C.COLS - 4));
    const r = 2 + Math.floor(Math.random() * (C.ROWS - 4));
    const kind = Math.random() < 0.55 ? 'speed' : 'shield';
    this.pickups.push({ id: this.nextId++, c, r, kind });
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'ACTIVE') return;
    const mx = Number.isFinite(msg.mx) ? msg.mx : 0;
    const my = Number.isFinite(msg.my) ? msg.my : 0;
    if (Math.abs(mx) < 0.25 && Math.abs(my) < 0.25) return;
    let ndx = 0, ndy = 0;
    if (Math.abs(mx) >= Math.abs(my)) ndx = Math.sign(mx);
    else ndy = Math.sign(my);
    this.inputs.set(id, { dx: ndx, dy: ndy });
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    p.disconnected = true;
    p.alive = false;
    this._clearPlayerCells(p, true);
    this._recalcAreas();
  }

  _clearPlayerCells(p, clearOwner) {
    for (let i = 0; i < TOTAL; i++) {
      if (this.trail[i] === p.slot) this.trail[i] = 0;
      if (clearOwner && this.owner[i] === p.slot) this.owner[i] = 0;
    }
    p.hasTrail = false;
  }

  _killPlayer(victim, killer) {
    if (!victim.alive) return;
    if (victim.shieldT > 0 && killer) {
      victim.shieldT = 0;
      this.events.push({ type: 'hit_block', x: C.OX + victim.fx * C.TILE, y: C.OY + victim.fy * C.TILE, playerId: victim.id });
      return;
    }
    victim.alive = false; victim.deaths++; victim.respawnT = C.RESPAWN_SEC;
    this._clearPlayerCells(victim, true);
    this.events.push({ type: 'ko', x: C.OX + victim.fx * C.TILE, y: C.OY + victim.fy * C.TILE, playerId: victim.id });
    if (killer && killer.id !== victim.id) {
      killer.kills++;
      this._paintPatch(killer, killer.c, killer.r, 1);
      this.banner = `${killer.name} перерезал хвост ${victim.name}!`;
    } else this.banner = `${victim.name} задел свой хвост!`;
  }

  _respawnPlayer(p) {
    if (p.disconnected) return;
    let bestC = 4 + Math.floor(Math.random() * (C.COLS - 8));
    let bestR = 4 + Math.floor(Math.random() * (C.ROWS - 8));
    for (let tries = 0; tries < 14; tries++) {
      const tc = 3 + Math.floor(Math.random() * (C.COLS - 6));
      const tr = 3 + Math.floor(Math.random() * (C.ROWS - 6));
      if (this.owner[ci(tc, tr)] === 0 && this.trail[ci(tc, tr)] === 0) { bestC = tc; bestR = tr; break; }
    }
    p.c = bestC; p.r = bestR; p.fx = bestC + 0.5; p.fy = bestR + 0.5;
    p.dx = 1; p.dy = 0; p.wantDx = 1; p.wantDy = 0; p.alive = true; p.hasTrail = false; p.shieldT = 1.6;
    p.botHomeC = bestC; p.botHomeR = bestR; p.botLoopLen = 0;
    this._paintPatch(p, bestC, bestR, 1);
  }

  _captureLoop(p) {
    const slot = p.slot;
    const isWall = i => this.owner[i] === slot || this.trail[i] === slot;
    const outside = new Uint8Array(TOTAL);
    const q = [];
    const push = (c, r) => {
      const k = ci(c, r);
      if (outside[k] || isWall(k)) return;
      outside[k] = 1; q.push(k);
    };
    for (let c = 0; c < C.COLS; c++) { push(c, 0); push(c, C.ROWS - 1); }
    for (let r = 0; r < C.ROWS; r++) { push(0, r); push(C.COLS - 1, r); }
    for (let head = 0; head < q.length; head++) {
      const k = q[head], c = k % C.COLS, r = Math.floor(k / C.COLS);
      for (const [dc, dr] of DIRS) {
        const nc = c + dc, nr = r + dr;
        if (inBounds(nc, nr)) push(nc, nr);
      }
    }
    let gained = 0;
    for (let i = 0; i < TOTAL; i++) {
      if (!outside[i] && this.owner[i] !== slot) { this.owner[i] = slot; gained++; }
      if (this.trail[i] === slot) { this.trail[i] = 0; }
      else if (!outside[i] && this.trail[i] > 0) {
        const trOwner = this.players.find(o => o.slot === this.trail[i]);
        if (trOwner && trOwner.id !== p.id) this._killPlayer(trOwner, p);
      }
    }
    p.hasTrail = false;
    if (gained > 0) this.events.push({ type: 'pickup', x: C.OX + p.fx * C.TILE, y: C.OY + p.fy * C.TILE, playerId: p.id });
  }

  _recalcAreas() {
    const counts = new Array(this.players.length + 2).fill(0);
    for (let i = 0; i < TOTAL; i++) if (this.owner[i] > 0) counts[this.owner[i]]++;
    for (const p of this.players) {
      p.area = counts[p.slot] || 0;
      p.bestArea = Math.max(p.bestArea, p.area);
    }
  }

  _stepBotAi(p, dt) {
    p.botStepCd -= dt;
    if (p.botStepCd > 0) return;
    p.botStepCd = 0.24 + Math.random() * 0.16;
    const isSafe = (nc, nr) => inBounds(nc, nr) && this.trail[ci(nc, nr)] !== p.slot;

    // Opportunity: cut adjacent enemy trail!
    for (const [dc, dr] of DIRS) {
      if (dc === -p.dx && dr === -p.dy) continue;
      const nc = p.c + dc, nr = p.r + dr;
      if (inBounds(nc, nr) && this.trail[ci(nc, nr)] > 0 && this.trail[ci(nc, nr)] !== p.slot) {
        p.wantDx = dc; p.wantDy = dr; return;
      }
    }
    if (p.hasTrail) {
      p.botLoopLen++;
      if (p.botLoopLen >= 4) {
        const toHome = [[Math.sign(p.botHomeC - p.c), 0], [0, Math.sign(p.botHomeR - p.r)]].filter(([dc, dr]) => (dc || dr) && !(dc === -p.dx && dr === -p.dy) && isSafe(p.c + dc, p.r + dr));
        if (toHome.length) { [p.wantDx, p.wantDy] = toHome[0]; return; }
      }
    } else {
      p.botLoopLen = 0;
      p.botHomeC = p.c; p.botHomeR = p.r;
    }
    const opts = DIRS.filter(([dc, dr]) => !(dc === -p.dx && dr === -p.dy) && isSafe(p.c + dc, p.r + dr));
    if (opts.length && (!isSafe(p.c + p.dx, p.r + p.dy) || Math.random() < 0.28)) {
      const pick = opts[Math.floor(Math.random() * opts.length)];
      p.wantDx = pick[0]; p.wantDy = pick[1];
    }
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.events = [];

    for (const p of this.players) {
      if (p.sprintT > 0) p.sprintT = Math.max(0, p.sprintT - dt);
      if (p.shieldT > 0) p.shieldT = Math.max(0, p.shieldT - dt);
      if (!p.alive) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) this._respawnPlayer(p);
        continue;
      }
      if (p.isBot) this._stepBotAi(p, dt);
      else {
        const inp = this.inputs.get(p.id);
        if (inp) { p.wantDx = inp.dx; p.wantDy = inp.dy; }
      }
      // Prevent instant 180-deg reversal into own tail
      if (!(p.wantDx === -p.dx && p.wantDy === -p.dy)) { p.dx = p.wantDx; p.dy = p.wantDy; }
      const spd = p.sprintT > 0 ? C.SPRINT_SPEED : C.BASE_SPEED;
      const oldC = p.c, oldR = p.r;
      p.fx = clamp(p.fx + p.dx * spd * dt, 0.5, C.COLS - 0.5);
      p.fy = clamp(p.fy + p.dy * spd * dt, 0.5, C.ROWS - 0.5);
      const nc = Math.floor(p.fx), nr = Math.floor(p.fy);
      if (nc === oldC && nr === oldR) continue;
      p.c = nc; p.r = nr;
      const k = ci(nc, nr);

      const puIdx = this.pickups.findIndex(u => u.c === nc && u.r === nr);
      if (puIdx >= 0) {
        const u = this.pickups.splice(puIdx, 1)[0];
        if (u.kind === 'speed') p.sprintT = 4.0; else p.shieldT = 4.5;
        this.events.push({ type: 'pickup', x: C.OX + p.fx * C.TILE, y: C.OY + p.fy * C.TILE, playerId: p.id });
      }

      const tr = this.trail[k];
      if (tr > 0 && tr !== p.slot) {
        const victim = this.players.find(o => o.slot === tr);
        if (victim) this._killPlayer(victim, p);
      } else if (tr === p.slot && p.hasTrail) {
        this._killPlayer(p, null);
        continue;
      }

      if (this.owner[k] === p.slot) {
        if (p.hasTrail) this._captureLoop(p);
      } else {
        this.trail[k] = p.slot;
        p.hasTrail = true;
      }
    }

    if (Math.random() < dt * 0.28) this._spawnPickup();
    this._recalcAreas();
    if (this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.area * 10 + p.kills * 25 + Math.round(p.bestArea * 0.5), null);
  }

  getSnapshot() {
    return {
      mode: 'paper_io', phase: this.phase, timeLeft: Number(this.timeLeft.toFixed(1)), banner: this.banner,
      ownerRle: encodeRle(this.owner), trailRle: encodeRle(this.trail),
      players: this.players.map(p => ({
        id: p.id, slot: p.slot, name: p.name, color: p.color, isBot: p.isBot, alive: p.alive,
        x: Math.round(C.OX + p.fx * C.TILE), y: Math.round(C.OY + p.fy * C.TILE),
        pct: Number(((p.area / TOTAL) * 100).toFixed(1)), area: p.area,
        kills: p.kills, shield: p.shieldT > 0, sprint: p.sprintT > 0, respawn: Math.max(0, Number(p.respawnT.toFixed(1)))
      })),
      pickups: this.pickups,
      events: this.events
    };
  }
}

module.exports = { PaperIoEngine };
