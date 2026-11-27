'use strict';

const http = require('http');
const path = require('path');
const os = require('os');
const express = require('express');
const { WebSocketServer } = require('ws');

const Shared = require('./shared/constants');
const { GameEngine } = require('./server/gameEngine');

const { ARENA, PLAYER_COLORS, WEAPONS, UPGRADES, ORDER_SUGGESTIONS, getWeaponById, clamp } = Shared;

const PORT = process.env.PORT || 3000;
const ADMIN_USER = 'sas';
const ADMIN_PASS = 'tat';
const MAX_PLAYERS = 12;

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));

let nextSocketSeq = 1;

const room = {
  status: 'LOBBY', // 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'INTERMISSION' | 'GAME_OVER'
  duration: ARENA.DEFAULT_DURATION,
  roundsTotal: 1, // 1 | 2 | 3
  currentRound: 1,
  botCount: 0,
  players: new Map(),
  participants: [],
  seriesStats: new Map(),
  inSeriesOvertime: false,

  autoTimer: null,
  autoSec: 3,
  countdownTimer: null,
  countdownSec: 3,
  intermissionTimer: null,
  intermissionSec: 5,
  tickTimer: null,
  lastTickAt: 0,
  engine: null,
  lastIntermission: null,
  lastResult: null
};

const BOT_NAMES = ['[Бот] Шустрик', '[Бот] Снайпи', '[Бот] Карандаш', '[Бот] Бублик', '[Бот] Ластик'];

function sendTo(ws, msg) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(msg) {
  const raw = JSON.stringify(msg);
  wss.clients.forEach(c => {
    if (c.readyState === 1) c.send(raw);
  });
}

function getLobbyPlayersPayload() {
  return Array.from(room.players.values()).map(p => ({
    id: p.id,
    name: p.name,
    color: p.color,
    weaponId: p.weaponId,
    ready: p.ready,
    isAdmin: p.isAdmin,
    isSpectator: p.isSpectator
  }));
}

function broadcastLobby() {
  broadcast({
    type: 'lobby_state',
    status: room.status,
    duration: room.duration,
    roundsTotal: room.roundsTotal,
    botCount: room.botCount,
    autoCountdown: room.autoTimer ? room.autoSec : null,
    players: getLobbyPlayersPayload()
  });
}

function clearTimers() {
  if (room.autoTimer) { clearInterval(room.autoTimer); room.autoTimer = null; }
  if (room.countdownTimer) { clearInterval(room.countdownTimer); room.countdownTimer = null; }
  if (room.intermissionTimer) { clearInterval(room.intermissionTimer); room.intermissionTimer = null; }
  if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
}

function checkAutoStart() {
  if (room.status !== 'LOBBY') return;
  const active = Array.from(room.players.values()).filter(p => !p.isSpectator && p.name.length > 0);
  const needBots = room.botCount > 0 ? 1 : 2;
  const allReady = active.length >= needBots && active.every(p => p.ready);

  if (allReady && !room.autoTimer) {
    room.autoSec = 3;
    room.autoTimer = setInterval(() => {
      room.autoSec--;
      if (room.autoSec <= 0) {
        clearInterval(room.autoTimer);
        room.autoTimer = null;
        startMatch(false);
      } else {
        broadcastLobby();
      }
    }, 1000);
    broadcastLobby();
  } else if (!allReady && room.autoTimer) {
    clearInterval(room.autoTimer);
    room.autoTimer = null;
    broadcastLobby();
  }
}

function startMatch(soloPractice = false) {
  if (room.status !== 'LOBBY') return;
  clearTimers();

  const activeHumans = Array.from(room.players.values()).filter(p => !p.isSpectator && p.name.length > 0);
  if (activeHumans.length === 0) return;

  const effectiveBots = soloPractice && activeHumans.length === 1
    ? Math.max(3, room.botCount)
    : room.botCount;

  if (activeHumans.length + effectiveBots < 2) return;

  const participants = activeHumans.map(p => ({
    id: p.id,
    name: p.name,
    color: p.color,
    weaponId: p.weaponId,
    isBot: false
  }));

  room.players.forEach(p => {
    if (!participants.some(x => x.id === p.id)) p.isSpectator = true;
  });

  const builds = ['balanced', 'dmg', 'rate', 'spd', 'hp'];
  for (let b = 0; b < effectiveBots; b++) {
    const usedWeapons = participants.map(x => x.weaponId);
    const botWeapon = WEAPONS.find(w => !usedWeapons.includes(w.id)) || WEAPONS[b % WEAPONS.length];
    const botColor = PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    participants.push({
      id: `bot_${b + 1}`,
      name: BOT_NAMES[b % BOT_NAMES.length],
      color: botColor,
      weaponId: botWeapon.id,
      isBot: true,
      botBuild: builds[b % builds.length]
    });
  }

  room.participants = participants;
  room.currentRound = 1;
  room.inSeriesOvertime = false;
  room.lastResult = null;
  room.lastIntermission = null;
  room.seriesStats.clear();
  participants.forEach(p => {
    room.seriesStats.set(p.id, {
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId, isBot: p.isBot,
      score: 0, kills: 0, deaths: 0, damageDealt: 0, starsCollected: 0
    });
  });

  startRoundNumber(1);
}

function startRoundNumber(roundNum) {
  clearTimers();
  room.currentRound = roundNum;
  room.inSeriesOvertime = false;

  // Keep connected humans + bots for each round
  const activeRoundParts = room.participants.filter(p => p.isBot || room.players.has(p.id));
  if (activeRoundParts.length < 2) {
    resetToLobby('Недостаточно игроков для продолжения');
    return;
  }

  // Always let GameEngine know not to force per-round overtime if this is not the final decision (or when multi-round)
  room.engine = new GameEngine({
    duration: room.duration,
    skipOvertime: room.roundsTotal > 1
  });
  room.engine.initMatch(activeRoundParts);
  room.status = 'COUNTDOWN';
  room.countdownSec = 3;

  broadcast({
    type: 'match_countdown',
    left: room.countdownSec,
    duration: room.duration,
    round: room.currentRound,
    roundsTotal: room.roundsTotal,
    participants: activeRoundParts.map(p => ({ id: p.id, name: p.name, color: p.color, weaponId: p.weaponId, isBot: p.isBot })),
    spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
  });

  room.countdownTimer = setInterval(() => {
    room.countdownSec--;
    if (room.countdownSec <= 0) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      beginLiveSimulation();
    } else {
      broadcast({ type: 'countdown_tick', left: room.countdownSec, round: room.currentRound, roundsTotal: room.roundsTotal });
    }
  }, 1000);
}

function beginLiveSimulation() {
  if (!room.engine) return;
  room.status = 'PLAYING';
  room.lastTickAt = Date.now();
  broadcast({
    type: 'match_started',
    round: room.currentRound,
    roundsTotal: room.roundsTotal,
    snapshot: room.engine.getSnapshot()
  });

  room.tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
    room.lastTickAt = now;

    room.engine.step(dt);
    const snap = room.engine.getSnapshot();
    snap.round = room.currentRound;
    snap.roundsTotal = room.roundsTotal;
    broadcast({ type: 'tick', snapshot: snap });

    if (room.engine.phase === 'FINISHED') {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
      onEngineRoundFinished();
    }
  }, 33);
}

function getSeriesContenders() {
  const all = Array.from(room.seriesStats.values()).filter(s => s.isBot || room.players.has(s.id));
  const humans = all.filter(s => !s.isBot);
  return humans.length >= 2 ? humans : all;
}

function buildSeriesStandings(forcedLoserId = null) {
  const contenders = getSeriesContenders();
  const sorted = [...contenders].sort((a, b) => {
    if (forcedLoserId) {
      if (a.id === forcedLoserId) return 1;
      if (b.id === forcedLoserId) return -1;
    }
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return b.damageDealt - a.damageDealt;
  });
  const lastId = forcedLoserId || (sorted.length ? sorted[sorted.length - 1].id : null);
  return sorted.map((s, idx) => ({
    rank: idx + 1,
    id: s.id,
    name: s.name,
    color: s.color,
    weaponId: s.weaponId,
    weaponName: getWeaponById(s.weaponId).name,
    weaponIcon: getWeaponById(s.weaponId).icon,
    isBot: s.isBot,
    score: s.score,
    kills: s.kills,
    deaths: s.deaths,
    damageDealt: Math.round(s.damageDealt),
    starsCollected: s.starsCollected,
    isLoser: s.id === lastId
  }));
}

function onEngineRoundFinished() {
  // Single-round match uses engine result directly
  if (room.roundsTotal === 1) {
    finishEntireMatch({
      loser: room.engine.loser ? {
        id: room.engine.loser.id,
        name: room.engine.loser.name,
        color: room.engine.loser.color,
        weaponId: room.engine.loser.weaponId,
        score: room.engine.loser.score,
        isBot: room.engine.loser.isBot
      } : null,
      standings: room.engine.standings,
      orderSuggestion: room.engine.orderSuggestion,
      roundsTotal: 1,
      elapsed: Math.round(room.engine.elapsed)
    });
    return;
  }

  // If returning from Final Series Overtime tie-break:
  if (room.inSeriesOvertime) {
    const otLoser = room.engine.loser;
    const standings = buildSeriesStandings(otLoser ? otLoser.id : null);
    const loserRow = standings.find(s => s.isLoser) || standings[standings.length - 1];
    finishEntireMatch({
      loser: loserRow,
      standings,
      orderSuggestion: room.engine.orderSuggestion || ORDER_SUGGESTIONS[0],
      roundsTotal: room.roundsTotal,
      elapsed: Math.round(room.engine.elapsed)
    });
    return;
  }

  // Accumulate round scores into seriesStats
  for (const f of room.engine.fighters) {
    const entry = room.seriesStats.get(f.id);
    if (entry) {
      entry.score += f.score;
      entry.kills += f.kills;
      entry.deaths += f.deaths;
      entry.damageDealt += f.damageDealt;
      entry.starsCollected += f.starsCollected;
    }
  }

  if (room.currentRound < room.roundsTotal) {
    // Intermediate round finished -> short 5s intermission before next round
    room.status = 'INTERMISSION';
    room.intermissionSec = 5;
    const payload = {
      round: room.currentRound,
      roundsTotal: room.roundsTotal,
      roundStandings: room.engine.standings,
      seriesStandings: buildSeriesStandings(),
      left: room.intermissionSec
    };
    room.lastIntermission = payload;
    broadcast({ type: 'round_intermission', ...payload });

    room.intermissionTimer = setInterval(() => {
      room.intermissionSec--;
      if (room.intermissionSec <= 0) {
        clearInterval(room.intermissionTimer);
        room.intermissionTimer = null;
        startRoundNumber(room.currentRound + 1);
      } else {
        broadcast({ type: 'intermission_tick', left: room.intermissionSec });
      }
    }, 1000);
    return;
  }

  // Final round of multi-round series -> check total score ties at the bottom!
  const contenders = getSeriesContenders();
  const minTotal = Math.min(...contenders.map(c => c.score));
  const tiedBottom = contenders.filter(c => c.score === minTotal);

  if (tiedBottom.length > 1 && contenders.length >= 2) {
    room.inSeriesOvertime = true;
    room.engine.skipOvertime = false;
    room.engine.startOvertimeForIds(tiedBottom.map(t => t.id));
    beginLiveSimulation();
    return;
  }

  const standings = buildSeriesStandings();
  const loserRow = standings[standings.length - 1];
  const suggestion = ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
  finishEntireMatch({
    loser: loserRow,
    standings,
    orderSuggestion: suggestion,
    roundsTotal: room.roundsTotal,
    elapsed: room.duration * room.roundsTotal
  });
}

function finishEntireMatch(result) {
  room.status = 'GAME_OVER';
  room.lastResult = result;
  broadcast({ type: 'game_over', result });
}

function resetToLobby(notice = null) {
  clearTimers();
  room.status = 'LOBBY';
  room.engine = null;
  room.lastResult = null;
  room.lastIntermission = null;
  room.inSeriesOvertime = false;
  room.players.forEach(p => {
    p.ready = false;
    p.isSpectator = false;
  });
  broadcast({
    type: 'reset_lobby',
    notice,
    players: getLobbyPlayersPayload()
  });
  broadcastLobby();
}

wss.on('connection', ws => {
  if (room.players.size >= MAX_PLAYERS) {
    sendTo(ws, { type: 'room_full' });
    ws.close();
    return;
  }

  const id = `p_${nextSocketSeq++}`;
  const defaultColor = PLAYER_COLORS[(nextSocketSeq - 2) % PLAYER_COLORS.length];
  const lateJoinSpectator = room.status !== 'LOBBY';

  const player = {
    id,
    ws,
    name: '',
    color: defaultColor,
    weaponId: WEAPONS[0].id,
    ready: false,
    isAdmin: false,
    isSpectator: lateJoinSpectator
  };
  room.players.set(id, player);

  sendTo(ws, {
    type: 'handshake',
    playerId: id,
    status: room.status,
    duration: room.duration,
    roundsTotal: room.roundsTotal,
    currentRound: room.currentRound,
    botCount: room.botCount,
    isSpectator: player.isSpectator,
    defaultColor,
    weapons: WEAPONS,
    upgrades: UPGRADES,
    snapshot: room.engine ? { ...room.engine.getSnapshot(), round: room.currentRound, roundsTotal: room.roundsTotal } : null,
    intermission: room.lastIntermission,
    result: room.lastResult
  });

  broadcastLobby();

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    handleMessage(player, msg);
  });

  ws.on('close', () => {
    handleDisconnect(player);
  });
});

function handleDisconnect(player) {
  room.players.delete(player.id);

  if (room.engine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
    const f = room.engine.fighterById.get(player.id);
    if (f) {
      f.alive = false;
      f.hp = 0;
      f.respawnTimer = 99999;
    }
  }

  if (room.players.size === 0 && room.status !== 'LOBBY') {
    resetToLobby();
    return;
  }

  checkAutoStart();
  broadcastLobby();
}

function handleMessage(player, msg) {
  if (!msg || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'set_profile': {
      if (room.status !== 'LOBBY') return;
      if (typeof msg.name === 'string') {
        const clean = msg.name.trim().slice(0, 18);
        if (clean) {
          for (const [otherId, other] of room.players.entries()) {
            if (otherId !== player.id && other.name && other.name.toLowerCase() === clean.toLowerCase()) {
              sendTo(other.ws, { type: 'kicked', reason: 'Вы зашли с другого устройства под тем же именем' });
              other.ws.close();
              room.players.delete(otherId);
            }
          }
          player.name = clean;
        }
      }
      if (typeof msg.weaponId === 'string' && WEAPONS.some(w => w.id === msg.weaponId)) {
        player.weaponId = msg.weaponId;
      }
      if (typeof msg.color === 'string' && PLAYER_COLORS.includes(msg.color)) {
        player.color = msg.color;
      }
      broadcastLobby();
      break;
    }

    case 'set_rounds': {
      if (room.status !== 'LOBBY') return;
      const r = clamp(Math.floor(Number(msg.rounds) || 1), 1, 3);
      room.roundsTotal = r;
      broadcastLobby();
      break;
    }

    case 'toggle_ready': {
      if (room.status !== 'LOBBY' || player.isSpectator) return;
      if (!player.name) return;
      player.ready = !player.ready;
      checkAutoStart();
      broadcastLobby();
      break;
    }

    case 'toggle_spectator': {
      if (room.status !== 'LOBBY') return;
      player.isSpectator = Boolean(msg.isSpectator);
      if (player.isSpectator) player.ready = false;
      checkAutoStart();
      broadcastLobby();
      break;
    }

    case 'start_solo_practice': {
      if (room.status !== 'LOBBY') return;
      if (!player.name) player.name = 'Игрок';
      player.isSpectator = false;
      player.ready = true;
      const activeHumans = Array.from(room.players.values()).filter(p => !p.isSpectator && p.name);
      if (activeHumans.length === 1) {
        startMatch(true);
      }
      break;
    }

    case 'input': {
      if (room.status === 'PLAYING' && room.engine && !player.isSpectator) {
        room.engine.setInput(player.id, msg);
      }
      break;
    }

    case 'upgrade': {
      if (room.status === 'PLAYING' && room.engine && !player.isSpectator) {
        room.engine.applyUpgrade(player.id, msg.upgradeId);
      }
      break;
    }

    case 'return_to_lobby': {
      if (room.status === 'GAME_OVER' || player.isAdmin) {
        resetToLobby();
      }
      break;
    }

    case 'admin_login': {
      if (msg.user === ADMIN_USER && msg.pass === ADMIN_PASS) {
        player.isAdmin = true;
        sendTo(player.ws, { type: 'admin_ok' });
        broadcastLobby();
      } else {
        sendTo(player.ws, { type: 'admin_fail' });
      }
      break;
    }

    case 'admin_start': {
      if (!player.isAdmin || room.status !== 'LOBBY') return;
      const active = Array.from(room.players.values()).filter(p => !p.isSpectator && p.name);
      if (active.length === 1 && room.botCount === 0) startMatch(true);
      else startMatch(false);
      break;
    }

    case 'admin_reset': {
      if (!player.isAdmin) return;
      resetToLobby('Организатор перезапустил лобби');
      break;
    }

    case 'admin_kick': {
      if (!player.isAdmin) return;
      const target = room.players.get(msg.targetId);
      if (target && target !== player) {
        sendTo(target.ws, { type: 'kicked', reason: 'Организатор исключил вас из комнаты' });
        setTimeout(() => {
          try { target.ws.close(); } catch {}
          handleDisconnect(target);
        }, 40);
      }
      break;
    }

    case 'admin_settings': {
      if (!player.isAdmin) return;
      if (msg.duration !== undefined) {
        room.duration = clamp(Number(msg.duration) || ARENA.DEFAULT_DURATION, 30, 120);
      }
      if (msg.roundsTotal !== undefined) {
        room.roundsTotal = clamp(Math.floor(Number(msg.roundsTotal) || 1), 1, 3);
      }
      if (msg.botCount !== undefined) {
        room.botCount = clamp(Math.floor(Number(msg.botCount) || 0), 0, 4);
      }
      checkAutoStart();
      broadcastLobby();
      break;
    }
  }
}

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

module.exports = { app, server, room };
