(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};

  function mapSignalError(status, err) {
    const s = String(err || '').toLowerCase();
    if (s.includes('many pending') || s.includes('queue full')) return 'room_busy';
    if (status === 404 || s.includes('not found') || s.includes('expired')) return 'room_not_found';
    if (status === 403 || s.includes('unauthorized')) return 'unauthorized';
    return 'signal_error';
  }

  function connectP2PClient(roomCode, cbs) {
    const { getIceServers, sendDataChannelMsg, createChunkAssembler, encodeRelayChunks, isDroppableTick, postSignal } = App.p2pCodec;
    const code = String(roomCode || '').trim().toUpperCase();
    const asm = createChunkAssembler();
    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    const dc = pc.createDataChannel('game', { ordered: true });
    const sock = {
      readyState: 0,
      onopen: cbs.onopen || null,
      onmessage: cbs.onmessage || null,
      onclose: cbs.onclose || null,
      onerror: cbs.onerror || null,
      send(raw) {
        if (closed) return false;
        if (useRelay) {
          if (typeof raw !== 'string') return false;
          if (relayOut.length > 40 && isDroppableTick(raw)) return false;
          if (relayOut.length > 140) return false;
          const frames = encodeRelayChunks(raw, () => ++sock._seq);
          if (!frames.length) return false;
          for (const f of frames) relayOut.push(f);
          if (!relayTimer && !relayInFlight) relayTimer = setTimeout(flushRelay, 45);
          return true;
        }
        return sendDataChannelMsg(dc, raw, () => ++sock._seq);
      },
      close() { cleanup('closed_by_user'); },
      _seq: 0
    };

    let guestId = '', guestToken = '', pollTimer = null, joinTimer = null, discTimer = null, iceTimer = null;
    let relayTimer = null, relayFallbackTimer = null, sawRelayCand = false;
    let closed = false, opened = false, useRelay = false, switching = false, relayInFlight = false;
    const iceOut = [], remoteIceQ = [], relayOut = [];

    function fail(reason) {
      if (closed) return;
      if (sock.onerror) sock.onerror(new Error(reason));
      cleanup(reason);
    }

    function cleanup(reason) {
      if (closed) return;
      closed = true;
      sock.readyState = 3;
      if (pollTimer) clearTimeout(pollTimer);
      if (joinTimer) clearTimeout(joinTimer);
      if (discTimer) clearTimeout(discTimer);
      if (iceTimer) clearTimeout(iceTimer);
      if (relayTimer) clearTimeout(relayTimer);
      if (relayFallbackTimer) clearTimeout(relayFallbackTimer);
      asm.clear();
      if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('pagehide', onPageHide);
      if (guestId && guestToken) {
        try { postSignal('leave', { code, role: 'guest', guestId, token: guestToken }, 1500).catch(() => {}); } catch {}
      }
      try { dc.close(); } catch {}
      try { pc.close(); } catch {}
      if (sock.onclose) sock.onclose({ reason });
    }

    function onPageHide() {
      if (guestId && guestToken && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const b = JSON.stringify({ code, role: 'guest', guestId, token: guestToken });
        navigator.sendBeacon('api/signal.php?action=leave', new Blob([b], { type: 'application/json' }));
      }
    }
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', onPageHide);

    async function flushIce() {
      iceTimer = null;
      if (closed || !guestId || !iceOut.length) return;
      const cands = iceOut.splice(0, 24);
      try { await postSignal('signal', { code, role: 'guest', guestId, token: guestToken, type: 'ice', candidates: cands }); } catch {}
      if (!closed && iceOut.length && !iceTimer) iceTimer = setTimeout(flushIce, 45);
    }

    async function flushRelay() {
      relayTimer = null;
      if (closed || !useRelay || !guestId || relayInFlight || !relayOut.length) return;
      relayInFlight = true;
      const msgs = relayOut.splice(0, 32);
      try {
        const { status, data } = await postSignal('relay_push', { code, role: 'guest', guestId, token: guestToken, msgs });
        if (status === 404 || status === 403) { fail(mapSignalError(status, data && data.error)); return; }
      } catch {
        relayOut.unshift(...msgs.slice(0, Math.max(0, 140 - relayOut.length)));
      } finally {
        relayInFlight = false;
      }
      if (!closed && useRelay && relayOut.length && !relayTimer) relayTimer = setTimeout(flushRelay, 65);
    }

    async function switchToRelay() {
      if (closed || opened || useRelay || switching) return;
      if (!guestId || !guestToken) { fail('ice_failed'); return; }
      switching = true;
      if (relayFallbackTimer) { clearTimeout(relayFallbackTimer); relayFallbackTimer = null; }
      if (iceTimer) { clearTimeout(iceTimer); iceTimer = null; }
      try { dc.close(); } catch {}
      try { pc.close(); } catch {}
      try {
        const { status, data } = await postSignal('relay_open', { code, role: 'guest', guestId, token: guestToken });
        if (closed) return;
        if (status >= 400 || !data || !data.ok) { fail(mapSignalError(status, data && data.error)); return; }
        useRelay = true; switching = false; opened = true; sock.readyState = 1;
        if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
        if (sock.onopen) sock.onopen();
        pollSeq++;
        if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
        pollTimer = setTimeout(poll, 85);
      } catch {
        fail('ice_failed');
      }
    }

    pc.onicecandidate = e => {
      if (closed || opened || useRelay || switching) return;
      if (e.candidate) {
        if (String(e.candidate.candidate || '').includes(' typ relay')) sawRelayCand = true;
        iceOut.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex });
        if (guestId && !iceTimer) iceTimer = setTimeout(flushIce, 45);
      } else if (guestId && iceOut.length && !iceTimer) {
        flushIce();
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!closed && !opened && !useRelay && !switching && pc.iceConnectionState === 'failed' && guestId) switchToRelay();
    };

    pc.onconnectionstatechange = () => {
      if (closed || useRelay || switching) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (guestId && !opened) switchToRelay();
        else fail('ice_failed');
      } else if (pc.connectionState === 'disconnected') {
        if (!discTimer) discTimer = setTimeout(() => { if (!closed && pc.connectionState !== 'connected') fail('disconnected'); }, 6000);
      } else if (pc.connectionState === 'connected' && discTimer) {
        clearTimeout(discTimer); discTimer = null;
      }
    };

    dc.onopen = () => {
      if (closed || useRelay || switching) return;
      opened = true;
      sock.readyState = 1;
      if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
      if (relayFallbackTimer) { clearTimeout(relayFallbackTimer); relayFallbackTimer = null; }
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (iceOut.length) flushIce();
      if (sock.onopen) sock.onopen();
    };
    dc.onmessage = e => asm.onRaw(e.data, raw => { if (!closed && sock.onmessage) sock.onmessage({ data: raw }); });
    dc.onerror = () => { if (!useRelay && !switching && !opened && guestId) switchToRelay(); else if (!useRelay && !switching) fail('ice_failed'); };
    dc.onclose = () => { if (!useRelay && !switching) cleanup('channel_closed'); };

    let pollSeq = 0;
    async function poll() {
      const mySeq = ++pollSeq;
      pollTimer = null;
      if (closed || (opened && !useRelay)) return;
      try {
        const { status, data } = await postSignal('poll', { code, role: 'guest', guestId, token: guestToken });
        if (status === 404 || status === 403) { fail(mapSignalError(status, data && data.error)); return; }
        if (data && data.ok && !useRelay && Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (ev.type === 'answer' && ev.answer && !pc.currentRemoteDescription) {
              await pc.setRemoteDescription(ev.answer);
              while (remoteIceQ.length) try { await pc.addIceCandidate(remoteIceQ.shift()); } catch {}
            } else if (ev.type === 'ice' && Array.isArray(ev.candidates)) {
              for (const c of ev.candidates) {
                if (pc.currentRemoteDescription) try { await pc.addIceCandidate(c); } catch {}
                else if (remoteIceQ.length < 32) remoteIceQ.push(c);
              }
            }
          }
        }
        if (mySeq === pollSeq && data && data.ok && useRelay && Array.isArray(data.relayMsgs)) {
          for (const raw of data.relayMsgs) {
            if (!closed) asm.onRaw(raw, full => { if (!closed && sock.onmessage) sock.onmessage({ data: full }); });
          }
        }
      } catch {}
      if (mySeq === pollSeq && !closed && (!opened || useRelay) && !pollTimer) pollTimer = setTimeout(poll, useRelay ? 85 : 120);
    }

    (async () => {
      joinTimer = setTimeout(() => { if (switching || closed) return; if (!useRelay && !opened && guestId) switchToRelay(); else fail('timeout'); }, 16000);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const { status, data } = await postSignal('join', { code, offer: { type: offer.type, sdp: offer.sdp } });
        if (closed) return;
        if (status >= 400 || !data || !data.ok) { fail(mapSignalError(status, data && data.error)); return; }
        guestId = data.guestId; guestToken = data.guestToken;
        relayFallbackTimer = setTimeout(() => {
          if (!closed && !opened) {
            if (!sawRelayCand) switchToRelay();
            else relayFallbackTimer = setTimeout(() => { if (!closed && !opened) switchToRelay(); }, 3000);
          }
        }, 4200);
        if (iceOut.length && !iceTimer) iceTimer = setTimeout(flushIce, 45);
        poll();
      } catch {
        fail('signal_error');
      }
    })();

    return sock;
  }

  App.p2pClient = { connectP2PClient };
})();
