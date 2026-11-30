'use strict';

const http = require('http');
const path = require('path');
const os = require('os');
const express = require('express');
const { WebSocketServer } = require('ws');

const { createRoomManager } = require('./server/roomManager');
const { attachWebSocketHandlers } = require('./server/wsHandlers');

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));

function sendTo(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(msg) {
  const raw = JSON.stringify(msg);
  wss.clients.forEach(c => { if (c.readyState === 1) c.send(raw); });
}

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
    console.log('✏️  ТЕТРАДНЫЙ ЗАМЕС (Кто последний — тот заказывает!)');
    console.log(`💻 Локально: http://localhost:${PORT}`);
    ips.forEach(ip => console.log(`📱 По сети:  http://${ip.address}:${PORT} (${ip.name})`));
    console.log('=============================================================\n');
  });
}

module.exports = { app, server, room: roomMgr.room };
