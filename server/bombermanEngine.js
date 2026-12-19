'use strict';

const Shared = require('../shared/constants');
const { BOMBER_CFG, BOMBER_SPAWNS, buildBomberSpiral, clamp, sortRankedContenders } = Shared;
const { computeBotInput } = require('./bombermanBot');
const { tileCenter, toCell, inBounds, tryKickBomb, placeBomb, stepBombsAndFlames, stepSuddenDeath } = require('./bombermanBombs');

const C = BOMBER_CFG;

class BombermanEngine {
  constructor(opts = {}) {
    this.duration = clamp(Number(opts.duration) || C.DURATION, 35, 180);
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'IDLE';
    this.grid = [];
    this.players = [];
    this.bombs = [];
    this.flames = [];
    this.powerups = [];
    this.events = [];
    this.inputs = new Map();
    this.spiral = buildBomberSpiral(C.COLS, C.ROWS);
    this.sdIdx = 0;
    this.sdTimer = 0;
    this.sdActive = false;
    this.deathSeq = 0;
    this.nextId = 1;
    this.banner = 'Взрывай ящики, собирай бонусы, выживи последним!';
  }

  initMatch(participants) {
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'ACTIVE';
    this.bombs = []; this.flames = []; this.powerups = []; this.events = [];
    this.inputs.clear();
    this.sdIdx = 0; this.sdTimer = 0; this.sdActive = false; this.deathSeq = 0;

    this.grid = Array.from({ length: C.ROWS }, (_, r) =>
      Array.from({ length: C.COLS }, (_, c) => (r % 2 === 1 && c % 2 === 1 ? 1 : (Math.random() < C.CRATE_CHANCE ? 2 : 0)))
    );
    const mark = (c, r) => { if (inBounds(c, r) && this.grid[r][c] !== 1) this.grid[r][c] = 0; };
    this.players = participants.map((p, idx) => {
      const sp = BOMBER_SPAWNS[idx % BOMBER_SPAWNS.length];
      mark(sp[0], sp[1]); mark(sp[0] + 1, sp[1]); mark(sp[0] - 1, sp[1]); mark(sp[0], sp[1] + 1); mark(sp[0], sp[1] - 1);
      const pos = tileCenter(sp[0], sp[1]);
      return {
        id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot),
        x: pos.x, y: pos.y, dirX: 0, dirY: 1, alive: true, disconnected: false,
        maxBombs: C.BASE_BOMBS, activeBombs: 0, range: C.BASE_RANGE,
        speedLvl: 0, canKick: false, shield: false, invulnT: 0,
        kills: 0, crates: 0, pickups: 0, score: 0, deathOrder: 0,
        botCd: 0, botInp: { mx: 0, my: 0, bomb: false }
      };
    });
    mark(7, 5); mark(6, 5); mark(8, 5);
    this.banner = 'Взрывай ящики, бери +Б / +О / +С / Пинок / Щит!';
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'ACTIVE') return;
    const prev = this.inputs.get(id) || { mx: 0, my: 0, bomb: false };
    const mx = Number.isFinite(msg.mx) ? clamp(msg.mx, -1, 1) : 0;
    const my = Number.isFinite(msg.my) ? clamp(msg.my, -1, 1) : 0;
    this.inputs.set(id, { mx, my, bomb: Boolean(msg.bomb || prev.bomb) });
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) { p.disconnected = true; if (p.alive) this._eliminatePlayer(p, null, 'exit'); }
  }

  _eliminatePlayer(p, killer, reason) {
    if (!p.alive) return;
    p.alive = false;
    p.deathOrder = ++this.deathSeq;
    this.events.push({ type: 'ko', x: p.x, y: p.y, playerId: p.id });
    if (killer && killer.id !== p.id) {
      killer.kills++; killer.score += 100;
      this.banner = `${killer.name} подорвал ${p.name}!`;
    } else if (reason === 'sd') this.banner = `${p.name} стёрт ластиком!`;
    else this.banner = `${p.name} подорвался на бомбе!`;
  }

  _hitTileSolid(c, r, p) {
    if (!inBounds(c, r) || this.grid[r][c] !== 0) return true;
    const b = this.bombs.find(x => x.c === c && x.r === r && !x.sliding);
    return b ? !(p && b.passThrough.has(p.id)) : false;
  }

  _tryKickBomb(p, dx, dy) { return tryKickBomb(this, p, dx, dy); }
  _placeBomb(p) { return placeBomb(this, p); }

  _movePlayer(p, mx, my, dt) {
    if (Math.hypot(mx, my) < 0.05) return;
    let vx = 0, vy = 0;
    const spd = C.BASE_SPEED + p.speedLvl * C.SPEED_STEP;
    if (Math.abs(mx) >= Math.abs(my)) { vx = Math.sign(mx) * spd; p.dirX = Math.sign(mx); p.dirY = 0; }
    else { vy = Math.sign(my) * spd; p.dirX = 0; p.dirY = Math.sign(my); }

    const rad = 16, stepX = vx * dt, stepY = vy * dt;
    const pc = toCell(p.x, p.y), cen = tileCenter(pc.c, pc.r);
    if (stepX !== 0) {
      const nxtC = toCell(p.x + stepX + Math.sign(stepX) * rad, p.y).c;
      if (!this._hitTileSolid(nxtC, pc.r, p)) {
        p.x += stepX;
        p.y += clamp(cen.y - p.y, -spd * dt * 0.9, spd * dt * 0.9);
      } else {
        tryKickBomb(this, p, stepX, 0);
        const target = Math.sign(stepX) > 0 ? C.OX + (pc.c + 1) * C.TILE - rad - 1 : C.OX + pc.c * C.TILE + rad + 1;
        p.x = Math.sign(stepX) > 0 ? Math.min(p.x + stepX, target) : Math.max(p.x + stepX, target);
      }
    } else if (stepY !== 0) {
      const nxtR = toCell(p.x, p.y + stepY + Math.sign(stepY) * rad).r;
      if (!this._hitTileSolid(pc.c, nxtR, p)) {
        p.y += stepY;
        p.x += clamp(cen.x - p.x, -spd * dt * 0.9, spd * dt * 0.9);
      } else {
        tryKickBomb(this, p, 0, stepY);
        const target = Math.sign(stepY) > 0 ? C.OY + (pc.r + 1) * C.TILE - rad - 1 : C.OY + pc.r * C.TILE + rad + 1;
        p.y = Math.sign(stepY) > 0 ? Math.min(p.y + stepY, target) : Math.max(p.y + stepY, target);
      }
    }
    p.x = clamp(p.x, C.OX + rad, C.OX + C.COLS * C.TILE - rad);
    p.y = clamp(p.y, C.OY + rad, C.OY + C.ROWS * C.TILE - rad);

    const cur = toCell(p.x, p.y);
    const puIdx = this.powerups.findIndex(u => u.c === cur.c && u.r === cur.r);
    if (puIdx >= 0) {
      const u = this.powerups.splice(puIdx, 1)[0];
      p.pickups++; p.score += 15;
      if (u.kind === 'bomb') p.maxBombs = Math.min(C.MAX_BOMBS, p.maxBombs + 1);
      else if (u.kind === 'fire') p.range = Math.min(C.MAX_RANGE, p.range + 1);
      else if (u.kind === 'speed') p.speedLvl = Math.min(C.MAX_SPEED_LVL, p.speedLvl + 1);
      else if (u.kind === 'kick') p.canKick = true;
      else if (u.kind === 'shield') p.shield = true;
      this.events.push({ type: 'pickup', x: p.x, y: p.y, playerId: p.id });
    }
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.events = [];

    for (const p of this.players) {
      if (!p.alive) continue;
      if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
      let inp;
      if (p.isBot) {
        p.botCd -= dt;
        if (p.botCd <= 0) { p.botCd = 0.08 + Math.random() * 0.08; p.botInp = computeBotInput(this, p); }
        inp = p.botInp;
      } else inp = this.inputs.get(p.id) || { mx: 0, my: 0, bomb: false };
      this._movePlayer(p, inp.mx, inp.my, dt);
      if (inp.bomb) { placeBomb(this, p); inp.bomb = false; }
    }

    stepBombsAndFlames(this, dt);
    for (const p of this.players) {
      if (!p.alive || p.invulnT > 0) continue;
      const pc = toCell(p.x, p.y);
      const hitF = this.flames.find(f => f.c === pc.c && f.r === pc.r);
      if (!hitF) continue;
      if (p.shield) { p.shield = false; p.invulnT = C.INVULN_SEC; this.events.push({ type: 'hit_block', x: p.x, y: p.y, playerId: p.id }); }
      else this._eliminatePlayer(p, this.players.find(x => x.id === hitF.ownerId), 'bomb');
    }

    stepSuddenDeath(this, dt);
    if (this.players.filter(p => p.alive).length <= 1 || this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => (p.alive ? 100000 : p.deathOrder * 1000) + p.score + p.kills * 100 + p.crates * 10 + p.pickups * 15, null);
  }

  getSnapshot() {
    return {
      mode: 'bomberman', phase: this.phase, timeLeft: Number(this.timeLeft.toFixed(1)),
      sdActive: this.sdActive, banner: this.banner,
      grid: this.grid.map(row => row.join('')).join('|'),
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, isBot: p.isBot, alive: p.alive,
        x: Math.round(p.x), y: Math.round(p.y), dirX: p.dirX, dirY: p.dirY,
        maxBombs: p.maxBombs, range: p.range, speedLvl: p.speedLvl,
        canKick: p.canKick, shield: p.shield, invuln: p.invulnT > 0,
        kills: p.kills, crates: p.crates, score: p.score
      })),
      bombs: this.bombs.map(b => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), c: b.c, r: b.r, fuse: Number(b.fuse.toFixed(2)), maxFuse: b.maxFuse })),
      flames: this.flames.map(f => ({ c: f.c, r: f.r, t: Number((f.ttl / f.maxTtl).toFixed(2)), dir: f.dir })),
      powerups: this.powerups.map(u => ({ c: u.c, r: u.r, kind: u.kind })),
      events: this.events
    };
  }
}

module.exports = { BombermanEngine };
