'use strict';

const Shared = require('../shared/constants');
const { GameEngine } = require('./gameEngine');
const { handleRoundCompletion } = require('./roomSeries');
const { startAutobattleMatch } = require('./autoSeries');
const { startRaceMatch } = require('./raceSeries');
const { startFallMatch } = require('./fallguysSeries');
const { startRouletteMatch } = require('./rouletteSeries');

const { ARENA, PLAYER_COLORS, WEAPONS } = Shared;
const BOT_NAMES = ['[Бот] Шустрик', '[Бот] Снайпи', '[Бот] Карандаш', '[Бот] Бублик', '[Бот] Ластик'];

function createRoomManager(broadcast) {
  const room = {
    status: 'LOBBY', // 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'INTERMISSION' | 'GAME_OVER'
    gameMode: 'arena', // 'arena' | 'autobattle' | 'race'
    duration: ARENA.DEFAULT_DURATION,
    roundsTotal: 1, // 1 | 2 | 3 (also lap count in race mode)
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
    autoEngine: null,
    raceEngine: null,
    raceTrackId: 'random',
    raceTrackPayload: null,
    fallEngine: null,
    fallCoursePayload: null,
    fallActiveIds: [],
    fallCourseOrder: [],
    fallTotalRounds: 1,
    fallBracket: [],
    rouletteEngine: null,
    autoActiveIds: [],
    autoTotalRounds: 1,
    autoBracket: [],
    lastIntermission: null,
    lastResult: null
  };

  function getLobbyPlayersPayload() {
    return Array.from(room.players.values()).map(p => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
      autoRoleId: p.autoRoleId, stats: p.stats, kartId: p.kartId,
      ready: p.ready, isAdmin: p.isAdmin, isSpectator: p.isSpectator
    }));
  }

  function broadcastLobby() {
    broadcast({
      type: 'lobby_state',
      status: room.status,
      gameMode: room.gameMode,
      raceTrackId: room.raceTrackId,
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
    if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
    if (room.autoEngine) { room.autoEngine.dispose(); }
  }

  function checkAutoStart() {
    // Match start is restricted strictly to the admin; keep readiness visible only.
    if (room.autoTimer) {
      clearInterval(room.autoTimer);
      room.autoTimer = null;
    }
  }

  function beginLiveSimulation() {
    if (!room.engine) return;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    broadcast({
      type: 'match_started',
      round: room.currentRound,
      roundsTotal: room.roundsTotal,
      map: room.engine.map,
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
        handleRoundCompletion({ room, broadcast, startRoundNumber, beginLiveSimulation });
      }
    }, 33);
  }

  function startRoundNumber(roundNum) {
    clearTimers();
    room.currentRound = roundNum;
    room.inSeriesOvertime = false;

    const activeRoundParts = room.participants.filter(p => p.isBot || room.players.has(p.id));
    if (activeRoundParts.length < 2) {
      resetToLobby('Недостаточно игроков для продолжения');
      return;
    }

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
      map: room.engine.map,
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

    if (room.gameMode === 'autobattle') {
      startAutobattleMatch({ room, broadcast, clearTimers, resetToLobby, botNames: BOT_NAMES }, activeHumans, effectiveBots);
      return;
    }
    if (room.gameMode === 'race') {
      startRaceMatch({ room, broadcast, clearTimers, botNames: BOT_NAMES }, activeHumans, effectiveBots);
      return;
    }
    if (room.gameMode === 'fallguys') {
      startFallMatch({ room, broadcast, clearTimers, resetToLobby, botNames: BOT_NAMES }, activeHumans, effectiveBots);
      return;
    }
    if (room.gameMode === 'roulette') {
      startRouletteMatch({ room, broadcast, clearTimers, botNames: BOT_NAMES }, activeHumans, effectiveBots);
      return;
    }

    const participants = activeHumans.map(p => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId, isBot: false
    }));

    const builds = ['balanced', 'dmg', 'rate', 'spd', 'hp'];
    for (let b = 0; b < effectiveBots; b++) {
      const usedWeapons = participants.map(x => x.weaponId);
      const botWeapon = WEAPONS.find(w => !usedWeapons.includes(w.id)) || WEAPONS[b % WEAPONS.length];
      const usedColors = new Set(participants.map(x => x.color));
      const botColor = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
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

  function resetToLobby(notice = null) {
    clearTimers();
    room.status = 'LOBBY';
    room.engine = null;
    room.autoEngine = null;
    room.raceEngine = null;
    room.raceTrackPayload = null;
    room.fallEngine = null;
    room.fallCoursePayload = null;
    room.fallBracket = [];
    room.rouletteEngine = null;
    room.autoBracket = [];
    room.lastResult = null;
    room.lastIntermission = null;
    room.inSeriesOvertime = false;
    room.players.forEach(p => {
      p.ready = false;
      p.isSpectator = false;
    });
    broadcast({ type: 'reset_lobby', notice, players: getLobbyPlayersPayload() });
    broadcastLobby();
  }

  function handleDisconnect(player) {
    room.players.delete(player.id);
    if (room.engine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
      const f = room.engine.fighterById.get(player.id);
      if (f) { f.alive = false; f.hp = 0; f.respawnTimer = 99999; }
    }
    if (room.autoEngine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
      room.autoEngine.markDisconnected(player.id);
    }
    if (room.raceEngine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
      const rr = room.raceEngine.racers.find(x => x.id === player.id);
      if (rr) rr.isBot = true;
    }
    if (room.fallEngine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
      room.fallEngine.markDisconnected(player.id);
    }
    if (room.rouletteEngine && (room.status === 'PLAYING' || room.status === 'COUNTDOWN')) {
      room.rouletteEngine.markDisconnected(player.id);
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
