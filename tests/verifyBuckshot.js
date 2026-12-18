'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { BuckshotEngine } = require('../server/buckshotEngine');

function runBuckshotTests() {
  console.log('2i. Checking Buckshot Roulette + Liar\'s Bar (items, secret peek, self blank, tiebreak, bots & 2.5D UI)...');
  assert(Object.keys(Shared.BUCKSHOT_ITEMS).length === 5, 'Must define all 5 tactical items');

  const eng = new BuckshotEngine({ roundsTotal: 3 });
  eng.initMatch([
    { id: 'p1', name: 'P1', color: '#111', isBot: false },
    { id: 'p2', name: 'P2', color: '#222', isBot: false },
    { id: 'p3', name: 'P3', color: '#333', isBot: false }
  ]);
  for (let s = 0; s < 50 && eng.phase !== 'TURN_DECIDE'; s++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'TURN_DECIDE');

  // Verify secret magnifier peek is visible ONLY to peeking viewer
  eng.players[0].items = ['magnifier', 'saw', 'tea'];
  eng.chamber = ['live', 'blank', 'live'];
  eng.setInput('p1', { action: 'use_item', slot: 0 });
  eng.step(0.05);
  const sOwner = eng.getSnapshot('p1');
  const sOther = eng.getSnapshot('p2');
  assert.strictEqual(sOwner.peekShell, 'live', 'Peeking owner must see secret top shell');
  assert.strictEqual(sOther.peekShell, null, 'Other players must NOT receive secret peekShell');

  // Verify bluff claim broadcast + self-blank bonus (+2 stars & keep turn)
  eng.setInput('p1', { action: 'bluff', claim: 'blank' });
  assert.strictEqual(eng.getSnapshot('p2').players[0].bluffClaim, 'blank');
  eng.chamber = ['live', 'blank'];
  const starsBefore = eng.players[0].stars;
  eng.setInput('p1', { action: 'shoot', targetId: 'p1' });
  eng.step(0.05);
  assert.strictEqual(eng.players[0].stars, starsBefore + 2, 'Self-blank shot must award +2 stars');
  assert.strictEqual(eng.pendingKeepTurn, true, 'Self-blank shot must keep turn');

  // Verify full bot match completes cleanly without stalling
  const botEng = new BuckshotEngine({ roundsTotal: 2 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true }
  ]);
  for (let s = 0; s < 3500 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full Buckshot bot match must reach FINISHED cleanly');

  // 2.5D Canvas + UI driver smoke test in VM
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
    bsDangerPill: { textContent: '' }, bsBtnSelf: { disabled: false },
    bsBtnItem0: { disabled: false }, bsBtnItem1: { disabled: false }, bsBtnItem2: { disabled: false },
    bsBluffLive: {}, bsBluffBlank: {}
  };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: mockCtx, mouse: { x: 560, y: 200 }, state: { myId: 'b1', gameMode: 'buckshot', roomStatus: 'PLAYING', modeState: {} }, Shared } },
    performance: { now: () => 1200 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBuckshotFx.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBuckshot.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/buckshotUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot('b1');
  sbx.window.PencilApp.getModeDriver('buckshot').mountHud(els.modeHudBar);
  sbx.window.PencilApp.getModeDriver('buckshot').updateHud(snap);
  sbx.window.PencilApp.drawBuckshotScene(snap, 1.2);
  const html = sbx.window.PencilApp.renderBuckshotGameOverHtml({ champion: snap.players[0], loser: snap.players[2], standings: snap.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 2 })), orderSuggestion: 'Пицца' });
  assert(html.includes('ЗАКАЗЫВАЕТ'));

  // SoundFX + PartyAudio VM smoke check across modes (Buckshot, Football, MK, KOTH, Dice)
  const sndSbx = {
    window: { PencilApp: { $: () => null, state: { gameMode: 'buckshot' } }, AudioContext: null },
    localStorage: { getItem: () => '0', setItem: noop }, setTimeout: noop
  };
  sndSbx.window.window = sndSbx.window;
  vm.createContext(sndSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/sound.js'), 'utf8'), sndSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeAudio.js'), 'utf8'), sndSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/partyAudio.js'), 'utf8'), sndSbx);
  sndSbx.window.PencilApp.modeAudio.registerFiles(['race/nitro1.ogg', 'fallguys/door_break1.ogg', 'buckshot/shot_live1.ogg']);
  assert.strictEqual(sndSbx.window.PencilApp.modeAudio.getBankSize(), 3);
  ['hit', 'boom', 'ko', 'goal', 'shotLive', 'diceSlam', 'diceCrush', 'kothWave', 'kothDash', 'kothHit', 'kothFire', 'spring', 'doorBreak', 'derbyWhistle'].forEach(fn => {
    assert.strictEqual(typeof sndSbx.window.PencilApp.SoundFX[fn], 'function', `SoundFX.${fn} missing`);
    sndSbx.window.PencilApp.SoundFX[fn]({ weaponId: 'bomb_gl' });
  });
  // Regression check: Buckshot looseInk shell positions must stay distinct across shots & reloads + peekShell
  const shellDrawXs = [];
  const trayMockCtx = {
    save() { this._stk = this._stk || []; this._stk.push(this._tx || 0); },
    restore() { this._tx = (this._stk && this._stk.pop()) || 0; },
    translate(x) { this._tx = (this._tx || 0) + x; },
    scale() {}, rotate() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
    fillText() {}, setLineDash() {}, drawImage(img, x, y, w) { if (w === 12) shellDrawXs.push(Math.round(this._tx || 0)); }
  };
  const inkCache = new Map();
  const sbx2 = {
    window: {
      PencilApp: {
        $: () => null, escapeHtml: s => String(s || ''), send: noop, ctx: trayMockCtx,
        mouse: { x: 0, y: 0 }, Shared,
        state: { myId: 'b1', gameMode: 'buckshot', roomStatus: 'PLAYING', sketchFrame: 0, modeState: {} },
        looseInk(pts, col, pat, v) {
          const k = `${col}:${pat}:${v}:${pts.length}`;
          if (!inkCache.has(k)) inkCache.set(k, { image: {}, x: pts[0][0], y: pts[0][1], width: Math.abs(pts[1][0] - pts[0][0]), height: 20 });
          return inkCache.get(k);
        }
      }
    },
    performance: { now: () => 500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx2.window.window = sbx2.window; sbx2.self = sbx2.window;
  vm.createContext(sbx2);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBuckshotFx.js'), 'utf8'), sbx2);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBuckshot.js'), 'utf8'), sbx2);
  const traySnap = {
    mode: 'buckshot', phase: 'TURN_DECIDE', activeId: 'b1', liveLeft: 3, blankLeft: 2, chamberTotal: 5,
    discarded: ['live', 'blank'], peekShell: 'live', banner: 'Test',
    players: [{ id: 'b1', name: 'A', color: '#dc2626', seatIdx: 0, x: 560, y: 167, hp: 3, maxHp: 3, stars: 5, items: [] }]
  };
  sbx2.window.PencilApp.drawBuckshotScene(traySnap, 1.0);
  const trayShellXs = shellDrawXs.filter(x => x > 40 && x < 276);
  const discShellXs = shellDrawXs.filter(x => x > 840 && x < 1080);
  assert(new Set(trayShellXs).size === 5, `Expected 5 distinct translated shell X positions, got ${JSON.stringify(trayShellXs)}`);
  assert(new Set(discShellXs).size === 2, `Expected 2 distinct discarded shell X positions, got ${JSON.stringify(discShellXs)}`);

  // TouchControls VM smoke check across all touch modes
  const tcEls = {};
  const mkNode = () => ({ classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, f) { if (f) this._s.add(c); else this._s.delete(c); } }, dataset: {}, style: {}, textContent: '', addEventListener: noop, querySelectorAll: () => [] });
  ['touchLayer', 'touchAimZone', 'aimKnob', 'touchLookZone', 'touchMoveZone', 'moveKnob', 'btnTouchDash', 'btnTouchSpecial', 'btnTouchReflect', 'btnFpsAct', 'btnFpsBuy', 'btnFpsNade'].forEach(id => { tcEls[id] = mkNode(); });
  const tcSbx = {
    window: { PencilApp: { $: id => tcEls[id] || null, state: { gameMode: 'arena', roomStatus: 'PLAYING', isSpectator: false, modeState: {} }, touchState: { enabled: true, moveVec: {}, aimVec: {} }, SoundFX: { unlock: noop }, Shared }, matchMedia: () => ({ matches: true }), addEventListener: noop },
    document: { body: { classList: { toggle: noop } } }, navigator: { maxTouchPoints: 5 }, performance: { now: () => 100 }
  };
  tcSbx.window.window = tcSbx.window;
  vm.createContext(tcSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/touchControls.js'), 'utf8'), tcSbx);
  tcSbx.window.PencilApp.bindTouchControls();
  [['race', 'race'], ['mk_fight', 'mk'], ['football', 'football'], ['fps_dm', 'fps'], ['koth', 'koth'], ['fallguys', 'fallguys']].forEach(([m, grp]) => {
    tcSbx.window.PencilApp.state.gameMode = m;
    tcSbx.window.PencilApp.syncTouchLayer();
    assert.strictEqual(tcEls.touchLayer.dataset.touchGroup, grp, `Touch group mismatch for ${m}`);
  });
}

module.exports = { runBuckshotTests };
