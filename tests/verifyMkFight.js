'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { MkBracket } = require('../server/mkBracket');
const { MkEngine } = require('../server/mkEngine');

function runMkFightTests() {
  console.log('2n. Checking 2D MK Tournament (6 fighters, Double-Elimination bracket, reset, parry & 2D UI)...');
  assert.strictEqual(Shared.MK_FIGHTERS.length, 6, 'Must define all 6 sketched MK fighters');

  // N=3 Double-Elimination Bracket progression + GF bracket reset
  const br3 = new MkBracket([
    { id: 'p1', name: 'A', color: '#e11d48', mkFighterId: 'scorpion', isBot: false },
    { id: 'p2', name: 'B', color: '#2563eb', mkFighterId: 'subzero', isBot: true },
    { id: 'p3', name: 'C', color: '#16a34a', mkFighterId: 'raiden', isBot: true }
  ]);
  const m1 = br3.nextMatch();
  assert(m1 && m1.tier === 'UB', 'First match must be Upper Bracket');
  br3.recordResult(m1.pA.id, m1.pB.id, m1.tier, m1.tag); // loser -> LB
  const m2 = br3.nextMatch();
  assert(m2 && m2.tier === 'UB', 'Remaining undefeated pair must fight UB Final');
  br3.recordResult(m2.pA.id, m2.pB.id, m2.tier, m2.tag); // second loser -> LB (now 2 in LB)
  const m3 = br3.nextMatch();
  assert.strictEqual(m3.tier, 'LB', 'Two LB players must fight elimination match');
  const firstElimId = m3.pB.id;
  br3.recordResult(m3.pA.id, m3.pB.id, m3.tier, m3.tag); // pB eliminated first -> rank #3 (orders!)
  const gf1 = br3.nextMatch();
  assert.strictEqual(gf1.tier, 'GF', '1 UB vs 1 LB must trigger Grand Final');
  const ubChampId = gf1.pA.id, lbChalId = gf1.pB.id;
  br3.recordResult(lbChalId, ubChampId, gf1.tier, gf1.tag); // LB winner resets bracket!
  assert.strictEqual(br3.bracketResetPending, true, 'LB winner beating UB champion must trigger Bracket Reset');
  const gf2 = br3.nextMatch();
  assert(gf2 && gf2.tier === 'GF', 'Grand Final Reset match must follow');
  br3.recordResult(gf2.pA.id, gf2.pB.id, gf2.tier, gf2.tag);
  assert.strictEqual(br3.championId, gf2.pA.id, 'Reset GF must crown true champion');
  const standings = br3.getStandings();
  assert.strictEqual(standings[standings.length - 1].id, firstElimId, 'First eliminated from LB must place dead last (orders!)');

  // N=4 & N=2 brackets finish cleanly
  for (const n of [2, 4]) {
    const ps = Array.from({ length: n }, (_, i) => ({ id: `k${i}`, name: `K${i}`, color: '#111', isBot: true }));
    const br = new MkBracket(ps);
    let safety = 0;
    while (!br.championId && safety++ < 25) {
      const nxt = br.nextMatch();
      if (!nxt) break;
      br.recordResult(nxt.pA.id, nxt.pB.id, nxt.tier, nxt.tag);
    }
    assert(br.championId, `Double-elimination bracket for N=${n} must finish cleanly`);
  }

  // Parallel tournament waves (N=4 runs 2 UB matches on wave 1, then UB+LB simultaneously on wave 2!)
  const br4 = new MkBracket([
    { id: 'w1', name: 'W1', color: '#111' }, { id: 'w2', name: 'W2', color: '#222' },
    { id: 'w3', name: 'W3', color: '#333' }, { id: 'w4', name: 'W4', color: '#444' }
  ]);
  const wave1 = br4.nextWave();
  assert.strictEqual(wave1.length, 2, 'N=4 Wave 1 must launch 2 UB matches in parallel');
  wave1.forEach(m => br4.recordResult(m.pA.id, m.pB.id, m.tier, m.tag, m.seq));
  const wave2 = br4.nextWave();
  assert.strictEqual(wave2.length, 2, 'N=4 Wave 2 must launch UB Final + LB R1 simultaneously');
  assert.deepStrictEqual(wave2.map(w => w.tier), ['UB', 'LB']);
  let safeW = 0;
  wave2.forEach(m => br4.recordResult(m.pA.id, m.pB.id, m.tier, m.tag, m.seq));
  while (!br4.championId && safeW++ < 10) {
    const w = br4.nextWave();
    if (!w.length) break;
    w.forEach(m => br4.recordResult(m.pA.id, m.pB.id, m.tier, m.tag, m.seq));
  }
  assert(br4.championId, 'Parallel N=4 tournament must crown champion cleanly');

  const br6 = new MkBracket([1, 2, 3, 4, 5, 6].map(i => ({ id: `s${i}`, name: `S${i}`, color: '#111' })));
  assert.strictEqual(br6.nextWave(false).length, 3, 'N=6 Wave 1 must launch 3 matches in parallel');

  // Parry stun + full 2D bot match completion
  const eng = new MkEngine({
    pA: { id: 'a1', name: 'Scorp', color: '#f59e0b', mkFighterId: 'scorpion', seed: 1 },
    pB: { id: 'b1', name: 'Sub', color: '#0284c7', mkFighterId: 'subzero', seed: 2 },
    tag: 'Test'
  }, { roundsToWin: 2 });
  for (let s = 0; s < 35 && eng.phase !== 'FIGHT'; s++) eng.step(0.05);
  assert.strictEqual(eng.phase, 'FIGHT');
  eng.fighters[0].x = 500; eng.fighters[1].x = 560;
  eng.setInput('b1', { block: true });
  eng.step(0.02); // starts parry window (parryT = 0.18s)
  eng.setInput('a1', { light: true });
  for (let s = 0; s < 6; s++) eng.step(0.03);
  assert(eng.fighters[0].hitstunT > 0, 'Timed block parry must stun attacker');

  // Ensure rapid empty packet before tick does not erase latched edge attacks
  eng.fighters[0].x = 500; eng.fighters[0].y = Shared.MK_CONST.FLOOR_Y; eng.fighters[0].hitstunT = 0; eng.fighters[0].atkT = 0;
  eng.fighters[1].x = 570; eng.fighters[1].y = Shared.MK_CONST.FLOOR_Y; eng.fighters[1].input.block = false;
  const hpBeforeEdge = eng.fighters[1].hp;
  eng.setInput('a1', { mx: 0, light: true });
  eng.setInput('a1', { mx: 0, light: false });
  eng.step(0.033); eng.step(0.033);
  assert(eng.fighters[1].hp < hpBeforeEdge, 'Edge-latched attack must survive follow-up idle input packet');

  // Verify L1 -> L2 -> Uppercut combo chain + Grab beats Block suplex throw
  eng.hitstopT = 0; eng.fighters.forEach(f => { f.atkT = 0; f.atkKind = null; f.hitstunT = 0; f.knockdownT = 0; f.grabbedT = 0; f.hitConfirmed = false; f.chained = false; f.comboHits = 0; f.y = Shared.MK_CONST.FLOOR_Y; f.vx = 0; f.vy = 0; f.input = { mx: 0 }; });
  eng.fighters[0].x = 500; eng.fighters[1].x = 560;
  eng.setInput('a1', { light: true }); eng.step(0.04);
  eng.setInput('a1', { heavy: true });
  for (let s = 0; s < 8; s++) eng.step(0.035);
  assert(eng.fighters[0].comboHits >= 2 && eng.fighters[1].vy < -200, 'Light->Heavy cancel must chain 2+ combo & launch enemy');
  eng.fighters[0].x = 500; eng.fighters[0].y = Shared.MK_CONST.FLOOR_Y; eng.fighters[0].atkT = 0; eng.fighters[0].grabCd = 0;
  eng.fighters[1].x = 550; eng.fighters[1].y = Shared.MK_CONST.FLOOR_Y; eng.fighters[1].hitstunT = 0; eng.fighters[1].knockdownT = 0;
  eng.setInput('b1', { block: true }); eng.setInput('a1', { grab: true });
  const hpBeforeGrab = eng.fighters[1].hp;
  for (let s = 0; s < 16; s++) eng.step(0.035);
  assert(eng.fighters[1].hp <= hpBeforeGrab - 15, 'Grab must defeat active block and deal full throw slam damage');

  // Complete full Best-of-3 match cleanly
  const botMatch = new MkEngine({
    pA: { id: 'm1', name: 'M1', color: '#111', mkFighterId: 'raiden', seed: 1, isBot: true },
    pB: { id: 'm2', name: 'M2', color: '#222', mkFighterId: 'jax', seed: 2, isBot: true },
    tag: 'Bots'
  }, { roundsToWin: 2 });
  for (let s = 0; s < 3000 && botMatch.phase !== 'FINISHED'; s++) botMatch.step(0.05);
  assert.strictEqual(botMatch.phase, 'FINISHED', 'MK Best-of-3 bot fight must reach FINISHED');
  assert(botMatch.winnerId && botMatch.loserId);

  // Canvas 2D + UI VM smoke test
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const els = {
    modeHudBar: { innerHTML: '', classList: { toggle: noop }, appendChild: noop },
    hudMyStats: { textContent: '' }, hudPhaseBadge: { textContent: '', classList: { remove: noop } },
    mkBtnL: {}, mkBtnH: {}, mkBtnG: { disabled: false, textContent: '' }, mkBtn1: { disabled: false, textContent: '' }, mkBtn2: { disabled: false, textContent: '' }
  };
  const sbx = {
    document: { createElement: () => ({ id: '', style: {}, dataset: {}, innerHTML: '', querySelectorAll: () => [] }) },
    window: {
      PencilApp: {
        $: id => els[id] || null, escapeHtml: s => String(s || ''), send: noop, ctx: ctxStub,
        keys: new Set(), state: { myId: 'm1', gameMode: 'mk_fight', roomStatus: 'PLAYING', modeState: {}, sketchFrame: 0 },
        registerMode: (id, d) => { sbx.window.PencilApp._drv = d; },
        renderVerdictShell: () => 'ЗАКАЗЫВАЕТ', buildStandingsTable: () => '<table></table>', Shared
      }
    },
    performance: { now: () => 500 }, Math, Date, Number, Array, Object, String, Boolean
  };
  sbx.window.window = sbx.window; sbx.self = sbx.window;
  vm.createContext(sbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMkFx.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMkWarrior.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawMkFight.js'), 'utf8'), sbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/mkUi.js'), 'utf8'), sbx);
  const snap = { ...botMatch.getSnapshot(), arenaIdx: 0, totalArenas: 2, arenas: [{ idx: 0, phase: 'FIGHT', aName: 'M1', bName: 'M2', aHp: 80, bHp: 60 }, { idx: 1, phase: 'FINISHED', aName: 'X', bName: 'Y', winnerName: 'X' }], bracket: br3.getSummary() };
  sbx.window.PencilApp._drv.mountHud(els.modeHudBar);
  sbx.window.PencilApp._drv.updateHud(snap);
  sbx.window.PencilApp.drawMkFightScene(snap, 1.0, 0.03);
  const html = sbx.window.PencilApp._drv.renderGameOverHtml({
    champion: snap.fighters[0], loser: snap.fighters[1], standings: snap.fighters.map((f, i) => ({ ...f, rank: i + 1, isLoser: i === 1 })), orderSuggestion: 'Бургер'
  });
  assert(html.includes('ЗАКАЗЫВАЕТ'));
}

module.exports = { runMkFightTests };
