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
    const { getIceServers, sendDataChannelMsg, createChunkAssembler, postSignal } = App.p2pCodec;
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
      send(raw) { return sendDataChannelMsg(dc, raw, () => ++sock._seq); },
      close() { cleanup('closed_by_user'); },
      _seq: 0
    };

    let guestId = '', guestToken = '', pollTimer = null, joinTimer = null, discTimer = null, iceTimer = null;
    let closed = false, opened = false;
    const iceOut = [], remoteIceQ = [];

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
      asm.clear();
      if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('pagehide', onPageHide);
      if (guestId && guestToken && !opened) {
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
      if (!closed && iceOut.length && !iceTimer) iceTimer = setTimeout(flushIce, 90);
    }

    pc.onicecandidate = e => {
      if (closed || opened) return;
      if (e.candidate) {
        iceOut.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex });
        if (guestId && !iceTimer) iceTimer = setTimeout(flushIce, 90);
      } else if (guestId && iceOut.length && !iceTimer) {
        flushIce();
      }
    };

    pc.onconnectionstatechange = () => {
      if (closed) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fail('ice_failed');
      else if (pc.connectionState === 'disconnected') {
        if (!discTimer) discTimer = setTimeout(() => { if (!closed && pc.connectionState !== 'connected') fail('disconnected'); }, 6000);
      } else if (pc.connectionState === 'connected' && discTimer) {
        clearTimeout(discTimer); discTimer = null;
      }
    };

    dc.onopen = () => {
      if (closed) return;
      opened = true;
      sock.readyState = 1;
      if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (iceOut.length) flushIce();
      if (sock.onopen) sock.onopen();
    };
    dc.onmessage = e => asm.onRaw(e.data, raw => { if (!closed && sock.onmessage) sock.onmessage({ data: raw }); });
    dc.onerror = () => fail('ice_failed');
    dc.onclose = () => cleanup('channel_closed');

    async function poll() {
      if (closed || opened) return;
      try {
        const { status, data } = await postSignal('poll', { code, role: 'guest', guestId, token: guestToken });
        if (status === 404 || status === 403) { fail(mapSignalError(status, data && data.error)); return; }
        if (data && data.ok && Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (ev.type === 'answer' && ev.answer && !pc.currentRemoteDescription) {
              await pc.setRemoteDescription(ev.answer);
              while (remoteIceQ.length) try { await pc.addIceCandidate(remoteIceQ.shift()); } catch {}
            } else if (ev.type === 'ice' && Array.isArray(ev.candidates)) {
              for (const c of ev.candidates) {
                if (pc.currentRemoteDescription) try { await pc.addIceCandidate(c); } catch {}
                else remoteIceQ.push(c);
              }
            }
          }
        }
      } catch {}
      if (!closed && !opened) pollTimer = setTimeout(poll, 350);
    }

    (async () => {
      joinTimer = setTimeout(() => fail('timeout'), 18000);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const { status, data } = await postSignal('join', { code, offer: { type: offer.type, sdp: offer.sdp } });
        if (closed) return;
        if (status >= 400 || !data || !data.ok) { fail(mapSignalError(status, data && data.error)); return; }
        guestId = data.guestId; guestToken = data.guestToken;
        if (iceOut.length && !iceTimer) iceTimer = setTimeout(flushIce, 90);
        poll();
      } catch {
        fail('signal_error');
      }
    })();

    return sock;
  }

  App.p2pClient = { connectP2PClient };
})();
