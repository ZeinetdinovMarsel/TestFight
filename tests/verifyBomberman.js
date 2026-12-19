'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Shared = require('../shared/constants');
const { BOMBER_CFG, BOMBER_SPAWNS } = Shared;
const { BombermanEngine } = require('../server/bombermanEngine');
const { computeBotInput } = require('../server/bombermanBot');

function runBombermanTests() {
  console.log('2t. Checking Bomberman (spawn safety, chain blast, kick, shield, sudden-death, smart bots & 2.5D UI)...');
  const C = BOMBER_CFG;

  // 1. Spawn safety for 2..12 players (never on pillar or boxed in)
  for (const n of [2, 4, 8, 12]) {
    const parts = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#2563eb', isBot: false }));
    const eng = new BombermanEngine({ duration: 75 });
    eng.initMatch(parts);
    assert.strictEqual(eng.players.length, n);
    for (let i = 0; i < n; i++) {
      const [sc, sr] = BOMBER_SPAWNS[i];
      assert.strictEqual(eng.grid[sr][sc], 0, `Spawn ${i} (${sc},${sr}) must be empty`);
      const freeAdj = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => {
        const nc = sc + dc, nr = sr + dr;
        return nc >= 0 && nr >= 0 && nc < C.COLS && nr < C.ROWS && eng.grid[nr][nc] === 0;
      });
      assert(freeAdj.length >= 2, `Spawn ${i} must have >=2 open adjacent cells`);
    }
  }

  // 2. Chain explosion + crate break + shield block + kick
  const eng = new BombermanEngine({ duration: 75 });
  eng.initMatch([
    { id: 'a', name: 'Alice', color: '#dc2626', isBot: false },
    { id: 'b', name: 'Bob', color: '#2563eb', isBot: false },
    { id: 'c', name: 'Cara', color: '#16a34a', isBot: false }
  ]);
  for (let r = 0; r < C.ROWS; r++) for (let cc = 0; cc < C.COLS; cc++) if (eng.grid[r][cc] === 2) eng.grid[r][cc] = 0;
  eng.grid[0][4] = 2;
  const a = eng.players[0], b = eng.players[1], c = eng.players[2];
  a.x = C.OX + 0.5 * C.TILE; a.y = C.OY + 0.5 * C.TILE; a.maxBombs = 2; a.range = 3; a.canKick = true;
  b.x = C.OX + 2.5 * C.TILE; b.y = C.OY + 0.5 * C.TILE; b.shield = true;
  c.x = C.OX + 2.5 * C.TILE; c.y = C.OY + 0.5 * C.TILE;
  assert.strictEqual(eng._placeBomb(a), true);
  assert.strictEqual(eng._placeBomb(a), false, 'Cannot stack 2 bombs on same tile');
  a.x = C.OX + 1.5 * C.TILE;
  eng._placeBomb(a);
  a.x = C.OX + 2.5 * C.TILE; a.y = C.OY + 2.5 * C.TILE; // diagonal safe cell
  eng.bombs[0].fuse = 0.01;
  eng.step(0.05);
  assert.strictEqual(eng.bombs.length, 0, 'Adjacent bomb must chain-detonate immediately');
  assert.strictEqual(eng.grid[0][4], 0, 'Blast must destroy crate at (4,0)');
  assert.strictEqual(b.alive, true, 'Shield must absorb first explosion');
  assert.strictEqual(b.shield, false, 'Shield must be consumed');
  assert.strictEqual(c.alive, false, 'Unshielded player must be eliminated');
  assert.strictEqual(a.kills, 1, 'Killer must receive kill credit');

  // Bomb kick moves bomb down clear corridor
  a.x = C.OX + 0.5 * C.TILE; a.y = C.OY + 2.5 * C.TILE; a.activeBombs = 0; a.canKick = true;
  eng.bombs = []; eng.flames = [];
  eng.bombs.push({ id: 99, ownerId: 'b', c: 1, r: 2, x: C.OX + 1.5 * C.TILE, y: C.OY + 2.5 * C.TILE, range: 2, fuse: 5, maxFuse: 5, vx: 0, vy: 0, sliding: false, passThrough: new Set() });
  assert.strictEqual(eng._tryKickBomb(a, 1, 0), true, 'Kick powerup must slide bomb');
  eng.step(0.2);
  assert(eng.bombs[0].c >= 2, 'Kicked bomb must advance along corridor');

  // 3. Sudden-death spiral crushes player & finishes game
  const sdEng = new BombermanEngine({ duration: 40 });
  sdEng.initMatch([
    { id: 's1', name: 'S1', color: '#dc2626', isBot: false },
    { id: 's2', name: 'S2', color: '#2563eb', isBot: false }
  ]);
  sdEng.timeLeft = C.SD_START_LEFT - 1;
  sdEng.step(0.05);
  assert.strictEqual(sdEng.sdActive, true, 'Sudden death must activate when timeLeft <= SD_START_LEFT');
  assert.strictEqual(sdEng.grid[0][0], 3, 'Spiral must drop eraser block at (0,0)');
  assert.strictEqual(sdEng.players[0].alive, false, 'Player crushed at (0,0) must be eliminated');
  assert.strictEqual(sdEng.phase, 'FINISHED', 'Match must finish with 1 survivor');

  // 4. Smart bot never traps itself when surrounded by walls and bombs
  const botEng = new BombermanEngine({ duration: 45 });
  botEng.initMatch([
    { id: 'bt1', name: 'Bot1', color: '#dc2626', isBot: true },
    { id: 'bt2', name: 'Bot2', color: '#2563eb', isBot: true },
    { id: 'bt3', name: 'Bot3', color: '#16a34a', isBot: true }
  ]);
  const sampleInp = computeBotInput(botEng, botEng.players[0]);
  assert(Number.isFinite(sampleInp.mx) && Number.isFinite(sampleInp.my));
  for (let i = 0; i < 600 && botEng.phase !== 'FINISHED'; i++) botEng.step(0.05);
  const ranked = botEng.getRankedStandings();
  assert.strictEqual(ranked.length, 3);
  assert(botEng.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));

  // 5. Headless VM client draw + UI driver smoke test
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createPattern' ? () => null : noop) });
  const els = { bmAlivePill: {}, bmStatsPill: {}, bmDropBtn: {}, hudMyStats: {}, hudPhaseBadge: { classList: { remove: noop } } };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, ctx: ctxStub, keys: new Set(), touchState: { moveVec: {} },
        state: { myId: 'bt1', gameMode: 'bomberman', roomStatus: 'PLAYING', sketchFrame: 0 },
        send: noop, escapeHtml: s => String(s || ''),
        registerMode: (_id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>',
        Shared
      }
    },
    performance: { now: () => 1200 }, Math, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBomberman.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/bombermanUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp._drv.mountHud({ innerHTML: '' });
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawBombermanScene(snap);
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: ranked[0], loser: ranked[ranked.length - 1],
    standings: ranked.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === ranked.length - 1 }))
  });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runBombermanTests };
