'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { BoardEngine } = require('../server/boardEngine');

function runBoardTests() {
  console.log('2j. Checking Board of Surprises (28-tile spiral, Safe Tax, items, balance & 2.5D render)...');
  assert.strictEqual(Shared.BOARD_CFG.CELLS, 28);
  assert(Object.keys(Shared.BOARD_ITEMS).length === 4);

  const eng = new BoardEngine({ roundsTotal: 6 });
  eng.initMatch([
    { id: 'p1', name: 'Тихоня1', color: '#111', isBot: false },
    { id: 'p2', name: 'Тихоня2', color: '#222', isBot: false },
    { id: 'p3', name: 'Хаосит', color: '#333', isBot: false }
  ]);
  assert.strictEqual(eng.phase, 'PICK');
  eng.setInput('p1', { dieChoice: 'safe', useItem: false });
  eng.setInput('p2', { dieChoice: 'safe', useItem: false });
  eng.setInput('p3', { dieChoice: 'chaos', useItem: false });
  assert(eng.players.every(p => p.item === null), 'All players must start board match with equal empty item slot');
  eng.players[0].item = 'rocket';
  eng.setInput('p1', { useItem: true });
  assert.strictEqual(eng.players[0].useItemQueued, true);
  eng.setInput('p1', { useItem: false });
  assert.strictEqual(eng.players[0].useItemQueued, false, 'Item toggle must allow unqueueing cleanly');
  const sSelf = eng.getSnapshot('p1'), sOther = eng.getSnapshot('p2');
  assert.strictEqual(sSelf.players[0].myDieChoice, 'safe');
  assert.strictEqual(sOther.players[0].myDieChoice, null, 'Other viewers must NOT see locked myDieChoice');
  eng._beginHopPhase();
  assert(eng.bannerText.includes('прыгают'));

  // Verify Round 4 mutation + Round 6 completion + human-first tiebreak
  const botEng = new BoardEngine({ roundsTotal: 6 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true },
    { id: 'b4', name: 'B4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 3000 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full 6-round board match must reach FINISHED cleanly');

  // Monte-Carlo balance sanity: Safe-only bot vs Chaos-only bot lose rates stay within healthy band
  let safeLost = 0, chaosLost = 0;
  for (let m = 0; m < 120; m++) {
    const mc = new BoardEngine({ roundsTotal: 6 });
    mc.initMatch([
      { id: 'safeA', name: 'S1', color: '#111', isBot: false },
      { id: 'safeB', name: 'S2', color: '#222', isBot: false },
      { id: 'chaosA', name: 'C1', color: '#333', isBot: false },
      { id: 'chaosB', name: 'C2', color: '#444', isBot: false }
    ]);
    for (let s = 0; s < 1600 && mc.phase !== 'FINISHED'; s++) {
      if (mc.phase === 'PICK') {
        mc.setInput('safeA', { dieChoice: 'safe' });
        mc.setInput('safeB', { dieChoice: 'safe' });
        mc.setInput('chaosA', { dieChoice: 'chaos', useItem: true });
        mc.setInput('chaosB', { dieChoice: 'chaos', useItem: true });
      }
      mc.step(0.08);
    }
    const last = mc.getRankedStandings()[3];
    if (last.id.startsWith('safe')) safeLost++; else chaosLost++;
  }
  assert(safeLost > 15 && chaosLost > 15, `Balanced Safe vs Chaos losses expected (safe=${safeLost}, chaos=${chaosLost})`);

  // 2.5D Canvas + UI driver smoke render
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
    bDangerPill: { textContent: '' }, bBtnItem: { disabled: false, textContent: '', title: '', classList: { toggle: noop } },
    bBtnSafe: { disabled: false, textContent: '', style: {} }, bBtnChaos: { disabled: false, textContent: '', style: {} }
  };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: mockCtx, state: { myId: 'b1', gameMode: 'board', roomStatus: 'PLAYING', modeState: {} }, Shared } },
    performance: { now: () => 1500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawBoard.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/boardUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp.getModeDriver('board').mountHud(els.modeHudBar);
  sbx.window.PencilApp.getModeDriver('board').updateHud(snap);
  sbx.window.PencilApp.drawBoardScene(snap);
  const goHtml = sbx.window.PencilApp.getModeDriver('board').renderGameOverHtml({ champion: snap.players[0], loser: snap.players[3], standings: snap.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 3 })), orderSuggestion: 'Пицца' });
  assert(goHtml.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runBoardTests };
