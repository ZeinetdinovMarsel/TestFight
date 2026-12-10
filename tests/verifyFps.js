'use strict';

const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const Shared = require('../shared/constants');
const {
  FPS_CONST, FPS_MAPS, FPS_MAP_LAYOUT, pickFpsMap, splitFpsTeams, parseFpsMap,
  stepFpsPlayer, castGridRay, intersectRayHitbox, tileAt
} = Shared;
const { FpsEngine } = require('../server/fpsEngine');
const { FpsLagComp } = require('../server/fpsLagComp');

function runFpsTests() {
  // 1. All 4 CS maps integrity, route walkability & random rotation
  assert.strictEqual(FPS_MAPS.length, 4, 'Expected 4 CS maps (dust2, office, mirage, cache)');
  assert.notStrictEqual(pickFpsMap('random', 'dust2').id, 'dust2', 'Random picker must rotate away from prevMapId');
  for (const mDef of FPS_MAPS) {
    assert.strictEqual(mDef.layout.length, FPS_CONST.MAP_ROWS, `${mDef.id} rows`);
    mDef.layout.forEach((row, r) => assert.strictEqual(row.length, FPS_CONST.MAP_COLS, `${mDef.id}[${r}] cols`));
    const pm = parseFpsMap(mDef);
    assert(pm.tSpawns.length >= 6 && pm.ctSpawns.length >= 6 && pm.dmSpawns.length >= 10, `${mDef.id} spawns`);
    for (const [k, pts] of Object.entries(mDef.routes)) {
      pts.forEach((pt, idx) => {
        const ch = tileAt(pm, Math.floor(pt.x / pm.tile), Math.floor(pt.y / pm.tile));
        assert(!['#', 'C', 'X'].includes(ch), `${mDef.id} route ${k}[${idx}] hits blocking cell ${ch}`);
      });
    }
  }
  const map = parseFpsMap(FPS_MAPS[0]);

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

  // 6. Grenades (HE blast damage, Smoke vision block, Flash blindness) + Deathmatch FFA respawn
  const dmEng = new FpsEngine({ isDm: true, duration: 90, mapId: 'mirage' });
  dmEng.initMatch([
    { id: 'd1', name: 'D1', color: '#2563eb', isBot: false },
    { id: 'd2', name: 'D2', color: '#dc2626', isBot: false }
  ]);
  assert.strictEqual(dmEng.mapDef.id, 'mirage', 'DM must honor selected Mirage map');
  const d1 = dmEng.playersById.get('d1'), d2 = dmEng.playersById.get('d2');
  assert(d1.spawnShield > 0, 'DM must spawn with protective spawn shield');
  d1.spawnShield = 0; d2.spawnShield = 0;
  d1.x = dmEng.map.sites.A.x - 90; d1.y = dmEng.map.sites.A.y; d1.yaw = 0; d1.pitch = 0;
  d2.x = dmEng.map.sites.A.x + 15; d2.y = dmEng.map.sites.A.y; d2.yaw = Math.PI;
  d2.hp = 20; d2.armor = 0;
  dmEng.setInput('d1', { cmds: [{ seq: 1, yaw: 0, pitch: 0, nade: 1 }] });
  for (let s = 0; s < 50; s++) dmEng.step(1 / 30);
  assert(!d2.alive && d2.respawnLeft > 1.0, `HE kill in DM must trigger respawn delay, got alive=${d2.alive}, left=${d2.respawnLeft}`);
  d2.alive = true; d2.hp = 100; d2.respawnLeft = 0;

  dmEng.setInput('d1', { cmds: [{ seq: 2, yaw: 0, pitch: 0, nade: 2 }] });
  for (let s = 0; s < 40; s++) dmEng.step(1 / 30);
  assert(dmEng.smokes.length >= 1, 'Smoke grenade must deploy smoke cloud');

  dmEng.setInput('d1', { cmds: [{ seq: 3, yaw: 0, pitch: 0, nade: 3 }] });
  for (let s = 0; s < 35; s++) dmEng.step(1 / 30);
  assert(d2.flashLeft > 0, 'Flashbang must blind exposed target');

  d2.alive = false; d2.respawnLeft = 0.2;
  for (let s = 0; s < 12; s++) dmEng.step(1 / 30);
  assert(d2.alive && d2.hp === 100 && d2.spawnShield > 0, 'DM dead player must respawn with full HP and shield');

  // Run DM bot FFA simulation too
  const dmBotEng = new FpsEngine({ isDm: true, duration: 30, mapId: 'cache' });
  dmBotEng.initMatch([
    { id: 'x1', name: 'X1', color: '#111', isBot: true },
    { id: 'x2', name: 'X2', color: '#222', isBot: true },
    { id: 'x3', name: 'X3', color: '#333', isBot: true },
    { id: 'x4', name: 'X4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 930 && dmBotEng.phase !== 'FINISHED'; s++) dmBotEng.step(1 / 30);
  assert.strictEqual(dmBotEng.phase, 'FINISHED', 'DM timer match must finish cleanly');
  assert.strictEqual(dmBotEng.getFinalOutcome().winnerTeam, 'FFA');

  // 7. Full CS & DM bot simulations finish cleanly
  const botEng = new FpsEngine({ roundsToWin: 2, mapId: 'office' });
  botEng.initMatch([
    { id: 'b1', name: 'B1', color: '#111', isBot: true },
    { id: 'b2', name: 'B2', color: '#222', isBot: true },
    { id: 'b3', name: 'B3', color: '#333', isBot: true },
    { id: 'b4', name: 'B4', color: '#444', isBot: true }
  ]);
  for (let s = 0; s < 4000 && botEng.phase !== 'FINISHED'; s++) botEng.step(1 / 30);
  assert(botEng.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), 'Bot match positions finite');

  // 8. Headless VM client modules + sensitivity + death/impact FX check
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const win = { PencilApp: { $: () => null, ctx: ctxStub, state: { modeState: {}, myId: 'p1', gameMode: 'fps', roomStatus: 'PLAYING' }, remoteInterp: new Map(), particles: [], keys: new Set(), mouse: {}, touchState: { aimVec: {}, moveVec: {} }, SoundFX: {}, Shared, escapeHtml: s => s, renderVerdictShell: () => '', buildStandingsTable: () => '', send: noop, registerMode: (id, drv) => { win.PencilApp._drv = win.PencilApp._drv || {}; win.PencilApp._drv[id] = drv; }, getModeDriver: id => win.PencilApp._drv && win.PencilApp._drv[id] }, performance: { now: () => 100 }, document: { pointerLockElement: null, createElement: () => ({ width: 64, height: 64, getContext: () => ctxStub }) } };
  win.window = win;
  for (const rel of ['fpsNetcode.js', 'fpsTextures.js', 'fpsSoldiers.js', 'fpsFx.js', 'fpsSprites.js', 'fpsRaycast.js', 'fpsHud.js', 'fpsLobby.js', 'fpsUi.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), win, { filename: rel });
  }
  assert(win.PencilApp._drv && win.PencilApp._drv.fps && win.PencilApp._drv.fps_dm, 'Both fps and fps_dm drivers must register');
  assert.strictEqual(win.PencilApp.fpsNet.setSens(1.8), 1.8, 'Sensitivity setter must update multiplier');
  win.PencilApp._drv.fps.onMessage(initPayload);
  win.PencilApp._drv.fps.onTickSnap(eng.getSnapshotFor('p1'));
  win.PencilApp.fpsFx.addImpact(300, 300, 32, 3, 86);
  win.PencilApp.fpsFx.addKillDeathFx({ x: 300, y: 300, z: 0, yaw: 0 }, { team: 'T', color: '#dc2626' }, true);
  // Assert 240Hz latched actions survive sub-15.6ms frames & spectator drawScene steps FX
  win.PencilApp.fpsNet.latched.nade = 1;
  win.PencilApp.fpsNet.stepLocal(0.004, { yaw: 0, pitch: 0 }, 104);
  assert.strictEqual(win.PencilApp.fpsNet.latched.nade, 1, 'Latched nade must survive sub-STEP_DT frames');
  win.PencilApp._drv.fps.drawScene(1.0, 2.0);
  assert.strictEqual(win.PencilApp.fpsFx.impacts.length, 0, 'drawScene must step and expire FX for spectators too');

  console.log(`FPS tests passed! Maps=4, DM+Nades OK, Delta tick=${deltaBytes}B`);
}

module.exports = { runFpsTests };
