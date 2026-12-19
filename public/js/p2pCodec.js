(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const MAX_FRAME_UTF8 = 12288;
  const MAX_RELAY_CHUNK = 14336;
  const CHUNK_PREFIX = '\u0001C:';
  const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

  const DEFAULT_ICE_SERVERS = [
    { urls: 'stun:109.69.20.104:3478' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'turn:109.69.20.104:3478?transport=udp', username: 'turnkollegi', credential: 'Kx7mQ2vN8pR4tY6z' },
    { urls: 'turn:109.69.20.104:3478?transport=tcp', username: 'turnkollegi', credential: 'Kx7mQ2vN8pR4tY6z' },
    { urls: 'turn:109.69.20.104:443?transport=tcp', username: 'turnkollegi', credential: 'Kx7mQ2vN8pR4tY6z' }
  ];

  function isDroppableTick(raw) {
    if (!raw || !raw.startsWith('{"type":"tick"')) return false;
    const has = k => raw.includes(`"${k}":[`) && !raw.includes(`"${k}":[]`);
    return !raw.includes('"kf":1') && !has('ev') && !has('events') && !has('kfEv') && !has('g');
  }

  function utf8Len(str) {
    return enc ? enc.encode(str).length : str.length * 3;
  }

  function validateIceItem(it) {
    if (!it || typeof it !== 'object' || !it.urls) return false;
    const arr = Array.isArray(it.urls) ? it.urls : [it.urls];
    return arr.length > 0 && arr.every(u => typeof u === 'string' && /^(stun|turn|turns):/i.test(u.trim()));
  }

  function getIceServers() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem('pencil_ice_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const ok = parsed.filter(validateIceItem);
          if (ok.length) return [...DEFAULT_ICE_SERVERS, ...ok];
        } else if (validateIceItem(parsed)) return [...DEFAULT_ICE_SERVERS, parsed];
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
    if (dc.bufferedAmount > 262144 && isDroppableTick(raw)) return false;
    if (utf8Len(raw) <= MAX_FRAME_UTF8) return safeSend(dc, raw);
    const slices = splitSurrogateSafe(raw, MAX_FRAME_UTF8);
    if (slices.length > 64) return false;
    const id = nextMsgIdFn ? nextMsgIdFn() : Math.floor(Math.random() * 1e6);
    for (let i = 0; i < slices.length; i++) {
      if (!safeSend(dc, `${CHUNK_PREFIX}${id}:${i}:${slices.length}:${slices[i]}`)) return false;
    }
    return true;
  }

  function encodeRelayChunks(raw, nextMsgIdFn) {
    if (typeof raw !== 'string') return [];
    if (utf8Len(raw) <= MAX_RELAY_CHUNK) return [raw];
    const slices = splitSurrogateSafe(raw, MAX_RELAY_CHUNK);
    if (slices.length > 64) return [];
    const id = nextMsgIdFn ? nextMsgIdFn() : Math.floor(Math.random() * 1e6);
    return slices.map((s, i) => `${CHUNK_PREFIX}${id}:${i}:${slices.length}:${s}`);
  }

  function createChunkAssembler() {
    const partial = new Map();
    const order = [];
    let totalBytes = 0;
    const dropEntry = id => {
      const e = partial.get(id);
      if (e) { totalBytes = Math.max(0, totalBytes - e.bytes); partial.delete(id); }
      const oi = order.indexOf(id);
      if (oi >= 0) order.splice(oi, 1);
    };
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
          entry = { parts: new Array(total), got: 0, total, bytes: 0 };
          partial.set(id, entry);
          order.push(id);
          while (order.length > 4) dropEntry(order[0]);
        } else if (entry.total !== total) {
          dropEntry(id);
          return;
        }
        if (entry.parts[idx] === undefined) {
          const bLen = utf8Len(body);
          if (entry.bytes + bLen > 524288 || totalBytes + bLen > 786432) { dropEntry(id); return; }
          entry.parts[idx] = body; entry.got++; entry.bytes += bLen; totalBytes += bLen;
        }
        if (entry.got === entry.total) {
          const joined = entry.parts.join('');
          dropEntry(id);
          deliver(joined);
        }
      },
      clear() { partial.clear(); order.length = 0; totalBytes = 0; }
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
    MAX_FRAME_UTF8, MAX_RELAY_CHUNK, CHUNK_PREFIX, DEFAULT_ICE_SERVERS,
    utf8Len, isDroppableTick, getIceServers, splitSurrogateSafe, encodeRelayChunks, sendDataChannelMsg, createChunkAssembler, postSignal
  };
})();
