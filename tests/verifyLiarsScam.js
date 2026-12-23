'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { evaluateLiarsPlay, buildLiarsDeck, resolveScamPair, SCAM_CFG } = Shared;
const { LiarsBarEngine } = require('../server/liarsEngine');
const { ScamLineEngine } = require('../server/scamEngine');

function makeClientSandbox(extraState = {}) {
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : (k === 'measureText' ? () => ({ width: 42 }) : noop)) });
  const domMap = new Map();
  const makeEl = () => ({ id: '', style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', disabled: false, classList: { remove: noop, add: noop }, appendChild: noop, addEventListener: noop, querySelectorAll: () => [], blur: noop });
  const sbx = {
    document: { createElement: () => makeEl() },
    window: {
      PencilApp: {
        $: id => { if (!domMap.has(id)) domMap.set(id, makeEl()); return domMap.get(id); },
        escapeHtml: s => String(s || ''), send: noop, ctx: ctxStub, Shared,
        state: { myId: 'p1', roomStatus: 'PLAYING', modeState: {}, sketchFrame: 0, ...extraState },
        registerMode: (id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>',
        sketchIcons: { getHatchPattern: () => null, drawTape: noop }, drawSketchIcon: noop
      }
    },
    Math, Date, Number, Array, Object, String, Boolean, Map, Set
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  return { sbx, domMap };
}

function runLiarsBarTests() {
  console.log('2r. Checking Liar\'s Bar (Liar\'s Deck, Wild Joker, Devil Card, 3 HP Roulette to 1st death)...');
  assert(Shared.GAME_MODES_BY_ID.liars_bar, 'liars_bar must be registered');
  assert.strictEqual(buildLiarsDeck(4).length, 21, 'Standard Liar\'s Bar deck must have 21 cards');
  assert.strictEqual(evaluateLiarsPlay(['ace', 'joker'], 'ace'), 'truth');
  assert.strictEqual(evaluateLiarsPlay(['king', 'joker'], 'ace'), 'lie');
  assert.strictEqual(evaluateLiarsPlay(['devil'], 'ace'), 'devil');

  const eng = new LiarsBarEngine();
  eng.initMatch([
    { id: 'p1', name: 'P1', color: '#e11d48', isBot: false },
    { id: 'p2', name: 'P2', color: '#2563eb', isBot: false },
    { id: 'p3', name: 'P3', color: '#16a34a', isBot: false }
  ]);
  for (let s = 0; s < 60 && eng.phase === 'ROUND_INTRO'; s++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'TURN');
  eng.tableCard = 'ace';
  const [s0, s1, s2] = eng.players;
  s0.hand = ['king', 'queen', 'ace', 'joker', 'devil'];
  s1.hand = ['ace', 'king', 'queen', 'ace', 'king'];
  // Devil card cannot be bundled with other cards — only solo devil passes
  eng.setInput(s0.id, { action: 'play', indices: [0, 4] });
  assert.strictEqual(eng.lastPlay.cards.includes('devil'), false, 'Bundling non-devil + devil must drop non-devil safely');
  // Test calling Liar on truth -> accuser loses >=1 HP
  s1.hand = ['ace', 'joker', 'king', 'queen', 'ace'];
  eng.setInput(s1.id, { action: 'play', indices: [0, 1] });
  eng.setInput(s2.id, { action: 'call_liar' });
  assert.strictEqual(eng.phase, 'REVEAL');
  assert.strictEqual(eng.revealInfo.outcome, 'truth');
  for (let s = 0; s < 65 && eng.phase === 'REVEAL'; s++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'ROULETTE');
  for (let s = 0; s < 30 && !eng.rouletteFired; s++) eng.step(0.05);
  assert(eng.rouletteFired && s2.hp < 3, 'False Liar call accuser must lose HP after trigger fires');
  // Next rounds must rotate the starting player (0 -> 1 -> 2 -> 0)
  const seenStarters = [eng.lastStarterIdx];
  eng.round++; eng.startRound(); seenStarters.push(eng.turnIdx);
  eng.round++; eng.startRound(); seenStarters.push(eng.turnIdx);
  eng.round++; eng.startRound(); seenStarters.push(eng.turnIdx);
  assert.deepStrictEqual(seenStarters, [0, 1, 2, 0], 'Each round must start with the next player');

  // Bot simulation must finish cleanly when 1st player reaches 0 HP
  const botEng = new LiarsBarEngine();
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#e11d48', isBot: true },
    { id: 'b2', name: 'B2', color: '#2563eb', isBot: true },
    { id: 'b3', name: 'B3', color: '#16a34a', isBot: true }
  ]);
  for (let f = 0; f < 4000 && botEng.phase !== 'FINISHED'; f++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Liar\'s Bar bot match must end when first player dies');
  assert(botEng.players.some(p => p.ko && p.hp === 0), 'At least one player must reach 0 HP');

  // Classic Liar's Bar must continue until <= 1 player survives
  const clEng = new LiarsBarEngine({ variant: 'classic' });
  clEng.initMatch([
    { id: 'c1', name: 'C1', color: '#e11d48', isBot: true },
    { id: 'c2', name: 'C2', color: '#2563eb', isBot: true },
    { id: 'c3', name: 'C3', color: '#16a34a', isBot: true }
  ]);
  for (let f = 0; f < 6000 && clEng.phase !== 'FINISHED'; f++) clEng.step(0.05);
  assert.strictEqual(clEng.phase, 'FINISHED', 'Classic Liar\'s Bar must finish cleanly');
  assert(clEng.players.filter(p => !p.ko).length <= 1, 'Classic mode must play until at most 1 survivor remains');
  const clRanked = clEng.getRankedStandings();
  assert(clRanked[clRanked.length - 1].deathOrder === 1, 'First eliminated must rank last in classic mode');

  // Auto-shuffle seating order at match start
  const sampleParts = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, name: id.toUpperCase(), color: '#111111', isBot: true }));
  const seatOrders = new Set();
  for (let i = 0; i < 12; i++) {
    const se = new LiarsBarEngine();
    se.initMatch(sampleParts);
    seatOrders.add(se.players.map(p => p.id).join(','));
  }
  assert(seatOrders.size > 1, 'Table seating order must auto-shuffle at match start');

  const root = path.resolve(__dirname, '..');
  const { sbx, domMap } = makeClientSandbox({ gameMode: 'liars_bar' });
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawLiarsBar.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/liarsUi.js'), 'utf8'), sbx);
  const snap = eng.getSnapshot('p1');
  sbx.window.PencilApp._drv.mountHud(domMap.get('modeHudBar'));
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawLiarsScene(snap, 1.0, 0.03);
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({ champion: botEng.players[0], loser: botEng.players[1], standings: botEng.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 1 })) });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

function runScamLineTests() {
  console.log('2s. Checking Scam Line (lobby pairing, private pair chat isolation, Green/Red payoff matrix)...');
  assert(Shared.GAME_MODES_BY_ID.scam_line, 'scam_line must be registered');
  assert.deepStrictEqual(resolveScamPair('green', 'green', 1), { da: 1, db: 1, tag: 'СДЕЛКА! Оба +1' });
  assert.deepStrictEqual(resolveScamPair('green', 'red', 1), { da: -1, db: 3, tag: 'СКАМ! Красный +3 / Зелёный -1' });
  assert.deepStrictEqual(resolveScamPair('red', 'red', 1), { da: -2, db: -2, tag: 'ОБА СКАМЕРЫ! Оба -2' });

  const eng = new ScamLineEngine({ roundsTotal: 4 });
  eng.initMatch([
    { id: 'p1', name: 'P1', color: '#e11d48', isBot: false },
    { id: 'p2', name: 'P2', color: '#2563eb', isBot: false },
    { id: 'p3', name: 'P3', color: '#16a34a', isBot: false },
    { id: 'p4', name: 'P4', color: '#eab308', isBot: false }
  ]);
  eng.setInput('p1', { action: 'invite', targetId: 'p2' });
  eng.setInput('p2', { action: 'invite', targetId: 'p1' });
  eng.setInput('p3', { action: 'invite', targetId: 'p4' });
  eng.setInput('p4', { action: 'invite', targetId: 'p3' });
  assert.strictEqual(eng.phase, 'CHAT_PICK', 'Mutual invites must open private pair chat');
  eng.setInput('p1', { action: 'chat', text: 'Я точно жму зеленую!' });
  const snapP1 = eng.getSnapshot('p1'), snapP3 = eng.getSnapshot('p3');
  assert(snapP1.myPair.chat.some(m => m.text.includes('зеленую')), 'Pair members must see private chat message');
  assert(!snapP3.myPair.chat.some(m => m.text.includes('зеленую')), 'Outside pair must NOT leak p1/p2 private chat');

  eng.setInput('p1', { action: 'pick', btn: 'green', lock: true });
  assert.strictEqual(snapP3.myPair.partnerPick, null, 'Secret button pick must stay hidden before REVEAL');
  eng.setInput('p2', { action: 'pick', btn: 'red', lock: true });
  eng.setInput('p3', { action: 'pick', btn: 'green', lock: true });
  eng.setInput('p4', { action: 'pick', btn: 'green', lock: true });
  assert.strictEqual(eng.phase, 'REVEAL');
  assert.strictEqual(eng.players.find(x => x.id === 'p1').score, SCAM_CFG.START_SCORE - 1);
  assert.strictEqual(eng.players.find(x => x.id === 'p2').score, SCAM_CFG.START_SCORE + 3);
  assert.strictEqual(eng.players.find(x => x.id === 'p3').score, SCAM_CFG.START_SCORE + 1);

  const botEng = new ScamLineEngine({ roundsTotal: 4 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#e11d48', isBot: true },
    { id: 'b2', name: 'B2', color: '#2563eb', isBot: true },
    { id: 'b3', name: 'B3', color: '#16a34a', isBot: true }
  ]);
  for (let f = 0; f < 4000 && botEng.phase !== 'FINISHED'; f++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Scam Line must finish cleanly even with odd players');

  const root = path.resolve(__dirname, '..');
  const { sbx, domMap } = makeClientSandbox({ gameMode: 'scam_line' });
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawScamLine.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/scamUi.js'), 'utf8'), sbx);
  const snap = eng.getSnapshot('p1');
  sbx.window.PencilApp._drv.mountHud(domMap.get('modeHudBar'));
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawScamScene(snap, 1.0, 0.03);
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({ champion: botEng.players[0], loser: botEng.players[1], standings: botEng.players.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === 1 })) });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runLiarsScamTests: () => { runLiarsBarTests(); runScamLineTests(); } };
