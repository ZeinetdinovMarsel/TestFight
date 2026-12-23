(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, remoteInterp, particles, touchState, escapeHtml, formatTime, SoundFX, Shared } = App;
  const { ARENA, GAME_MODES_BY_ID } = Shared;

  const DEDICATED_WS = 'ws://109.69.20.104:3000';

  function isPrivateHost(host) {
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local')) return true;
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  }

  function isProductionHost() {
    if (typeof WebSocket === 'undefined') return false;
    return !isPrivateHost(window.location.hostname);
  }

  function isValidWsUrl(raw) {
    try {
      const u = new URL(String(raw).trim().replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:'));
      return u.protocol === 'ws:' || u.protocol === 'wss:';
    } catch { return false; }
  }

  let sessionWsOverride = null;
  let reconnectTimer = null;
  let reconnectDelay = 1500;

  function getWsUrl() {
    const custom = sessionWsOverride || localStorage.getItem('pencil_server_url');
    if (custom && isValidWsUrl(custom)) return custom.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
    return isProductionHost() ? DEDICATED_WS : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;
  }
  function send(msg) { if (state.ws && state.ws.readyState === 1) { try { state.ws.send(JSON.stringify(msg)); } catch {} } }
  function syncDriverMessage(modeId, msg) { const d = App.getModeDriver && App.getModeDriver(modeId); if (d && d.onMessage) d.onMessage(msg, state); }

  let bannerTimer = null;

  function showBanner(text, autoHideMs) {
    const tb = $ && $('toastBanner');
    if (!tb || !text) return;
    if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = null; }
    tb.dataset.sticky = '1';
    tb.classList.remove('hidden');
    tb.textContent = text;
    if (autoHideMs > 0) {
      bannerTimer = setTimeout(() => { bannerTimer = null; delete tb.dataset.sticky; tb.classList.add('hidden'); }, autoHideMs);
    }
  }

  function clearPendingInputs() {
    state.pendingDash = false; state.pendingSpecial = false; state.pendingReflect = false;
    state.pendingItem = false; state.pendingKartSkill = false;
    state.rouletteClickTile = null; state.rouletteUseCard = false;
    touchState.moveVec.active = false; touchState.moveVec.x = 0; touchState.moveVec.y = 0;
    touchState.aimVec.active = false; touchState.aimVec.x = 0; touchState.aimVec.y = 0;
  }

  function handleMessage(msg) {
    switch (msg.type) {
      case 'handshake':
        if (Shared.APP_SYNC_TAG && Shared.SYNC_SIG &&
            (msg.syncTag !== Shared.APP_SYNC_TAG || msg.syncSig !== Shared.SYNC_SIG)) {
          showBanner(`Версия сайта (${Shared.APP_SYNC_TAG}:${Shared.SYNC_SIG}) не совпадает с сервером (${msg.syncTag || 'old'}:${msg.syncSig || '-'}) — обновите страницу (Ctrl+F5)`, 0);
        } else if ($ && $('toastBanner') && String($('toastBanner').textContent || '').includes('не совпадает с сервером')) {
          if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = null; }
          delete $('toastBanner').dataset.sticky;
          $('toastBanner').classList.add('hidden');
        }
        state.myId = msg.playerId; state.roomStatus = msg.status;
        state.gameMode = msg.gameMode || 'arena';
        state.raceTrackId = msg.raceTrackId || 'random';
        state.fpsMapId = msg.fpsMapId || 'random';
        state.fpsSubMode = msg.fpsSubMode || 'fps';
        state.marbleSkills = msg.marbleSkills !== false;
        state.liarsClassic = Boolean(msg.liarsClassic);
        state.currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        state.currentRoundsTotal = msg.roundsTotal || 1;
        state.currentRound = msg.currentRound || 1;
        state.currentBotCount = msg.botCount || 0;
        state.isSpectator = Boolean(msg.isSpectator);
        if (msg.autoRoleId !== undefined) state.myAutoRoleId = msg.autoRoleId;
        if (!localStorage.getItem('pencil_kart') && msg.defaultKartId) state.myKartId = msg.defaultKartId;
        if (!Shared.normalizeHexColor(localStorage.getItem('pencil_color')) && msg.defaultColor) state.myColor = msg.defaultColor;
        syncDriverMessage(state.gameMode, msg);
        App.renderColorSwatches(); App.renderWeaponCards();
        if (App.renderAutoRoleCards) App.renderAutoRoleCards();
        if (App.renderRaceKarts) App.renderRaceKarts();
        if (App.renderRaceTracks) App.renderRaceTracks();
        App.updateGameModeUI(); App.updateRoundPills(); App.updateSpectatorButton(); App.syncAdminControls();
        if (msg.map) App.applyArenaMap(msg.map);
        if (state.roomStatus === 'PLAYING') { state.latestSnap = msg.snapshot; if (msg.snapshot) App.processServerEvents(msg.snapshot); App.enterArenaMode(); }
        else if (state.roomStatus === 'COUNTDOWN') { App.enterArenaMode(); App.showCountdown(msg.left || 3); }
        else if (state.roomStatus === 'INTERMISSION' && msg.intermission) { App.enterArenaMode(); App.showIntermission(msg.intermission); }
        else if (state.roomStatus === 'GAME_OVER' && msg.result) { App.enterArenaMode(); App.showGameOver({ ...msg.result, autoResetLeft: msg.gameOverLeft || msg.result.autoResetLeft || 0 }); }
        else App.enterLobbyMode();
        break;

      case 'lobby_state': {
        state.roomStatus = msg.status;
        if (msg.gameMode && msg.gameMode !== state.gameMode) {
          state.gameMode = msg.gameMode;
          if (App.resetPaperCache) App.resetPaperCache();
        }
        if (msg.raceTrackId) state.raceTrackId = msg.raceTrackId;
        if (msg.fpsMapId) state.fpsMapId = msg.fpsMapId;
        if (msg.fpsSubMode) state.fpsSubMode = msg.fpsSubMode;
        if (msg.marbleSkills !== undefined) state.marbleSkills = Boolean(msg.marbleSkills);
        if (msg.liarsClassic !== undefined) state.liarsClassic = Boolean(msg.liarsClassic);
        state.currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        state.currentRoundsTotal = msg.roundsTotal || 1;
        state.currentBotCount = msg.botCount || 0;
        state.lobbyPlayers = msg.players || [];
        const me = state.lobbyPlayers.find(p => p.id === state.myId);
        if (me) {
          state.isReady = me.ready;
          if (state.roomStatus === 'LOBBY') state.isSpectator = me.isSpectator;
          if (me.autoRoleId !== undefined) state.myAutoRoleId = me.autoRoleId;
          if (me.stats) state.myAutoStats = { ...me.stats };
        }
        App.updateGameModeUI();
        if (App.renderAutoRoleCards) App.renderAutoRoleCards();
        if (App.renderRaceTracks) App.renderRaceTracks();
        App.updateRoundPills(); App.updateReadyAndSoloButtons(); App.updateSpectatorButton(); App.renderRoster(); App.syncAdminControls();
        if ($('durationPill')) {
          const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode];
          const botLabel = state.currentBotCount > 0 ? ` · +${state.currentBotCount} бот` : '';
          if (meta && !meta.roundsRange && meta.defaultRounds) $('durationPill').textContent = ` ${meta.defaultRounds} раунд.${botLabel}`;
          else {
            const rLbl = (meta && meta.roundsRange && state.currentRoundsTotal > 1) ? ` · ${state.currentRoundsTotal} ${(meta.roundsLabel || 'раунда').replace(':', '').toLowerCase()}` : '';
            $('durationPill').textContent = ` ${formatTime(state.currentDuration)}${rLbl}${botLabel}`;
          }
        }
        if (state.roomStatus === 'LOBBY') {
          if (!state.isKicked && (($('arenaView') && !$('arenaView').classList.contains('hidden')) || ($('overlay') && !$('overlay').classList.contains('hidden')))) {
            App.hideOverlay(); App.enterLobbyMode();
          }
          if ($('toastBanner') && !$('toastBanner').dataset.sticky) $('toastBanner').classList.add('hidden');
        }
        break;
      }

      case 'match_countdown':
        state.roomStatus = 'COUNTDOWN';
        if (msg.mode) state.gameMode = msg.mode;
        state.currentRound = msg.round || 1;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        state.lastResult = null; state.lastIntermissionData = null; state.localPred = null;
        clearPendingInputs();
        remoteInterp.clear(); particles.length = 0;
        if (msg.map) App.applyArenaMap(msg.map);
        state.isSpectator = (msg.spectatorIds || []).includes(state.myId);
        { const d = App.getModeDriver && App.getModeDriver(state.gameMode); if (d && d.onReset) d.onReset(state); }
        syncDriverMessage(state.gameMode, msg);
        App.enterArenaMode(); App.showCountdown(msg.left);
        break;

      case 'countdown_tick':
        state.currentRound = msg.round || state.currentRound;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        App.showCountdown(msg.left);
        break;

      case 'match_started':
        state.roomStatus = 'PLAYING';
        if (msg.mode) state.gameMode = msg.mode;
        state.currentRound = msg.round || state.currentRound;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        if (msg.map) App.applyArenaMap(msg.map);
        syncDriverMessage(state.gameMode, msg);
        if ($('arenaView').classList.contains('hidden')) App.enterArenaMode();
        state.latestSnap = msg.snapshot;
        if (msg.snapshot) App.processServerEvents(msg.snapshot);
        App.hideOverlay();
        if (state.gameMode === 'arena' && App.buildUpgradeBar) App.buildUpgradeBar();
        if (state.latestSnap) App.updateHudFromSnapshot(state.latestSnap);
        break;

      case 'tick':
        if (!msg.snapshot) break;
        state.roomStatus = 'PLAYING';
        if ($('arenaView').classList.contains('hidden')) App.enterArenaMode();
        state.latestSnap = msg.snapshot;
        if (state.latestSnap.round) state.currentRound = state.latestSnap.round;
        if (state.latestSnap.roundsTotal) state.currentRoundsTotal = state.latestSnap.roundsTotal;
        App.processServerEvents(state.latestSnap);
        App.updateHudFromSnapshot(state.latestSnap);
        break;

      case 'fps_pong':
        if (App.fpsNet && App.fpsNet.onPong) App.fpsNet.onPong(msg, performance.now());
        break;

      case 'round_intermission':
        state.roomStatus = 'INTERMISSION'; state.lastIntermissionData = msg; state.localPred = null;
        App.showIntermission(msg);
        break;

      case 'intermission_tick':
        if (state.lastIntermissionData) {
          state.lastIntermissionData.left = msg.left;
          const el = $('intermissionTimer'); if (el) el.textContent = msg.left;
        }
        break;

      case 'game_over':
        state.roomStatus = 'GAME_OVER'; state.lastResult = msg.result;
        clearPendingInputs();
        if (App.toggleFpsBuyMenu) App.toggleFpsBuyMenu(false);
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        SoundFX.finish(); App.showGameOver({ ...msg.result, autoResetLeft: msg.autoResetLeft || (msg.result && msg.result.autoResetLeft) || 0 });
        break;
      case 'game_over_tick':
        if (App.updateGameOverTimer) App.updateGameOverTimer(msg.left);
        break;

      case 'reset_lobby': {
        state.roomStatus = 'LOBBY'; state.isReady = false; state.isSpectator = false;
        state.latestSnap = null; state.localPred = null; state.lastResult = null; state.lastIntermissionData = null;
        clearPendingInputs();
        const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
        if (driver && driver.onReset) driver.onReset(state);
        App.hideOverlay(); App.enterLobbyMode();
        if (msg.notice) showBanner(msg.notice, 3200);
        break;
      }

      case 'kicked':
        state.isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;"></div><h2 style="color:#dc2626; margin:8px 0;">Отключено</h2><p>${escapeHtml(msg.reason || 'Вы были удалены из комнаты.')}</p><button type="button" class="button" style="margin-top:10px;" onclick="window.PencilApp.exitKickedOverlay()">Вернуться</button>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'room_full':
        state.isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;"></div><h2>Комната заполнена</h2><p>Достигнут лимит игроков.</p><button type="button" class="button" style="margin-top:10px;" onclick="window.PencilApp.exitKickedOverlay()">Вернуться</button>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'admin_ok':
        state.isAdmin = true;
        $('adminLoginForm').classList.add('hidden'); $('adminControls').classList.remove('hidden');
        $('btnOpenAdmin').textContent = 'Админ [OK]'; $('btnOpenAdmin').classList.add('ready-active');
        App.updateGameModeUI(); App.updateRoundPills(); App.updateReadyAndSoloButtons(); App.renderRoster(); App.syncAdminControls();
        break;

      case 'admin_fail':
        showBanner(msg.locked ? 'Слишком много попыток входа — подождите 60с' : 'Неверный логин или пароль', 3500);
        break;
    }
  }

  function bindSocketHandlers(sock, isP2p) {
    state.ws = sock;
    const handlers = {
      onopen: () => {
        reconnectDelay = 1500;
        send({ type: 'set_profile', name: state.myName || '', weaponId: state.myWeaponId, kartId: state.myKartId, fpsSkinId: state.myFpsSkinId, color: state.myColor, autoRoleId: state.myAutoRoleId, stats: state.myAutoStats });
      },
      onmessage: evt => {
        let msg;
        try { msg = JSON.parse(rawData(evt)); } catch { return; }
        if (!msg || typeof msg.type !== 'string') return;
        try { handleMessage(msg); } catch (err) { console.error('[client msg err]', err && err.message); }
      },
      onclose: ev => {
        if (isP2p && App.p2pLobby) { App.p2pLobby.onDisconnect(ev, sock); return; }
        if (!state.isKicked && sock === state.ws) {
          if (reconnectTimer) clearTimeout(reconnectTimer);
          const d = reconnectDelay; reconnectDelay = Math.min(10000, Math.round(reconnectDelay * 1.5));
          reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, d);
        }
      }
    };
    sock.onopen = handlers.onopen; sock.onmessage = handlers.onmessage; sock.onclose = handlers.onclose;
    return handlers;
  }
  async function detectTransportMode() {
    if (typeof window === 'undefined') return 'ws';
    const qp = new URLSearchParams(window.location.search), qWs = qp.get('ws');
    if (qWs) { if (qWs === 'clear') { sessionWsOverride = null; localStorage.removeItem('pencil_server_url'); } else if (isValidWsUrl(qWs)) { sessionWsOverride = qWs; return 'ws'; } }
    if (qp.get('room') || qp.get('p2p') === '1') return 'p2p';
    return 'ws';
  }
  App.exitKickedOverlay = () => { if (state.transport === 'p2p' && App.p2pLobby) App.p2pLobby.leaveRoom(''); else window.location.reload(); };
  async function connect() {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (!state.transport) state.transport = await detectTransportMode();
    if (state.transport === 'p2p' && App.p2pLobby) { App.p2pLobby.initGate(); return; }
    if (state.ws && state.ws.readyState !== 3) { try { state.ws.onclose = null; state.ws.close(); } catch {} }
    try { bindSocketHandlers(new WebSocket(getWsUrl()), false); }
    catch (_err) { showBanner('Не удалось подключиться к WebSocket (проверьте адрес в «Сервер»)', 4500); reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, reconnectDelay); }
  }
  function rawData(evt) { return evt.data; }
  Object.assign(App, { send, connect, bindSocketHandlers });
})();
