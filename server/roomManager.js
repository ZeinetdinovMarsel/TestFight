'use strict';

const Shared = require('../shared/constants');
const { ARENA } = Shared;
const { getServerMode } = require('./modeRegistry');

// Register built-in server mode adapters
require('./arenaSeries');
require('./autoSeries');
require('./raceSeries');
require('./fallguysSeries');
require('./buckshotSeries');
require('./diceDropSeries');
require('./boardSeries');
require('./rouletteSeries');
require('./derbySeries');
require('./mkSeries');
require('./footballSeries');
require('./mindLuckSeries');
require('./marbleSeries');
require('./liarsSeries');
require('./scamSeries');
require('./bombermanSeries');
require('./bladeBallSeries');
require('./glassBridgeSeries');
require('./paperIoSeries');
require('./fpsSeries');
require('./kothSeries');

const BOT_NAMES = ['[Бот] Шустрик', '[Бот] Снайпи', '[Бот] Карандаш', '[Бот] Бублик', '[Бот] Ластик'];

function createRoomManager(broadcast) {
  const room = {
    status: 'LOBBY',
    gameMode: 'arena',
    duration: ARENA.DEFAULT_DURATION,
    roundsTotal: 1,
    currentRound: 1,
    botCount: 0,
    timing: { countdownMs: 1000, intermissionMs: 1000, tickMs: 33 },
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
    gameOverTimer: null,
    gameOverLeft: 0,
    tickTimer: null,
    lastTickAt: 0,

    activeEngine: null,
    engine: null,
    autoEngine: null,
    raceEngine: null,
    raceTrackId: 'random',
    raceTrackPayload: null,
    fpsMapId: 'random',
    fpsSubMode: 'fps',
    marbleSkills: true,
    liarsClassic: false,
    lastFpsMapId: null,
    fallEngine: null,
    fallCoursePayload: null,
    fallActiveIds: [],
    fallCourseOrder: [],
    fallTotalRounds: 1,
    fallBracket: [],
    autoActiveIds: [],
    autoTotalRounds: 1,
    autoBracket: [],
    modeState: {},
    lastIntermission: null,
    lastResult: null
  };

  function getLobbyPlayersPayload() {
    return Array.from(room.players.values()).map(p => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
      autoRoleId: p.autoRoleId, stats: p.stats, kartId: p.kartId, mkFighterId: p.mkFighterId || 'scorpion',
      ready: p.ready, isAdmin: p.isAdmin, isSpectator: p.isSpectator
    }));
  }

  function broadcastLobby() {
    broadcast({
      type: 'lobby_state',
      status: room.status,
      gameMode: room.gameMode,
      raceTrackId: room.raceTrackId,
      fpsMapId: room.fpsMapId,
      fpsSubMode: room.fpsSubMode || 'fps',
      marbleSkills: room.marbleSkills !== false,
      liarsClassic: Boolean(room.liarsClassic),
      duration: room.duration,
      roundsTotal: room.roundsTotal,
      botCount: room.botCount,
      autoCountdown: null,
      players: getLobbyPlayersPayload()
    });
  }

  function clearTimers() {
    if (room.autoTimer) { clearInterval(room.autoTimer); room.autoTimer = null; }
    if (room.countdownTimer) { clearInterval(room.countdownTimer); room.countdownTimer = null; }
    if (room.intermissionTimer) { clearInterval(room.intermissionTimer); room.intermissionTimer = null; }
    if (room.gameOverTimer) { clearInterval(room.gameOverTimer); room.gameOverTimer = null; }
    if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
  }

  function checkAutoStart() {
    if (room.autoTimer) {
      clearInterval(room.autoTimer);
      room.autoTimer = null;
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

    const humanIds = new Set(activeHumans.map(p => p.id));
    room.players.forEach(p => { if (!humanIds.has(p.id)) p.isSpectator = true; });

    const adapter = getServerMode(room.gameMode);
    if (adapter) {
      adapter.startMatch({ room, broadcast, clearTimers, resetToLobby, botNames: BOT_NAMES }, activeHumans, effectiveBots);
    }
  }

  function resetToLobby(notice = null) {
    clearTimers();
    room.status = 'LOBBY';
    room.activeEngine = null;
    room.engine = null;
    room.autoEngine = null;
    room.raceEngine = null;
    room.raceTrackPayload = null;
    room.fallEngine = null;
    room.fallCoursePayload = null;
    room.fallActiveIds = [];
    room.fallCourseOrder = [];
    room.fallTotalRounds = 1;
    room.fallBracket = [];
    room.rouletteEngine = null;
    room.autoActiveIds = [];
    room.autoTotalRounds = 1;
    room.autoBracket = [];
    room.participants = [];
    if (room.seriesStats && room.seriesStats.clear) room.seriesStats.clear();
    room.currentRound = 1;
    room.modeState = {};
    room.lastResult = null;
    room.lastIntermission = null;
    room.gameOverLeft = 0;
    room.inSeriesOvertime = false;
    room.players.forEach(p => {
      p.ready = false;
      p.isSpectator = false;
    });
    broadcast({ type: 'reset_lobby', notice, players: getLobbyPlayersPayload() });
    broadcastLobby();
  }

  function scheduleGameOverReset(sec = 45) {
    if (room.gameOverTimer) { clearInterval(room.gameOverTimer); room.gameOverTimer = null; }
    const stepMs = (room.timing && room.timing.gameOverResetMs) || 1000;
    room.gameOverLeft = Math.max(1, Math.floor(sec));
    room.gameOverTimer = setInterval(() => {
      if (room.status !== 'GAME_OVER') {
        clearInterval(room.gameOverTimer); room.gameOverTimer = null; room.gameOverLeft = 0;
        return;
      }
      room.gameOverLeft--;
      if (room.gameOverLeft <= 0) {
        clearInterval(room.gameOverTimer); room.gameOverTimer = null;
        resetToLobby('Комната автоматически вернулась в лобби');
      } else {
        broadcast({ type: 'game_over_tick', left: room.gameOverLeft });
      }
    }, stepMs);
    if (room.gameOverTimer && room.gameOverTimer.unref) room.gameOverTimer.unref();
  }
  room.scheduleGameOverReset = scheduleGameOverReset;

  function handleDisconnect(player) {
    if (!player || !room.players.has(player.id)) return;
    room.players.delete(player.id);
    if (room.status === 'PLAYING' || room.status === 'COUNTDOWN' || room.status === 'INTERMISSION') {
      const adapter = getServerMode(room.gameMode);
      if (adapter && adapter.onDisconnect) adapter.onDisconnect(room, player.id);
    }
    if (room.players.size === 0 && room.status !== 'LOBBY') {
      resetToLobby();
      return;
    }
    checkAutoStart();
    broadcastLobby();
  }

  return { room, broadcastLobby, checkAutoStart, startMatch, resetToLobby, handleDisconnect };
}

module.exports = { createRoomManager };
