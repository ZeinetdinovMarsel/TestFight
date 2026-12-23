'use strict';

const Shared = require('../shared/constants');
const {
  ARENA, AUTOBATTLE_ROLES, RACE_KARTS, RACE_TRACKS, FPS_MAPS, PLAYER_COLORS, MK_FIGHTERS,
  WEAPONS, UPGRADES, GAME_MODES_BY_ID, FPS_SUBMODES_BY_ID, FPS_WEAPON_SKINS, clamp, normalizeHexColor
} = Shared;
const { getServerMode } = require('./modeRegistry');
const { MAX_PLAYERS, ownProp, dedupName, createAuthAndRateGuard } = require('./wsSecurity');

function findFreeAutoRoleId(players) {
  const used = new Set(Array.from(players.values()).filter(p => !p.isSpectator && p.autoRoleId !== null).map(p => p.autoRoleId));
  const free = AUTOBATTLE_ROLES.find(r => !used.has(r.id));
  return free ? free.id : AUTOBATTLE_ROLES[0].id;
}

function attachWebSocketHandlers({ wss, roomMgr, sendTo }) {
  const { room, broadcastLobby, checkAutoStart, startMatch, resetToLobby, handleDisconnect } = roomMgr;
  const guard = createAuthAndRateGuard();
  let nextSocketSeq = 1;

  function handleMessage(player, msg) {
    if (!msg || typeof msg.type !== 'string') return;
    if (!guard.allowMsg(player)) return;

    switch (msg.type) {
      case 'set_profile': {
        if (room.status !== 'LOBBY') return;
        if (typeof msg.name === 'string') {
          const clean = dedupName(room.players, player.id, msg.name);
          if (clean) player.name = clean;
        }
        if (typeof msg.weaponId === 'string' && WEAPONS.some(w => w.id === msg.weaponId)) player.weaponId = msg.weaponId;
        if (typeof msg.kartId === 'string' && RACE_KARTS.some(k => k.id === msg.kartId)) player.kartId = msg.kartId;
        if (typeof msg.mkFighterId === 'string' && MK_FIGHTERS && MK_FIGHTERS.some(f => f.id === msg.mkFighterId)) player.mkFighterId = msg.mkFighterId;
        if (typeof msg.fpsSkinId === 'string' && FPS_WEAPON_SKINS && FPS_WEAPON_SKINS.some(s => s.id === msg.fpsSkinId)) player.fpsSkinId = msg.fpsSkinId;
        const cleanColor = normalizeHexColor(msg.color);
        if (cleanColor) player.color = cleanColor;
        if (!player.isSpectator && typeof msg.autoRoleId === 'number' && Number.isFinite(msg.autoRoleId) && AUTOBATTLE_ROLES.some(r => r.id === msg.autoRoleId)) {
          const taken = Array.from(room.players.values()).some(p => p.id !== player.id && !p.isSpectator && p.autoRoleId === msg.autoRoleId);
          if (!taken) player.autoRoleId = msg.autoRoleId;
        }
        if (msg.stats && typeof msg.stats === 'object') {
          const numOr0 = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
          const str = clamp(Math.floor(numOr0(msg.stats.str)), 0, 10);
          const agi = clamp(Math.floor(numOr0(msg.stats.agi)), 0, 10);
          const int = clamp(Math.floor(numOr0(msg.stats.int)), 0, 10);
          if (str + agi + int <= 12) player.stats = { str, agi, int };
        }
        broadcastLobby();
        break;
      }

      case 'set_game_mode': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const meta = ownProp(GAME_MODES_BY_ID, msg.mode) ? GAME_MODES_BY_ID[msg.mode] : null;
        if (!meta) return;
        if (ownProp(FPS_SUBMODES_BY_ID, meta.id)) {
          if (meta.id !== 'fps' || String(room.gameMode || '').startsWith('fps')) room.fpsSubMode = meta.id;
        } else if (meta.id === room.gameMode) return;
        room.gameMode = meta.id;
        const effMeta = (meta.id === 'fps' && ownProp(FPS_SUBMODES_BY_ID, room.fpsSubMode) && FPS_SUBMODES_BY_ID[room.fpsSubMode]) || meta;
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
        const sub = ownProp(FPS_SUBMODES_BY_ID, msg.subMode) ? FPS_SUBMODES_BY_ID[msg.subMode] : null;
        if (!sub) return;
        room.gameMode = 'fps'; room.fpsSubMode = sub.id;
        room.duration = sub.defaultDuration; room.roundsTotal = sub.defaultRounds || 1;
        broadcastLobby();
        break;
      }

      case 'set_rounds': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        const effId = room.gameMode === 'fps' ? (room.fpsSubMode || 'fps') : room.gameMode;
        const meta = ownProp(GAME_MODES_BY_ID, effId) ? GAME_MODES_BY_ID[effId] : null;
        const rng = (meta && meta.roundsRange) ? meta.roundsRange : null;
        if (!rng || typeof msg.rounds !== 'number' || !Number.isFinite(msg.rounds)) return;
        room.roundsTotal = clamp(Math.floor(msg.rounds), rng[0], rng[1]);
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

      case 'set_liars_classic': {
        if (!player.isAdmin || room.status !== 'LOBBY') return;
        room.liarsClassic = Boolean(msg.enabled);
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
        const specWatch = msg.type === 'mode_action' && msg.action === 'watch_arena';
        if (room.status !== 'PLAYING' || (player.isSpectator && !specWatch)) return;
        const adapter = getServerMode(room.gameMode);
        if (adapter && adapter.handleAction) adapter.handleAction(room, player, msg);
        break;
      }

      case 'fps_ping': {
        const srvTs = room.activeEngine ? Math.round(room.activeEngine.elapsedMs || 0) : 0;
        const cTs = typeof msg.cTs === 'number' && Number.isFinite(msg.cTs) ? msg.cTs : 0;
        sendTo(player.ws, { type: 'fps_pong', cTs, sTs: srvTs });
        break;
      }

      case 'fps_pong': {
        const adapter = getServerMode(room.gameMode);
        if (adapter && adapter.onPong) adapter.onPong(room, player.id, msg);
        break;
      }

      case 'return_to_lobby': {
        if (player.isAdmin || room.status === 'GAME_OVER') resetToLobby();
        break;
      }

      case 'admin_login': {
        const res = guard.checkAdminLogin(player.ip || 'local', msg.user, msg.pass);
        if (res.ok) {
          player.isAdmin = true;
          sendTo(player.ws, { type: 'admin_ok' });
          broadcastLobby();
        } else {
          sendTo(player.ws, { type: 'admin_fail', locked: res.locked });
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
        const effId = room.gameMode === 'fps' ? (room.fpsSubMode || 'fps') : room.gameMode;
        const meta = ownProp(GAME_MODES_BY_ID, effId) ? GAME_MODES_BY_ID[effId] : null;
        const rng = (meta && meta.roundsRange) ? meta.roundsRange : null;
        if (typeof msg.duration === 'number' && Number.isFinite(msg.duration)) room.duration = clamp(msg.duration, 30, 120);
        if (typeof msg.roundsTotal === 'number' && Number.isFinite(msg.roundsTotal) && rng) room.roundsTotal = clamp(Math.floor(msg.roundsTotal), rng[0], rng[1]);
        if (typeof msg.botCount === 'number' && Number.isFinite(msg.botCount)) room.botCount = clamp(Math.floor(msg.botCount), 0, 4);
        checkAutoStart();
        broadcastLobby();
        break;
      }
    }
  }

  wss.on('connection', (ws, req) => {
    const ip = (req && req.socket && req.socket.remoteAddress) || 'local';
    if (room.players.size >= MAX_PLAYERS || !guard.trackConn(ip)) {
      sendTo(ws, { type: 'room_full' });
      try { ws.close(); } catch {}
      return;
    }
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    const id = `p_${nextSocketSeq++}`;
    const defaultColor = PLAYER_COLORS[(nextSocketSeq - 2) % PLAYER_COLORS.length];
    const autoRoleId = findFreeAutoRoleId(room.players);
    const defaultKartId = RACE_KARTS[(nextSocketSeq - 2) % RACE_KARTS.length].id;
    const player = {
      id, ws, ip, name: '', color: defaultColor, weaponId: WEAPONS[0].id, kartId: defaultKartId, mkFighterId: (MK_FIGHTERS && MK_FIGHTERS[0] && MK_FIGHTERS[0].id) || 'scorpion', fpsSkinId: 'asiimov',
      autoRoleId, stats: { str: 4, agi: 4, int: 4 },
      ready: false, isAdmin: false, isSpectator: room.status !== 'LOBBY' && room.status !== 'GAME_OVER'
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
      fpsMapId: room.fpsMapId, fpsSubMode: room.fpsSubMode || 'fps', marbleSkills: room.marbleSkills !== false, liarsClassic: Boolean(room.liarsClassic), duration: room.duration,
      roundsTotal: extra.roundsTotal || room.roundsTotal, currentRound: room.currentRound,
      botCount: room.botCount, isSpectator: player.isSpectator, defaultColor,
      autoRoleId, defaultKartId, track: room.raceTrackPayload || null, course: room.fallCoursePayload || null,
      ...extra, map: activeMap, snapshot: activeSnap, intermission: room.lastIntermission, result: room.lastResult, gameOverLeft: room.gameOverLeft || 0
    });

    broadcastLobby();

    let closed = false;
    const cleanup = () => {
      if (closed) return;
      closed = true;
      guard.releaseConn(ip);
      handleDisconnect(player);
    };
    ws.on('message', raw => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      try { handleMessage(player, msg); } catch (err) { console.error('[ws handler error]', err && err.message); }
    });
    ws.on('error', cleanup);
    ws.on('close', cleanup);
  });
}

module.exports = { attachWebSocketHandlers };
