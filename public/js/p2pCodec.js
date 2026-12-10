(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const MAX_FRAME_UTF8 = 12288;
  const CHUNK_PREFIX = '\u0001C:';
  const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

  const DEFAULT_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:openrelay.metered.ca:80' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  ];

  function utf8Len(str) {
    return enc ? enc.encode(str).length : str.length * 3;
  }

  function getIceServers() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem('pencil_ice_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
        if (parsed && typeof parsed === 'object' && parsed.urls) return [...DEFAULT_ICE_SERVERS, parsed];
      }
    } catch {}
    return DEFAULT_ICE_SERVERS;
  }

  function splitSurrogateSafe(str, maxBytes = MAX_FRAME_UTF8) {
    if (utf8Len(str) <= maxBytes) return [str];
    const parts = [];
    let i = 0;
    while (i < str.length) {
      let end = Math.min(str.length, i + maxBytes);
      const fixSurr = pos => {
        if (pos > i + 1 && pos < str.length) {
          const code = str.charCodeAt(pos - 1);
          if (code >= 0xD800 && code <= 0xDBFF) return pos - 1;
        }
        return pos;
      };
      end = fixSurr(end);
      let slice = str.slice(i, end);
      let bytes = utf8Len(slice);
      while (bytes > maxBytes && end > i + 1) {
        const shrink = Math.max(i + 1, Math.floor(i + (end - i) * (maxBytes / bytes) * 0.92));
        end = fixSurr(shrink < end ? shrink : end - 1);
        slice = str.slice(i, end);
        bytes = utf8Len(slice);
      }
      parts.push(slice);
      i = end;
    }
    return parts;
  }

  function safeSend(dc, raw) {
    try {
      dc.send(raw);
      return true;
    } catch {
      try { dc.close(); } catch {}
      return false;
    }
  }

  function sendDataChannelMsg(dc, raw, nextMsgIdFn) {
    if (!dc || dc.readyState !== 'open' || typeof raw !== 'string') return false;
    if (dc.bufferedAmount > 262144 && raw.startsWith('{"type":"tick"')) return false;
    if (utf8Len(raw) <= MAX_FRAME_UTF8) return safeSend(dc, raw);
    const slices = splitSurrogateSafe(raw, MAX_FRAME_UTF8);
    const id = nextMsgIdFn ? nextMsgIdFn() : Math.floor(Math.random() * 1e6);
    for (let i = 0; i < slices.length; i++) {
      if (!safeSend(dc, `${CHUNK_PREFIX}${id}:${i}:${slices.length}:${slices[i]}`)) return false;
    }
    return true;
  }

  function createChunkAssembler() {
    const partial = new Map();
    const order = [];
    return {
      onRaw(raw, deliver) {
        if (typeof raw !== 'string') return;
        if (!raw.startsWith(CHUNK_PREFIX)) { deliver(raw); return; }
        const p1 = raw.indexOf(':', CHUNK_PREFIX.length);
        const p2 = p1 > 0 ? raw.indexOf(':', p1 + 1) : -1;
        const p3 = p2 > 0 ? raw.indexOf(':', p2 + 1) : -1;
        if (p1 < 0 || p2 < 0 || p3 < 0) return;
        const id = raw.slice(CHUNK_PREFIX.length, p1);
        const idx = Number(raw.slice(p1 + 1, p2));
        const total = Number(raw.slice(p2 + 1, p3));
        const body = raw.slice(p3 + 1);
        if (!Number.isInteger(idx) || !Number.isInteger(total) || total < 2 || total > 64 || idx < 0 || idx >= total) return;
        let entry = partial.get(id);
        if (!entry) {
          entry = { parts: new Array(total), got: 0, total };
          partial.set(id, entry);
          order.push(id);
          while (order.length > 4) partial.delete(order.shift());
        }
        if (entry.parts[idx] === undefined) { entry.parts[idx] = body; entry.got++; }
        if (entry.got === entry.total) {
          partial.delete(id);
          deliver(entry.parts.join(''));
        }
      },
      clear() { partial.clear(); order.length = 0; }
    };
  }

  async function postSignal(action, body, timeoutMs = 6000) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), timeoutMs) : null;
    try {
      const res = await fetch(`api/signal.php?action=${encodeURIComponent(action)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        cache: 'no-store',
        signal: ac ? ac.signal : undefined
      });
      const data = await res.json();
      return { status: res.status, data };
    } finally {
      if (t) clearTimeout(t);
    }
  }

  App.p2pCodec = {
    MAX_FRAME_UTF8, CHUNK_PREFIX, DEFAULT_ICE_SERVERS,
    utf8Len, getIceServers, splitSurrogateSafe, sendDataChannelMsg, createChunkAssembler, postSignal
  };
})();
