'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Shared = require('../shared/constants');
const { BladeBallEngine } = require('../server/bladeBallEngine');

function runBladeBallTests() {
  console.log('2u. Checking Blade Ball (homing lock, parry acceleration, elimination, chaos events & UI)...');
  const eng = new BladeBallEngine({ duration: 60 });
  eng.initMatch([
    { id: 'p1', name: 'A', color: '#dc2626', isBot: false },
    { id: 'p2', name: 'B', color: '#2563eb', isBot: false },
    { id: 'p3', name: 'C', color: '#16a34a', isBot: false }
  ]);
  const b = eng.balls[0];
  const tgt = eng.players.find(p => p.id === b.targetId);
  const spd0 = b.speed;
  b.x = tgt.x + 50; b.y = tgt.y; b.graceT = 0;
  eng.setInput(tgt.id, { parry: true });
  eng.step(0.03);
  assert(tgt.parries === 1, 'Successful parry must increment parry count');
  assert(b.speed > spd0, 'Parry must accelerate the ball');
  assert.notStrictEqual(b.targetId, tgt.id, 'Parry must redirect ball to another player');

  // Miss eliminates victim cleanly
  const victim = eng.players.find(p => p.id === b.targetId);
  eng.hitstopT = 0; b.graceT = 0; b.x = victim.x + 8; b.y = victim.y; victim.parryWindow = 0;
  eng.step(0.03);
  assert.strictEqual(victim.alive, false, 'Unparried hit must eliminate victim');

  // Chaos event multiball works
  eng._triggerRandomEvent();
  assert(eng.activeEvent !== null);

  // Full bot match completes without NaN
  const botEng = new BladeBallEngine({ duration: 40 });
  botEng.initMatch([
    { id: 'b1', name: 'Bot1', color: '#dc2626', isBot: true },
    { id: 'b2', name: 'Bot2', color: '#2563eb', isBot: true },
    { id: 'b3', name: 'Bot3', color: '#16a34a', isBot: true }
  ]);
  for (let i = 0; i < 800 && botEng.phase !== 'FINISHED'; i++) botEng.step(0.05);
  const ranked = botEng.getRankedStandings();
  assert.strictEqual(ranked.length, 3);
  assert(botEng.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));

  // Headless VM UI + render check
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createPattern' ? () => null : noop) });
  const els = { bbAlivePill: {}, bbSpeedPill: {}, bbParryBtn: {}, hudMyStats: {}, hudPhaseBadge: { classList: { remove: noop } } };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, ctx: ctxStub, keys: new Set(), mouse: {}, touchState: { moveVec: {} },
        state: { myId: 'b1', gameMode: 'blade_ball', roomStatus: 'PLAYING', sketchFrame: 0 },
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
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBladeBall.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/bladeBallUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp._drv.mountHud({ innerHTML: '' });
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawBladeBallScene(snap);
  assert(sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: ranked[0], loser: ranked[2],
    standings: ranked.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 2 }))
  }).includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runBladeBallTests };
