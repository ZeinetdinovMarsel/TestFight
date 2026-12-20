'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Shared = require('../shared/constants');
const { PAPER_CFG, encodeRle, decodeRle } = Shared;
const { PaperIoEngine } = require('../server/paperIoEngine');

function runPaperIoTests() {
  console.log('2w. Checking Paper.io (RLE codec, loop flood-fill capture, tail cut, respawn & UI)...');
  const arr = [0, 0, 0, 1, 1, 2, 0, 0, 0, 0];
  assert.deepStrictEqual(decodeRle(encodeRle(arr), arr.length), arr, 'RLE round-trip must match');

  const eng = new PaperIoEngine({ duration: 60 });
  eng.initMatch([
    { id: 'p1', name: 'P1', color: '#dc2626', isBot: false },
    { id: 'p2', name: 'P2', color: '#2563eb', isBot: false },
    { id: 'p3', name: 'P3', color: '#16a34a', isBot: false }
  ]);
  const p1 = eng.players[0], p2 = eng.players[1];
  const area0 = p1.area;
  assert.strictEqual(area0, 9, 'Initial patch must be 3x3=9 cells');

  // Build rectangular closed loop around (8..10, 6..8) and capture interior
  for (let c = 8; c <= 11; c++) eng.trail[6 * PAPER_CFG.COLS + c] = p1.slot;
  for (let r = 6; r <= 9; r++) eng.trail[r * PAPER_CFG.COLS + 11] = p1.slot;
  for (let c = 8; c <= 11; c++) eng.trail[9 * PAPER_CFG.COLS + c] = p1.slot;
  eng.trail[8 * PAPER_CFG.COLS + 8] = p1.slot;
  eng.trail[7 * PAPER_CFG.COLS + 8] = p1.slot;
  eng._captureLoop(p1);
  eng._recalcAreas();
  assert(p1.area > area0 + 6, `Enclosure flood-fill must capture interior cells (got ${p1.area})`);

  // Cut enemy tail
  p2.shieldT = 0;
  eng.trail[10 * PAPER_CFG.COLS + 10] = p2.slot;
  eng._killPlayer(p2, p1);
  assert.strictEqual(p2.alive, false, 'Cutting tail must eliminate victim');
  assert.strictEqual(p1.kills, 1, 'Cutter must receive kill credit');

  // Bot simulation runs cleanly to completion
  const botEng = new PaperIoEngine({ duration: 40 });
  botEng.initMatch([
    { id: 'b1', name: 'Bot1', color: '#dc2626', isBot: true },
    { id: 'b2', name: 'Bot2', color: '#2563eb', isBot: true },
    { id: 'b3', name: 'Bot3', color: '#16a34a', isBot: true }
  ]);
  for (let i = 0; i < 900 && botEng.phase !== 'FINISHED'; i++) botEng.step(0.05);
  const ranked = botEng.getRankedStandings();
  assert.strictEqual(ranked.length, 3);

  // Headless VM UI + draw check
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createPattern' ? () => null : noop) });
  const els = { piPctPill: {}, piKillsPill: {}, hudMyStats: {}, hudPhaseBadge: { classList: { remove: noop } } };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, ctx: ctxStub, keys: new Set(), touchState: { moveVec: {} },
        state: { myId: 'b1', gameMode: 'paper_io', roomStatus: 'PLAYING', sketchFrame: 0 },
        send: noop, escapeHtml: s => String(s || ''),
        registerMode: (_id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>', Shared
      }
    },
    performance: { now: () => 500 }, Math, Number, Array, Object, String, Boolean, Map
  };
  sbx.window.window = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawPaperIo.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/paperIoUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp._drv.mountHud({ innerHTML: '' });
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawPaperIoScene(snap);
  assert(sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: ranked[0], loser: ranked[2],
    standings: ranked.map((p, i) => ({ ...p, rank: i + 1, pct: 12.3, isLoser: i === 2 }))
  }).includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runPaperIoTests };
