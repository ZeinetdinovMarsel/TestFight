'use strict';

const assert = require('assert');
const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');

const Shared = require('../shared/constants');
const { configureHttpApp } = require('../server');

function httpGetRaw(port, reqPath) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: reqPath }, res => {
      let body = '';
      res.on('data', d => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}

async function runSyncSplitTests() {
  assert(typeof Shared.APP_SYNC_TAG === 'string' && Shared.APP_SYNC_TAG.length > 0, 'APP_SYNC_TAG required');
  assert(/^[0-9a-f]{8}$/.test(Shared.SYNC_SIG), 'SYNC_SIG must be 8-hex digest');

  // 1. Backend-only Express configuration serves /health and / JSON, blocks static HTML/JS
  const bApp = express();
  configureHttpApp(bApp, { backendOnly: true });
  const srv1 = http.createServer(bApp);
  await new Promise(r => srv1.listen(0, '127.0.0.1', r));
  try {
    const p1 = srv1.address().port;
    const health = await httpGetRaw(p1, '/health');
    assert.strictEqual(health.status, 200);
    const hJson = JSON.parse(health.body);
    assert.strictEqual(hJson.role, 'backend_only');
    assert.strictEqual(hJson.syncTag, Shared.APP_SYNC_TAG);
    assert.strictEqual(hJson.syncSig, Shared.SYNC_SIG);

    const rootRes = await httpGetRaw(p1, '/');
    assert.strictEqual(rootRes.status, 200);
    assert.strictEqual(JSON.parse(rootRes.body).ws, true);

    const staticBlock = await httpGetRaw(p1, '/index.html');
    assert.strictEqual(staticBlock.status, 404, 'BACKEND_ONLY must not serve frontend index.html');
  } finally {
    await new Promise(r => srv1.close(r));
  }

  // 2. Backend-only redirect to configured FRONTEND_URL
  const rApp = express();
  configureHttpApp(rApp, { backendOnly: true, frontendUrl: 'http://front.example.test/' });
  const srv2 = http.createServer(rApp);
  await new Promise(r => srv2.listen(0, '127.0.0.1', r));
  try {
    const res = await httpGetRaw(srv2.address().port, '/');
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, 'http://front.example.test/');
  } finally {
    await new Promise(r => srv2.close(r));
  }

  // 3. Handshake sync version mismatch displays sticky toast banner in network.js
  const els = new Map(['toastBanner', 'overlay', 'overlayBox', 'arenaView', 'lobbyView', 'adminLoginForm', 'adminControls', 'btnOpenAdmin', 'durationPill'].map(id => [id, {
    classList: { _s: new Set(['hidden']), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    dataset: {}, textContent: '', innerHTML: '', value: ''
  }]));
  let sockRef = null;
  const noop = () => {};
  let timersCleared = 0;
  let nextTid = 1;
  const fakeTimers = new Map();
  const u = {
    PencilApp: {
      $: id => els.get(id) || null, Shared,
      state: { ws: null, myId: null, myName: 'P', roomStatus: 'LOBBY', gameMode: 'arena', isKicked: false, myWeaponId: 'ak', myKartId: 'pencil_f1', myColor: '#111', myAutoStats: { str: 4, agi: 4, int: 4 } },
      remoteInterp: new Map(), particles: [], touchState: { moveVec: {}, aimVec: {} },
      escapeHtml: s => String(s), formatTime: s => String(s), SoundFX: {},
      renderColorSwatches: noop, renderWeaponCards: noop, updateGameModeUI: noop, updateRoundPills: noop,
      updateSpectatorButton: noop, syncAdminControls: noop, enterLobbyMode: noop, hideOverlay: noop, applyArenaMap: noop
    },
    WebSocket: function MockWs() { sockRef = this; this.readyState = 1; this.send = noop; },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { origin: 'http://example.com', pathname: '/', hostname: 'example.com', protocol: 'http:', search: '' },
    URLSearchParams,
    setTimeout: fn => { const id = nextTid++; fakeTimers.set(id, fn); return id; },
    clearTimeout: id => { if (fakeTimers.delete(id)) timersCleared++; }
  };
  u.window = u;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js/network.js'), 'utf8'), u, { filename: 'network.js' });
  await u.PencilApp.connect();
  const tb = els.get('toastBanner');
  sockRef.onmessage({ data: JSON.stringify({ type: 'reset_lobby', notice: 'Временное уведомление' }) });
  assert(!tb.classList.contains('hidden') && fakeTimers.size === 1, 'Timed reset_lobby notice must arm timer');
  sockRef.onmessage({ data: JSON.stringify({ type: 'handshake', playerId: 'p_1', status: 'LOBBY' }) });
  assert.strictEqual(timersCleared, 1, 'Sticky mismatch banner must cancel prior auto-hide timer');
  assert(!tb.classList.contains('hidden') && tb.textContent.includes('Ctrl+F5'), 'Missing syncTag must trigger mismatch banner');
  sockRef.onmessage({ data: JSON.stringify({ type: 'handshake', playerId: 'p_1', syncTag: Shared.APP_SYNC_TAG, syncSig: 'deadbeef', status: 'LOBBY' }) });
  assert(!tb.classList.contains('hidden') && tb.textContent.includes('deadbeef'), 'Same tag + different syncSig must include sig');
  sockRef.onmessage({ data: JSON.stringify({ type: 'handshake', playerId: 'p_1', syncTag: Shared.APP_SYNC_TAG, syncSig: Shared.SYNC_SIG, status: 'LOBBY' }) });
  assert(tb.classList.contains('hidden'), 'Matching sync handshake must clear mismatch banner');
  console.log('Front/Back split & runtime sync tests passed cleanly!');
}

module.exports = { runSyncSplitTests };
