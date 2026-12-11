'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { ROULETTE_EVENTS, ROULETTE_CARDS } = Shared;
const { RouletteEngine } = require('../server/rouletteEngine');
const { resolveRouletteEvent } = require('../server/rouletteEvents');

function runRouletteTests() {
  console.log('2i. Checking Roulette of Fate (10 random events, 4 Chaos Cards, tiebreaker d6, bots & 2.5D UI)...');
  assert(Array.isArray(ROULETTE_EVENTS) && ROULETTE_EVENTS.length === 10, 'Must define 10 random fate events');
  assert(Object.keys(ROULETTE_CARDS).length === 4, 'Must define 4 Chaos Cards');

  const eng = new RouletteEngine({ roundsTotal: 5 });
  eng.initMatch([
    { id: 'r1', name: 'Рандомщик', color: '#e11d48', isBot: false },
    { id: 'r2', name: 'Счастливчик', color: '#2563eb', isBot: false },
    { id: 'r3', name: 'Бот_1', color: '#16a34a', isBot: true },
    { id: 'r4', name: 'Бот_2', color: '#f59e0b', isBot: true }
  ]);
  assert.strictEqual(eng.phase, 'PICK');
  assert.strictEqual(eng.players.length, 4);

  // Tile click selection + rapid heartbeat overwrite guard + WASD grid stepping
  eng.setInput('r1', { tileIdx: 5 });
  eng.setInput('r1', { tileIdx: null, moveX: 0, moveY: 0, useCard: false });
  eng.step(0.033);
  assert.strictEqual(eng.players[0].tileIdx, 5, 'Clicking tile #5 must latch safely across fast input heartbeats');

  eng.setInput('r1', { moveX: 1, moveY: 0 });
  eng.step(0.033);
  assert.strictEqual(eng.players[0].tileIdx, 6, 'WASD right from tile 5 must step to tile 6');

  // Chaos Card mechanics: shield, lucky_die, swap, magnet
  const p1 = eng.players[0], p2 = eng.players[1];
  p1.card = 'shield';
  eng.setInput('r1', { useCard: true });
  eng.step(0.033);
  assert(p1.shielded === true && p1.card === null, 'Shield card must arm protective umbrella bubble');

  p1.card = 'lucky_die';
  const beforeStars = p1.stars;
  eng.setInput('r1', { useCard: true });
  eng.step(0.033);
  assert.strictEqual(p1.stars, beforeStars + 1, 'Lucky Die card must grant +1 star immediately');

  eng.players.forEach((p, idx) => { p.tileIdx = idx * 3; });
  p1.card = 'swap';
  eng.setInput('r1', { useCard: true });
  eng.step(0.033);
  assert(p1.tileIdx !== 0 && eng.players.slice(1).some(o => o.tileIdx === 0), 'Swap card must exchange tiles with a rival');

  p1.tileIdx = 10;
  p1.card = 'magnet';
  eng.setInput('r1', { useCard: true });
  eng.step(0.033);
  assert(eng.players.some(o => o.id !== 'r1' && o.tileIdx === 10), 'Magnet card must pull a rival onto user tile');

  // Verify every single one of the 10 random events executes cleanly without NaN or negative stars
  for (const ev of ROULETTE_EVENTS) {
    eng._startPickRound();
    eng.players[0].shielded = (ev.id === 'golden_bunker');
    const summary = resolveRouletteEvent(eng, ev, ev.id === 'coin_storm' ? 2 : 1);
    assert(typeof summary === 'string' && summary.length > 4, `Event ${ev.id} must produce summary string`);
    eng.players.forEach(p => assert(Number.isFinite(p.stars) && p.stars >= 0, `Stars must stay >=0 after ${ev.id}`));
  }

  // Sudden-death d6 tiebreaker guarantees unique bottom loser when last place is tied
  const tieEng = new RouletteEngine({ roundsTotal: 3 });
  tieEng.initMatch([
    { id: 't1', name: 'Leader', color: '#22c55e', isBot: false },
    { id: 't2', name: 'TieA', color: '#ef4444', isBot: false },
    { id: 't3', name: 'TieB', color: '#3b82f6', isBot: false }
  ]);
  tieEng.players[0].stars = 20;
  tieEng.players[1].stars = 4;
  tieEng.players[2].stars = 4;
  tieEng._finishOrTiebreak();
  assert.strictEqual(tieEng.phase, 'TIEBREAKER', 'Tied last-place scores must enter d6 TIEBREAKER');
  for (let s = 0; s < 100 && tieEng.phase !== 'FINISHED'; s++) tieEng.step(0.033);
  assert.strictEqual(tieEng.phase, 'FINISHED');
  const standings = tieEng.getRankedStandings();
  assert.strictEqual(standings[0].id, 't1');
  assert.strictEqual(standings[2].id, tieEng.tieLoserId, 'Tiebreaker loser must rank strictly last');

  // Full autonomous 4-bot simulation across 5 rounds to completion
  const botEng = new RouletteEngine({ roundsTotal: 5 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true },
    { id: 'b4', name: 'B4', color: '#444', isBot: true }
  ]);
  for (let step = 0; step < 3000 && botEng.phase !== 'FINISHED'; step++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full 5-round bot game must finish naturally');

  // Verify human-first loser resolution & unique draw pool for 8 tied humans
  const hfEng = new RouletteEngine({ roundsTotal: 3 });
  hfEng.initMatch([
    { id: 'h1', name: 'H1', color: '#111', isBot: false },
    { id: 'h2', name: 'H2', color: '#222', isBot: false },
    { id: 'b1', name: 'B1', color: '#333', isBot: true }
  ]);
  hfEng.players[0].stars = 12; hfEng.players[1].stars = 8; hfEng.players[2].stars = 0;
  hfEng._finishOrTiebreak();
  const hfRank = hfEng.getRankedStandings();
  const { loser: hfLoser } = Shared.pickFinalChampionAndLoser(hfEng.players, hfRank, hfEng.tieLoserId);
  assert.strictEqual(hfLoser.id, 'h2', 'Human must lose over bot when >=2 humans play');
  assert.strictEqual(hfRank[hfRank.length - 1].id, 'b1', 'Disqualified bot must rank below human contenders');

  const pool8 = Shared.pickUniqueDrawPool(8);
  assert.strictEqual(new Set(pool8).size, 8, 'Tiebreak pool for 8 players must have zero duplicate draws');

  // 2.5D Canvas smoke render check for drawRoulette.js & rouletteUi.js
  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, rect: noop, roundRect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, fillText: noop, strokeText: noop, translate: noop, rotate: noop,
    scale: noop, setLineDash: noop, font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1
  };
  const els = { hudMyStats: { textContent: '', innerHTML: '' }, hudPhaseBadge: { textContent: '', classList: { remove: noop, add: noop } } };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), ctx: mockCtx, state: { myId: 'b1', gameMode: 'roulette', roomStatus: 'PLAYING', rouletteHoverTile: 2 }, Shared } },
    performance: { now: () => 1200 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawRoulette.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/rouletteUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp.drawRouletteScene(snap);
  sbx.window.PencilApp.updateRouletteHudStats(snap);
  const hit = sbx.window.PencilApp.rouletteHitTestTile(350, 200);
  assert.strictEqual(hit, 0, 'Hit test at top-left board tile must map to index 0');
  const html = sbx.window.PencilApp.renderRouletteGameOverHtml({ champion: snap.players[0], loser: snap.players[3], standings: snap.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 3 })), orderSuggestion: 'Пицца' }, s => s);
  assert(html.includes('btnPlayAgain') && html.includes('ЗАКАЗЫВАЕТ'), 'Game over HTML must render loser verdict & lobby button');
}

module.exports = { runRouletteTests };
