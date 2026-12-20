'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { WebSocket } = require('ws');

const { server, room } = require('../server');
const { runCoreTests } = require('./verifyCore');
const { runExpandedAndOvertimeTests } = require('./verifyExpanded');
const { runMoreRoleTests } = require('./verifyMore');
const { runAutobattleTests } = require('./verifyAutobattle');
const { runRaceTests } = require('./verifyRace');
const { runFallGuysTests } = require('./verifyFallguys');
const { runBuckshotTests } = require('./verifyBuckshot');
const { runDiceDropTests } = require('./verifyDiceDrop');
const { runBoardTests } = require('./verifyBoard');
const { runRouletteTests } = require('./verifyRoulette');
const { runDerbyTests } = require('./verifyDerby');
const { runFpsTests } = require('./verifyFps');
const { runThreeTests } = require('./verifyThree');
const { runKothAndInfectTests } = require('./verifyKoth');
const { runMkFightTests } = require('./verifyMkFight');
const { runFootballTests } = require('./verifyFootball');
const { runMindLuckTests } = require('./verifyMindLuck');
const { runMarbleTests } = require('./verifyMarble');
const { runP2pTests } = require('./verifyP2p');
const { runSyncSplitTests } = require('./verifySyncSplit');
const Shared = require('../shared/constants');

function httpGet(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, res => {
      let body = '';
      res.on('data', d => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

async function testLiveServerAndWebSocket() {
  console.log('4. Checking live HTTP & WebSocket server lifecycle...');
  room.timing = { countdownMs: 30, intermissionMs: 30, tickMs: 33 };
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const htmlRes = await httpGet(port, '/');
    const sharedRes = await httpGet(port, '/shared/constants.js');
    const appStateRes = await httpGet(port, '/js/appState.js');
    assert.strictEqual(htmlRes.status, 200, 'GET / must return 200');
    assert(htmlRes.body.includes('/shared/constants.js'), 'HTML must reference shared constants');
    assert.strictEqual(sharedRes.status, 200, 'GET /shared/constants.js must return 200');
    assert.strictEqual(appStateRes.status, 200, 'GET /js/appState.js must return 200');

    const waitMsg = (ws, type, pred) => new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error(`Timeout waiting for ${type}`)), 5000);
      const handler = raw => {
        const msg = JSON.parse(raw);
        if (msg.type === type && (!pred || pred(msg))) {
          clearTimeout(to);
          ws.off('message', handler);
          resolve(msg);
        }
      };
      ws.on('message', handler);
    });

    const ws1 = new WebSocket(`ws://127.0.0.1:${port}`);
    const ws2 = new WebSocket(`ws://127.0.0.1:${port}`);

    const [hs1, hs2] = await Promise.all([waitMsg(ws1, 'handshake'), waitMsg(ws2, 'handshake')]);
    const healthRes = await httpGet(port, '/health');
    assert.strictEqual(healthRes.status, 200, 'GET /health must return 200');
    const healthJson = JSON.parse(healthRes.body);
    assert.strictEqual(healthJson.syncTag, Shared.APP_SYNC_TAG, '/health syncTag must match Shared');
    assert(hs1.playerId && hs2.playerId && hs1.playerId !== hs2.playerId, 'Unique IDs assigned');
    assert.strictEqual(hs1.syncTag, Shared.APP_SYNC_TAG, 'WS handshake syncTag must match Shared');
    assert.strictEqual(hs1.syncSig, Shared.SYNC_SIG, 'WS handshake syncSig must match Shared');

    const lobbyColorPromise = waitMsg(ws1, 'lobby_state', m => {
      const a = m.players.find(p => p.name === 'Alice');
      const b = m.players.find(p => p.name === 'Bob');
      return a && b && a.color === '#ff2a85' && b.color === '#317bc0';
    });
    ws1.send(JSON.stringify({ type: 'set_rounds', rounds: 3 }));
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'autobattle' }));
    ws1.send(JSON.stringify({ type: 'set_profile', name: 'Alice', weaponId: 'tesla', color: '#FF2A85' }));
    ws2.send(JSON.stringify({ type: 'set_profile', name: 'Bob', weaponId: 'builder', color: '#317bc0' }));
    const lobbyNonAdmin = await lobbyColorPromise;
    assert.strictEqual(lobbyNonAdmin.roundsTotal, 1, 'Non-admin must NOT be allowed to change rounds');
    assert.strictEqual(lobbyNonAdmin.gameMode, 'arena', 'Non-admin must NOT be allowed to change game mode');
    const badColorPromise = waitMsg(ws1, 'lobby_state', m => m.players.some(p => p.name === 'Bob'));
    ws2.send(JSON.stringify({ type: 'set_profile', color: 'red; evil' }));
    const lobbyAfterBad = await badColorPromise;
    assert.strictEqual(lobbyAfterBad.players.find(p => p.name === 'Bob').color, '#317bc0', 'Invalid color must be ignored cleanly');

    const readyCheckPromise = waitMsg(ws1, 'lobby_state', m => m.players.every(p => p.ready));
    ws1.send(JSON.stringify({ type: 'toggle_ready' }));
    ws2.send(JSON.stringify({ type: 'toggle_ready' }));
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    ws2.send(JSON.stringify({ type: 'start_solo_practice' }));
    const readyLobby = await readyCheckPromise;
    assert.strictEqual(readyLobby.status, 'LOBBY', 'Players pressing ready or non-admin start must NOT auto-start game');
    assert.strictEqual(readyLobby.autoCountdown, null, 'No autoCountdown without admin start');

    ws1.send(JSON.stringify({ type: 'admin_login', user: 'sas', pass: 'tat' }));
    await waitMsg(ws1, 'admin_ok');
    const autoModeLobby = waitMsg(ws1, 'lobby_state', m => m.gameMode === 'autobattle');
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'autobattle' }));
    await autoModeLobby;

    const autoStartCd = waitMsg(ws1, 'match_countdown', m => m.mode === 'autobattle');
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    const autoCdMsg = await autoStartCd;
    assert(autoCdMsg.map && autoCdMsg.map.w === 1000 && autoCdMsg.map.h === 645, 'Autobattle uses 1000x645 canvas');
    await waitMsg(ws1, 'match_started', m => m.mode === 'autobattle');
    const autoTick = await waitMsg(ws1, 'tick', m => m.mode === 'autobattle');
    assert.strictEqual(autoTick.snapshot.mode, 'autobattle');

    const resetLobbyP = waitMsg(ws1, 'lobby_state', m => m.status === 'LOBBY');
    ws1.send(JSON.stringify({ type: 'admin_reset' }));
    await resetLobbyP;

    const arenaLobbyP = waitMsg(ws1, 'lobby_state', m => m.gameMode === 'arena');
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'arena' }));
    await arenaLobbyP;
    const roundsAdminP = waitMsg(ws1, 'lobby_state', m => m.roundsTotal === 2);
    ws1.send(JSON.stringify({ type: 'set_rounds', rounds: 2 }));
    const lobbyAdmin = await roundsAdminP;
    assert.strictEqual(lobbyAdmin.roundsTotal, 2, 'Logged-in admin must be able to change round count');

    const countdownP = waitMsg(ws1, 'match_countdown', m => m.mode !== 'autobattle');
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    const countdownMsg = await countdownP;
    assert.strictEqual(countdownMsg.left, 3, 'Admin start triggers 3s countdown');
    assert.strictEqual(countdownMsg.roundsTotal, 2, 'Countdown must reflect configured roundsTotal');
    assert(countdownMsg.map && countdownMsg.map.w === 1120 && countdownMsg.map.h === 680, '2-player match must use roomier 1120x680 compact map');

    const wsSpec = new WebSocket(`ws://127.0.0.1:${port}`);
    const hsSpec = await waitMsg(wsSpec, 'handshake');
    assert.strictEqual(hsSpec.isSpectator, true, 'Late joiner must automatically be spectator');

    await waitMsg(ws1, 'match_started');
    ws1.send(JSON.stringify({ type: 'input', moveX: 1, moveY: 0, aimAngle: 0, shoot: true, dash: true }));
    const tickMsg = await waitMsg(ws1, 'tick');
    assert(tickMsg.snapshot && tickMsg.snapshot.fighters.length === 2, 'Live tick must contain 2 active fighters');

    const resetForRace = waitMsg(ws1, 'lobby_state', m => m.status === 'LOBBY');
    ws1.send(JSON.stringify({ type: 'admin_reset' }));
    await resetForRace;

    const raceModeP = waitMsg(ws1, 'lobby_state', m => m.gameMode === 'race');
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'race' }));
    await raceModeP;

    const trackAdminP = waitMsg(ws1, 'lobby_state', m => m.raceTrackId === 'cosmic_orbit');
    ws2.send(JSON.stringify({ type: 'set_race_track', trackId: 'candy_clover' })); // non-admin ignored
    ws1.send(JSON.stringify({ type: 'set_race_track', trackId: 'cosmic_orbit' }));
    const trackLobby = await trackAdminP;
    assert.strictEqual(trackLobby.raceTrackId, 'cosmic_orbit', 'Admin must be able to pick any of the 10 race tracks');

    const raceCdP = waitMsg(ws1, 'match_countdown', m => m.mode === 'race');
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    const raceCd = await raceCdP;
    assert(raceCd.track && raceCd.track.id === 'cosmic_orbit' && raceCd.track.samples.length >= 90, 'Race countdown must supply selected spline track geometry');
    await waitMsg(ws1, 'match_started', m => m.mode === 'race');
    ws1.send(JSON.stringify({ type: 'input', throttle: 1, steer: 0.5, drift: true, nitro: true, useSkill: true }));
    const raceTick = await waitMsg(ws1, 'tick', m => m.mode === 'race');
    assert.strictEqual(raceTick.snapshot.mode, 'race');
    assert.strictEqual(raceTick.snapshot.trackEvent.type, 'ufo_beams', 'Cosmic Orbit must emit ufo_beams event state');
    assert.strictEqual(raceTick.snapshot.racers.length, 2, 'Live race must contain 2 active racers');

    const resetForFall = waitMsg(ws1, 'lobby_state', m => m.status === 'LOBBY');
    ws1.send(JSON.stringify({ type: 'admin_reset' }));
    await resetForFall;
    const fallModeP = waitMsg(ws1, 'lobby_state', m => m.gameMode === 'fallguys');
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'fallguys' }));
    await fallModeP;
    const fallCdP = waitMsg(ws1, 'match_countdown', m => m.mode === 'fallguys');
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    const fallCd = await fallCdP;
    assert(fallCd.course && fallCd.course.finishX > 3000, 'Fall Guys countdown must supply full obstacle course');
    await waitMsg(ws1, 'match_started', m => m.mode === 'fallguys');
    ws1.send(JSON.stringify({ type: 'input', moveX: 1, moveY: 0, jump: true, shove: true }));
    const fallTick = await waitMsg(ws1, 'tick', m => m.mode === 'fallguys');
    assert.strictEqual(fallTick.snapshot.qualifyLimit, 1, '2-player Fall Guys Final must require 1 winner');
    assert.strictEqual(fallTick.snapshot.runners.length, 2, 'Live Fall Guys match must contain 2 runners');

    for (const [mode, inputMsg, checkFn] of [
      ['buckshot', { action: 'bluff', claim: 'live' }, s => assert(s.liveLeft >= 1 && s.blankLeft >= 1)],
      ['dice_drop', { moveX: 1, moveY: 0, dash: true }, s => assert(s.die && s.players.length === 2)],
      ['board', { dieChoice: 'chaos', useItem: false }, s => assert.strictEqual(s.tiles.length, 28)],
      ['roulette', { tileIdx: 7, useCard: false }, s => assert.strictEqual(s.tiles.length, 16)],
      ['derby', { betLane: 2, tokenLane: 4 }, s => assert.strictEqual(s.racers.length, 5)],
      ['mk_fight', { mx: 1, light: true }, s => assert.strictEqual(s.fighters.length, 2)],
      ['football', { mx: 1, my: 0, kick: true }, s => assert.strictEqual(s.players.length, 2)],
      ['mind_luck', { val: 28, lock: true }, s => assert.strictEqual(s.players.length, 2)],
      ['marble_race', { skill: 'impulse', tx: 400, ty: 300 }, s => assert.strictEqual(s.m.length, 2)],
      ['liars_bar', { action: 'play', indices: [0] }, s => assert.strictEqual(s.players.length, 2)],
      ['scam_line', { action: 'invite', targetId: 'x' }, s => assert.strictEqual(s.players.length, 2)],
      ['fps_dm', { cmds: [{ seq: 1, fwd: 1, yaw: 0.4, pitch: 0 }] }, (s, cd) => assert.strictEqual(cd.fpsMode, 'fps_dm')],
      ['fps_gg', { cmds: [{ seq: 1, fwd: 1, yaw: 0.4, pitch: 0 }] }, (s, cd) => { assert.strictEqual(cd.fpsMode, 'fps_gg'); assert(Array.isArray(s.gl), 'GG gl'); }],
      ['fps_loot', { cmds: [{ seq: 1, fwd: 1, yaw: 0.4, pitch: 0 }] }, (s, cd) => { assert.strictEqual(cd.fpsMode, 'fps_loot'); assert(Array.isArray(s.g) && s.g.length > 0, 'Loot g'); }]
    ]) {
      const rstP = waitMsg(ws1, 'lobby_state', m => m.status === 'LOBBY');
      ws1.send(JSON.stringify({ type: 'admin_reset' }));
      await rstP;
      const modeP = waitMsg(ws1, 'lobby_state', m => m.gameMode === mode);
      ws1.send(JSON.stringify({ type: 'set_game_mode', mode }));
      await modeP;
      const cdP = waitMsg(ws1, 'match_countdown', m => m.mode === mode);
      ws1.send(JSON.stringify({ type: 'admin_start' }));
      const cd = await cdP;
      await waitMsg(ws1, 'match_started', m => m.mode === mode);
      ws1.send(JSON.stringify({ type: 'input', ...inputMsg }));
      const tk = await waitMsg(ws1, 'tick', m => m.mode === mode);
      assert.strictEqual(tk.snapshot.mode, mode);
      checkFn(tk.snapshot, cd);
    }

    const rstFps = waitMsg(ws1, 'lobby_state', m => m.status === 'LOBBY');
    ws1.send(JSON.stringify({ type: 'admin_reset' }));
    await rstFps;
    const mapPickP = waitMsg(ws1, 'lobby_state', m => m.fpsMapId === 'cache');
    ws1.send(JSON.stringify({ type: 'set_fps_map', mapId: 'cache' }));
    await mapPickP;
    const fpsModeP = waitMsg(ws1, 'lobby_state', m => m.gameMode === 'fps');
    ws1.send(JSON.stringify({ type: 'set_game_mode', mode: 'fps' }));
    await fpsModeP;
    const fpsCdP = waitMsg(ws1, 'match_countdown', m => m.mode === 'fps');
    ws1.send(JSON.stringify({ type: 'admin_start' }));
    const fpsCd = await fpsCdP;
    assert(fpsCd.fpsMap && fpsCd.fpsMap.id === 'cache' && fpsCd.fpsRoster.length === 2, 'FPS countdown must send chosen map & team roster');
    await waitMsg(ws1, 'match_started', m => m.mode === 'fps');
    ws1.send(JSON.stringify({ type: 'mode_action', action: 'buy', itemId: 'smg' }));
    const pongP = waitMsg(ws1, 'fps_pong');
    ws1.send(JSON.stringify({ type: 'fps_ping', cTs: 1234 }));
    const pong = await pongP;
    assert.strictEqual(pong.cTs, 1234, 'FPS ping/pong must echo client timestamp');
    ws1.send(JSON.stringify({ type: 'input', cmds: [{ seq: 7, fwd: 1, yaw: 0.25, pitch: 0, drop: true }] }));
    const fpsTick = await waitMsg(ws1, 'tick', m => m.mode === 'fps' && m.snapshot && m.snapshot.fpsMap === undefined && Array.isArray(m.snapshot.me) && m.snapshot.me[20] === 50);
    assert(Array.isArray(fpsTick.snapshot.me) && fpsTick.snapshot.me[20] === 50, 'CS buy must update money in me[20]');

    ws1.close();
    ws2.close();
    wsSpec.close();
    console.log('All E2E checks passed cleanly!');
  } finally {
    room.timing = { countdownMs: 1000, intermissionMs: 1000, tickMs: 33 };
    room.players.clear();
    server.close();
  }
}

function assertJsLineLimits(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'vendor') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) assertJsLineLimits(full);
    else if (ent.name.endsWith('.js')) assert(fs.readFileSync(full, 'utf8').split(/\r?\n/).length <= 300, `${full} > 300 lines`);
  }
}

(async () => {
  try {
    assertJsLineLimits(path.resolve(__dirname, '..'));
    runCoreTests();
    runExpandedAndOvertimeTests();
    runMoreRoleTests();
    runAutobattleTests();
    runRaceTests();
    runFallGuysTests();
    runBuckshotTests();
    runDiceDropTests();
    runBoardTests();
    runRouletteTests();
    runDerbyTests();
    runFpsTests();
    runThreeTests();
    runKothAndInfectTests();
    runMkFightTests();
    runFootballTests();
    runMindLuckTests();
    runMarbleTests();
    ['verifyLiarsScam', 'verifyBomberman', 'verifyBladeBall', 'verifyGlassBridge', 'verifyPaperIo', 'verifyAuditFixes'].forEach(mod => {
      const m = require(`./${mod}`);
      Object.values(m).forEach(fn => { if (typeof fn === 'function') fn(); });
    });
    await runP2pTests();
    await runSyncSplitTests();
    await testLiveServerAndWebSocket();
    process.exit(0);
  } catch (err) {
    console.error('[FAIL] Verification failed:', err);
    process.exit(1);
  }
})();
