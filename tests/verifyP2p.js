'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const Shared = require('../shared/constants');
const { buildBundleData } = require('../scripts/build-p2p-bundle');

function createMockRtcHarness(bundleJson) {
  const rooms = new Map();
  let gSeq = 1;
  const peers = [];

  class MockDC {
    constructor(label) { this.label = label; this.readyState = 'connecting'; this.bufferedAmount = 0; this.onopen = null; this.onmessage = null; this.onclose = null; this.remote = null; }
    send(raw) {
      if (this.readyState !== 'open') throw new Error('DC not open');
      if (typeof raw === 'string' && Buffer.byteLength(raw, 'utf8') > 16384) throw new Error(`Exceeds SCTP 16KB UTF-8 cap: ${Buffer.byteLength(raw, 'utf8')}`);
      if (this.remote && this.remote.readyState === 'open' && this.remote.onmessage) {
        const tgt = this.remote;
        setImmediate(() => { if (tgt.readyState === 'open' && tgt.onmessage) tgt.onmessage({ data: raw }); });
      }
    }
    close() { this.readyState = 'closed'; if (this.remote && this.remote.readyState !== 'closed') { this.remote.readyState = 'closed'; if (this.remote.onclose) this.remote.onclose(); } }
  }

  class MockPC {
    constructor() { this.connectionState = 'new'; this.currentRemoteDescription = null; this._dc = null; this.onicecandidate = null; this.ondatachannel = null; this.onconnectionstatechange = null; peers.push(this); }
    createDataChannel(lbl) { this._dc = new MockDC(lbl); return this._dc; }
    async createOffer() { return { type: 'offer', sdp: 'v=0-mock-offer' }; }
    async createAnswer() { return { type: 'answer', sdp: 'v=0-mock-answer' }; }
    async setLocalDescription() {}
    async setRemoteDescription(d) { this.currentRemoteDescription = d; }
    async addIceCandidate() {}
    close() { this.connectionState = 'closed'; if (this._dc) this._dc.close(); }
  }

  function linkPeers() {
    const guestPc = peers.find(p => p._dc && !p._linked && p.connectionState !== 'closed');
    const hostPc = peers.find(p => !p._dc && p.ondatachannel && !p._linked && p.connectionState !== 'closed');
    if (!guestPc || !hostPc) return;
    guestPc._linked = hostPc._linked = true;
    const gdc = guestPc._dc, hdc = new MockDC('game');
    gdc.remote = hdc; hdc.remote = gdc;
    hostPc._dc = hdc;
    hostPc.ondatachannel({ channel: hdc });
    setImmediate(() => {
      gdc.readyState = 'open'; hdc.readyState = 'open';
      guestPc.connectionState = 'connected'; hostPc.connectionState = 'connected';
      if (gdc.onopen) gdc.onopen();
      if (hdc.onopen) hdc.onopen();
    });
  }

  async function mockFetch(url, opts = {}) {
    if (String(url).includes('p2p-server-bundle.json')) return { ok: true, status: 200, json: async () => bundleJson };
    const action = new URL('http://x/' + url).searchParams.get('action');
    const body = opts.body ? JSON.parse(opts.body) : {};
    if (action === 'ping') return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ ok: true, p2p: true }) };
    if (action === 'create') {
      const r = { code: 'K7M2', hostToken: 'ht', hostInbox: [], guests: new Map() };
      rooms.set(r.code, r);
      return { ok: true, status: 200, json: async () => ({ ok: true, code: r.code, hostToken: r.hostToken }) };
    }
    const r = rooms.get(body.code);
    if (!r) return { ok: false, status: 404, json: async () => ({ ok: false, error: 'not found' }) };
    if (action === 'join') {
      const gid = 'g' + (gSeq++), tok = 'gt' + gid;
      r.guests.set(gid, { token: tok, inbox: [], relayOut: [], relay: false });
      r.hostInbox.push({ type: 'offer', guestId: gid, offer: body.offer });
      return { ok: true, status: 200, json: async () => ({ ok: true, guestId: gid, guestToken: tok }) };
    }
    if (action === 'relay_open') {
      const g = r.guests.get(body.guestId);
      if (g) { g.relay = true; r.hostInbox.push({ type: 'relay_open', guestId: body.guestId }); }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (action === 'relay_push') {
      if (body.role === 'guest') {
        for (const m of (body.msgs || [])) if (Buffer.byteLength(String(m), 'utf8') > 24576) return { ok: false, status: 413, json: async () => ({ ok: false }) };
        r.hostInbox.push({ type: 'relay', guestId: body.guestId, msgs: body.msgs || [] });
      } else if (body.role === 'host' && body.batch) {
        for (const [gid, msgs] of Object.entries(body.batch)) {
          for (const m of msgs) if (Buffer.byteLength(String(m), 'utf8') > 24576) return { ok: false, status: 413, json: async () => ({ ok: false }) };
          const g = r.guests.get(gid); if (g) g.relayOut.push(...msgs);
        }
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (action === 'poll') {
      if (body.role === 'host') return { ok: true, status: 200, json: async () => ({ ok: true, events: r.hostInbox.splice(0) }) };
      const g = r.guests.get(body.guestId);
      return { ok: true, status: 200, json: async () => ({ ok: true, events: g ? g.inbox.splice(0) : [], relayMsgs: g ? g.relayOut.splice(0) : [] }) };
    }
    if (action === 'signal') {
      if (body.role === 'host') {
        const g = r.guests.get(body.to);
        if (g) g.inbox.push(body.type === 'answer' ? { type: 'answer', answer: body.answer } : { type: 'ice', candidates: body.candidates });
        if (body.type === 'answer') setImmediate(linkPeers);
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (action === 'leave') {
      if (body.role === 'host') rooms.delete(r.code);
      else if (body.role === 'guest') { const g = r.guests.get(body.guestId); if (g && g.relay) r.hostInbox.push({ type: 'relay_close', guestId: body.guestId }); r.guests.delete(body.guestId); }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    return { ok: false, status: 400, json: async () => ({ ok: false }) };
  }

  return { MockPC, mockFetch, rooms };
}

async function runP2pTests() {
  console.log('5. Checking P2P server bundle, surrogate chunking, and browser VM WebRTC flow...');
  const bundlePath = path.join(__dirname, '../public/p2p-server-bundle.json');
  assert(fs.existsSync(bundlePath), 'public/p2p-server-bundle.json must exist');
  const bundleJson = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
  const expectedJson = buildBundleData();
  assert.deepStrictEqual(bundleJson.modules, expectedJson.modules, 'p2p-server-bundle.json is stale — run npm run build:p2p');

  const { MockPC, mockFetch, rooms } = createMockRtcHarness(bundleJson);
  const win = {
    PencilApp: { Shared, state: { gameMode: 'arena' } },
    PencilShared: Shared,
    RTCPeerConnection: MockPC,
    fetch: mockFetch,
    navigator: {},
    localStorage: { getItem: () => null },
    setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, console, JSON, Math, Date, Map, Set, Array, Object, Error, String, Number, Boolean, URL, Blob
  };
  win.window = win;
  for (const rel of ['p2pCodec.js', 'p2pRequire.js', 'p2pHost.js', 'p2pClient.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), win, { filename: rel });
  }

  // Chunk codec: surrogate safety + 3-byte Cyrillic/emoji >25KB UTF-8 + bufferedAmount tick-drop
  const codec = win.PencilApp.p2pCodec;
  const bigStr = '\u270F\uFE0F\u2694\uFE0F\u2744\uFE0F\uD83D\uDD25\u0410\u0411\u0412'.repeat(2400) + '\uD83D\uDE80' + JSON.stringify({ w: Shared.WEAPONS, r: Shared.AUTOBATTLE_ROLES, k: Shared.RACE_KARTS });
  assert(Buffer.byteLength(bigStr, 'utf8') > 25000, 'Test string must exceed 25KB UTF-8');
  const asm = codec.createChunkAssembler();
  let reassembled = null, seq = 0;
  const fakeDc = {
    readyState: 'open', bufferedAmount: 0,
    send: raw => {
      assert(Buffer.byteLength(raw, 'utf8') <= 16384, 'Each chunk frame must stay under 16KB UTF-8');
      asm.onRaw(raw, full => { reassembled = full; });
    }
  };
  codec.sendDataChannelMsg(fakeDc, bigStr, () => ++seq);
  assert.strictEqual(reassembled, bigStr, 'Chunked surrogate-straddling Cyrillic/emoji payload must reassemble identically');
  fakeDc.bufferedAmount = 300000;
  assert.strictEqual(codec.sendDataChannelMsg(fakeDc, '{"type":"tick","x":1}', () => ++seq), false, 'High bufferedAmount must drop stale ticks');
  assert.strictEqual(codec.sendDataChannelMsg(fakeDc, '{"type":"tick","snapshot":{"ev":[],"kfEv":[],"g":[]}}', () => ++seq), false, 'Pure FPS tick with empty ev/kfEv/g arrays stays droppable');
  assert.strictEqual(codec.sendDataChannelMsg(fakeDc, '{"type":"tick","snapshot":{"ev":[],"kfEv":[[0,1,5,1]]}}', () => ++seq), true, 'Non-empty kfEv tick must NOT drop');
  assert.strictEqual(codec.sendDataChannelMsg(fakeDc, '{"type":"tick","snapshot":{"ev":[],"g":[[1,0,5,30,10,10,4,0]]}}', () => ++seq), true, 'Non-empty ground items tick must NOT drop');
  assert.strictEqual(codec.sendDataChannelMsg(fakeDc, '{"type":"lobby_state","x":1}', () => ++seq), true, 'High bufferedAmount must NOT drop lobby_state');

  // Full VM WebRTC Host + Guest E2E (auto-admin, guest admin_login blocked, duplicate name guarded, FPS start)
  const hostMsgs = [], guestMsgs = [];
  const host = await win.PencilApp.p2pHost.startHost();
  assert.strictEqual(host.code, 'K7M2');
  const hWs = host.clientWs;
  host.attachClient({
    onopen: () => hWs.send(JSON.stringify({ type: 'set_profile', name: 'Хост' })),
    onmessage: e => hostMsgs.push(JSON.parse(e.data)),
    onclose: () => {}
  });

  const gWs = win.PencilApp.p2pClient.connectP2PClient(host.code, {
    onopen: () => gWs.send(JSON.stringify({ type: 'set_profile', name: 'Хост' })),
    onmessage: e => guestMsgs.push(JSON.parse(e.data)),
    onclose: () => {}
  });

  const waitCond = async (fn, msg) => {
    for (let i = 0; i < 150; i++) {
      if (fn()) return;
      await new Promise(r => setTimeout(r, 20));
    }
    throw new Error('Timeout: ' + msg);
  };

  await waitCond(() => hostMsgs.some(m => m.type === 'admin_ok'), 'Host auto-admin');
  await waitCond(() => guestMsgs.some(m => m.type === 'handshake'), 'Guest large chunked handshake');
  await waitCond(() => guestMsgs.some(m => m.type === 'lobby_state' && m.players.length === 2), 'Guest lobby_state with 2 players');

  gWs.send(JSON.stringify({ type: 'admin_login', user: 'sas', pass: 'tat' }));
  await waitCond(() => guestMsgs.some(m => m.type === 'admin_fail'), 'Guest admin hijack blocked');
  const latestLobby = guestMsgs.filter(m => m.type === 'lobby_state').pop();
  assert(latestLobby.players.some(p => p.name === 'Хост' && p.isAdmin) && latestLobby.players.some(p => p.name === 'Хост (2)' && !p.isAdmin), 'Guest matching Host name must rename instead of kicking Host');

  // Strict-NAT fallback test: WebRTC ICE failure auto-switches to HTTPS relay via signal.php
  const relayMsgs = [];
  const origSetRemote = MockPC.prototype.setRemoteDescription;
  MockPC.prototype.setRemoteDescription = async function (d) {
    if (!this._dc) return origSetRemote.call(this, d);
    this.connectionState = 'failed';
    if (this.onconnectionstatechange) this.onconnectionstatechange();
  };
  const rWs = win.PencilApp.p2pClient.connectP2PClient(host.code, {
    onopen: () => rWs.send(JSON.stringify({ type: 'set_profile', name: 'StrictNatPeer' })),
    onmessage: e => relayMsgs.push(JSON.parse(e.data)),
    onclose: () => {}
  });
  await waitCond(() => relayMsgs.some(m => m.type === 'lobby_state' && m.players.some(p => p.name === 'StrictNatPeer')), 'Strict-NAT guest joins via HTTPS relay');
  MockPC.prototype.setRemoteDescription = origSetRemote;

  // Verify large >24KB frame over HTTPS-relay auto-chunks cleanly under signal.php cap
  const relayTarget = [...rooms.values()][0].guests;
  assert(relayTarget.size >= 1, 'Room has guests');
  rWs.send(JSON.stringify({ type: 'set_profile', name: 'RelayOk', pad: 'X'.repeat(28000) }));
  await waitCond(() => relayMsgs.some(m => m.type === 'lobby_state' && m.players.some(p => p.name === 'RelayOk')), 'Chunked relay handles >24KB payloads cleanly');

  hWs.send(JSON.stringify({ type: 'set_game_mode', mode: 'fps' }));
  hWs.send(JSON.stringify({ type: 'admin_start' }));
  await waitCond(() => guestMsgs.some(m => m.type === 'match_countdown' && m.mode === 'fps'), 'Guest receives fps match_countdown over P2P');
  await waitCond(() => relayMsgs.some(m => m.type === 'match_countdown' && m.mode === 'fps'), 'Relay guest also receives fps match_countdown');

  gWs.close();
  rWs.close();
  await waitCond(() => hostMsgs.filter(m => m.type === 'lobby_state').pop().players.length === 1, 'Closed guests removed cleanly (no ghost)');
  win.PencilApp.p2pHost.stopHost();
  await waitCond(() => rooms.size === 0, 'stopHost cleanup deletes room');

  // Glue check: p2pLobby.js + network.js together verify guest onopen reveals lobby UI & ?room= wins over stored WS
  const mkEl = () => ({ classList: { _s: new Set(['hidden']), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, v) { if (v === undefined) v = !this._s.has(c); if (v) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } }, style: {}, dataset: {}, value: '', textContent: '', innerHTML: '', disabled: false });
  const makeUiVm = (searchStr, savedWs = null, hostName = 'localhost', onWsUrl = null) => {
    const els = new Map(['p2pGate', 'p2pBanner', 'p2pGateName', 'p2pRoomInput', 'p2pGateStatus', 'btnP2pCreate', 'btnP2pJoin', 'btnP2pLeave', 'btnP2pCopy', 'p2pRoomCode', 'p2pHostWarn', 'overlay', 'overlayBox', 'arenaView', 'lobbyView', 'toastBanner', 'adminLoginForm', 'adminControls', 'btnOpenAdmin', 'durationPill'].map(k => [k, mkEl()]));
    const noop = () => {};
    const bodyCls = new Set();
    const u = {
      PencilApp: {
        $: id => els.get(id) || null, Shared,
        state: { ws: null, myId: null, myName: 'Юзер', roomStatus: 'LOBBY', gameMode: 'arena', lobbyPlayers: [], isAdmin: false, isKicked: false, myWeaponId: 'ak', myKartId: 'pencil_f1', myColor: '#111', myAutoStats: { str: 4, agi: 4, int: 4 } },
        remoteInterp: new Map(), particles: [], keys: new Set(), mouse: { down: false }, touchState: { moveVec: {}, aimVec: {} },
        SoundFX: { finish: noop }, escapeHtml: s => s, formatTime: s => String(s), showToast: noop,
        renderColorSwatches: noop, renderWeaponCards: noop, updateGameModeUI: noop, updateRoundPills: noop, updateSpectatorButton: noop, updateReadyAndSoloButtons: noop, renderRoster: noop, syncAdminControls: noop, enterLobbyMode: noop, hideOverlay: noop
      },
      PencilShared: Shared, RTCPeerConnection: MockPC,
      WebSocket: function MockWS(url) { if (onWsUrl) onWsUrl(url); this.readyState = 1; this.send = noop; this.close = noop; },
      fetch: mockFetch, navigator: {},
      localStorage: { getItem: k => (k === 'pencil_server_url' ? savedWs : null), setItem: noop, removeItem: noop },
      document: { body: { classList: { toggle: (c, v) => { if (v) bodyCls.add(c); else bodyCls.delete(c); }, contains: c => bodyCls.has(c) } }, addEventListener: noop },
      location: { origin: `http://${hostName}`, pathname: '/', hostname: hostName, host: hostName, protocol: 'http:', search: searchStr },
      setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, console, JSON, Math, Date, Map, Set, Array, Object, Error, String, Number, Boolean, URL, Blob, URLSearchParams
    };
    u.window = u;
    for (const rel of ['p2pCodec.js', 'p2pRequire.js', 'p2pHost.js', 'p2pClient.js', 'p2pLobby.js', 'network.js']) {
      vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), u, { filename: rel });
    }
    return { u, els, bodyCls };
  };
  let seenWs = '';
  const prodUi = makeUiVm('', null, 'kollegi.beget.tech', url => { seenWs = url; });
  await prodUi.u.PencilApp.connect();
  assert.strictEqual(prodUi.u.PencilApp.state.transport, 'p2p', 'Production host must default to Beget P2P (no VPS)');
  assert.strictEqual(seenWs, '', 'Production host must not connect to hardcoded VPS WS');
  const localUi = makeUiVm('', null, 'localhost', url => { seenWs = url; });
  await localUi.u.PencilApp.connect();
  assert.strictEqual(localUi.u.PencilApp.state.transport, 'ws', 'Localhost must default to same-origin WS');
  assert.strictEqual(seenWs, 'ws://localhost', 'Localhost WS must target same origin');
  const customUi = makeUiVm('', 'ws://custom.example:4000', 'kollegi.beget.tech', url => { seenWs = url; });
  await customUi.u.PencilApp.connect();
  assert.strictEqual(customUi.u.PencilApp.state.transport, 'ws', 'Saved pencil_server_url must force WS mode');
  assert.strictEqual(seenWs, 'ws://custom.example:4000', 'Saved pencil_server_url must override default');
  const hostUi = makeUiVm('');
  await hostUi.u.PencilApp.p2pLobby.createRoom();
  assert.strictEqual(hostUi.els.get('p2pGateStatus').textContent, '', 'Host createRoom must not hit error status');
  const code = hostUi.els.get('p2pRoomCode').textContent;
  assert.strictEqual(code, 'K7M2', 'Host UI must display created room code');
  const guestUi = makeUiVm(`?room=${code}`, 'ws://old:9999');
  await guestUi.u.PencilApp.connect();
  assert.strictEqual(guestUi.u.PencilApp.state.transport, 'p2p', '?room= must override saved pencil_server_url');
  await waitCond(() => !guestUi.bodyCls.has('p2p-unconnected') && guestUi.els.get('p2pGate').classList.contains('hidden') && !guestUi.els.get('p2pBanner').classList.contains('hidden'), 'Guest onopen reveals lobby UI');
  guestUi.u.PencilApp.p2pLobby.leaveRoom('');
  hostUi.u.PencilApp.p2pLobby.leaveRoom('');

  try {
    execFileSync('php', ['-l', path.join(__dirname, '../public/api/signal.php')], { stdio: 'pipe' });
    console.log('PHP lint (`php -l public/api/signal.php`) passed!');
  } catch (e) {
    if (e.code === 'ENOENT') console.log('PHP binary not installed locally — skipping php -l (will verify live on Beget)');
    else throw e;
  }
  console.log('P2P tests passed cleanly!');
}

module.exports = { runP2pTests };
