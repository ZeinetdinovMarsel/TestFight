(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};

  function createHostManager() {
    let cachedBundle = null;
    let active = null;

    async function loadBundle() {
      if (cachedBundle) return cachedBundle;
      const v = App.Shared && App.Shared.APP_SYNC_TAG ? `?v=${encodeURIComponent(App.Shared.APP_SYNC_TAG)}` : '';
      const res = await fetch(`p2p-server-bundle.json${v}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Не удалось загрузить серверный модуль хоста');
      cachedBundle = await res.json();
      return cachedBundle;
    }

    function dedupGuestName(ctx, guestWs, rawName) {
      const clean = rawName.trim().slice(0, 18);
      if (!clean) return rawName;
      const taken = new Set();
      ctx.roomMgr.room.players.forEach(pl => {
        if (pl.ws !== guestWs && pl.name) taken.add(pl.name.trim().toLowerCase());
      });
      let cand = clean, n = 2;
      while (taken.has(cand.toLowerCase())) {
        const suf = ` (${n++})`;
        cand = (clean.slice(0, 18 - suf.length).trim() || 'Игрок') + suf;
      }
      return cand;
    }

    function handleGuestFrame(ctx, guestWs, raw) {
      if (typeof raw !== 'string' || raw.length > 65536) return;
      const now = Date.now();
      if (!guestWs._rateAt || now - guestWs._rateAt > 1000) { guestWs._rateAt = now; guestWs._rateCnt = 1; }
      else if (++guestWs._rateCnt > 140) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg.type !== 'string') return;
      if (msg.type === 'admin_login') { guestWs.send(JSON.stringify({ type: 'admin_fail' })); return; }
      if (msg.type === 'set_profile' && typeof msg.name === 'string') {
        const nextName = dedupGuestName(ctx, guestWs, msg.name);
        if (nextName !== msg.name) { msg.name = nextName; raw = JSON.stringify(msg); }
      }
      guestWs._emitMessage(raw);
    }

    function closeGuest(ctx, gid) {
      const peer = ctx.peers.get(gid);
      if (!peer || peer.closed) return;
      peer.closed = true;
      ctx.peers.delete(gid);
      if (peer.iceTimer) clearTimeout(peer.iceTimer);
      if (peer.discTimer) clearTimeout(peer.discTimer);
      const gWs = peer.guestWs;
      peer.guestWs = null;
      ctx.relayOut.delete(gid);
      try { if (peer.dc) peer.dc.close(); } catch {}
      try { if (peer.pc) peer.pc.close(); } catch {}
      if (gWs) gWs._emitClose();
    }

    function queueRelaySend(ctx, gid, raw) {
      if (ctx.closed || typeof raw !== 'string') return false;
      let q = ctx.relayOut.get(gid);
      if (!q) { q = []; ctx.relayOut.set(gid, q); }
      const { encodeRelayChunks, isDroppableTick } = App.p2pCodec;
      if (isDroppableTick(raw)) {
        for (let i = q.length - 1; i >= 0; i--) { if (q[i].drop) q.splice(i, 1); }
      }
      if (q.length > 56 && isDroppableTick(raw)) return false;
      if (q.length > 180) return false;
      const frames = encodeRelayChunks(raw, () => ++ctx.chunkSeq);
      if (!frames.length) return false;
      const drop = frames.length === 1 && isDroppableTick(raw);
      for (const f of frames) q.push({ f, drop });
      if (!ctx.relayFlushTimer && !ctx.relayInFlight) ctx.relayFlushTimer = setTimeout(() => flushRelayOut(ctx), 65);
      return true;
    }

    async function flushRelayOut(ctx) {
      ctx.relayFlushTimer = null;
      if (ctx.closed || ctx.relayInFlight || !ctx.relayOut.size) return;
      ctx.relayInFlight = true;
      const batch = {}, sent = {};
      ctx.relayOut.forEach((q, gid) => {
        if (q.length) { const sl = q.splice(0, 40); batch[gid] = sl.map(x => x.f); sent[gid] = sl; }
        if (!q.length) ctx.relayOut.delete(gid);
      });
      try { if (Object.keys(batch).length) await App.p2pCodec.postSignal('relay_push', { code: ctx.code, role: 'host', token: ctx.hostToken, batch }); }
      catch {
        Object.keys(sent).forEach(gid => { const p = ctx.peers.get(gid); if (p && !p.closed) ctx.relayOut.set(gid, sent[gid].concat(ctx.relayOut.get(gid) || []).slice(0, 180)); });
      } finally { ctx.relayInFlight = false; }
      if (!ctx.closed && ctx.relayOut.size && !ctx.relayFlushTimer) ctx.relayFlushTimer = setTimeout(() => flushRelayOut(ctx), 85);
    }

    function openRelayGuest(ctx, gid) {
      if (ctx.peers.has(gid)) closeGuest(ctx, gid);
      if (ctx.peers.size >= 18) return;
      const peer = { pc: null, dc: null, relay: true, guestWs: null, connected: true, closed: false };
      peer.guestWs = App.p2pRequire.createRemoteServerWs(raw => queueRelaySend(ctx, gid, raw), () => closeGuest(ctx, gid));
      ctx.peers.set(gid, peer);
      ctx.wss._connect(peer.guestWs);
    }

    function attachGuestChannel(ctx, gid, peer) {
      const { sendDataChannelMsg, createChunkAssembler } = App.p2pCodec, asm = createChunkAssembler(), early = [];
      peer.pc.ondatachannel = ev => {
        const dc = ev.channel; peer.dc = dc;
        const onOpen = () => {
          if (peer.closed || peer.connected) return;
          peer.connected = true;
          const gWs = App.p2pRequire.createRemoteServerWs(raw => sendDataChannelMsg(dc, raw, () => ++ctx.chunkSeq), () => closeGuest(ctx, gid));
          peer.guestWs = gWs; ctx.wss._connect(gWs);
          while (early.length) handleGuestFrame(ctx, gWs, early.shift());
        };
        dc.onmessage = e => asm.onRaw(e.data, raw => { if (!peer.guestWs || !peer.connected) { if (early.length < 32) early.push(raw); return; } handleGuestFrame(ctx, peer.guestWs, raw); });
        dc.onopen = onOpen; dc.onclose = () => closeGuest(ctx, gid); dc.onerror = () => closeGuest(ctx, gid);
        if (dc.readyState === 'open') onOpen();
      };
    }

    async function handleOffer(ctx, gid, offer) {
      if (ctx.peers.has(gid) || ctx.peers.size >= 18) return;
      const pc = new RTCPeerConnection({ iceServers: App.p2pCodec.getIceServers() });
      const peer = { pc, dc: null, guestWs: null, connected: false, closed: false, iceBuf: [], remoteIceQ: [], iceTimer: null, discTimer: null };
      ctx.peers.set(gid, peer);
      attachGuestChannel(ctx, gid, peer);

      const flushIce = async () => {
        peer.iceTimer = null;
        if (peer.closed || ctx.closed || !peer.iceBuf.length) return;
        const cands = peer.iceBuf.splice(0, 24);
        try { await App.p2pCodec.postSignal('signal', { code: ctx.code, role: 'host', token: ctx.hostToken, to: gid, type: 'ice', candidates: cands }); } catch {}
        if (!peer.closed && !ctx.closed && peer.iceBuf.length && !peer.iceTimer) peer.iceTimer = setTimeout(flushIce, 45);
      };
      pc.onicecandidate = e => {
        if (peer.closed) return;
        if (e.candidate) { peer.iceBuf.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex }); if (!peer.iceTimer) peer.iceTimer = setTimeout(flushIce, 45); }
        else if (peer.iceBuf.length && !peer.iceTimer) flushIce();
      };
      pc.onconnectionstatechange = () => {
        if (peer.closed) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') closeGuest(ctx, gid);
        else if (pc.connectionState === 'disconnected') { if (!peer.discTimer) peer.discTimer = setTimeout(() => { if (!peer.closed && pc.connectionState !== 'connected') closeGuest(ctx, gid); }, 6000); }
        else if (pc.connectionState === 'connected' && peer.discTimer) { clearTimeout(peer.discTimer); peer.discTimer = null; }
      };
      try {
        await pc.setRemoteDescription(offer);
        if (peer.closed || ctx.closed) return;
        while (peer.remoteIceQ.length) { try { await pc.addIceCandidate(peer.remoteIceQ.shift()); } catch {} if (peer.closed || ctx.closed) return; }
        const ans = await pc.createAnswer();
        if (peer.closed || ctx.closed) return;
        await pc.setLocalDescription(ans);
        if (peer.closed || ctx.closed) return;
        await App.p2pCodec.postSignal('signal', { code: ctx.code, role: 'host', token: ctx.hostToken, to: gid, type: 'answer', answer: { type: ans.type, sdp: ans.sdp } });
      } catch { closeGuest(ctx, gid); }
    }

    async function pollLoop(ctx) {
      if (ctx.closed) return;
      try {
        const { status, data } = await App.p2pCodec.postSignal('poll', { code: ctx.code, role: 'host', token: ctx.hostToken });
        if (status === 404 || status === 403) {
          const cb = ctx.onFatal;
          stopHost();
          if (cb) cb('room_expired');
          return;
        }
        if (data && data.ok && Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (ev.type === 'offer' && ev.guestId && ev.offer) handleOffer(ctx, ev.guestId, ev.offer);
            else if (ev.type === 'relay_open' && ev.guestId) openRelayGuest(ctx, ev.guestId);
            else if (ev.type === 'relay' && ev.guestId && Array.isArray(ev.msgs)) {
              const p = ctx.peers.get(ev.guestId);
              if (p && !p.closed && p.guestWs) {
                if (!p.asm) p.asm = App.p2pCodec.createChunkAssembler();
                ev.msgs.forEach(m => p.asm.onRaw(m, raw => handleGuestFrame(ctx, p.guestWs, raw)));
              }
            } else if (ev.type === 'relay_close' && ev.guestId) closeGuest(ctx, ev.guestId);
            else if (ev.type === 'ice' && ev.guestId && Array.isArray(ev.candidates)) {
              const p = ctx.peers.get(ev.guestId);
              if (p && !p.closed && p.pc) {
                for (const c of ev.candidates) {
                  if (p.pc.currentRemoteDescription) try { await p.pc.addIceCandidate(c); } catch {}
                  else if (p.remoteIceQ.length < 32) p.remoteIceQ.push(c);
                }
              }
            }
          }
        }
      } catch {}
      if (!ctx.closed) {
        let fast = false;
        ctx.peers.forEach(p => { if (p.relay || !p.connected) fast = true; });
        const ms = fast ? 100 : (ctx.roomMgr.room.status === 'LOBBY' ? 320 : 1600);
        ctx.pollTimer = setTimeout(() => pollLoop(ctx), ms);
      }
    }

    function sendLeaveBeacon(ctx) {
      if (!ctx || !ctx.code) return;
      const payload = { code: ctx.code, role: 'host', token: ctx.hostToken };
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        navigator.sendBeacon('api/signal.php?action=leave', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
      } else {
        App.p2pCodec.postSignal('leave', payload, 1500).catch(() => {});
      }
    }

    async function startHost(opts = {}) {
      stopHost();
      const bundle = await loadBundle();
      const { data } = await App.p2pCodec.postSignal('create', {});
      if (!data || !data.ok) throw new Error((data && data.error) || 'Не удалось создать комнату');

      const rt = App.p2pRequire.createRuntime(bundle);
      const { createRoomManager } = rt.req('./roomManager');
      const { attachWebSocketHandlers } = rt.req('./wsHandlers');
      const clients = new Set();
      let onConn = () => {};
      const wss = {
        clients,
        on(ev, fn) { if (ev === 'connection') onConn = fn; },
        _connect(ws) { clients.add(ws); onConn(ws); },
        _disconnect(ws) { clients.delete(ws); }
      };
      const sendTo = (ws, msg) => { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(msg)); } catch {} } };
      const broadcast = msg => {
        if (ctx.closed) return;
        const raw = JSON.stringify(msg);
        clients.forEach(c => { if (c.readyState === 1) { try { c.send(raw); } catch {} } });
      };
      const roomMgr = createRoomManager(broadcast);
      attachWebSocketHandlers({ wss, roomMgr, sendTo });

      const { serverWs, clientWs } = App.p2pRequire.createLoopbackPair();
      const ctx = {
        code: data.code, hostToken: data.hostToken, rt, wss, roomMgr,
        peers: new Map(), relayOut: new Map(), relayFlushTimer: null, relayInFlight: false, closed: false, chunkSeq: 0, pollTimer: null,
        hostPlayer: null, wakeLock: null, onFatal: opts.onFatal || null
      };
      ctx.onUnload = () => sendLeaveBeacon(ctx);
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', ctx.onUnload);
      if (typeof navigator !== 'undefined' && navigator.wakeLock && navigator.wakeLock.request) {
        try { navigator.wakeLock.request('screen').then(w => { if (ctx.closed && w && w.release) w.release().catch(() => {}); else ctx.wakeLock = w; }).catch(() => {}); } catch {}
      }
      active = ctx;
      return {
        code: ctx.code,
        clientWs,
        attachClient(handlers) {
          clientWs.onopen = handlers.onopen; clientWs.onmessage = handlers.onmessage;
          clientWs.onclose = handlers.onclose; clientWs.onerror = handlers.onerror;
          wss._connect(serverWs);
          ctx.hostPlayer = Array.from(roomMgr.room.players.values()).find(pl => pl.ws === serverWs) || null;
          if (ctx.hostPlayer) {
            ctx.hostPlayer.isAdmin = true;
            sendTo(serverWs, { type: 'admin_ok' });
            roomMgr.broadcastLobby();
          }
          if (clientWs.onopen) clientWs.onopen();
          pollLoop(ctx);
          return clientWs;
        }
      };
    }

    function stopHost() {
      if (!active) return;
      const ctx = active; active = null; ctx.closed = true;
      if (ctx.pollTimer) clearTimeout(ctx.pollTimer);
      if (ctx.relayFlushTimer) clearTimeout(ctx.relayFlushTimer);
      if (typeof window !== 'undefined' && window.removeEventListener && ctx.onUnload) window.removeEventListener('pagehide', ctx.onUnload);
      Array.from(ctx.peers.keys()).forEach(gid => closeGuest(ctx, gid));
      try { if (ctx.wakeLock && ctx.wakeLock.release) ctx.wakeLock.release().catch(() => {}); } catch {}
      ctx.wss.clients.clear();
      ctx.roomMgr.resetToLobby();
      ctx.rt.destroy();
      sendLeaveBeacon(ctx);
    }

    return { startHost, stopHost, getActiveCode: () => (active ? active.code : null), isHosting: () => Boolean(active) };
  }

  App.p2pHost = createHostManager();
})();
