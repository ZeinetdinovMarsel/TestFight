(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state } = App;

  let curMode = 'none';
  let lastCode = '';
  let intentionalLeave = false;
  let visListenerAdded = false;
  let isBusy = false;

  const ERROR_LABELS = {
    room_not_found: 'Комната не найдена или хост уже вышел.',
    room_expired: 'Комната истекла по таймауту или закрыта на сервере.',
    room_busy: 'Комната сейчас переполнена заявками на вход, попробуйте чуть позже.',
    unauthorized: 'Сессия входа устарела, попробуйте войти снова.',
    timeout: 'Таймаут подключения (18с). Проверьте код или строгий NAT/VPN.',
    ice_failed: 'Не удалось соединиться напрямую (строгий NAT). Можно задать TURN в  Сервер.',
    disconnected: 'Соединение с хостом потеряно.',
    channel_closed: 'Хост закрыл комнату или связь оборвалась.',
    signal_error: 'Ошибка сигнала сервера Beget.'
  };

  function setStatus(msg, isErr) {
    const el = $('p2pGateStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
    el.classList.toggle('is-error', Boolean(isErr));
  }

  function setBusy(busy) {
    isBusy = Boolean(busy);
    if ($('btnP2pCreate')) $('btnP2pCreate').disabled = isBusy;
    if ($('btnP2pJoin')) $('btnP2pJoin').disabled = isBusy;
  }

  function syncUnconnectedUi(connected) {
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('p2p-unconnected', !connected);
    }
    if ($('p2pGate')) $('p2pGate').classList.toggle('hidden', connected);
    if ($('p2pBanner')) $('p2pBanner').classList.toggle('hidden', !connected || curMode === 'none');
  }

  function clearSessionState(keepOverlay) {
    state.isAdmin = false; state.isReady = false; state.isSpectator = false;
    if (!keepOverlay) state.isKicked = false;
    state.lobbyPlayers = []; state.roomStatus = 'LOBBY';
    state.latestSnap = null; state.localPred = null;
    state.raceTrack = null; state.fallCourse = null; state.lastResult = null; state.lastIntermissionData = null;
    if (App.remoteInterp) App.remoteInterp.clear();
    if (App.particles) App.particles.length = 0;
    if (App.keys) App.keys.clear();
    if (App.mouse) App.mouse.down = false;
    if ($('adminLoginForm')) $('adminLoginForm').classList.remove('hidden');
    if ($('adminControls')) $('adminControls').classList.add('hidden');
    if ($('btnOpenAdmin')) { $('btnOpenAdmin').textContent = ' Админ'; $('btnOpenAdmin').classList.remove('ready-active'); }
    if ($('adminModal')) $('adminModal').classList.add('hidden');
    if (!keepOverlay && $('overlay')) $('overlay').classList.add('hidden');
  }

  function renderBanner() {
    const codeEl = $('p2pRoomCode'), warnEl = $('p2pHostWarn'), leaveBtn = $('btnP2pLeave');
    if (codeEl) codeEl.textContent = lastCode || '----';
    if (warnEl) warnEl.classList.toggle('hidden', curMode !== 'host');
    if (leaveBtn) leaveBtn.textContent = curMode === 'host' ? 'X Закрыть комнату' : ' Выйти';
    if ($('btnP2pCopy')) {
      $('btnP2pCopy').onclick = () => {
        const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(lastCode)}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => {
            $('btnP2pCopy').textContent = '[OK] Скопировано!';
            setTimeout(() => { if ($('btnP2pCopy')) $('btnP2pCopy').textContent = ' Ссылка'; }, 1600);
          }).catch(() => prompt('Скопируйте ссылку для друзей:', url));
        } else {
          prompt('Скопируйте ссылку для друзей:', url);
        }
      };
    }
  }

  function syncGateName() {
    const gn = $('p2pGateName'), ln = $('inputName');
    if (gn && gn.value.trim()) {
      state.myName = gn.value.trim().slice(0, 18);
      if (ln) ln.value = state.myName;
      if (typeof localStorage !== 'undefined') localStorage.setItem('pencil_name', state.myName);
    } else if (ln && state.myName) {
      ln.value = state.myName;
    }
  }

  async function createRoom() {
    if (isBusy) return;
    if (state.ws || curMode !== 'none') leaveRoom('');
    setBusy(true);
    state.isKicked = false;
    setStatus(' Загружаем хост-движок и создаём комнату...', false);
    try {
      syncGateName();
      intentionalLeave = false;
      const host = await App.p2pHost.startHost({ onFatal: err => leaveRoom(ERROR_LABELS[err] || 'Комната закрыта.') });
      curMode = 'host'; lastCode = host.code;
      state.ws = host.clientWs;
      const handlers = App.bindSocketHandlers(host.clientWs, true);
      host.attachClient(handlers);
      renderBanner();
      syncUnconnectedUi(true);
      setStatus('', false);
    } catch (err) {
      curMode = 'none';
      syncUnconnectedUi(false);
      setStatus((err && err.message) || 'Не удалось создать P2P комнату.', true);
    } finally {
      setBusy(false);
    }
  }

  function joinRoom(rawCode) {
    if (isBusy) return;
    const code = String(rawCode || ($('p2pRoomInput') ? $('p2pRoomInput').value : '')).trim().toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '');
    if (code.length !== 4) { setStatus('Введите 4-значный код комнаты (например K7M2).', true); return; }
    if (state.ws || curMode !== 'none') leaveRoom('');
    if ($('p2pRoomInput')) $('p2pRoomInput').value = code;
    syncGateName();
    state.isKicked = false;
    intentionalLeave = false;
    curMode = 'guest'; lastCode = code;
    setBusy(true);
    setStatus(` Подключаемся к комнате ${code}...`, false);

    const sock = App.p2pClient.connectP2PClient(code, {});
    const handlers = App.bindSocketHandlers(sock, true);
    sock.onopen = () => {
      setBusy(false);
      renderBanner();
      syncUnconnectedUi(true);
      setStatus('', false);
      handlers.onopen();
    };
  }

  function leaveRoom(errMsg, opts = {}) {
    intentionalLeave = true;
    const prev = curMode;
    curMode = 'none';
    if (prev === 'host' && App.p2pHost) App.p2pHost.stopHost();
    if (state.ws && state.ws.readyState !== 3) { try { state.ws.close(); } catch {} }
    state.ws = null;
    if (App.stopRaceAudio) App.stopRaceAudio();
    if (App.fpsNet) App.fpsNet.resetNet();
    if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    const drv = App.getModeDriver && App.getModeDriver(state.gameMode);
    if (drv && drv.onReset) drv.onReset(state);
    clearSessionState(Boolean(opts.keepOverlay));
    if (App.enterLobbyMode) App.enterLobbyMode();
    syncUnconnectedUi(false);
    setBusy(false);
    if (errMsg) setStatus(errMsg, true);
    else setStatus('', false);
  }

  function onDisconnect(ev, sock) {
    if (sock && state.ws && sock !== state.ws) return;
    setBusy(false);
    if (intentionalLeave) { intentionalLeave = false; return; }
    const reason = (ev && ev.reason) || 'channel_closed';
    if (state.isKicked) {
      leaveRoom('', { keepOverlay: true });
      return;
    }
    leaveRoom(ERROR_LABELS[reason] || 'Связь с комнатой прервана.');
  }

  function openServerConfig() {
    const curWs = localStorage.getItem('pencil_server_url') || '';
    const choice = prompt(
      'Настройка сети:\n1) Введите URL WebSocket сервера (или пусто для режима Beget P2P)\n2) Или введите "turn" чтобы задать свой TURN/ICE сервер',
      curWs
    );
    if (choice === null) return;
    const trimmed = choice.trim();
    if (trimmed.toLowerCase() === 'turn') {
      const curIce = localStorage.getItem('pencil_ice_config') || '';
      const nextIce = prompt('JSON конфиг ICE/TURN (пример: {"urls":"turn:host:3478","username":"u","credential":"p"}). Пусто = сбросить:', curIce);
      if (nextIce !== null) {
        if (nextIce.trim()) {
          try { JSON.parse(nextIce.trim()); localStorage.setItem('pencil_ice_config', nextIce.trim()); alert('ICE/TURN сохранён!'); }
          catch { alert('Некорректный JSON!'); }
        } else { localStorage.removeItem('pencil_ice_config'); alert('ICE/TURN сброшен.'); }
      }
      return;
    }
    if (trimmed) {
      try {
        const u = new URL(trimmed.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:'));
        if (u.protocol !== 'ws:' && u.protocol !== 'wss:') throw new Error('bad');
        localStorage.setItem('pencil_server_url', trimmed);
      } catch {
        alert('Некорректный URL (ожидается ws:// или wss://).');
        return;
      }
    } else localStorage.removeItem('pencil_server_url');
    window.location.reload();
  }

  function initGate() {
    syncUnconnectedUi(false);
    if ($('p2pGateName')) $('p2pGateName').value = state.myName || '';
    if ($('btnP2pCreate')) $('btnP2pCreate').onclick = createRoom;
    if ($('btnP2pJoin')) $('btnP2pJoin').onclick = () => joinRoom();
    if ($('btnP2pLeave')) $('btnP2pLeave').onclick = () => leaveRoom('');
    if ($('p2pRoomInput')) $('p2pRoomInput').onkeydown = e => { if (e.key === 'Enter') joinRoom(); };
    if (!visListenerAdded && typeof document !== 'undefined') {
      visListenerAdded = true;
      document.addEventListener('visibilitychange', () => {
        const w = $('p2pHostWarn');
        if (w && curMode === 'host') w.classList.toggle('is-alert', document.hidden);
      });
    }
    const qRoom = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('room');
    if (qRoom) {
      const clean = qRoom.trim().toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '').slice(0, 4);
      if (clean.length === 4) {
        if ($('p2pRoomInput')) $('p2pRoomInput').value = clean;
        joinRoom(clean);
      }
    }
  }

  App.openServerConfig = openServerConfig;
  App.p2pLobby = { initGate, createRoom, joinRoom, leaveRoom, onDisconnect };
})();
