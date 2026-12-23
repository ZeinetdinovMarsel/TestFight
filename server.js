'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const express = require('express');
const { WebSocketServer } = require('ws');

const Shared = require('./shared/constants');
const { createRoomManager } = require('./server/roomManager');
const { attachWebSocketHandlers } = require('./server/wsHandlers');

const PORT = process.env.PORT || 3000;
const BACKEND_ONLY = process.env.BACKEND_ONLY === '1';
const FRONTEND_URL = (process.env.FRONTEND_URL || '').trim();

function configureHttpApp(targetApp, opts = {}) {
  const backendOnly = Boolean(opts.backendOnly);
  const frontendUrl = (opts.frontendUrl || '').trim();

  targetApp.get('/health', (_req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.json({
      ok: true,
      role: backendOnly ? 'backend_only' : 'standalone',
      syncTag: Shared.APP_SYNC_TAG,
      syncSig: Shared.SYNC_SIG
    });
  });

  if (backendOnly) {
    targetApp.get('/', (_req, res) => {
      if (frontendUrl) return res.redirect(302, frontendUrl);
      return res.json({
        ok: true,
        service: 'pencil-rush-backend',
        ws: true,
        syncTag: Shared.APP_SYNC_TAG,
        syncSig: Shared.SYNC_SIG
      });
    });
    targetApp.use((_req, res) => {
      res.status(404).json({ ok: false, error: 'backend_only_ws_server', syncTag: Shared.APP_SYNC_TAG });
    });
  } else {
    const serveAudioManifest = (sub, res) => {
      try {
        const root = path.join(__dirname, 'public', 'audio', sub), files = [];
        const walk = (d, pre) => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
          const p = path.join(d, e.name), r = pre ? `${pre}/${e.name}` : e.name;
          if (e.isDirectory()) walk(p, r); else if (/\.(mp3|wav|ogg)$/i.test(e.name)) files.push(r);
        });
        if (fs.existsSync(root)) walk(root, '');
        res.json({ files: files.sort() });
      } catch { res.json({ files: [] }); }
    };
    targetApp.get('/audio/cs/manifest.json', (_req, res) => serveAudioManifest('cs', res));
    targetApp.get('/audio/modes/manifest.json', (_req, res) => serveAudioManifest('modes', res));
    targetApp.use((req, res, next) => {
      const reqPath = (req.path || '').toLowerCase();
      if (reqPath.endsWith('.php') || reqPath.includes('/signal_data')) return res.status(404).end();
      next();
    });
    targetApp.use(express.static(path.join(__dirname, 'public')));
    targetApp.use('/shared', express.static(path.join(__dirname, 'shared')));
  }
}

const { isOriginAllowed } = require('./server/wsSecurity');
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  maxPayload: 65536,
  verifyClient: info => isOriginAllowed(info.origin)
});

configureHttpApp(app, { backendOnly: BACKEND_ONLY, frontendUrl: FRONTEND_URL });

function sendTo(ws, msg) {
  if (!ws || ws.readyState !== 1) return;
  try { ws.send(JSON.stringify(msg)); } catch { try { ws.terminate(); } catch {} }
}

function broadcast(msg) {
  let raw;
  try { raw = JSON.stringify(msg); } catch { return; }
  const s = msg && msg.snapshot;
  const isPureTick = msg && msg.type === 'tick' && !(s && ((s.ev && s.ev.length) || (s.events && s.events.length) || (s.kfEv && s.kfEv.length) || (s.g && s.g.length) || s.kf === 1));
  wss.clients.forEach(c => {
    if (c.readyState === 1 && (!isPureTick || c.bufferedAmount <= 131072)) {
      try { c.send(raw); } catch { try { c.terminate(); } catch {} }
    }
  });
}

const heartbeat = setInterval(() => {
  wss.clients.forEach(c => {
    if (c.isAlive === false) { try { c.terminate(); } catch {} return; }
    c.isAlive = false;
    try { c.ping(); } catch {}
  });
}, 15000);
if (heartbeat.unref) heartbeat.unref();
wss.on('close', () => clearInterval(heartbeat));

const roomMgr = createRoomManager(broadcast);
attachWebSocketHandlers({ wss, roomMgr, sendTo });

function getLocalIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254')) {
        ips.push({ name, address: net.address });
      }
    }
  }
  return ips;
}

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalIps();
    console.log('\n=============================================================');
    console.log(`ТЕТРАДНЫЙ ЗАМЕС (${BACKEND_ONLY ? 'BACKEND_ONLY WS' : 'STANDALONE'} · ${Shared.APP_SYNC_TAG}:${Shared.SYNC_SIG})`);
    console.log(` Локально: http://localhost:${PORT}`);
    ips.forEach(ip => console.log(` По сети:  http://${ip.address}:${PORT} (${ip.name})`));
    console.log('=============================================================\n');
  });
}

module.exports = { app, server, room: roomMgr.room, configureHttpApp };
