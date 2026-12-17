'use strict';

const Shared = require('../shared/constants');
const {
  ARENA, AUTOBATTLE_ROLES, RACE_KARTS, RACE_TRACKS, FPS_MAPS, PLAYER_COLORS, MK_FIGHTERS,
  WEAPONS, UPGRADES, GAME_MODES_BY_ID, FPS_SUBMODES_BY_ID, FPS_WEAPON_SKINS, clamp, normalizeHexColor
} = Shared;
const { getServerMode } = require('./modeRegistry');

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
        if (typeof msg.mkFighterId === 'string' && MK_FIGHTERS && MK_FIGHTERS.some(f => f.id === msg.mkFighterId)) player.mkFighterId = msg.mkFighterId;
        if (typeof msg.fpsSkinId === 'string' && FPS_WEAPON_SKINS && FPS_WEAPON_SKINS.some(s => s.id === msg.fpsSkinId)) player.fpsSkinId = msg.fpsSkinId;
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
        const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[msg.mode];
        if (!meta) return;
        if (FPS_SUBMODES_BY_ID && FPS_SUBMODES_BY_ID[meta.id]) {
          if (meta.id !== 'fps' || String(room.gameMode || '').startsWith('fps')) room.fpsSubMode = meta.id;
        } else if (meta.id === room.gameMode) return;
        room.gameMode = meta.id;
        const effMeta = (meta.id === 'fps' && FPS_SUBMODES_BY_ID && FPS_SUBMODES_BY_ID[room.fpsSubMode]) || meta;
        room.duration = effMeta.defaultDuration;
        if (effMeta.defaultRounds !== null && effMeta.defaultRounds !== undefined) room.roundsTotal = effMeta.defaultRounds;
        else if (effMeta.roundsRange) room.roundsTotal = clamp(room.roundsTotal, effMeta.roundsRange[0], effMeta.roundsRange[1]);
        room.players.forEach(p => {
          p.ready = false;
          if (!p.isSpectator && (p.autoRoleId === null || p.autoRoleId === undefined)) p.autoRoleId = findFreeAutoRoleId(room.players);
        });
        broadcastLobby();
        break;
      }

      case 'set_fps_submode': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const sub = FPS_SUBMODES_BY_ID && FPS_SUBMODES_BY_ID[msg.subMode];
        if (!sub) return;
        room.gameMode = 'fps'; room.fpsSubMode = sub.id;
        room.duration = sub.defaultDuration; room.roundsTotal = sub.defaultRounds || 1;
        broadcastLobby();
        break;
      }

      case 'set_rounds': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const effId = room.gameMode === 'fps' ? (room.fpsSubMode || 'fps') : room.gameMode;
        const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[effId];
        const rng = (meta && meta.roundsRange) ? meta.roundsRange : null;
        if (!rng) return;
        room.roundsTotal = clamp(Math.floor(Number(msg.rounds) || rng[0]), rng[0], rng[1]);
        broadcastLobby();
        break;
      }

      case 'set_race_track': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const tid = typeof msg.trackId === 'string' ? msg.trackId : 'random';
        if (tid === 'random' || (RACE_TRACKS || []).some(t => t.id === tid)) { room.raceTrackId = tid; broadcastLobby(); }
        break;
      }

      case 'set_fps_map': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const mid = typeof msg.mapId === 'string' ? msg.mapId : 'random';
        if (mid === 'random' || (FPS_MAPS || []).some(m => m.id === mid)) { room.fpsMapId = mid; broadcastLobby(); }
        break;
      }

      case 'set_marble_skills': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        room.marbleSkills = Boolean(msg.enabled);
        broadcastLobby();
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
        startMatch(activeHumans.length === 1);
        break;
      }

      case 'input': {
        if (room.status !== 'PLAYING' || player.isSpectator) return;
        const adapter = getServerMode(room.gameMode);
        if (adapter && adapter.setInput) adapter.setInput(room, player.id, msg);
        break;
      }

      case 'mode_action':
      case 'upgrade': {
        if (room.status !== 'PLAYING' || (player.isSpectator && msg.action !== 'watch_arena')) return;
        const adapter = getServerMode(room.gameMode);
        if (adapter && adapter.handleAction) adapter.handleAction(room, player, msg);
        break;
      }

      case 'fps_ping': {
        const srvTs = room.activeEngine ? Math.round(room.activeEngine.elapsedMs || 0) : 0;
        sendTo(player.ws, { type: 'fps_pong', cTs: Number(msg.cTs) || 0, sTs: srvTs });
        break;
      }

      case 'fps_pong': {
        const adapter = getServerMode(room.gameMode);
        if (adapter && adapter.onPong) adapter.onPong(room, player.id, msg);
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
        startMatch(active.length === 1 && room.botCount === 0);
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
        const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[room.gameMode];
        const rng = (meta && meta.roundsRange) ? meta.roundsRange : null;
        if (msg.duration !== undefined) room.duration = clamp(Number(msg.duration) || ARENA.DEFAULT_DURATION, 30, 120);
        if (msg.roundsTotal !== undefined && rng) room.roundsTotal = clamp(Math.floor(Number(msg.roundsTotal) || rng[0]), rng[0], rng[1]);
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
      id, ws, name: '', color: defaultColor, weaponId: WEAPONS[0].id, kartId: defaultKartId, mkFighterId: (MK_FIGHTERS && MK_FIGHTERS[0] && MK_FIGHTERS[0].id) || 'scorpion', fpsSkinId: 'asiimov',
      autoRoleId, stats: { str: 4, agi: 4, int: 4 },
      ready: false, isAdmin: false, isSpectator: room.status !== 'LOBBY'
    };
    room.players.set(id, player);

    const adapter = getServerMode(room.gameMode);
    const extra = adapter && adapter.getHandshakeExtra ? adapter.getHandshakeExtra(room) : {};
    const activeSnap = adapter && adapter.getHandshakeSnapshot
      ? adapter.getHandshakeSnapshot(room, id)
      : (adapter && adapter.getSnapshotFor
        ? adapter.getSnapshotFor(room, id)
        : (adapter && adapter.getSnapshot ? adapter.getSnapshot(room) : null));
    const activeMap = adapter && adapter.getMapDims ? adapter.getMapDims(room) : null;

    sendTo(ws, {
      type: 'handshake', playerId: id, syncTag: Shared.APP_SYNC_TAG, syncSig: Shared.SYNC_SIG,
      status: room.status, gameMode: room.gameMode, raceTrackId: room.raceTrackId,
      fpsMapId: room.fpsMapId, fpsSubMode: room.fpsSubMode || 'fps', marbleSkills: room.marbleSkills !== false, duration: room.duration,
      roundsTotal: extra.roundsTotal || room.roundsTotal, currentRound: room.currentRound,
      botCount: room.botCount, isSpectator: player.isSpectator, defaultColor,
      autoRoleId, defaultKartId, track: room.raceTrackPayload || null, course: room.fallCoursePayload || null,
      ...extra, map: activeMap, snapshot: activeSnap, intermission: room.lastIntermission, result: room.lastResult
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
