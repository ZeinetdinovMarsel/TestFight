'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Shared = require('../shared/constants');
const { GlassBridgeEngine } = require('../server/glassBridgeEngine');

function runGlassBridgeTests() {
  console.log('2v. Checking Glass Bridge (secret safeSide, shatter, pebble, shove, finish & 2.5D UI)...');
  const eng = new GlassBridgeEngine({ duration: 60 });
  eng.initMatch([
    { id: 'g1', name: 'G1', color: '#dc2626', isBot: false },
    { id: 'g2', name: 'G2', color: '#2563eb', isBot: false },
    { id: 'g3', name: 'G3', color: '#16a34a', isBot: false }
  ]);
  const snap0 = eng.getSnapshot();
  assert.strictEqual(snap0.rows[0].safeSide, undefined, 'Snapshot must NEVER leak safeSide');

  // Pebble reveals via transient popup without leaking tile state in snapshot
  const p1 = eng.players[0], p2 = eng.players[1];
  const bad0 = 1 - eng.rows[0].safeSide;
  eng.setInput('g1', { pebble: bad0 });
  eng.step(0.05);
  assert.strictEqual(eng.rows[0].status[bad0], 'cracked', 'Engine tracks pebble check internally');
  assert.strictEqual(eng.getSnapshot().rows[0].status[bad0], 'unknown', 'Snapshot must NOT reveal cracked tiles');
  assert.strictEqual(p1.pebbles, 0, 'Pebble charge must be consumed');
  assert.strictEqual(p1.row, -1, 'Pebble must not move player');

  // Shove pushes p2 on row -1 onto next row
  eng.setInput('g1', { shove: true });
  eng.step(0.05);
  assert(p2.row === 0 || p2.falls === 1, 'Shove must force neighbor onto next row');

  // Stepping on safe panel must stay visually 'unknown' in snapshot; only 'broken' shows
  p1.jumpCd = 0;
  eng._jumpPlayer(p1, eng.rows[0].safeSide);
  assert.strictEqual(eng.getSnapshot().rows[0].status[eng.rows[0].safeSide], 'unknown', 'Snapshot must NOT reveal safe tiles');

  // Walk straight across remaining safe panels to finish
  p1.stunT = 0; p1.jumpCd = 0;
  for (let i = 1; i < 10; i++) {
    p1.jumpCd = 0;
    eng._jumpPlayer(p1, eng.rows[i].safeSide);
  }
  p1.jumpCd = 0;
  eng._jumpPlayer(p1, 0);
  assert.strictEqual(p1.finished, true, 'Reaching end of bridge must mark finished');

  // Bot simulation finishes cleanly
  const botEng = new GlassBridgeEngine({ duration: 45 });
  botEng.initMatch([
    { id: 'b1', name: 'Bot1', color: '#dc2626', isBot: true },
    { id: 'b2', name: 'Bot2', color: '#2563eb', isBot: true },
    { id: 'b3', name: 'Bot3', color: '#16a34a', isBot: true }
  ]);
  for (let i = 0; i < 1000 && botEng.phase !== 'FINISHED'; i++) botEng.step(0.05);
  const ranked = botEng.getRankedStandings();
  assert.strictEqual(ranked.length, 3);

  // Headless VM UI + draw check
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createPattern' ? () => null : noop) });
  const els = { gbTopBtn: {}, gbBotBtn: {}, gbPebTop: {}, gbPebBot: {}, gbShoveBtn: {}, hudMyStats: {}, hudPhaseBadge: { classList: { remove: noop } } };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, ctx: ctxStub,
        state: { myId: 'b1', gameMode: 'glass_bridge', roomStatus: 'PLAYING', sketchFrame: 0 },
        send: noop, escapeHtml: s => String(s || ''),
        registerMode: (_id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>', Shared
      }
    },
    performance: { now: () => 500 }, Math, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawGlassBridge.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/glassBridgeUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp._drv.mountHud({ innerHTML: '' });
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawGlassBridgeScene(snap);
  assert(sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: ranked[0], loser: ranked[2],
    standings: ranked.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 2 }))
  }).includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runGlassBridgeTests };
