'use strict';

const Shared = require('../shared/constants');
const { BOMBER_CFG } = Shared;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (c, r) => r * BOMBER_CFG.COLS + c;
const inBounds = (c, r) => c >= 0 && r >= 0 && c < BOMBER_CFG.COLS && r < BOMBER_CFG.ROWS;

function buildDangerMap(eng, extraBomb = null) {
  const danger = new Set();
  const bombs = extraBomb ? [...eng.bombs, extraBomb] : eng.bombs;
  const flameTiles = new Set(eng.flames.map(f => key(f.c, f.r)));
  const bombAt = new Map();
  bombs.forEach(b => bombAt.set(key(b.c, b.r), b));

  const visited = new Set();
  const queue = [];
  const enqueue = b => {
    const k = key(b.c, b.r);
    if (visited.has(k)) return;
    visited.add(k);
    queue.push(b);
  };
  bombs.forEach(enqueue);
  flameTiles.forEach(fk => danger.add(fk));

  while (queue.length) {
    const b = queue.shift();
    danger.add(key(b.c, b.r));
    for (const [dc, dr] of DIRS) {
      for (let i = 1; i <= b.range; i++) {
        const nc = b.c + dc * i, nr = b.r + dr * i;
        if (!inBounds(nc, nr)) break;
        const t = eng.grid[nr][nc];
        if (t === 1 || t === 3) break;
        danger.add(key(nc, nr));
        if (t === 2) break;
        const hitB = bombAt.get(key(nc, nr));
        if (hitB) enqueue(hitB);
      }
    }
  }
  return danger;
}

function isWalkable(eng, c, r, bombSet, startK) {
  if (!inBounds(c, r)) return false;
  if (eng.grid[r][c] !== 0) return false;
  const k = key(c, r);
  if (bombSet.has(k) && k !== startK) return false;
  return true;
}

function bfsFind(eng, sc, sr, bombSet, goalFn, avoidSet = null, maxDist = 20) {
  const startK = key(sc, sr);
  const seen = new Map([[startK, null]]);
  const q = [[sc, sr, 0]];
  while (q.length) {
    const [c, r, d] = q.shift();
    if (d > maxDist) continue;
    if (goalFn(c, r, d)) {
      let curK = key(c, r), first = null;
      while (curK !== startK && curK !== null) {
        first = curK;
        curK = seen.get(curK);
      }
      if (first === null) return { dc: 0, dr: 0, dist: d, reached: true };
      const fc = first % BOMBER_CFG.COLS, fr = Math.floor(first / BOMBER_CFG.COLS);
      return { dc: Math.sign(fc - sc), dr: Math.sign(fr - sr), dist: d, reached: true };
    }
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr, nk = key(nc, nr);
      if (seen.has(nk) || !isWalkable(eng, nc, nr, bombSet, startK)) continue;
      if (avoidSet && avoidSet.has(nk)) continue;
      seen.set(nk, key(c, r));
      q.push([nc, nr, d + 1]);
    }
  }
  return null;
}

function computeBotInput(eng, p) {
  const c = Math.floor((p.x - BOMBER_CFG.OX) / BOMBER_CFG.TILE);
  const r = Math.floor((p.y - BOMBER_CFG.OY) / BOMBER_CFG.TILE);
  const danger = buildDangerMap(eng);
  const bombSet = new Set(eng.bombs.map(b => key(b.c, b.r)));
  const startK = key(c, r);

  // 1. Escape immediately if in active danger
  if (danger.has(startK)) {
    const esc = bfsFind(eng, c, r, bombSet, (tc, tr) => !danger.has(key(tc, tr)), null, 12);
    if (esc) return { mx: esc.dc, my: esc.dr, bomb: false };
    return { mx: 0, my: 0, bomb: false };
  }

  // 2. Decide if planting a bomb here hits crate or enemy AND leaves an escape route
  const canPlant = p.activeBombs < p.maxBombs && !bombSet.has(startK);
  if (canPlant) {
    let valuable = false;
    for (const [dc, dr] of DIRS) {
      for (let i = 1; i <= p.range; i++) {
        const nc = c + dc * i, nr = r + dr * i;
        if (!inBounds(nc, nr)) break;
        const t = eng.grid[nr][nc];
        if (t === 1 || t === 3) break;
        if (t === 2) { valuable = true; break; }
        if (eng.players.some(o => o.alive && o.id !== p.id && Math.floor((o.x - BOMBER_CFG.OX) / BOMBER_CFG.TILE) === nc && Math.floor((o.y - BOMBER_CFG.OY) / BOMBER_CFG.TILE) === nr)) {
          valuable = true; break;
        }
      }
      if (valuable) break;
    }
    if (valuable) {
      const hypBomb = { c, r, range: p.range };
      const hypDanger = buildDangerMap(eng, hypBomb);
      const hypBombs = new Set(bombSet);
      hypBombs.add(startK);
      const esc = bfsFind(eng, c, r, hypBombs, (tc, tr) => !hypDanger.has(key(tc, tr)), null, 7);
      if (esc && esc.dist >= 1) return { mx: esc.dc, my: esc.dr, bomb: true };
    }
  }

  // 3. Chase safe power-up nearby
  const puSet = new Set(eng.powerups.map(u => key(u.c, u.r)));
  if (puSet.size > 0) {
    const toPu = bfsFind(eng, c, r, bombSet, (tc, tr) => puSet.has(key(tc, tr)), danger, 8);
    if (toPu) return { mx: toPu.dc, my: toPu.dr, bomb: false };
  }

  // 4. Move toward tile next to crate or nearest enemy while avoiding danger
  const nextCrate = (tc, tr) => DIRS.some(([dc, dr]) => inBounds(tc + dc, tr + dr) && eng.grid[tr + dr][tc + dc] === 2);
  const toCrate = bfsFind(eng, c, r, bombSet, nextCrate, danger, 14);
  if (toCrate) return { mx: toCrate.dc, my: toCrate.dr, bomb: false };

  const enemyTiles = new Set(eng.players.filter(o => o.alive && o.id !== p.id).map(o => key(
    Math.floor((o.x - BOMBER_CFG.OX) / BOMBER_CFG.TILE),
    Math.floor((o.y - BOMBER_CFG.OY) / BOMBER_CFG.TILE)
  )));
  const toEnemy = bfsFind(eng, c, r, bombSet, (tc, tr) => enemyTiles.has(key(tc, tr)) || DIRS.some(([dc, dr]) => inBounds(tc + dc, tr + dr) && enemyTiles.has(key(tc + dc, tr + dr))), danger, 18);
  if (toEnemy) return { mx: toEnemy.dc, my: toEnemy.dr, bomb: false };

  return { mx: 0, my: 0, bomb: false };
}

module.exports = { computeBotInput, buildDangerMap };
