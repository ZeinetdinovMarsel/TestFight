'use strict';

const Shared = require('../shared/constants');
const { BOMBER_CFG, BOMBER_POWERUPS } = Shared;

const C = BOMBER_CFG;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const inBounds = (c, r) => c >= 0 && r >= 0 && c < C.COLS && r < C.ROWS;
const tileCenter = (c, r) => ({ x: C.OX + (c + 0.5) * C.TILE, y: C.OY + (r + 0.5) * C.TILE });
const toCell = (x, y) => ({ c: Math.floor((x - C.OX) / C.TILE), r: Math.floor((y - C.OY) / C.TILE) });

function pickPowerupKind() {
  const entries = Object.values(BOMBER_POWERUPS);
  const sum = entries.reduce((s, e) => s + e.weight, 0);
  let roll = Math.random() * sum;
  for (const e of entries) { roll -= e.weight; if (roll <= 0) return e.id; }
  return 'bomb';
}

function tryKickBomb(eng, p, dx, dy) {
  if (!p.canKick) return false;
  const pc = toCell(p.x, p.y);
  const sdx = Math.sign(dx), sdy = Math.sign(dy);
  const b = eng.bombs.find(x => x.c === pc.c + sdx && x.r === pc.r + sdy && !x.sliding);
  if (!b || b.passThrough.has(p.id)) return false;
  const nc = b.c + sdx, nr = b.r + sdy;
  if (!inBounds(nc, nr) || eng.grid[nr][nc] !== 0 || eng.bombs.some(x => x.id !== b.id && x.c === nc && x.r === nr)) return false;
  b.vx = sdx * C.KICK_SPEED; b.vy = sdy * C.KICK_SPEED;
  b.sliding = true; b.passThrough.clear();
  eng.events.push({ type: 'dash', x: b.x, y: b.y, playerId: p.id });
  return true;
}

function placeBomb(eng, p) {
  if (!p.alive || p.activeBombs >= p.maxBombs) return false;
  const { c, r } = toCell(p.x, p.y);
  if (!inBounds(c, r) || eng.grid[r][c] !== 0 || eng.bombs.some(b => b.c === c && b.r === r)) return false;
  const pos = tileCenter(c, r);
  const pass = new Set();
  for (const o of eng.players) {
    if (o.alive && Math.hypot(o.x - pos.x, o.y - pos.y) < C.TILE * 0.72) pass.add(o.id);
  }
  eng.bombs.push({
    id: eng.nextId++, ownerId: p.id, c, r, x: pos.x, y: pos.y,
    range: p.range, fuse: C.FUSE_SEC, maxFuse: C.FUSE_SEC,
    vx: 0, vy: 0, sliding: false, passThrough: pass
  });
  p.activeBombs++;
  eng.events.push({ type: 'bet_lock', x: pos.x, y: pos.y, playerId: p.id });
  return true;
}

function detonateBomb(eng, bomb, isChain = false) {
  const idx = eng.bombs.indexOf(bomb);
  if (idx < 0) return;
  eng.bombs.splice(idx, 1);
  const owner = eng.players.find(p => p.id === bomb.ownerId);
  if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

  const addFlame = (c, r, dir) => {
    const ex = eng.flames.find(f => f.c === c && f.r === r);
    if (ex) { ex.ttl = Math.max(ex.ttl, C.FLAME_SEC); ex.ownerId = bomb.ownerId; return; }
    eng.flames.push({ c, r, ttl: C.FLAME_SEC, maxTtl: C.FLAME_SEC, ownerId: bomb.ownerId, dir });
  };
  addFlame(bomb.c, bomb.r, 'center');
  const chainQueue = [];
  for (const [dc, dr] of DIRS) {
    const dir = dc !== 0 ? 'h' : 'v';
    for (let i = 1; i <= bomb.range; i++) {
      const nc = bomb.c + dc * i, nr = bomb.r + dr * i;
      if (!inBounds(nc, nr)) break;
      const cell = eng.grid[nr][nc];
      if (cell === 1 || cell === 3) break;
      if (cell === 2) {
        eng.grid[nr][nc] = 0;
        addFlame(nc, nr, dir);
        if (owner) { owner.crates++; owner.score += 10; }
        if (Math.random() < C.POWERUP_CHANCE) eng.powerups.push({ id: eng.nextId++, c: nc, r: nr, kind: pickPowerupKind() });
        break;
      }
      eng.powerups = eng.powerups.filter(u => !(u.c === nc && u.r === nr));
      addFlame(nc, nr, dir);
      const hitBomb = eng.bombs.find(b => b.c === nc && b.r === nr);
      if (hitBomb) chainQueue.push(hitBomb);
    }
  }
  eng.events.push({ type: isChain ? 'explosion_wave' : 'boom', x: bomb.x, y: bomb.y });
  for (const cb of chainQueue) detonateBomb(eng, cb, true);
}

function stepBombsAndFlames(eng, dt) {
  for (const b of [...eng.bombs]) {
    if (b.sliding) {
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
      const nc = toCell(nx + Math.sign(b.vx) * 20, ny + Math.sign(b.vy) * 20);
      const hitWall = !inBounds(nc.c, nc.r) || eng.grid[nc.r][nc.c] !== 0;
      const hitBomb = eng.bombs.some(o => o.id !== b.id && o.c === nc.c && o.r === nc.r);
      const hitPlayer = eng.players.some(p => p.alive && Math.hypot(p.x - nx, p.y - ny) < 22);
      if (hitWall || hitBomb || hitPlayer) {
        b.sliding = false; b.vx = 0; b.vy = 0;
        const cen = tileCenter(b.c, b.r); b.x = cen.x; b.y = cen.y;
      } else {
        b.x = nx; b.y = ny;
        const cur = toCell(b.x, b.y);
        b.c = cur.c; b.r = cur.r;
      }
    }
    for (const pid of [...b.passThrough]) {
      const op = eng.players.find(p => p.id === pid);
      if (!op || !op.alive || Math.hypot(op.x - b.x, op.y - b.y) > C.TILE * 0.72) b.passThrough.delete(pid);
    }
    b.fuse -= dt;
    if (b.fuse <= 0) detonateBomb(eng, b, false);
  }
  for (const f of eng.flames) f.ttl -= dt;
  eng.flames = eng.flames.filter(f => f.ttl > 0);
}

function stepSuddenDeath(eng, dt) {
  if (eng.timeLeft > C.SD_START_LEFT || eng.sdIdx >= eng.spiral.length) return;
  if (!eng.sdActive) { eng.sdActive = true; eng.banner = 'ВНИМАНИЕ: ЛАСТИК СТИРАЕТ ПОЛЕ!'; }
  eng.sdTimer -= dt;
  if (eng.sdTimer > 0) return;
  eng.sdTimer = C.SD_INTERVAL;
  const [c, r] = eng.spiral[eng.sdIdx++];
  if (!inBounds(c, r)) return;
  eng.grid[r][c] = 3;
  eng.powerups = eng.powerups.filter(u => !(u.c === c && u.r === r));
  eng.bombs = eng.bombs.filter(b => {
    if (b.c === c && b.r === r) {
      const ow = eng.players.find(p => p.id === b.ownerId);
      if (ow) ow.activeBombs = Math.max(0, ow.activeBombs - 1);
      return false;
    }
    return true;
  });
  const pos = tileCenter(c, r);
  eng.events.push({ type: 'eraser_pop', x: pos.x, y: pos.y });
  for (const p of eng.players) {
    if (!p.alive) continue;
    const pc = toCell(p.x, p.y);
    if (pc.c === c && pc.r === r) eng._eliminatePlayer(p, null, 'sd');
  }
}

module.exports = { tileCenter, toCell, inBounds, tryKickBomb, placeBomb, detonateBomb, stepBombsAndFlames, stepSuddenDeath };
