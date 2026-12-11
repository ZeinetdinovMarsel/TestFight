'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { DerbyEngine } = require('../server/derbyEngine');

function runDerbyTests() {
  console.log('2l. Checking Sketchbook Derby (5 equal racers, sub-tick finish, Heavy Jockey, Monte-Carlo parity & UI)...');
  assert.strictEqual(Shared.DERBY_RACERS.length, 5);
  assert.strictEqual(Object.keys(Shared.DERBY_TOKENS).length, 6);

  // Crowd Heavy Jockey rule test
  const eng = new DerbyEngine({ roundsTotal: 4 });
  eng.initMatch([
    { id: 'd1', name: 'D1', color: '#111', isBot: false },
    { id: 'd2', name: 'D2', color: '#222', isBot: false },
    { id: 'd3', name: 'D3', color: '#333', isBot: false }
  ]);
  eng.setInput('d1', { betLane: 0, tokenLane: 2 });
  eng.setInput('d2', { betLane: 0, tokenLane: 3 });
  eng.setInput('d3', { betLane: 0, tokenLane: 1 });
  // Per-viewer snapshot privacy & full-lane guard
  const snapD1 = eng.getSnapshot('d1');
  assert.strictEqual(snapD1.players.find(p => p.id === 'd2').realBetLane, -1, 'Rival bet must stay hidden during BET_PICK');
  assert.strictEqual(snapD1.boxes.length, 1, 'Only viewer own token box sent during BET_PICK');
  assert.strictEqual(eng._placeBoxOnLane(eng.players[1], 2), true, 'Second player fits in lane 2 (cap=2)');
  assert.strictEqual(eng._placeBoxOnLane(eng.players[2], 2), false, 'Third player exceeds lane 2 capacity=2');
  assert.strictEqual(eng.players[2].tokenLane, 1, 'Rejected placement must preserve existing tokenLane box');
  eng._beginRace();
  assert(eng.racers[0].speedMult < 0.95, 'Overcrowded lane >50% must suffer Heavy Jockey penalty');

  // Monte-Carlo Lane Parity across 250 unbiased races (every lane in 10%..30%, ZERO Lane #0 tick bias!)
  const laneWins = [0, 0, 0, 0, 0];
  for (let r = 0; r < 250; r++) {
    const mc = new DerbyEngine({ roundsTotal: 3 });
    mc.initMatch([{ id: 'x1', name: 'X1', color: '#111', isBot: true }, { id: 'x2', name: 'X2', color: '#222', isBot: true }]);
    mc.players[0].betLane = 0; mc.players[1].betLane = 1;
    mc.racers.forEach(rc => { rc.speedMult = 1; });
    mc.phase = 'RACE'; mc.phaseTimer = 15;
    for (let s = 0; s < 450 && mc.phase === 'RACE'; s++) mc.step(0.05);
    const winner = [...mc.racers].sort((a, b) => (a.finishTime - b.finishTime) || (b.x - a.x))[0];
    laneWins[winner.idx]++;
  }
  laneWins.forEach((wins, idx) => {
    const pct = (wins / 250) * 100;
    assert(pct >= 11 && pct <= 30, `Lane ${idx} winrate ${pct.toFixed(1)}% out of fair balance band [11%..30%]`);
  });

  // Full 4-bot match to completion + Canvas render smoke check
  const botEng = new DerbyEngine({ roundsTotal: 4 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true },
    { id: 'b4', name: 'B4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 3000 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', '4-round bot Derby match must complete cleanly');

  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    quadraticCurveTo: noop, clip: noop, drawImage: noop, createPattern: () => null,
    arc: noop, ellipse: noop, rect: noop, roundRect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, fillText: noop, strokeText: noop, translate: noop, rotate: noop,
    scale: noop, setLineDash: noop, font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter'
  };
  const els = {
    modeHudBar: { innerHTML: '', querySelectorAll: () => [] },
    hudMyStats: { textContent: '' }, hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    dDangerPill: { textContent: '' }, dMyTokLbl: { textContent: '' }
  };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: mockCtx, state: { myId: 'b1', gameMode: 'derby', roomStatus: 'PLAYING', modeState: {}, sketchFrame: 0 }, Shared } },
    performance: { now: () => 1500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawDerbyRacers.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawDerby.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/derbyUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp.getModeDriver('derby').mountHud(els.modeHudBar);
  sbx.window.PencilApp.getModeDriver('derby').updateHud(snap, els.modeHudBar);
  sbx.window.PencilApp.drawDerbyScene(snap);
  Shared.DERBY_RACERS.forEach((rc, i) => {
    assert(sbx.window.PencilApp.drawDerbyRacer(mockCtx, rc, 200, 200, 1.5, i, 1, false), `drawDerbyRacer(${rc.id}) failed`);
  });
  let looseCalls = 0;
  sbx.window.PencilApp.looseInk = () => { looseCalls++; return { image: {}, x: -16, y: -16, width: 32, height: 32 }; };
  Shared.DERBY_RACERS.forEach((rc, i) => {
    assert(sbx.window.PencilApp.drawDerbyRacer(mockCtx, rc, 200, 200, 1.5, i, 1, false), `looseInk drawDerbyRacer(${rc.id}) failed`);
  });
  assert(looseCalls >= 10, 'Expected looseInk to render multi-part derby racer geometry');
  assert.strictEqual(sbx.window.PencilApp.derbyHitTestLane(150, 150), 0);
}

module.exports = { runDerbyTests };
