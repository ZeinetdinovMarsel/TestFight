'use strict';

let nodeCrypto = null;
try { nodeCrypto = require('crypto'); } catch {}

const MAX_PLAYERS = 15;
const MAX_CONNS_PER_IP = 8;
const MSG_RATE_WINDOW_MS = 1000;
const MSG_RATE_MAX = 140;
const ADMIN_FAIL_MAX = 5;
const ADMIN_LOCK_MS = 60000;
const envObj = (typeof process !== 'undefined' && process && process.env) ? process.env : {};
const ADMIN_USER = envObj.ADMIN_USER || 'sas';
const ADMIN_PASS = envObj.ADMIN_PASS || 'tat';

function stripControlChars(str) {
  return String(str || '').replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
}

function safeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (nodeCrypto && typeof Buffer !== 'undefined') {
    const ab = Buffer.from(a, 'utf8'), bb = Buffer.from(b, 'utf8');
    if (ab.length !== bb.length) {
      const pad = Buffer.alloc(Math.max(ab.length, bb.length));
      ab.copy(pad);
      nodeCrypto.timingSafeEqual(pad, pad);
      return false;
    }
    return nodeCrypto.timingSafeEqual(ab, bb);
  }
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function ownProp(obj, key) {
  return Boolean(obj && typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key));
}

function dedupName(players, selfId, rawName) {
  const base = stripControlChars(rawName).trim().slice(0, 18);
  if (!base) return '';
  const taken = new Set();
  for (const [oid, other] of players.entries()) {
    if (oid !== selfId && other.name) taken.add(other.name.toLowerCase());
  }
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; n < 99; n++) {
    const suf = ` #${n}`;
    const cand = base.slice(0, Math.max(1, 18 - suf.length)) + suf;
    if (!taken.has(cand.toLowerCase())) return cand;
  }
  return base;
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '109.69.20.104') return true;
    if (h.endsWith('.beget.tech') || h.endsWith('.beget.app')) return true;
    const extra = String(envObj.ALLOWED_ORIGINS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    return extra.includes(u.origin.toLowerCase()) || extra.includes(h);
  } catch {
    return false;
  }
}

function createAuthAndRateGuard() {
  const failsByIp = new Map();
  const connsByIp = new Map();

  function trackConn(ip) {
    const cur = connsByIp.get(ip) || 0;
    if (cur >= MAX_CONNS_PER_IP) return false;
    connsByIp.set(ip, cur + 1);
    return true;
  }
  function releaseConn(ip) {
    const cur = (connsByIp.get(ip) || 1) - 1;
    if (cur <= 0) connsByIp.delete(ip); else connsByIp.set(ip, cur);
  }
  function allowMsg(player, now = Date.now()) {
    if (!player._rateAt || now - player._rateAt > MSG_RATE_WINDOW_MS) {
      player._rateAt = now;
      player._rateCnt = 1;
      return true;
    }
    player._rateCnt++;
    return player._rateCnt <= MSG_RATE_MAX;
  }
  function checkAdminLogin(ip, user, pass, now = Date.now()) {
    const st = failsByIp.get(ip) || { count: 0, lockUntil: 0 };
    if (st.lockUntil > now) return { ok: false, locked: true };
    const uOk = safeEqualStr(user, ADMIN_USER), pOk = safeEqualStr(pass, ADMIN_PASS);
    if (uOk && pOk) { failsByIp.delete(ip); return { ok: true, locked: false }; }
    st.count += 1;
    if (st.count >= ADMIN_FAIL_MAX) { st.lockUntil = now + ADMIN_LOCK_MS; st.count = 0; }
    failsByIp.set(ip, st);
    return { ok: false, locked: st.lockUntil > now };
  }
  return { trackConn, releaseConn, allowMsg, checkAdminLogin };
}

module.exports = { MAX_PLAYERS, stripControlChars, ownProp, dedupName, isOriginAllowed, createAuthAndRateGuard };
