'use strict';

const Shared = require('../shared/constants');
const { ARENA, AUTOBATTLE_ARENA, AUTOBATTLE_ROLES, RACE_KARTS, RACE_TRACKS, PLAYER_COLORS, WEAPONS, UPGRADES, clamp, normalizeHexColor } = Shared;

const ADMIN_USER = 'sas';
const ADMIN_PASS = 'tat';
const MAX_PLAYERS = 15;

function findFreeAutoRoleId(players) {
  const used = new Set(Array.from(players.values()).filter(p => !p.isSpectator && p.autoRoleId !== null).map(p => p.autoRoleId));
  const free = AUTOBATTLE_ROLES.find(r => !used.has(r.id));
  return free ? free.id : AUTOBATTLE_ROLES[0].id;
}

function attachWebSocketHandlers({ wss, roomMgr, sendTo }) {
  const { room, broadcastLobby, checkAutoStart, startMatch, resetToLobby, handleDisconnect } = roomMgr;
  let nextSocketSeq = 1;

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
        if (typeof msg.weaponId === 'string' && WEAPONS.some(w => w.id === msg.weaponId)) player.weaponId = msg.weaponId;
        if (typeof msg.kartId === 'string' && RACE_KARTS.some(k => k.id === msg.kartId)) player.kartId = msg.kartId;
        const cleanColor = normalizeHexColor(msg.color);
        if (cleanColor) player.color = cleanColor;
        if (!player.isSpectator && typeof msg.autoRoleId === 'number' && AUTOBATTLE_ROLES.some(r => r.id === msg.autoRoleId)) {
          const taken = Array.from(room.players.values()).some(p => p.id !== player.id && !p.isSpectator && p.autoRoleId === msg.autoRoleId);
          if (!taken) player.autoRoleId = msg.autoRoleId;
        }
        if (msg.stats && typeof msg.stats === 'object') {
          const str = clamp(Math.floor(Number(msg.stats.str) || 0), 0, 10);
          const agi = clamp(Math.floor(Number(msg.stats.agi) || 0), 0, 10);
          const int = clamp(Math.floor(Number(msg.stats.int) || 0), 0, 10);
          if (str + agi + int <= 12) player.stats = { str, agi, int };
        }
        broadcastLobby();
        break;
      }

      case 'set_game_mode': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const nextMode = ['arena', 'autobattle', 'race', 'fallguys', 'roulette'].includes(msg.mode) ? msg.mode : null;
        if (!nextMode || nextMode === room.gameMode) return;
        room.gameMode = nextMode;
        if (nextMode === 'autobattle') room.duration = AUTOBATTLE_ARENA.DEFAULT_DURATION;
        else if (nextMode === 'race') { room.duration = 120; room.roundsTotal = Math.max(2, Math.min(3, room.roundsTotal)); }
        else if (nextMode === 'fallguys') room.duration = 75;
        else if (nextMode === 'roulette') { room.duration = 70; room.roundsTotal = 7; }
        else { room.duration = ARENA.DEFAULT_DURATION; room.roundsTotal = Math.min(3, room.roundsTotal); }
        room.players.forEach(p => {
          p.ready = false;
          if (!p.isSpectator && (p.autoRoleId === null || p.autoRoleId === undefined)) {
            p.autoRoleId = findFreeAutoRoleId(room.players);
          }
        });
        broadcastLobby();
        break;
      }

      case 'set_rounds': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        room.roundsTotal = clamp(Math.floor(Number(msg.rounds) || 1), 1, 3);
        broadcastLobby();
        break;
      }

      case 'set_race_track': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const tid = typeof msg.trackId === 'string' ? msg.trackId : 'random';
        if (tid === 'random' || (RACE_TRACKS || []).some(t => t.id === tid)) {
          room.raceTrackId = tid;
          broadcastLobby();
        }
        break;
      }

      case 'toggle_ready': {
        if (room.status !== 'LOBBY' || player.isSpectator || !player.name) return;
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
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        if (!player.name) player.name = 'Админ';
        player.isSpectator = false;
        player.ready = true;
        const activeHumans = Array.from(room.players.values()).filter(p => !p.isSpectator && p.name);
        if (activeHumans.length === 1) startMatch(true);
        else startMatch(false);
        break;
      }

      case 'input': {
        if (room.status !== 'PLAYING' || player.isSpectator) return;
        if (room.gameMode === 'race' && room.raceEngine) room.raceEngine.setInput(player.id, msg);
        else if (room.gameMode === 'fallguys' && room.fallEngine) room.fallEngine.setInput(player.id, msg);
        else if (room.gameMode === 'roulette' && room.rouletteEngine) room.rouletteEngine.setInput(player.id, msg);
        else if (room.engine) room.engine.setInput(player.id, msg);
        break;
      }

      case 'upgrade': {
        if (room.status === 'PLAYING' && room.engine && !player.isSpectator) {
          room.engine.applyUpgrade(player.id, msg.upgradeId);
        }
        break;
      }

      case 'return_to_lobby': {
        if (room.status === 'GAME_OVER' || player.isAdmin) resetToLobby();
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
        if (!player.isSpectator && !player.name) player.name = 'Админ';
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
        if (msg.duration !== undefined) room.duration = clamp(Number(msg.duration) || ARENA.DEFAULT_DURATION, 30, 120);
        if (msg.roundsTotal !== undefined) room.roundsTotal = clamp(Math.floor(Number(msg.roundsTotal) || 1), 1, 3);
        if (msg.botCount !== undefined) room.botCount = clamp(Math.floor(Number(msg.botCount) || 0), 0, 4);
        checkAutoStart();
        broadcastLobby();
        break;
      }
    }
  }

  wss.on('connection', ws => {
    if (room.players.size >= MAX_PLAYERS) {
      sendTo(ws, { type: 'room_full' });
      ws.close();
      return;
    }

    const id = `p_${nextSocketSeq++}`;
    const defaultColor = PLAYER_COLORS[(nextSocketSeq - 2) % PLAYER_COLORS.length];
    const autoRoleId = findFreeAutoRoleId(room.players);
    const defaultKartId = RACE_KARTS[(nextSocketSeq - 2) % RACE_KARTS.length].id;
    const player = {
      id, ws, name: '', color: defaultColor, weaponId: WEAPONS[0].id, kartId: defaultKartId,
      autoRoleId, stats: { str: 4, agi: 4, int: 4 },
      ready: false, isAdmin: false, isSpectator: room.status !== 'LOBBY'
    };
    room.players.set(id, player);

    const activeSnap = room.gameMode === 'autobattle'
      ? (room.autoEngine ? { ...room.autoEngine.getSnapshot(), round: room.currentRound, roundsTotal: room.autoTotalRounds } : null)
      : room.gameMode === 'race'
        ? (room.raceEngine ? room.raceEngine.getSnapshot() : null)
        : room.gameMode === 'fallguys'
          ? (room.fallEngine ? room.fallEngine.getSnapshot() : null)
          : room.gameMode === 'roulette'
            ? (room.rouletteEngine ? room.rouletteEngine.getSnapshot() : null)
            : (room.engine ? { ...room.engine.getSnapshot(), round: room.currentRound, roundsTotal: room.roundsTotal } : null);
    const activeMap = room.gameMode === 'autobattle'
      ? { w: AUTOBATTLE_ARENA.W, h: AUTOBATTLE_ARENA.H }
      : (room.gameMode === 'race' || room.gameMode === 'fallguys' || room.gameMode === 'roulette')
        ? { w: 1120, h: 660 }
        : (room.engine ? room.engine.map : null);

    sendTo(ws, {
      type: 'handshake',
      playerId: id,
      status: room.status,
      gameMode: room.gameMode,
      raceTrackId: room.raceTrackId,
      duration: room.duration,
      roundsTotal: room.gameMode === 'autobattle' ? room.autoTotalRounds : room.roundsTotal,
      currentRound: room.currentRound,
      botCount: room.botCount,
      isSpectator: player.isSpectator,
      defaultColor,
      autoRoleId,
      defaultKartId,
      weapons: WEAPONS,
      autoRoles: AUTOBATTLE_ROLES,
      raceKarts: RACE_KARTS,
      upgrades: UPGRADES,
      track: room.raceTrackPayload || null,
      course: room.fallCoursePayload || null,
      map: activeMap,
      snapshot: activeSnap,
      intermission: room.lastIntermission,
      result: room.lastResult
    });

    broadcastLobby();

    ws.on('message', raw => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      handleMessage(player, msg);
    });

    ws.on('close', () => handleDisconnect(player));
  });
}

module.exports = { attachWebSocketHandlers };
