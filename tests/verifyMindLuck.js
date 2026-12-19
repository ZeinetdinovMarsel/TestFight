'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { MindLuckEngine } = require('../server/mindLuckEngine');

function runMindLuckTests() {
  console.log('2p. Checking Mind & Luck (anti-cheat hidden choices, Keynes 0.8x, Heist, Deck Count & 2D UI)...');
  assert.strictEqual(Object.keys(Shared.MIND_ROUND_TYPES).length, 3, 'Must define all 3 logic+luck round types');

  const eng = new MindLuckEngine({ roundsTotal: 6 });
  eng.initMatch([
    { id: 'p1', name: 'Brain', color: '#2563eb', isBot: false },
    { id: 'p2', name: 'Lucky', color: '#f59e0b', isBot: false },
    { id: 'p3', name: 'Bot', color: '#16a34a', isBot: true }
  ]);
  assert.strictEqual(eng.roundType, 'beauty');

  // Strict anti-cheat: choice must stay hidden from opponents during PICK phase
  eng.setInput('p1', { val: 24, lock: true });
  const snapSelf = eng.getSnapshot('p1');
  const snapOther = eng.getSnapshot('p2');
  assert.strictEqual(snapSelf.players[0].choice.val, 24, 'Owner must see own submitted choice');
  assert.strictEqual(snapOther.players[0].choice, null, 'Opponent must NOT see secret choice during PICK');
  assert.strictEqual(snapOther.secretTarget, null, 'secretTarget must remain null during PICK');

  // Duplicate beauty numbers burn, unique closest to 0.8x wins
  eng.secretLucky = 90;
  eng.setInput('p2', { val: 24, lock: true });
  eng._pickBotChoices = () => { eng.players[2].choice = { val: 20, lock: true }; eng.players[2].locked = true; };
  eng._resolveRound();
  assert(eng.players[2].lastDelta > 0 && eng.players[0].lastDelta < 0, 'Duplicate 24 must burn while unique Bot wins 0.8x');
  assert(eng.getSnapshot('p2').secretTarget !== null, 'REVEAL phase must expose resolved target');

  // Heist solo thief steals from splitters
  eng.round = 2; eng.setupRound();
  assert.strictEqual(eng.roundType, 'heist');
  eng.setInput('p1', { act: 'split', lock: true });
  eng.setInput('p2', { act: 'steal', lock: true });
  eng._pickBotChoices = () => { eng.players[2].choice = { act: 'split' }; eng.players[2].locked = true; };
  eng._resolveRound();
  assert.strictEqual(eng.players[1].lastDelta, 9, 'Solo thief vs Splitters must win +9');
  assert.strictEqual(eng.players[0].lastDelta, -1, 'Splitters betrayed by solo thief must lose -1');

  // Deck exact card match awards +13 lucky jackpot
  eng.round = 3; eng.setupRound();
  assert.strictEqual(eng.roundType, 'deck');
  const exactCard = eng.secretDraw;
  eng.setInput('p2', { bet: 'exact', exact: exactCard, lock: true });
  eng.setInput('p1', { bet: 'low', lock: true });
  eng._pickBotChoices = () => { eng.players[2].choice = { bet: 'high' }; eng.players[2].locked = true; };
  eng._resolveRound();
  assert.strictEqual(eng.players[1].lastDelta, 13, 'Exact hidden card prediction must pay +13 jackpot');

  // Full bot game completion cleanly
  const botEng = new MindLuckEngine({ roundsTotal: 6 });
  botEng.initMatch([
    { id: 'm1', name: 'M1', color: '#111', isBot: true },
    { id: 'm2', name: 'M2', color: '#222', isBot: true },
    { id: 'm3', name: 'M3', color: '#333', isBot: true }
  ]);
  for (let s = 0; s < 2400 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full Mind & Luck bot match must complete cleanly');

  // 2D UI + Canvas smoke test in VM
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const bar = { innerHTML: '', classList: { toggle: noop }, querySelectorAll: () => [] };
  const els = {
    modeHudBar: bar, hudMyStats: { textContent: '' },
    hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    mlCustomVal: { value: '32' }, mlCustomSend: {},
    mlLuckyBtn: {}, mlSplit: {}, mlSteal: {}, mlSafe: {}, mlLow: {}, mlHigh: {}, mlExact: {}
  };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: ctxStub,
        state: { myId: 'm1', gameMode: 'mind_luck', roomStatus: 'PLAYING', modeState: {}, sketchFrame: 0 },
        registerMode: (id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>', Shared
      }
    },
    performance: { now: () => 500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMindLuck.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/mindLuckUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot('m1');
  sbx.window.PencilApp._drv.mountHud(bar);
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawMindLuckScene(snap, 1.0, 0.03);
  const st = botEng.getRankedStandings();
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: st[0], loser: st[st.length - 1], standings: st.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === st.length - 1 })), orderSuggestion: 'Суши'
  });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runMindLuckTests };
