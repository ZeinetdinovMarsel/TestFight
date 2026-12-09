'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { SlotsEngine } = require('../server/slotsEngine');

function runSlotsTests() {
  console.log('2k. Checking Slots Rumble (2+1 reels, Vault Heist, Kamikaze bombs, debt, balance & 2.5D UI)...');
  assert.strictEqual(Object.keys(Shared.SLOT_SYMBOLS).length, 7);

  // Vault Heist test + root hideOthers & per-viewer snapshot isolation
  const eng = new SlotsEngine({ roundsTotal: 5 });
  eng.initMatch([
    { id: 's1', name: 'Lock1', color: '#111', isBot: false },
    { id: 's2', name: 'Lock2', color: '#222', isBot: false },
    { id: 's3', name: 'Risk3', color: '#333', isBot: false }
  ]);
  const viewerSnap = eng.getSnapshot('s1');
  assert.strictEqual(viewerSnap.hideOthers, true, 'hideOthers must live on root snapshot');
  assert.deepStrictEqual(viewerSnap.players.find(p => p.id === 's2').reels, ['hidden', 'hidden'], 'Rival reels must be masked per viewer');
  assert.notDeepStrictEqual(viewerSnap.players.find(p => p.id === 's1').reels, ['hidden', 'hidden'], 'Viewer owns reels remain visible');

  eng.communityReel = 'coin';
  eng.players.forEach(p => { p.reels = ['coin', 'coin']; });
  eng._enterRerollPick();
  eng.setInput('s1', { action: 'lock' });
  eng.setInput('s2', { action: 'lock' });
  eng.setInput('s3', { action: 'respin', reelIdx: 0 });
  eng._enterResolve();
  assert(eng.bannerText.includes('Ограбление сейфа'), 'Majority locking into vault must trigger Vault Heist');

  // Allow negative scores (debt) when hit by repeated bombs
  eng.players[0].stars = 1;
  eng.players[0].reels = ['bomb', 'bomb'];
  eng.communityReel = 'bomb';
  eng._enterResolve();
  assert(eng.players[0].stars < 0, 'Slots must allow negative debt scores');

  // Full autonomous 4-bot game to completion + Monte Carlo Vault balance sanity
  let lockLost = 0, riskLost = 0;
  for (let m = 0; m < 120; m++) {
    const mc = new SlotsEngine({ roundsTotal: 5 });
    mc.initMatch([
      { id: 'lk1', name: 'L1', color: '#111', isBot: false },
      { id: 'lk2', name: 'L2', color: '#222', isBot: false },
      { id: 'rk1', name: 'R1', color: '#333', isBot: false },
      { id: 'rk2', name: 'R2', color: '#444', isBot: false }
    ]);
    for (let s = 0; s < 1600 && mc.phase !== 'FINISHED'; s++) {
      if (mc.phase === 'REROLL_PICK') {
        mc.setInput('lk1', { action: 'lock' });
        mc.setInput('lk2', { action: 'lock' });
        mc.setInput('rk1', { action: 'respin', reelIdx: 0 });
        mc.setInput('rk2', { action: 'respin', reelIdx: 1 });
      }
      mc.step(0.08);
    }
    const last = mc.getRankedStandings()[3];
    if (last.id.startsWith('lk')) lockLost++; else riskLost++;
  }
  assert(lockLost > 15 && riskLost > 15, `Vault Heist must balance Safe-lockers vs Respinners (lockLost=${lockLost}, riskLost=${riskLost})`);

  // Check deterministic canRespinAll stability on median ties across 20 snapshots
  eng.round = eng.totalRounds;
  eng.players[0].stars = 30; eng.players[1].stars = 10; eng.players[2].stars = 10;
  eng._startSpin1(); eng._enterRerollPick();
  const s2Init = eng.getSnapshot('s2').players.find(p => p.id === 's2').canRespinAll;
  const s3Init = eng.getSnapshot('s3').players.find(p => p.id === 's3').canRespinAll;
  for (let k = 0; k < 20; k++) {
    assert.strictEqual(eng.getSnapshot('s2').players.find(p => p.id === 's2').canRespinAll, s2Init, 'canRespinAll must stay deterministic on ties');
    assert.strictEqual(eng.getSnapshot('s3').players.find(p => p.id === 's3').canRespinAll, s3Init, 'canRespinAll must stay deterministic on ties');
  }
  const eligible = s2Init ? 's2' : 's3';
  eng.setInput(eligible, { action: 'respinAll' });
  assert.strictEqual(eng.players.find(p => p.id === eligible).respinTarget, 2, 'Server must accept respinAll when UI indicates eligibility');
  assert.strictEqual(eng.getSnapshot('s1').players.find(p => p.id === 's1').canRespinAll, false, 'Leader must not get Round 5 respinAll button');

  // Canvas & UI driver smoke check
  const noop = () => {};
  const mockCtx = {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, rect: noop, roundRect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, fillText: noop, strokeText: noop, translate: noop, rotate: noop,
    scale: noop, setLineDash: noop, font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1
  };
  const els = {
    modeHudBar: { innerHTML: '' }, hudMyStats: { textContent: '' },
    hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    sDangerPill: { textContent: '' }, sBtnReel1: { disabled: false, style: {} },
    sBtnReel2: { disabled: false, style: {} }, sBtnLock: { disabled: false, style: {} }, sBtnBoth: { disabled: false, style: {}, classList: { toggle: noop } }
  };
  const sbx = {
    window: { PencilApp: { $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: mockCtx, state: { myId: 's1', gameMode: 'slots', roomStatus: 'PLAYING', modeState: {} }, Shared } },
    performance: { now: () => 1500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/modeRegistry.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawSlots.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/slotsUi.js'), 'utf8'), sbx);
  const snap = eng.getSnapshot();
  sbx.window.PencilApp.getModeDriver('slots').mountHud(els.modeHudBar);
  sbx.window.PencilApp.getModeDriver('slots').updateHud(snap);
  sbx.window.PencilApp.drawSlotsScene(snap);
  assert.strictEqual(sbx.window.PencilApp.slotsHitTestReel(250, 220), 0);
}

module.exports = { runSlotsTests };
