'use strict';

const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const Shared = require('../shared/constants');
const {
  FPS_CONST, FPS_WEAPONS, FPS_WEAPON_SKINS, FPS_GG_LADDER, FPS_MAPS, FPS_SUBMODES, pickFpsMap, splitFpsTeams, parseFpsMap,
  stepFpsPlayer, castGridRay, intersectRayHitbox, tileAt, isTileBlocking, tileHeight, getSprayOffset
} = Shared;
const { FpsEngine } = require('../server/fpsEngine');
const { FpsLagComp } = require('../server/fpsLagComp');

function runFpsTests() {
  // 1. All 4 CS maps integrity, route walkability & random rotation
  assert.strictEqual(FPS_MAPS.length, 4, 'Expected 4 CS maps (dust2, office, mirage, cache)');
  assert.strictEqual(FPS_WEAPON_SKINS.length, 8, 'Expected 8 FPS weapon skins');
  assert.notStrictEqual(pickFpsMap('random', 'dust2').id, 'dust2', 'Random picker must rotate away from prevMapId');
  for (const mDef of FPS_MAPS) {
    assert.strictEqual(mDef.layout.length, FPS_CONST.MAP_ROWS, `${mDef.id} rows`);
    mDef.layout.forEach((row, r) => assert.strictEqual(row.length, FPS_CONST.MAP_COLS, `${mDef.id}[${r}] cols`));
    const pm = parseFpsMap(mDef);
    assert(pm.tSpawns.length >= 6 && pm.ctSpawns.length >= 6 && pm.dmSpawns.length >= 10, `${mDef.id} spawns`);
    for (const [k, pts] of Object.entries(mDef.routes)) {
      let curZ = 0;
      pts.forEach((pt, idx) => {
        if (idx === 0) {
          const ch = tileAt(pm, Math.floor(pt.x / pm.tile), Math.floor(pt.y / pm.tile));
          assert(!['#', '^', 'C', 'D', 'B', 'W', 'X'].includes(ch) && !isTileBlocking(ch, curZ), `${mDef.id} route ${k}[0] hits blocking cell ${ch}`);
          curZ = ch === 'H' ? FPS_CONST.PLAT_H : (ch === '=' ? FPS_CONST.RAMP_H : 0);
          return;
        }
        const prev = pts[idx - 1], n = Math.ceil(Math.hypot(pt.x - prev.x, pt.y - prev.y) / 8);
        for (let s = 1; s <= n; s++) {
          const sc = tileAt(pm, Math.floor((prev.x + (pt.x - prev.x) * (s / n)) / pm.tile), Math.floor((prev.y + (pt.y - prev.y) * (s / n)) / pm.tile));
          assert(!isTileBlocking(sc, curZ), `${mDef.id} route ${k}[${idx - 1}->${idx}] LOS blocked by ${sc} at z=${curZ}`);
          curZ = sc === 'H' ? FPS_CONST.PLAT_H : (sc === '=' ? FPS_CONST.RAMP_H : 0);
        }
      });
    }
    const T = pm.tile; const q = [[Math.floor(pm.tSpawns[0].x / T), Math.floor(pm.tSpawns[0].y / T), 0]];
    const reach = new Set([`${q[0][0]},${q[0][1]}`]);
    while (q.length) {
      const [cx, cy, cz] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= pm.cols || ny >= pm.rows) continue;
        const ch = pm.grid[ny][nx]; if (isTileBlocking(ch, cz)) continue;
        const nz = ch === 'H' ? FPS_CONST.PLAT_H : (ch === '=' ? FPS_CONST.RAMP_H : 0);
        if (!reach.has(`${nx},${ny}`)) { reach.add(`${nx},${ny}`); q.push([nx, ny, nz]); }
      }
    }
    [...pm.tSpawns, ...pm.ctSpawns, pm.sites.A, pm.sites.B].forEach(p => assert(reach.has(`${Math.floor(p.x / T)},${Math.floor(p.y / T)}`), `${mDef.id} unreachable point`));
  }
  const map = parseFpsMap(FPS_MAPS[0]);

  // Multi-height raycast & ramp->platform elevation checks
  assert(tileHeight('^') > tileHeight('#') && tileHeight('B') > tileHeight('W') && tileHeight('W') > tileHeight('X') && tileHeight('=') === FPS_CONST.RAMP_H, 'Height tiers ordered');
  const crateX = 25.5 * FPS_CONST.TILE, crateY = 5.5 * FPS_CONST.TILE;
  assert.strictEqual(tileAt(map, 25, 5), 'X', 'dust2 crate fixture cell');
  assert.strictEqual(castGridRay(map, crateX - 96, crateY, 12, 1, 0, 0, 400).hitType, 'X', 'Low shot blocked by X');
  assert.notStrictEqual(castGridRay(map, crateX - 96, crateY, FPS_CONST.EYE_H, 1, 0, 0, 400).hitType, 'X', 'Eye ray clears X');
  const dl = Math.hypot(0.75, -0.66);
  const topCrate = castGridRay(map, crateX - 60, crateY, 64, 0.75 / dl, 0, -0.66 / dl, 400);
  assert(topCrate.hitType === 'X' && topCrate.side === 2, 'Downward ray onto crate hits top face');
  assert.strictEqual(castGridRay(map, 16.5 * FPS_CONST.TILE, 8.5 * FPS_CONST.TILE, 42, 0.2, 0, -0.98, 120).hitType, 'H', 'Downward shot hits platform H underfoot');
  assert.notStrictEqual(castGridRay(map, 4.5 * FPS_CONST.TILE, 6.2 * FPS_CONST.TILE, 24, 0, 1, 0, 220).hitType, 'A', 'Low ray passes under arch A');
  assert.strictEqual(castGridRay(map, 4.5 * FPS_CONST.TILE, 6.2 * FPS_CONST.TILE, 64, 0, 1, 0, 220).hitType, 'A', 'High ray hits arch A');
  const sRamp = { x: 14.5 * FPS_CONST.TILE, y: 10.5 * FPS_CONST.TILE, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true };
  for (let i = 0; i < 45; i++) stepFpsPlayer(sRamp, { fwd: 1, yaw: 0 }, map, FPS_CONST.STEP_DT);
  assert(sRamp.z >= FPS_CONST.PLAT_H - 1, `Ramp must elevate player onto H platform (z=${sRamp.z})`);

  const hitHead = intersectRayHitbox(crateX - 96, crateY, 43, 1, 0, 0, { x: crateX + 64, y: crateY, z: 0, crouch: false }, 300);
  assert(hitHead && hitHead.headshot, 'Standing target head over half-crate must be hittable');
  const pbHit = intersectRayHitbox(200, 200, 30, 1, 0, 0, { x: 202, y: 200, z: 0, crouch: false }, 300);
  assert(pbHit && pbHit.hit, 'Point-blank shot inside hitbox must register');

  // 2. Deterministic fixed-step physics parity + weapon weight speed difference
  const s1 = { x: map.tSpawns[0].x, y: map.tSpawns[0].y, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true };
  const s2 = { ...s1 }, sKnife = { ...s1 }, sAwp = { ...s1 };
  for (let i = 0; i < 64; i++) {
    const cmd = { fwd: 1, back: 0, left: 0, right: i % 3 === 0 ? 1 : 0, jump: i === 5, crouch: i > 40, yaw: 0.35 + i * 0.01, pitch: -0.05 };
    stepFpsPlayer(s1, cmd, map, FPS_CONST.STEP_DT);
    stepFpsPlayer(s2, cmd, map, FPS_CONST.STEP_DT);
  }
  assert.strictEqual(s1.x, s2.x); assert.strictEqual(s1.y, s2.y); assert.strictEqual(s1.z, s2.z);
  stepFpsPlayer(sKnife, { fwd: 1, yaw: 0, wIdx: 0 }, map, FPS_CONST.STEP_DT);
  stepFpsPlayer(sAwp, { fwd: 1, yaw: 0, wIdx: 7 }, map, FPS_CONST.STEP_DT);
  assert(sKnife.x > sAwp.x, 'Knife speedMult (1.12) must outpace AWP (0.90)');
  assert.strictEqual(FPS_WEAPONS.length, 8, 'Expected 8 FPS weapons (0..7)');
  assert.strictEqual(FPS_GG_LADDER.length, 8, 'Expected 8-stage Gun Game ladder');
  assert.strictEqual((FPS_SUBMODES || []).length, 5, 'Expected 5 unified CS submodes');
  assert(getSprayOffset(5, 10)[0] > 0.1 && Math.abs(getSprayOffset(5, 10)[1]) > 0.01, 'AK spray pattern lifts and sweeps');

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

  // 5. C4 Plant & Defuse, buy shop, drop/pickup & delta snapshot bandwidth check
  const eng = new FpsEngine({ roundsToWin: 2, mapId: 'dust2' });
  const parts = [
    { id: 'p1', name: 'P1', color: '#2563eb', isBot: false },
    { id: 'p2', name: 'P2', color: '#dc2626', isBot: false },
    { id: 'p3', name: 'P3', color: '#059669', isBot: false }
  ];
  eng.initMatch(parts);
  const underdog = eng.players.find(p => p.armorBonus > 0);
  assert(underdog && underdog.armor === 25, 'Smaller team player must start with 25 underdog armor');
  const tPlayer = eng.players.find(p => p.team === 'T' && p.hasC4);
  const ctPlayer = eng.players.find(p => p.team === 'CT');
  assert.strictEqual(tPlayer.money, 800, 'CS pistol round must start with $800');
  assert.strictEqual(eng.handleAction(tPlayer.id, { action: 'buy', itemId: 'ak' }), false, 'AK ($1200) must fail at $800');
  assert.strictEqual(eng.handleAction(tPlayer.id, { action: 'buy', itemId: 'smg' }), true, 'SMG ($750) must buy in PREP');
  assert.strictEqual(eng.handleAction(tPlayer.id, { action: 'buy', itemId: 'smg' }), false, 'Duplicate owned weapon buy must be rejected');
  assert.strictEqual(tPlayer.money, 50); assert.strictEqual(tPlayer.slots.primary, 3);

  eng.phase = 'LIVE'; eng.phaseLeft = 30;
  tPlayer.x = eng.map.sites.A.x; tPlayer.y = eng.map.sites.A.y; tPlayer.z = 0; tPlayer.onGround = true; tPlayer.mags[3] = 0;
  eng.setInput(tPlayer.id, { cmds: [{ seq: 1, yaw: Math.PI * 4, pitch: 0, drop: true }] });
  eng.step(1 / 30);
  assert(Math.abs(tPlayer.yaw) <= Math.PI + 0.02, '360+ yaw must wrap cleanly to [-PI, PI]');
  assert(tPlayer.slots.primary === null && tPlayer.wIdx === 1, '[Q] drop must vacate primary slot and switch to secondary');
  assert(eng.groundItems.length === 1 && eng.groundItems[0].itemIdx === 3 && eng.groundItems[0].ammo === 0, 'Dropped empty weapon must preserve 0 mag');
  for (let s = 0; s < 30; s++) eng.step(1 / 30);
  tPlayer.x = eng.groundItems[0].x; tPlayer.y = eng.groundItems[0].y;
  eng.step(1 / 30);
  assert(tPlayer.slots.primary === 3 && tPlayer.mags[3] === 0, 'Picking up dropped 0-ammo gun must NOT grant instant reload');

  tPlayer.x = eng.map.sites.A.x; tPlayer.y = eng.map.sites.A.y;
  for (let k = 0; k < 70; k++) {
    eng.setInput(tPlayer.id, { cmds: [{ seq: 10 + k, yaw: 0, pitch: 0, interact: true }] });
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
  assert(deltaBytes < 500 && eng.getSnapshotFor('p1').fpsMap === undefined, `Delta snapshot must stay compact without map (${deltaBytes}B)`);

  // 6. Grenades + DM free buy/respawn + Gun Game ladder + Loot Arena drop/swap
  const dmEng = new FpsEngine({ modeId: 'fps_dm', duration: 90, mapId: 'mirage' });
  dmEng.initMatch([{ id: 'd1', name: 'D1', color: '#2563eb', isBot: false }, { id: 'd2', name: 'D2', color: '#dc2626', isBot: false }]);
  assert.strictEqual(dmEng.mapDef.id, 'mirage');
  const d1 = dmEng.playersById.get('d1'), d2 = dmEng.playersById.get('d2');
  assert(d1.spawnShield > 0 && dmEng.handleAction('d1', { action: 'buy', itemId: 'awp' }) && d1.slots.primary === 7, 'DM free buy swap works');
  d1.spawnShield = 0; d2.spawnShield = 0; d1.x = dmEng.map.sites.A.x + 115; d1.y = dmEng.map.sites.A.y; d1.yaw = Math.PI; d1.pitch = 0;
  d2.x = dmEng.map.sites.A.x + 15; d2.y = dmEng.map.sites.A.y; d2.yaw = 0; d2.hp = 20; d2.armor = 0; d2.flashLeft = 2.5;
  dmEng.setInput('d1', { cmds: [{ seq: 1, yaw: Math.PI, pitch: 0, wIdx: 8, nade: 1 }] });
  for (let s = 0; s < 50; s++) dmEng.step(1 / 30);
  assert(d1.wIdx === 7, 'Quick-throw [G] emptying held nade slot must restore gun');
  assert(!d2.alive && d2.flashLeft === 0 && d2.respawnLeft > 1.0, 'HE kill in DM must clear flashLeft & trigger respawn delay');
  d2.alive = true; d2.hp = 100; d2.respawnLeft = 0;
  d1.alive = false; d1.respawnLeft = 0.2;
  assert(dmEng.handleAction('d1', { action: 'buy', itemId: 'm4' }), 'DM shop must stay usable even during respawn');
  assert(dmEng.handleAction('d1', { action: 'buy', itemId: 'awp' }), 'DM shop can switch back to AWP during respawn');
  dmEng.setInput('d1', { cmds: [{ seq: 2, yaw: Math.PI, pitch: 0, nade: 2 }] });
  for (let s = 0; s < 40; s++) dmEng.step(1 / 30);
  assert(d1.alive && d1.slots.primary === 7, 'DM respawn must preserve bought AWP primary');
  d1.x = dmEng.map.sites.A.x + 115; d1.y = dmEng.map.sites.A.y; d1.yaw = Math.PI; d1.spawnShield = 0;
  dmEng.setInput('d1', { cmds: [{ seq: 3, yaw: Math.PI, pitch: 0, nade: 2 }] });
  for (let s = 0; s < 40; s++) dmEng.step(1 / 30);
  assert(dmEng.smokes.length >= 1, 'Smoke grenade deploys');
  dmEng.setInput('d1', { cmds: [{ seq: 4, yaw: Math.PI, pitch: 0, nade: 3 }] });
  for (let s = 0; s < 35; s++) dmEng.step(1 / 30);
  assert(d2.flashLeft > 0, 'Flashbang blinds target');
  d2.alive = false; d2.respawnLeft = 0.2;
  for (let s = 0; s < 12; s++) dmEng.step(1 / 30);
  assert(d2.alive && d2.hp === 100 && d2.spawnShield > 0, 'DM dead player respawns with shield');

  const ggEng = new FpsEngine({ modeId: 'fps_gg', duration: 120, mapId: 'dust2' });
  ggEng.initMatch([{ id: 'g1', name: 'G1', color: '#2563eb', isBot: false }, { id: 'g2', name: 'G2', color: '#dc2626', isBot: false }]);
  const g1 = ggEng.playersById.get('g1'), g2 = ggEng.playersById.get('g2');
  assert(g1.wIdx === FPS_GG_LADDER[0] && ggEng.handleAction('g1', { action: 'buy', itemId: 'smg' }) === false, 'GG starts ladder[0] and blocks shop');
  g1.spawnShield = 0; g2.spawnShield = 0; g2.ggLevel = 2; g2.hp = 20; g2.armor = 0;
  g1.wIdx = 0; g1.drawCd = 0; g1.fireCd = 0;
  g1.x = ggEng.map.sites.A.x; g1.y = ggEng.map.sites.A.y; g1.yaw = 0; g1.pitch = 0;
  g2.x = g1.x + 36; g2.y = g1.y; g2.yaw = 0;
  ggEng.setInput('g1', { cmds: [{ seq: 1, yaw: 0, pitch: 0, fire: true }] });
  ggEng.step(1 / 30);
  assert(g1.ggLevel === 1 && g1.wIdx === FPS_GG_LADDER[1] && g2.ggLevel === 1, 'GG knife kill promotes killer & demotes victim');
  g1.ggLevel = 7; g1.wIdx = 0; g1.fireCd = 0; g1.drawCd = 0; g2.alive = true; g2.hp = 20; g2.armor = 0; g2.spawnShield = 0;
  ggEng.setInput('g1', { cmds: [{ seq: 2, yaw: 0, pitch: 0, fire: true }] });
  ggEng.step(1 / 30);
  assert.strictEqual(ggEng.phase, 'FINISHED', 'GG final knife kill must win immediately');

  const lootEng = new FpsEngine({ modeId: 'fps_loot', duration: 40, mapId: 'dust2' });
  lootEng.initMatch([
    { id: 'l1', name: 'L1', color: '#111', isBot: false },
    { id: 'l2', name: 'L2', color: '#222', isBot: true },
    { id: 'l3', name: 'L3', color: '#333', isBot: true }
  ]);
  const l1 = lootEng.playersById.get('l1');
  assert(l1.wIdx === 0 && l1.slots.primary === null && l1.armor === 0 && lootEng.groundItems.length >= 8, 'Loot spawns knife-only with scattered loot');
  const wPick = lootEng.groundItems.find(it => it.kindCode === 0 && FPS_WEAPONS[it.itemIdx].slot === 'primary');
  assert(wPick, 'Loot arena must spawn primary weapons');
  const swapIdx = wPick.itemIdx === 7 ? 5 : 7;
  l1.x = wPick.x; l1.y = wPick.y; l1.spawnShield = 0; lootEng.step(1 / 30);
  assert.strictEqual(l1.slots.primary, wPick.itemIdx, 'Walking over ground weapon equips empty primary');
  lootEng.groundItems.push({ id: 999, kindCode: 0, itemIdx: swapIdx, ammo: 5, x: l1.x, y: l1.y, z: 4, vx: 0, vy: 0, vz: 0, ownerId: null, lockUntil: 0 });
  lootEng.setInput('l1', { cmds: [{ seq: 1, yaw: 0, pitch: 0, interact: true }] });
  lootEng.step(1 / 30);
  assert.strictEqual(l1.slots.primary, swapIdx, '[E] manual swap must replace occupied primary');
  for (let s = 0; s < 1260 && lootEng.phase !== 'FINISHED'; s++) lootEng.step(1 / 30);
  assert.strictEqual(lootEng.phase, 'FINISHED', 'Loot timer match must finish cleanly');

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
  const win = { PencilApp: { $: () => null, ctx: ctxStub, state: { modeState: {}, myId: 'p1', gameMode: 'fps', roomStatus: 'PLAYING' }, remoteInterp: new Map(), particles: [], keys: new Set(), mouse: {}, touchState: { aimVec: {}, moveVec: {} }, SoundFX: {}, Shared, escapeHtml: s => s, renderVerdictShell: () => '', buildStandingsTable: () => '', send: noop, registerMode: (id, drv) => { win.PencilApp._drv = win.PencilApp._drv || {}; win.PencilApp._drv[id] = drv; }, getModeDriver: id => win.PencilApp._drv && win.PencilApp._drv[id] }, performance: { now: () => 100 }, document: { pointerLockElement: null, createElement: () => ({ width: 64, height: 64, style: {}, getContext: () => ctxStub, appendChild: noop }) } };
  win.window = win;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/fpsAudio.js'), 'utf8'), win, { filename: 'fpsAudio.js' });
  win.PencilApp.fpsAudio.registerFiles(['headshot1.mp3', 'pervaya_krov.wav', 'bombpl.ogg', 'ak47-1.wav', 'deagle-1.wav', 'cs2_ak47/clipout.wav', 'cs2_awp/zoom_in.wav']);
  assert.strictEqual(win.PencilApp.fpsAudio.getBankSize(), 7, 'fpsAudio must map CS 1.6 weapons + CS2 reload/zoom subfolders');
  for (const rel of ['fpsNetcode.js', 'fpsTextures.js', 'fpsSoldiers.js', 'fpsFx.js', 'fpsSprites.js', 'fpsRaycast.js', 'fpsViewmodels.js', 'fpsHud.js', 'fpsBuyMenu.js', 'fpsLobby.js', 'fpsUi.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), win, { filename: rel });
  }
  assert(win.PencilApp._drv.fps && win.PencilApp._drv.fps_dm && win.PencilApp._drv.fps_gg && win.PencilApp._drv.fps_loot, 'All 4 FPS mode drivers must register');
  assert.strictEqual(win.PencilApp.fpsNet.setSens(1.8), 1.8, 'Sensitivity setter must update multiplier');
  assert(Math.abs(win.PencilApp.fpsNet.wrapYaw(Math.PI * 3.5)) <= Math.PI, 'Client yaw wrapper keeps [-PI, PI]');
  for (const sk of FPS_WEAPON_SKINS) {
    for (let wi = 0; wi <= 10; wi++) win.PencilApp.drawFpsGun2D(ctxStub, wi, sk.id, true);
  }
  assert.strictEqual(win.PencilApp.selectFpsSkin('dragon'), true, 'Lobby skin selection must accept dragon');
  win.PencilApp._drv.fps.onMessage(initPayload);
  win.PencilApp._drv.fps.onTickSnap(eng.getSnapshotFor('p1'));
  win.PencilApp._drv.fps.onKeyDown({ code: 'KeyT' });
  assert(win.PencilApp.fpsNet.inspectT > 0, '[T] key must trigger weapon inspect animation');
  win.PencilApp.drawFpsViewmodel(ctxStub, { idx: 0, wIdx: 5, recoil: 0.5, team: 'CT', scoped: false, isSpec: false }, win.PencilApp.fpsNet);
  win.PencilApp.fpsNet.canBuy = false;
  assert.strictEqual(win.PencilApp.toggleFpsBuyMenu(), false, 'Shop must refuse opening when !canBuy');
  for (const kc of [0, 1, 2, 3]) win.PencilApp.fpsFx.drawGroundItem3D(ctxStub, { id: kc + 1, kindCode: kc, itemIdx: 5, ammo: 30, z: 4, skinIdx: 2 }, { x: 200, y: 200, z: 26, yaw: 0, pitch: 0 }, 400, 120, 270, 500, 100);
  const savedGun = win.PencilApp.drawFpsGun2D; win.PencilApp.drawFpsGun2D = null;
  win.PencilApp.fpsFx.drawGroundItem3D(ctxStub, { id: 9, kindCode: 0, itemIdx: 5, ammo: 30, z: 4 }, { x: 200, y: 200, z: 0, yaw: 0, pitch: 0 }, 400, 120, 270, 500, 100);
  win.PencilApp.drawFpsGun2D = savedGun;
  win.PencilApp.fpsFx.addImpact(300, 300, 32, 3, 86);
  win.PencilApp.fpsFx.addKillDeathFx({ x: 300, y: 300, z: 0, yaw: 0 }, { team: 'T', color: '#dc2626' }, true);
  win.PencilApp.fpsNet.latched.nade = 1;
  win.PencilApp.fpsNet.stepLocal(0.004, { yaw: 0, pitch: 0 }, 104);
  assert.strictEqual(win.PencilApp.fpsNet.latched.nade, 1, 'Latched nade must survive sub-STEP_DT frames');
  win.PencilApp._drv.fps.drawScene(1.0, 2.0);
  assert.strictEqual(win.PencilApp.fpsFx.impacts.length, 0, 'drawScene must step and expire FX for spectators too');

  console.log(`FPS tests passed! Modes=4, Weapons=8, Buy+Drop+GG+Loot OK, Delta=${deltaBytes}B`);
}

module.exports = { runFpsTests };
