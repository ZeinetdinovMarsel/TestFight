'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { evaluateProfitScores, MARBLE_PROFIT_RULES } = Shared;
const { MarbleRaceEngine } = require('../server/marbleEngine');

function runMarbleTests() {
  console.log('2q. Checking Marble Race (0..100 roll -> random Profit, scaled bonuses/skills, forks & ~2m course)...');
  assert.strictEqual(MARBLE_PROFIT_RULES.length, 8, 'Must define all 8 profit rules');
  assert(Shared.GAME_MODES_BY_ID.marble_race, 'marble_race must be registered in GAME_MODES');

  // Verify profit scoring across all 8 rules + universal positive baseline
  const sample = [
    { id: 'a', roll: 98 },
    { id: 'b', roll: 51 },
    { id: 'c', roll: 12 },
    { id: 'd', roll: 1 }
  ];
  const expectedTop = { max: 'a', min: 'd', near50: 'b', far50: 'd', digit_sum: 'a', near_avg: 'b', far_avg: 'a' };
  for (const [ruleId, winId] of Object.entries(expectedTop)) {
    const evs = evaluateProfitScores(sample, ruleId, 50);
    const byId = Object.fromEntries(evs.map(x => [x.id, x]));
    assert.strictEqual(byId[winId].profitRank, 1, `Rule ${ruleId} must rank ${winId} #1`);
    evs.forEach(e => {
      assert(e.skillMult >= 0.55 && e.skillMult <= 1.50, 'skillMult within [0.55, 1.50]');
      assert(e.speedBonus > 1.0 && e.startShields >= 1 && e.startEnergy >= 35, 'Every participant gets baseline bonuses');
    });
    assert(byId[winId].skillMult > byId.c.skillMult || winId === 'c');
  }
  const nearTarget = evaluateProfitScores(sample, 'near_target', 14);
  assert.strictEqual(nearTarget.find(x => x.id === 'c').profitRank, 1, 'near_target=14 must favor roll=12');

  // Verify max profit ordering: closer roll (98 vs 95 vs 20) gets higher bonus & skill power
  const closeTest = evaluateProfitScores([{ id: 'x', roll: 98 }, { id: 'y', roll: 95 }, { id: 'z', roll: 20 }], 'max', 50);
  const cx = closeTest.find(p => p.id === 'x'), cy = closeTest.find(p => p.id === 'y'), cz = closeTest.find(p => p.id === 'z');
  assert(cx.skillMult > cy.skillMult && cy.skillMult > cz.skillMult && cz.startShields >= 1);

  // Verify phase flow ROLL -> PROFIT_REVEAL -> RACE and skill scaling
  const eng = new MarbleRaceEngine({ seed: 9973, duration: 150 });
  eng.initMatch([
    { id: 'm1', name: 'TopProfit', color: '#2563eb', isBot: false },
    { id: 'm2', name: 'LowProfit', color: '#dc2626', isBot: false }
  ]);
  eng.rule = MARBLE_PROFIT_RULES[0]; // 'max'
  eng.marbles[0].roll = 97; eng.marbles[1].roll = 8;
  const evs = evaluateProfitScores(eng.marbles, 'max', 50);
  eng.marbles.forEach(m => {
    const e = evs.find(k => k.id === m.id);
    m.profitRank = e.profitRank; m.profitNorm = e.profitNorm; m.skillMult = e.skillMult;
    m.energy = 100; m.skillCds = { impulse: 0, blast: 0, shield: 0, sabotage: 0 };
  });
  assert(eng.marbles[0].skillMult > eng.marbles[1].skillMult * 1.4, 'Profit #1 must have stronger skillMult than bottom roll');

  assert.strictEqual(eng.phase, 'ROLL');
  for (let i = 0; i < 85 && eng.phase === 'ROLL'; i++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'PROFIT_REVEAL', 'Must reveal profit rule after initial 0..100 roll');
  for (let i = 0; i < 90 && eng.phase === 'PROFIT_REVEAL'; i++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'RACE', 'Must start marble race automatically after profit reveal');

  // Compare impulse strength of high-profit vs low-profit marble
  const m1 = eng.marbles[0], m2 = eng.marbles[1];
  const vx1Before = m1.vx, vx2Before = m2.vx;
  eng.setInput('m1', { skill: 'impulse', tx: m1.x + 150, ty: m1.y });
  eng.setInput('m2', { skill: 'impulse', tx: m2.x + 150, ty: m2.y });
  assert((m1.vx - vx1Before) > (m2.vx - vx2Before) * 1.4, 'Profit advantage must scale active impulse magnitude');
  assert(m1.turboT > m2.turboT, 'Profit advantage must extend impulse turbo duration');

  // Verify Color Gate blocks non-owner and shatters when owner arrives + elastic marble bounce
  const cg = eng.course.barriers.find(b => b.kind === 'color_gate');
  assert(cg && eng.course.movers.length >= 2 && eng.course.barriers.length >= 4, 'Course must generate movers & interactive barriers');
  const owner = eng.marbles[cg.ownerIdx];
  const blocker = eng.marbles.find(m => m.idx !== cg.ownerIdx);
  const cgMidX = (cg.x1 + cg.x2) * 0.5, cgY = (cg.y1 + cg.y2) * 0.5;
  blocker.x = cgMidX; blocker.y = cgY - 22; blocker.vx = 0; blocker.vy = 260;
  for (let i = 0; i < 6; i++) eng.step(0.033);
  assert.strictEqual(cg.opened, false, 'Non-owner marble must not break color_gate immediately');
  owner.x = cgMidX; owner.y = cgY - 12; owner.vy = 200;
  for (let i = 0; i < 4 && !cg.opened; i++) eng.step(0.033);
  assert.strictEqual(cg.opened, true, 'Owner marble hitting color_gate must shatter it open');

  // Verify Sabotage flips a nearby fork gate and respects range cap
  const fg = eng.course.flipGates[0];
  const dirBefore = fg.dir;
  m1.x = fg.x; m1.y = fg.y - 120;
  m1.energy = 100; m1.skillCds.sabotage = 0;
  eng.setInput('m1', { skill: 'sabotage', tx: fg.x, ty: fg.y });
  assert.strictEqual(fg.dir, -dirBefore, 'Sabotage skill must flip nearest fork gate in range');

  // Verify No-Skills mode blocks active skills and grants 0 starting shields/energy, plus anti-stuck noProgT rescue
  const noSkEng = new MarbleRaceEngine({ seed: 4409, duration: 150, skillsEnabled: false });
  noSkEng.initMatch([
    { id: 'n1', name: 'NoSk1', color: '#e11d48', isBot: false },
    { id: 'n2', name: 'NoSk2', color: '#2563eb', isBot: false }
  ]);
  for (let i = 0; i < 160 && noSkEng.phase !== 'RACE'; i++) noSkEng.step(0.05);
  assert.strictEqual(noSkEng.skillsEnabled, false);
  assert.strictEqual(noSkEng.marbles[0].shields, 0, 'No-skills mode must grant 0 shields');
  noSkEng.marbles[0].energy = 100;
  const vxBeforeNoSk = noSkEng.marbles[0].vx;
  noSkEng.setInput('n1', { skill: 'impulse', tx: 700, ty: noSkEng.marbles[0].y });
  assert.strictEqual(noSkEng.marbles[0].vx, vxBeforeNoSk, 'Skills must stay strictly disabled in No-Skills mode');

  // Oscillating marble with zero downward progress must get rescued by noProgT within 5.5s
  const stuckM = noSkEng.marbles[0];
  stuckM.maxY = stuckM.y; stuckM.waitingBarrier = false; stuckM.ghostT = 0; stuckM.noProgT = 4.75;
  stuckM.vx = 45; stuckM.vy = -10;
  noSkEng.step(0.1);
  assert(stuckM.ghostT > 0.2, 'Marble oscillating without downward progress must trigger automatic anti-stuck rescue');

  // Verify full race completion & ~2 minute duration with zero stuck/NaN across 3 seeds
  for (const sd of [1001, 2002, 3003]) {
    const rEng = new MarbleRaceEngine({ seed: sd, duration: 165 });
    rEng.initMatch([
      { id: 'b1', name: 'B1', color: '#e11d48', isBot: true },
      { id: 'b2', name: 'B2', color: '#2563eb', isBot: true },
      { id: 'b3', name: 'B3', color: '#16a34a', isBot: true },
      { id: 'b4', name: 'B4', color: '#eab308', isBot: true }
    ]);
    for (let f = 0; f < 5600 && rEng.phase !== 'FINISHED'; f++) rEng.step(0.033);
    assert.strictEqual(rEng.phase, 'FINISHED', `Seed ${sd} must complete cleanly`);
    assert(rEng.marbles.every(m => Number.isFinite(m.x) && Number.isFinite(m.y) && m.finished), `Seed ${sd} all marbles must finish without getting stuck or NaN`);
    const firstT = Math.min(...rEng.marbles.map(m => m.finishTime));
    assert(firstT >= 65 && firstT <= 155, `Seed ${sd} finish pacing (~2 min) realistic: ${firstT}s`);
  }

  // Client VM draw + HUD + verdict smoke test
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : (k === 'measureText' ? () => ({ width: 42 }) : noop)) });
  const bar = { innerHTML: '', querySelectorAll: () => [] };
  const sbx = {
    window: {
      PencilApp: {
        $: () => ({ textContent: '', classList: { remove: noop } }),
        escapeHtml: s => String(s || ''), send: noop, ctx: ctxStub, Shared,
        state: { myId: 'm1', gameMode: 'marble_race', roomStatus: 'PLAYING', marbleTrack: eng.getInitPayload().marbleTrack, modeState: { marbleCamY: 0 }, sketchFrame: 0 },
        registerMode: (id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>',
        sketchIcons: { getHatchPattern: () => null, drawTape: noop }, drawSketchIcon: noop
      }
    },
    Math, Number, Array, Object, String, Boolean, Map
  };
  sbx.window.window = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMarbleTraps.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMarbleTrack.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMarbleActors.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/marbleUi.js'), 'utf8'), sbx);
  const snap = eng.getSnapshot('m1');
  sbx.window.PencilApp._drv.mountHud(bar);
  sbx.window.PencilApp._drv.updateHud(snap, bar);
  sbx.window.PencilApp.drawMarbleScene(0.016, 1.0, snap);
  const gHtml = sbx.window.PencilApp._drv.renderGameOverHtml({
    ruleName: 'Максимум', champion: eng.marbles[0], loser: eng.marbles[1],
    standings: eng.marbles.map((m, i) => ({ rank: i + 1, name: m.name, color: m.color, roll: m.roll, profitRank: m.profitRank, skillMult: m.skillMult, pct: 100, finishTime: 112, isLoser: i === 1 }))
  });
  assert(gHtml.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runMarbleTests };
