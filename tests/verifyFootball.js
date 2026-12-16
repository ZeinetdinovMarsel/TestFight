'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { FootballEngine } = require('../server/footballEngine');

function runFootballTests() {
  console.log('2o. Checking Anime Skill Football (teams, dribble, knife steal, revolver stun, ego & 2.5D UI)...');
  assert.strictEqual(Shared.FB_EGO_IDS.length, 3, 'Must define 3 Blue Lock style ego skills');

  const eng = new FootballEngine({ duration: 60 });
  eng.initMatch([
    { id: 'b1', name: 'Blue1', color: '#2563eb', isBot: false },
    { id: 'r1', name: 'Red1', color: '#dc2626', isBot: false },
    { id: 'b2', name: 'Blue2', color: '#3b82f6', isBot: true },
    { id: 'r2', name: 'Red2', color: '#ef4444', isBot: true }
  ]);
  assert.strictEqual(eng.players[0].team, 'BLUE');
  assert.strictEqual(eng.players[1].team, 'RED');

  // Verify pickup + knife steal + revolver stun
  const b1 = eng.players[0], r1 = eng.players[1];
  eng.ball.ownerId = b1.id;
  r1.x = b1.x + 28; r1.y = b1.y; r1.aimAngle = Math.PI;
  eng.setInput('r1', { knife: true, aimAngle: Math.PI });
  eng.step(0.05);
  assert.strictEqual(eng.ball.ownerId, 'r1', 'Close-range knife slash must steal ball cleanly');
  assert(r1.steals >= 1, 'Stealer steal count must increment');

  // Verify revolver bullet stuns enemy and drops ball
  b1.stunT = 0; r1.stunT = 0;
  b1.x = 300; b1.y = 345; b1.aimAngle = 0; b1.gunCd = 0;
  r1.x = 350; r1.y = 345;
  eng.setInput('b1', { gun: true, aimAngle: 0 });
  eng.step(0.04);
  assert(r1.stunT > 0, 'Revolver bullet hit must stun opponent');
  assert.strictEqual(eng.ball.ownerId, null, 'Stunned ball carrier must fumble ball');

  // Verify Meteor ego kick scores goal cleanly
  b1.stunT = 0; r1.stunT = 0;
  eng.ball.ownerId = b1.id;
  b1.egoId = 'meteor'; b1.egoCd = 0;
  b1.x = Shared.FB_CONST.X1 - 65; b1.y = 345; b1.aimAngle = 0;
  eng.ball.x = b1.x + 20; eng.ball.y = b1.y;
  eng.keepers[1].y = Shared.FB_CONST.GY0 - 20; // pull GK aside so meteor flies into net
  eng.setInput('b1', { ego: true, kick: true, aimAngle: 0, power: 1.3 });
  for (let s = 0; s < 15 && eng.scoreBlue === 0; s++) eng.step(0.03);
  assert.strictEqual(eng.scoreBlue, 1, 'Shot into open net must score goal for Blue');

  // Full bot match finishes cleanly
  const botEng = new FootballEngine({ duration: 30 });
  botEng.initMatch([
    { id: 'x1', name: 'X1', color: '#111', isBot: true },
    { id: 'x2', name: 'X2', color: '#222', isBot: true },
    { id: 'x3', name: 'X3', color: '#333', isBot: true },
    { id: 'x4', name: 'X4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 1200 && botEng.phase !== 'FINISHED'; s++) botEng.step(0.05);
  assert.strictEqual(botEng.phase, 'FINISHED', 'Full Football bot match must finish cleanly');

  // Canvas 2.5D + UI VM smoke test
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const els = {
    modeHudBar: { innerHTML: '', classList: { toggle: noop } },
    hudMyStats: { textContent: '' }, hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    fbBtnKnife: { disabled: false, textContent: '' }, fbBtnGun: { disabled: false, textContent: '' }, fbBtnEgo: { disabled: false, textContent: '' }
  };
  const sbx = {
    window: {
      PencilApp: {
        $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: ctxStub,
        keys: new Set(), mouse: { x: 560, y: 345 },
        state: { myId: 'x1', gameMode: 'football', roomStatus: 'PLAYING', modeState: {}, sketchFrame: 0 },
        registerMode: (id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>', Shared
      }
    },
    performance: { now: () => 500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawFootballFx.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawFootball.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/footballUi.js'), 'utf8'), sbx);
  const snap = botEng.getSnapshot();
  sbx.window.PencilApp._drv.mountHud(els.modeHudBar);
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawFootballScene(snap, 1.0, 0.03);
  const st = botEng.getRankedStandings();
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: st[0], loser: st[st.length - 1], standings: st.map((p, i) => ({ ...p, rank: i + 1, isLoser: i === st.length - 1 })), orderSuggestion: 'Пицца'
  });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runFootballTests };
