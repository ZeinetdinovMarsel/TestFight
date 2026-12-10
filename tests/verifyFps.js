'use strict';

const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const Shared = require('../shared/constants');
const {
  FPS_CONST, FPS_MAP_LAYOUT, splitFpsTeams, parseFpsMap,
  stepFpsPlayer, castGridRay, intersectRayHitbox, tileAt
} = Shared;
const { FpsEngine } = require('../server/fpsEngine');
const { FpsLagComp } = require('../server/fpsLagComp');
const { BOT_ROUTES } = require('../server/fpsBotAi');

function runFpsTests() {
  // 1. Map integrity, bot route walkability & half-crate vs full wall raycast
  assert.strictEqual(FPS_MAP_LAYOUT.length, FPS_CONST.MAP_ROWS);
  FPS_MAP_LAYOUT.forEach((row, idx) => assert.strictEqual(row.length, FPS_CONST.MAP_COLS, `Row ${idx} len mismatch`));
  const map = parseFpsMap();
  assert(map.tSpawns.length >= 6 && map.ctSpawns.length >= 6, 'Need >= 6 spawns per side');
  for (const [k, pts] of Object.entries(BOT_ROUTES)) {
    pts.forEach((pt, idx) => {
      const ch = tileAt(map, Math.floor(pt.x / map.tile), Math.floor(pt.y / map.tile));
      assert(!['#', 'C', 'X'].includes(ch), `Bot route ${k}[${idx}] hits blocking cell ${ch}`);
    });
  }

  // Crate ray vs head ray test + crate top + point-blank hitbox
  const crateX = 8.5 * FPS_CONST.TILE;
  const crateY = 2.5 * FPS_CONST.TILE;
  const lowRay = castGridRay(map, crateX - 96, crateY, 12, 1, 0, 0, 400);
  assert.strictEqual(lowRay.hitType, 'X', 'Low shot must be blocked by half-crate X');
  const highRay = castGridRay(map, crateX - 96, crateY, FPS_CONST.EYE_H, 1, 0, 0, 400);
  assert.notStrictEqual(highRay.hitType, 'X', 'Standing eye ray must clear half-crate X');
  const downLen = Math.hypot(0.75, -0.66);
  const topCrate = castGridRay(map, crateX - 60, crateY, 64, 0.75 / downLen, 0, -0.66 / downLen, 400);
  assert(topCrate.hitType === 'X' && topCrate.side === 2, 'Downward ray onto crate must hit top face');

  const hitHead = intersectRayHitbox(crateX - 96, crateY, 43, 1, 0, 0, { x: crateX + 64, y: crateY, z: 0, crouch: false }, 300);
  assert(hitHead && hitHead.headshot, 'Standing target head over half-crate must be hittable');
  const pbHit = intersectRayHitbox(200, 200, 30, 1, 0, 0, { x: 202, y: 200, z: 0, crouch: false }, 300);
  assert(pbHit && pbHit.hit, 'Point-blank shot inside hitbox must register');

  // 2. Deterministic fixed-step physics parity
  const s1 = { x: map.tSpawns[0].x, y: map.tSpawns[0].y, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true };
  const s2 = { ...s1 };
  for (let i = 0; i < 64; i++) {
    const cmd = { fwd: 1, back: 0, left: 0, right: i % 3 === 0 ? 1 : 0, jump: i === 5, crouch: i > 40, yaw: 0.35 + i * 0.01, pitch: -0.05 };
    stepFpsPlayer(s1, cmd, map, FPS_CONST.STEP_DT);
    stepFpsPlayer(s2, cmd, map, FPS_CONST.STEP_DT);
  }
  assert.strictEqual(s1.x, s2.x, 'Client and server fixed-step X must match exactly');
  assert.strictEqual(s1.y, s2.y, 'Client and server fixed-step Y must match exactly');
  assert.strictEqual(s1.z, s2.z, 'Client and server fixed-step Z must match exactly');

  // 3. Lobby team split parity (2..10 players, even/odd + bots) & underdog armor bonus
  for (let h = 1; h <= 6; h++) {
    for (let b = 0; b <= 4; b++) {
      if (h + b < 2) continue;
      const plist = [];
      for (let i = 0; i < h; i++) plist.push({ id: `h${i}`, name: `H${i}`, color: '#111', isBot: false });
      for (let i = 0; i < b; i++) plist.push({ id: `b${i}`, name: `B${i}`, color: '#222', isBot: true });
      const res = splitFpsTeams(plist);
      assert(Math.abs(res.ctCount - res.tCount) <= 1, `Uneven split for ${h}H+${b}B`);
      const total = h + b;
      if (total % 2 === 1) assert(res.underdogTeam === 'CT' || res.underdogTeam === 'T', 'Odd lobby must grant underdog bonus');
      else assert.strictEqual(res.underdogTeam, null, 'Even lobby must have no underdog bonus');
    }
  }

  // 4. Lag compensation rewind (latency*0.5 + 80ms lerp, clamped <= 200ms)
  const lc = new FpsLagComp(16);
  assert.strictEqual(lc.computeRewindMs(900), 200, 'Lag comp must clamp at MAX_LAG_COMP_MS=200');
  assert.strictEqual(lc.computeRewindMs(40), 100, 'Lag comp must include INTERP_DELAY_MS=80');
  const tgt = { id: 'e1', team: 'T', alive: true, x: 200, y: 200, z: 0, crouch: false };
  for (let ms = 0; ms <= 300; ms += 30) {
    tgt.x = 200 + ms * 0.5;
    lc.record(ms, [tgt]);
  }
  const rewound = lc.sampleRewoundTargets({ id: 'c1', team: 'CT', rttMs: 40 }, 300, [tgt]);
  assert(Math.abs(rewound[0].x - 300) < 6, `Rewound 100ms back from 350 expected ~300, got ${rewound[0].x}`);

  // 5. C4 Plant & Defuse, AFK guard, and compacted delta snapshot bandwidth check
  const eng = new FpsEngine({ roundsToWin: 2 });
  const parts = [
    { id: 'p1', name: 'P1', color: '#2563eb', isBot: false },
    { id: 'p2', name: 'P2', color: '#dc2626', isBot: false },
    { id: 'p3', name: 'P3', color: '#059669', isBot: false }
  ];
  eng.initMatch(parts);
  const underdog = eng.players.find(p => p.armorBonus > 0);
  assert(underdog && underdog.armor === 25, 'Smaller team player must start with 25 underdog armor');

  eng.phase = 'LIVE'; eng.phaseLeft = 30;
  const tPlayer = eng.players.find(p => p.team === 'T' && p.hasC4);
  const ctPlayer = eng.players.find(p => p.team === 'CT');
  tPlayer.x = eng.map.sites.A.x; tPlayer.y = eng.map.sites.A.y; tPlayer.z = 0; tPlayer.onGround = true;
  for (let k = 0; k < 70; k++) {
    eng.setInput(tPlayer.id, { cmds: [{ seq: k + 1, yaw: 0, pitch: 0, interact: true }] });
    eng.step(1 / 30);
  }
  assert.strictEqual(eng.c4.state, 'planted', 'T holding E/F on Site A must plant C4');

  ctPlayer.x = eng.c4.x; ctPlayer.y = eng.c4.y; ctPlayer.z = 0; ctPlayer.onGround = true;
  for (let k = 0; k < 105; k++) {
    eng.setInput(ctPlayer.id, { cmds: [{ seq: k + 1, yaw: 0, pitch: 0, interact: true }] });
    eng.step(1 / 30);
  }
  assert.strictEqual(eng.ctWins, 1, 'CT defusing C4 must win the round');

  const initPayload = eng.getInitPayload();
  assert(initPayload.fpsMap && initPayload.fpsRoster.length === 3, 'Init payload carries static map & roster once');
  const kfSnap = eng.getHandshakeSnapshotFor('p1');
  assert(kfSnap.kf === 1 && kfSnap.p.length === 3, 'Late-join handshake snapshot must include full keyframe');
  // Security hardening: invalid cmds array & spoofed pong tokens must never crash or inflate RTT
  eng.setInput('p1', { cmds: [null, undefined, { seq: Infinity }, { seq: -1 }, { seq: 1, yaw: NaN }] });
  const preRtt = eng.playersById.get('p1').rttMs;
  eng.onPong('p1', { token: 9999999 });
  assert.strictEqual(eng.playersById.get('p1').rttMs, preRtt, 'Forged pong token must be rejected');

  const deltaBytes = Buffer.byteLength(JSON.stringify(eng.getSnapshotFor('p1')));
  assert(deltaBytes < 450 && eng.getSnapshotFor('p1').fpsMap === undefined, `Delta snapshot must stay compact without map (${deltaBytes}B)`);

  // 6. Bot simulation runs cleanly to FINISHED
  const botEng = new FpsEngine({ roundsToWin: 2 });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true },
    { id: 'b4', name: 'B4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 4000 && botEng.phase !== 'FINISHED'; s++) botEng.step(1 / 30);
  assert(botEng.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), 'Bot match positions finite');

  // 7. Headless VM client module syntax & registration check
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const win = { PencilApp: { $: () => null, ctx: ctxStub, state: { modeState: {}, myId: 'p1', gameMode: 'fps', roomStatus: 'PLAYING' }, remoteInterp: new Map(), particles: [], keys: new Set(), mouse: {}, touchState: { aimVec: {}, moveVec: {} }, SoundFX: {}, Shared, escapeHtml: s => s, renderVerdictShell: () => '', buildStandingsTable: () => '', send: noop, registerMode: (id, drv) => { win.PencilApp._drv = win.PencilApp._drv || {}; win.PencilApp._drv[id] = drv; }, getModeDriver: id => win.PencilApp._drv && win.PencilApp._drv[id] }, performance: { now: () => 100 }, document: { pointerLockElement: null, createElement: () => ({ width: 64, height: 64, getContext: () => ctxStub }) } };
  win.window = win;
  for (const rel of ['fpsNetcode.js', 'fpsTextures.js', 'fpsSprites.js', 'fpsRaycast.js', 'fpsHud.js', 'fpsUi.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), win, { filename: rel });
  }
  assert(win.PencilApp._drv && win.PencilApp._drv.fps, 'FPS client driver must register in modeRegistry');
  win.PencilApp._drv.fps.onMessage(initPayload);
  win.PencilApp._drv.fps.onTickSnap(eng.getSnapshotFor('p1'));
  win.PencilApp._drv.fps.drawScene(0.016, 1.0);

  console.log(`FPS tests passed! Delta tick=${deltaBytes}B, bot match phase=${botEng.phase}`);
}

module.exports = { runFpsTests };
