'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Shared = require('../shared/constants');
const { dedupName, ownProp, createAuthAndRateGuard } = require('../server/wsSecurity');
const { ScamLineEngine } = require('../server/scamEngine');
const { MarbleRaceEngine } = require('../server/marbleEngine');
const { tryUseSkill } = require('../server/marbleSkills');
const { RaceEngine } = require('../server/raceEngine');
const { stepRacerPhysics } = require('../server/racePhysics');
const { KothEngine } = require('../server/kothEngine');
const { FootballEngine } = require('../server/footballEngine');
const { MindLuckEngine } = require('../server/mindLuckEngine');
const { BoardEngine } = require('../server/boardEngine');
const { createRoomManager } = require('../server/roomManager');
const { attachWebSocketHandlers } = require('../server/wsHandlers');
const { finishMatch } = require('../server/modeRunner');

function runAuditFixTests() {
  console.log('6. Checking r39 security, logic, secret-leak & rendering audit fixes...');

  // 1. pickFinalChampionAndLoser never crowns loser as champion & respects scoreFn
  const pl = [{ id: 'a', score: 10 }, { id: 'b', score: 100 }, { id: 'c', score: 50 }];
  const ranked = [pl[1], pl[2], pl[0]];
  for (let i = 0; i < 20; i++) {
    const out = Shared.pickFinalChampionAndLoser(pl, ranked, null, p => p.score);
    assert.strictEqual(out.champion.id, 'b', 'Top scorer must be champion');
    assert.strictEqual(out.loser.id, 'a', 'Bottom scorer must be loser');
    assert.notStrictEqual(out.champion.id, out.loser.id, 'Champion must never equal loser');
  }

  // 2. wsSecurity: dedupName, ownProp prototype guard, admin brute-force lockout
  const pMap = new Map([['p1', { name: 'Alice' }]]);
  assert.strictEqual(dedupName(pMap, 'p2', 'Alice'), 'Alice #2', 'Duplicate name must deduplicate instead of kick');
  assert.strictEqual(dedupName(pMap, 'p2', 'Bo\u202Eb\x00'), 'Bob', 'Control/bidi chars must be stripped');
  assert.strictEqual(ownProp(Shared.GAME_MODES_BY_ID, 'constructor'), false, 'Prototype keys must be rejected');
  assert.strictEqual(ownProp(Shared.GAME_MODES_BY_ID, 'arena'), true);
  const g = createAuthAndRateGuard();
  for (let i = 0; i < 4; i++) assert.strictEqual(g.checkAdminLogin('1.2.3.4', 'bad', 'bad', 1000).ok, false);
  const fifth = g.checkAdminLogin('1.2.3.4', 'bad', 'bad', 1000);
  assert.strictEqual(fifth.locked, true, '5th failed login must trigger lockout');
  assert.strictEqual(g.checkAdminLogin('1.2.3.4', 'sas', 'tat', 2000).ok, false, 'Locked IP must stay blocked');

  // 3. Scam Line anonymous call must mask partnerId & senderId
  const sc = new ScamLineEngine({ roundsTotal: 1 });
  sc.initMatch([{ id: 'h1', name: 'A', color: '#111111' }, { id: 'h2', name: 'B', color: '#222222' }]);
  sc.mod = { id: 'anon', name: 'Анон', anon: true, mult: 1 };
  sc._finalizeAllPairsAndStartChat();
  sc.setInput('h1', { action: 'chat', text: 'secret' });
  sc.setInput('h2', { action: 'chat', text: 'reply' });
  const scSnap = sc.getSnapshot('h1');
  assert.strictEqual(scSnap.myPair.partnerId, null, 'Anon mode must mask partnerId');
  const partnerMsg = scSnap.myPair.chat.find(m => m.text === 'reply');
  assert.strictEqual(partnerMsg.senderId, 'anon_partner', 'Anon mode must mask partner senderId');

  // 4. Marble Race: getInitPayload hides rule/profit during ROLL; prototype skill rejected
  const mb = new MarbleRaceEngine({ duration: 120, skillsEnabled: true });
  mb.initMatch([{ id: 'm1', name: 'A', color: '#e11d48' }, { id: 'm2', name: 'B', color: '#2563eb' }]);
  assert.strictEqual(mb.phase, 'ROLL');
  assert.strictEqual(mb.getInitPayload().marbleTrack.rule, null, 'Rule must stay hidden during ROLL');
  mb.phase = 'RACE';
  assert.strictEqual(tryUseSkill(mb, mb.marbles[0], 'toString', 0, 0), false, 'Prototype skill key must be rejected');
  assert(Number.isFinite(mb.marbles[0].energy), 'Marble energy must stay finite');

  // 5. Race: waiting > 3s behind start line must NOT increment lap
  const rc = new RaceEngine({ lapsTotal: 2, duration: 90 });
  rc.initRace([{ id: 'r1', name: 'A', color: '#ef4444' }, { id: 'r2', name: 'B', color: '#3b82f6' }]);
  rc.elapsed = 10;
  const r0 = rc.racers[0];
  const sp0 = rc.track.samples[0];
  r0.x = sp0.x; r0.y = sp0.y;
  stepRacerPhysics(rc, r0, { throttle: 0, steer: 0 }, 0.033);
  assert.strictEqual(r0.lap, 1, 'First line crossing must NOT skip lap 1');
  assert.strictEqual(r0.hasStarted, true, 'First crossing must mark hasStarted');

  // 6. KOTH: non-mutating getSnapshot, outer-ring drop pruning, prevZ floor sweep, knockback clamp
  const kt = new KothEngine({ duration: 60 });
  kt.initMatch([{ id: 'k1', name: 'A', color: '#ef4444' }, { id: 'k2', name: 'B', color: '#3b82f6' }]);
  kt.events.push({ type: 'koth_hit' });
  assert.strictEqual(kt.getSnapshot().events.length, 1);
  assert.strictEqual(kt.getSnapshot().events.length, 1, 'getSnapshot must not drain events');
  kt.orbs.push({ id: 99, kind: 'shield', x: 350, y: 0, z: 10 });
  kt.timeLeft = 10;
  kt.step(0.033);
  assert(kt.orbs.every(o => Math.hypot(o.x, o.y) <= Shared.KOTH_CONST.MID_R - 18), 'Outer-ring orbs must be pruned after collapse');
  kt.applyKnock(kt.players[0], 5000, 5000, 2000, kt.players[1]);
  assert(Math.abs(kt.players[0].vx) <= 850 && kt.players[0].vz <= 620, 'KOTH knockback must be clamped');

  // 7. Football: winning team strictly above losing team; Board pos clamped to CELLS-1; MindLuck validates act
  const fb = new FootballEngine({ duration: 60 });
  fb.initMatch([{ id: 'f1', name: 'WinZero', color: '#2563eb' }, { id: 'f2', name: 'LoseHigh', color: '#dc2626' }]);
  fb.scoreBlue = 1; fb.scoreRed = 0;
  fb.players[0].team = 'BLUE'; fb.players[0].score = 0;
  fb.players[1].team = 'RED'; fb.players[1].score = 500;
  assert.strictEqual(fb.getRankedStandings()[0].id, 'f1', 'Winning team must outrank losing team regardless of individual points');

  const bd = new BoardEngine({ roundsTotal: 3 });
  bd.initMatch([{ id: 'b1', name: 'A', color: '#111111' }, { id: 'b2', name: 'B', color: '#222222' }]);
  bd.players[0].pos = Shared.BOARD_CFG.CELLS - 1;
  bd._beginHopPhase();
  assert(bd.players.every(p => p.pos >= 0 && p.pos < Shared.BOARD_CFG.CELLS), 'Board pos must stay inside [0, CELLS-1]');

  const ml = new MindLuckEngine({ roundsTotal: 3 });
  ml.initMatch([{ id: 'u1', name: 'A', color: '#111111' }, { id: 'u2', name: 'B', color: '#222222' }]);
  ml.roundType = 'heist'; ml.phase = 'PICK';
  ml.setInput('u1', { act: 'invalid_exploit' });
  assert.strictEqual(ml.players[0].choice, null, 'MindLuck heist must reject unknown act');

  // 8. p2pCodec chunk assembler: clean order eviction & reject mismatched total
  const root = path.resolve(__dirname, '..');
  const codecSbx = { window: { PencilApp: {} }, TextEncoder, Math, Number, Array, Map, Object, String, Boolean };
  vm.createContext(codecSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/p2pCodec.js'), 'utf8'), codecSbx);
  const asm = codecSbx.window.PencilApp.p2pCodec.createChunkAssembler();
  const got = [];
  asm.onRaw('\u0001C:1:0:2:ab', r => got.push(r));
  asm.onRaw('\u0001C:1:1:3:cd', r => got.push(r)); // mismatched total must abort entry cleanly
  asm.onRaw('\u0001C:1:1:2:ef', r => got.push(r));
  assert.strictEqual(got.length, 0, 'Mismatched chunk total must discard poisoned assembly');

  // 9. looseInk cache key includes vertex geometry (distinct sprites for distinct coords)
  const makeCnv = () => ({ width: 0, height: 0, getContext: () => ({ scale() {}, translate() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, fillRect() {}, strokeRect() {}, drawImage() {} }) });
  const inkSbx = {
    window: { PencilApp: { $: () => ({ getContext: () => makeCnv().getContext() }), state: { gameMode: 'arena' }, particles: [], mouse: {}, touchState: {}, Shared } },
    document: { createElement: makeCnv }, Math, Map, Object, String, Number, Array, Boolean
  };
  vm.createContext(inkSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/sketchEngine.js'), 'utf8'), inkSbx);
  const s1 = inkSbx.window.PencilApp.looseInk([[0, 0], [10, 0], [10, 10], [0, 10]], '#dc2626', 805, 0);
  const s2 = inkSbx.window.PencilApp.looseInk([[40, 0], [60, 0], [60, 20], [40, 20]], '#dc2626', 805, 0);
  assert.notStrictEqual(s1, s2, 'looseInk must not collide across different vertex geometry');

  // 10. r43: reconnecting during GAME_OVER must not lock user as spectator or block return_to_lobby
  const bcast = [];
  const rm = createRoomManager(m => bcast.push(m));
  let onConn = null;
  const sent = [];
  attachWebSocketHandlers({ wss: { on: (ev, fn) => { if (ev === 'connection') onConn = fn; } }, roomMgr: rm, sendTo: (_ws, m) => sent.push(m) });
  finishMatch({ room: rm.room, broadcast: m => bcast.push(m), result: { mode: 'arena', loser: { name: 'X' } } });
  assert.strictEqual(rm.room.status, 'GAME_OVER');
  assert.strictEqual(rm.room.gameOverLeft, 45, 'GAME_OVER must start 45s auto-reset countdown');
  assert(rm.room.gameOverTimer !== null, 'GAME_OVER timer must be scheduled');
  const handlers = {};
  const fakeWs = { readyState: 1, on: (ev, fn) => { handlers[ev] = fn; }, send: () => {}, close: () => {}, terminate: () => {} };
  onConn(fakeWs, { socket: { remoteAddress: '127.0.0.1' } });
  const hs = sent.find(m => m.type === 'handshake');
  assert.strictEqual(hs.isSpectator, false, 'Joining during GAME_OVER must NOT trap user as spectator');
  assert.strictEqual(hs.gameOverLeft, 45, 'Handshake must include remaining GAME_OVER auto-reset seconds');
  handlers.message(JSON.stringify({ type: 'return_to_lobby' }));
  assert.strictEqual(rm.room.status, 'LOBBY', 'Non-admin player must be able to exit GAME_OVER back to lobby');
  assert.strictEqual(rm.room.gameOverTimer, null, 'Exiting GAME_OVER must clear auto-reset timer');
  assert(bcast.some(m => m.type === 'reset_lobby'), 'Exiting GAME_OVER must broadcast reset_lobby');
}

module.exports = { runAuditFixTests };
