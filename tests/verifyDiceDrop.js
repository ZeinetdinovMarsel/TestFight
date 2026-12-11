'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { DiceDropEngine } = require('../server/diceDropEngine');

function runDiceDropTests() {
  console.log('2m. Checking Dice Drop Arena (crushing 3D die, faces 1-6 chaos events, monsters, bots & 2.5D UI)...');
  assert.strictEqual(Object.keys(Shared.DICE_EVENTS).length, 6, 'Must define all 6 die face events');

  const eng = new DiceDropEngine({ durationSec: 40 });
  eng.initMatch([
    { id: 'p1', name: 'P1', color: '#111', isBot: false },
    { id: 'p2', name: 'P2', color: '#222', isBot: false }
  ]);
  assert.strictEqual(eng.phase, 'LIVE');
  assert.strictEqual(eng.getSnapshot().die.face, null, 'Airborne cube must NOT reveal rolled number before landing');

  // Verify crushing die damages stationary player directly under target zone
  eng.players[0].gx = eng.die.gx + 1;
  eng.players[0].gy = eng.die.gy + 1;
  eng.players[0].invulnT = 0;
  const beforeStars = eng.players[0].stars;
  for (let face = 1; face <= 6; face++) {
    eng.die.face = face;
    if (face === 1) { eng.players[0].invulnT = 0; eng.players[0].gx = eng.die.gx + 1; eng.players[0].gy = eng.die.gy + 1; }
    eng.triggerDieSlam();
    if (face === 1) assert(eng.players[0].stars < beforeStars, 'Direct cube crush must deduct stars and flatten player');
    if (face === 2) assert(eng.holes.length > 0, 'Face 2 must spawn floor pit holes');
    if (face === 3) assert(eng.monsters.length > 0, 'Face 3 must spawn chasing ink monsters');
    if (face === 4) assert(eng.inkTiles.length > 0, 'Face 4 must spawn slippery ink tiles');
    if (face === 5) assert(eng.hazards.some(h => h.kind === 'mini_die'), 'Face 5 must spawn mini_die hail');
    if (face === 6) assert(eng.players[0].boostT > 0, 'Face 6 must grant speed boost');
  }

  // Verify full bot arena finishes cleanly
  const botEng = new DiceDropEngine({ durationSec: 25 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true }
  ]);
  for (let s = 0; s < 1000 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full Dice Drop arena must reach FINISHED cleanly');

  // 2.5D Canvas + UI smoke render
  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, rect: noop, roundRect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, fillText: noop, strokeText: noop, translate: noop, rotate: noop,
    scale: noop, setLineDash: noop, font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1
  };
  const els = {
    modeHudBar: { innerHTML: '', classList: { toggle: noop } },
    hudMyStats: { textContent: '' }, hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    ddDangerPill: { textContent: '' }, ddDashBtn: { disabled: false, textContent: '' }
  };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, keys: new Set(), ctx: mockCtx, state: { myId: 'b1', gameMode: 'dice_drop', roomStatus: 'PLAYING', modeState: {} }, Shared } },
    performance: { now: () => 1800 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawDiceDrop.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/diceDropUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp.getModeDriver('dice_drop').mountHud(els.modeHudBar);
  sbx.window.PencilApp.getModeDriver('dice_drop').updateHud(snap);
  sbx.window.PencilApp.drawDiceDropScene(snap, 1.8);
  const html = sbx.window.PencilApp.renderDiceDropGameOverHtml({ champion: snap.players[0], loser: snap.players[2], standings: snap.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 2 })), orderSuggestion: 'Пицца' });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runDiceDropTests };
