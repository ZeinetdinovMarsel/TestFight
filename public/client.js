(() => {
  'use strict';

  const Shared = window.PencilShared;
  const {
    ARENA,
    PLAYER_COLORS,
    WEAPONS,
    UPGRADES,
    OBSTACLES,
    JUMP_PADS,
    dashCooldownForUpgrades,
    clamp,
    stepPlayerMovement
  } = Shared;

  const $ = id => document.getElementById(id);

  // ================= STATE =================
  let ws = null;
  let myId = null;
  let roomStatus = 'LOBBY';
  let isAdmin = false;
  let isReady = false;
  let isSpectator = false;
  let isKicked = false;

  let myName = localStorage.getItem('pencil_name') || '';
  let myColor = localStorage.getItem('pencil_color') || PLAYER_COLORS[0];
  let myWeaponId = localStorage.getItem('pencil_weapon') || WEAPONS[0].id;
  if (!WEAPONS.some(w => w.id === myWeaponId)) myWeaponId = WEAPONS[0].id;

  let lobbyPlayers = [];
  let currentDuration = ARENA.DEFAULT_DURATION;
  let currentRoundsTotal = 1;
  let currentRound = 1;
  let currentBotCount = 0;

  // Match Render State
  let latestSnap = null;
  let localPred = null;
  const remoteInterp = new Map();
  const particles = [];
  let shakeAmt = 0;
  let lastResult = null;
  let lastIntermissionData = null;

  // Input State
  const keys = new Set();
  const mouse = { x: ARENA.W / 2, y: ARENA.H / 2, inside: false, down: false };
  const touchState = {
    enabled: false,
    moveVec: { x: 0, y: 0, active: false, tid: null },
    aimVec: { x: 0, y: 0, active: false, tid: null, angle: 0, dist: 200 }
  };
  let pendingDash = false;
  let pendingSpecial = false;
  let pendingReflect = false;
  let lastInputSentAt = 0;
  let prevInputSig = '';

  // ================= SOUND ENGINE =================
  const SoundFX = (() => {
    let ctx = null;
    let muted = localStorage.getItem('pencil_muted') === '1';

    function ensureCtx() {
      if (muted) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, freqEnd, dur, type = 'sine', vol = 0.08) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        localStorage.setItem('pencil_muted', muted ? '1' : '0');
        updateSoundButton();
        if (!muted) tone(520, 740, 0.08, 'triangle', 0.06);
      },
      unlock: () => ensureCtx(),
      shoot(weaponId) {
        if (weaponId === 'rifle') tone(480, 220, 0.06, 'triangle', 0.045);
        else if (weaponId === 'shotgun') tone(190, 65, 0.12, 'sawtooth', 0.075);
        else if (weaponId === 'sniper') tone(880, 260, 0.14, 'square', 0.055);
        else if (weaponId === 'boomerang') tone(320, 560, 0.11, 'sine', 0.05);
        else if (weaponId === 'bomber') tone(240, 95, 0.13, 'triangle', 0.07);
        else if (weaponId === 'tesla') tone(740, 420, 0.08, 'sawtooth', 0.045);
        else if (weaponId === 'vampire') tone(300, 140, 0.10, 'triangle', 0.06);
        else if (weaponId === 'freezer') tone(620, 820, 0.07, 'sine', 0.045);
        else if (weaponId === 'builder') tone(210, 110, 0.08, 'square', 0.05);
        else if (weaponId === 'cactus') tone(560, 310, 0.06, 'triangle', 0.045);
        else if (weaponId === 'log') tone(180, 90, 0.09, 'triangle', 0.06);
        else if (weaponId === 'gravity') tone(260, 140, 0.11, 'sine', 0.055);
        else if (weaponId === 'orb') tone(640, 920, 0.08, 'sine', 0.05);
        else if (weaponId === 'hive') tone(520, 440, 0.07, 'sawtooth', 0.045);
        else if (weaponId === 'flame') tone(340, 180, 0.07, 'sawtooth', 0.045);
        else if (weaponId === 'mirror') tone(700, 380, 0.06, 'triangle', 0.045);
        else if (weaponId === 'boulder') tone(220, 110, 0.11, 'square', 0.055);
        else if (weaponId === 'wind') tone(780, 360, 0.08, 'triangle', 0.045);
      },
      hit() { tone(280, 120, 0.07, 'square', 0.04); },
      boom() { tone(130, 38, 0.24, 'sawtooth', 0.10); },
      dash() { tone(360, 680, 0.09, 'sine', 0.045); },
      dodge() { tone(620, 960, 0.10, 'triangle', 0.055); },
      special() { tone(420, 840, 0.14, 'triangle', 0.06); },
      hook() { tone(560, 290, 0.12, 'sawtooth', 0.055); },
      blink() { tone(740, 1180, 0.11, 'sine', 0.06); },
      tesla() { tone(900, 360, 0.15, 'sawtooth', 0.065); },
      bite() { tone(240, 540, 0.12, 'sawtooth', 0.065); },
      ice() { tone(840, 480, 0.16, 'sine', 0.065); },
      turret() { tone(320, 640, 0.12, 'square', 0.055); },
      log() { tone(150, 75, 0.22, 'sawtooth', 0.08); },
      blackhole() { tone(140, 60, 0.30, 'sine', 0.085); },
      hive() { tone(440, 680, 0.14, 'sawtooth', 0.055); },
      flame() { tone(280, 520, 0.14, 'sawtooth', 0.06); },
      clone() { tone(580, 860, 0.14, 'triangle', 0.06); },
      reflect() {
        tone(440, 880, 0.12, 'triangle', 0.075);
        setTimeout(() => tone(880, 1240, 0.10, 'sine', 0.05), 55);
      },
      spring() { tone(260, 720, 0.18, 'sine', 0.07); },
      mine() { tone(310, 480, 0.10, 'square', 0.05); },
      pickup() { tone(660, 980, 0.09, 'sine', 0.055); },
      levelup() {
        tone(520, 660, 0.08, 'triangle', 0.07);
        setTimeout(() => tone(780, 1040, 0.12, 'triangle', 0.07), 70);
      },
      ko() { tone(260, 70, 0.28, 'sawtooth', 0.085); },
      finish() {
        tone(440, 554, 0.14, 'triangle', 0.08);
        setTimeout(() => tone(554, 659, 0.22, 'triangle', 0.08), 130);
      }
    };
  })();

  function updateSoundButton() {
    const btn = $('btnSound');
    if (btn) btn.textContent = SoundFX.isMuted() ? '🔇 Без звука' : '🔊 Звук';
  }

  // ================= NETWORKING =================
  function getWsUrl() {
    const custom = localStorage.getItem('pencil_server_url');
    if (custom) return custom.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }

  function send(msg) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }

  function connect() {
    ws = new WebSocket(getWsUrl());
    ws.onopen = () => {
      if (myName) send({ type: 'set_profile', name: myName, weaponId: myWeaponId, color: myColor });
    };
    ws.onmessage = evt => {
      let msg;
      try { msg = JSON.parse(evt.data); } catch { return; }
      handleMessage(msg);
    };
    ws.onclose = () => { if (!isKicked) setTimeout(connect, 1800); };
  }

  function handleMessage(msg) {
    switch (msg.type) {
      case 'handshake':
        myId = msg.playerId;
        roomStatus = msg.status;
        currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        currentRoundsTotal = msg.roundsTotal || 1;
        currentRound = msg.currentRound || 1;
        currentBotCount = msg.botCount || 0;
        isSpectator = Boolean(msg.isSpectator);
        if (!localStorage.getItem('pencil_color') && msg.defaultColor) myColor = msg.defaultColor;
        renderColorSwatches();
        renderWeaponCards();
        updateRoundPills();
        updateSpectatorButton();
        syncAdminControls();

        if (roomStatus === 'PLAYING') {
          latestSnap = msg.snapshot;
          enterArenaMode();
        } else if (roomStatus === 'INTERMISSION' && msg.intermission) {
          enterArenaMode();
          showIntermission(msg.intermission);
        } else if (roomStatus === 'GAME_OVER' && msg.result) {
          enterArenaMode();
          showGameOver(msg.result);
        } else {
          enterLobbyMode();
        }
        break;

      case 'lobby_state':
        roomStatus = msg.status;
        currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        currentRoundsTotal = msg.roundsTotal || 1;
        currentBotCount = msg.botCount || 0;
        lobbyPlayers = msg.players || [];

        const me = lobbyPlayers.find(p => p.id === myId);
        if (me) {
          isReady = me.ready;
          isSpectator = me.isSpectator;
        }
        updateRoundPills();
        updateReadyAndSoloButtons();
        updateSpectatorButton();
        renderRoster();
        syncAdminControls();

        if ($('durationPill')) {
          const roundLabel = currentRoundsTotal > 1 ? ` · ${currentRoundsTotal} раунда` : '';
          const botLabel = currentBotCount > 0 ? ` · +${currentBotCount} бот` : '';
          $('durationPill').textContent = `⏱ ${formatTime(currentDuration)}${roundLabel}${botLabel}`;
        }

        if (msg.autoCountdown !== null && msg.autoCountdown !== undefined) {
          $('toastBanner').classList.remove('hidden');
          $('toastBanner').textContent = `Все готовы! Старт через ${msg.autoCountdown}...`;
        } else if (roomStatus === 'LOBBY') {
          $('toastBanner').classList.add('hidden');
        }
        break;

      case 'match_countdown':
        roomStatus = 'COUNTDOWN';
        currentRound = msg.round || 1;
        currentRoundsTotal = msg.roundsTotal || currentRoundsTotal;
        lastResult = null;
        lastIntermissionData = null;
        localPred = null;
        remoteInterp.clear();
        particles.length = 0;
        isSpectator = (msg.spectatorIds || []).includes(myId) || isSpectator;
        enterArenaMode();
        showCountdown(msg.left);
        break;

      case 'countdown_tick':
        currentRound = msg.round || currentRound;
        currentRoundsTotal = msg.roundsTotal || currentRoundsTotal;
        showCountdown(msg.left);
        break;

      case 'match_started':
        roomStatus = 'PLAYING';
        currentRound = msg.round || currentRound;
        currentRoundsTotal = msg.roundsTotal || currentRoundsTotal;
        latestSnap = msg.snapshot;
        hideOverlay();
        buildUpgradeBar();
        updateHudFromSnapshot(latestSnap);
        break;

      case 'tick':
        roomStatus = 'PLAYING';
        latestSnap = msg.snapshot;
        if (latestSnap.round) currentRound = latestSnap.round;
        if (latestSnap.roundsTotal) currentRoundsTotal = latestSnap.roundsTotal;
        processServerEvents(latestSnap);
        updateHudFromSnapshot(latestSnap);
        break;

      case 'round_intermission':
        roomStatus = 'INTERMISSION';
        lastIntermissionData = msg;
        localPred = null;
        showIntermission(msg);
        break;

      case 'intermission_tick':
        if (lastIntermissionData) {
          lastIntermissionData.left = msg.left;
          const el = $('intermissionTimer');
          if (el) el.textContent = msg.left;
        }
        break;

      case 'game_over':
        roomStatus = 'GAME_OVER';
        lastResult = msg.result;
        SoundFX.finish();
        showGameOver(msg.result);
        break;

      case 'reset_lobby':
        roomStatus = 'LOBBY';
        isReady = false;
        isSpectator = false;
        latestSnap = null;
        localPred = null;
        lastResult = null;
        lastIntermissionData = null;
        hideOverlay();
        enterLobbyMode();
        if (msg.notice) {
          $('toastBanner').classList.remove('hidden');
          $('toastBanner').textContent = msg.notice;
          setTimeout(() => $('toastBanner').classList.add('hidden'), 3200);
        }
        break;

      case 'kicked':
        isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;">🚫</div><h2 style="color:#dc2626; margin:8px 0;">Отключено</h2><p>${escapeHtml(msg.reason || 'Вы были удалены из комнаты.')}</p>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'room_full':
        isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;">🔒</div><h2>Комната заполнена</h2><p>Достигнут лимит игроков.</p>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'admin_ok':
        isAdmin = true;
        $('adminLoginForm').classList.add('hidden');
        $('adminControls').classList.remove('hidden');
        $('btnOpenAdmin').textContent = '★ Админ';
        $('btnOpenAdmin').classList.add('ready-active');
        syncAdminControls();
        break;

      case 'admin_fail':
        alert('Неверный логин или пароль');
        break;
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ================= VIEW & LOBBY UI =================
  function enterLobbyMode() {
    document.body.classList.remove('in-arena');
    $('lobbyView').classList.remove('hidden');
    $('arenaView').classList.add('hidden');
    updateRoundPills();
    updateReadyAndSoloButtons();
    updateSpectatorButton();
  }

  function enterArenaMode() {
    document.body.classList.add('in-arena');
    $('lobbyView').classList.add('hidden');
    $('arenaView').classList.remove('hidden');
    $('hudSpectatorBadge').classList.toggle('hidden', !isSpectator);
    $('btnArenaExitSpec').classList.toggle('hidden', !isSpectator);
    $('hudBottom').classList.toggle('hidden', isSpectator);
    updateRoundHudBadge();
    if (touchState.enabled && !isSpectator) $('touchLayer').classList.remove('hidden');
    else $('touchLayer').classList.add('hidden');
    buildUpgradeBar();
  }

  function updateRoundHudBadge() {
    const badge = $('hudRoundBadge');
    if (!badge) return;
    if (currentRoundsTotal > 1) {
      badge.textContent = `Раунд ${currentRound}/${currentRoundsTotal}`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function updateRoundPills() {
    document.querySelectorAll('.round-pill').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.rounds) === currentRoundsTotal);
    });
  }

  function renderColorSwatches() {
    const box = $('colorSwatches');
    box.replaceChildren();
    PLAYER_COLORS.forEach(c => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'color-dot' + (c === myColor ? ' selected' : '');
      dot.style.background = c;
      dot.onclick = () => {
        myColor = c;
        localStorage.setItem('pencil_color', c);
        renderColorSwatches();
        renderWeaponCards();
        sendProfile();
      };
      box.appendChild(dot);
    });
  }

  function renderWeaponCards() {
    const container = $('weaponsContainer');
    container.replaceChildren();

    WEAPONS.forEach(w => {
      const card = document.createElement('div');
      card.className = 'weapon-card' + (w.id === myWeaponId ? ' selected' : '');
      card.title = w.specialDesc || '';
      card.innerHTML = `
        <canvas width="60" height="60" class="weapon-preview"></canvas>
        <div class="weapon-info">
          <span class="weapon-badge">${w.icon} ${w.badge}</span>
          <h4 class="weapon-name">${w.name}</h4>
          <div class="weapon-desc">${w.desc}</div>
          <div class="weapon-special">⚡ [E] ${w.specialName}: <span style="font-weight:normal; color:#555;">${w.specialDesc}</span></div>
        </div>
      `;
      card.onclick = () => {
        if (isSpectator) return;
        myWeaponId = w.id;
        localStorage.setItem('pencil_weapon', w.id);
        renderWeaponCards();
        sendProfile();
      };
      container.appendChild(card);

      drawWeaponPreview(card.querySelector('canvas'), w.id, myColor);
    });
  }

  function renderRoster() {
    const list = $('rosterList');
    list.replaceChildren();
    const active = lobbyPlayers.filter(p => !p.isSpectator);
    const specs = lobbyPlayers.filter(p => p.isSpectator);
    $('lobbyCount').textContent = specs.length > 0 ? `${active.length} игр. · 👁 ${specs.length}` : `${active.length} игр.`;

    lobbyPlayers.forEach(p => {
      const w = WEAPONS.find(x => x.id === p.weaponId) || WEAPONS[0];
      const chip = document.createElement('div');
      chip.className = 'roster-chip' + (p.ready ? ' is-ready' : '');
      const statusStr = p.isSpectator ? '👁 Смотрит' : p.ready ? '✓ Готов' : '⏳';
      chip.innerHTML = `
        <span class="roster-dot" style="background:${p.color};"></span>
        <span><b>${escapeHtml(p.name || 'Без имени')}</b> ${p.id === myId ? '(Вы)' : ''}</span>
        <span style="color:#666;">${p.isSpectator ? '' : w.icon} ${statusStr}</span>
      `;
      list.appendChild(chip);
    });
  }

  function sendProfile() {
    myName = $('inputName').value.trim();
    if (myName) localStorage.setItem('pencil_name', myName);
    send({ type: 'set_profile', name: myName, weaponId: myWeaponId, color: myColor });
  }

  function updateReadyAndSoloButtons() {
    const btnReady = $('btnReady');
    const btnSolo = $('btnSoloPractice');
    const activeHumans = lobbyPlayers.filter(p => !p.isSpectator);

    if (isSpectator) {
      btnReady.disabled = true;
      btnReady.textContent = '👁 Вы в режиме зрителя';
      btnReady.classList.remove('ready-active');
    } else {
      btnReady.disabled = false;
      btnReady.textContent = isReady ? '✓ ГОТОВ (ОТМЕНА)' : '⚔ ГОТОВ';
      btnReady.classList.toggle('ready-active', isReady);
    }

    if (!isSpectator && activeHumans.length <= 1 && roomStatus === 'LOBBY') btnSolo.classList.remove('hidden');
    else btnSolo.classList.add('hidden');
  }

  function updateSpectatorButton() {
    const btn = $('btnToggleSpectator');
    if (isSpectator) {
      btn.textContent = '⚔ Хочу участвовать в битве!';
      btn.classList.add('ready-active');
    } else {
      btn.textContent = '👁️ Смотреть без участия';
      btn.classList.remove('ready-active');
    }
  }

  function syncAdminControls() {
    if (!isAdmin) return;
    $('adminDuration').value = String(currentDuration);
    $('adminBots').value = String(currentBotCount);

    const list = $('adminPlayerList');
    if (!list) return;
    list.replaceChildren();
    lobbyPlayers.forEach(p => {
      const row = document.createElement('div');
      row.className = 'admin-player-row';
      row.innerHTML = `
        <span><b>${escapeHtml(p.name || 'Аноним')}</b> ${p.id === myId ? '(Вы)' : ''}</span>
        ${p.id !== myId ? `<button type="button" class="button danger btn-xs">Кик</button>` : ''}
      `;
      const kickBtn = row.querySelector('button');
      if (kickBtn) kickBtn.onclick = () => send({ type: 'admin_kick', targetId: p.id });
      list.appendChild(row);
    });
  }

  // ================= HUD & UPGRADES =================
  function buildUpgradeBar() {
    const bar = $('upgradeBar');
    bar.replaceChildren();
    UPGRADES.forEach(u => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'up-btn';
      btn.id = `up-btn-${u.id}`;
      btn.title = `${u.short} · ${u.mastery}`;
      btn.innerHTML = `
        <span><b>[${u.key}]</b> ${u.icon} ${u.name}</span>
        <span class="up-dots" id="up-dots-${u.id}">○○○○○</span>
      `;
      btn.onclick = () => sendUpgrade(u.id);
      bar.appendChild(btn);
    });
  }

  function sendUpgrade(upgradeId) {
    if (isSpectator || roomStatus !== 'PLAYING') return;
    send({ type: 'upgrade', upgradeId });
  }

  function updateHudFromSnapshot(snap) {
    if (!snap) return;
    updateRoundHudBadge();

    const timerEl = $('hudTimer');
    timerEl.textContent = `⏱ ${formatTime(snap.timeLeft)}`;
    timerEl.classList.toggle('hot', Boolean(snap.hotTime || snap.phase === 'OVERTIME'));

    const phaseBadge = $('hudPhaseBadge');
    if (snap.phase === 'OVERTIME') {
      phaseBadge.textContent = '🔥 ОВЕРТАЙМ — ДУЭЛЬ ЗА ЗАКАЗ!';
      phaseBadge.classList.remove('hidden');
    } else if (snap.hotTime) {
      phaseBadge.textContent = '⚡ ЖАРА x2 ОЧКИ!';
      phaseBadge.classList.remove('hidden');
    } else {
      phaseBadge.classList.add('hidden');
    }

    const sorted = [...snap.fighters].sort((a, b) => b.score - a.score || b.kills - a.kills);
    const contenders = sorted.some(f => !f.isBot) && sorted.filter(f => !f.isBot).length >= 2
      ? sorted.filter(f => !f.isBot)
      : sorted;

    const lastFighter = contenders[contenders.length - 1];
    $('hudLastName').textContent = lastFighter ? `${lastFighter.name} (${lastFighter.score}★)` : '—';

    const mb = $('miniBoard');
    mb.replaceChildren();
    const displayRows = sorted.slice(0, 4);
    const meIdx = sorted.findIndex(f => f.id === myId);
    if (meIdx >= 4) displayRows.push(sorted[meIdx]);
    if (lastFighter && !displayRows.some(d => d.id === lastFighter.id)) displayRows.push(lastFighter);

    displayRows.forEach(f => {
      const rank = sorted.indexOf(f) + 1;
      const isLast = lastFighter && f.id === lastFighter.id && contenders.length >= 2;
      const row = document.createElement('div');
      row.className = 'mini-row' + (f.id === myId ? ' is-me' : '') + (isLast ? ' is-last' : '');
      const icon = rank === 1 ? '👑' : isLast ? '🍕' : `${rank}.`;
      row.innerHTML = `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:95px;">${icon} ${escapeHtml(f.name)}</span><span>${f.score}★</span>`;
      mb.appendChild(row);
    });

    const me = snap.fighters.find(f => f.id === myId);
    if (me && !isSpectator) {
      const myRank = sorted.indexOf(me) + 1;
      $('hudMyStats').textContent = `🏆 #${myRank} · ${me.score} ★`;
      $('hudLevel').textContent = `УР. ${me.level}`;
      $('hudXpFill').style.width = `${Math.min(100, (me.xp / Math.max(1, me.xpNeeded)) * 100)}%`;

      const ptsBadge = $('hudPointsBadge');
      if (me.upgradePoints > 0) {
        ptsBadge.textContent = `+${me.upgradePoints}`;
        ptsBadge.classList.remove('hidden');
      } else {
        ptsBadge.classList.add('hidden');
      }

      UPGRADES.forEach(u => {
        const rank = (me.upgrades && me.upgrades[u.id]) || 0;
        const btn = $(`up-btn-${u.id}`);
        const dots = $(`up-dots-${u.id}`);
        if (!btn || !dots) return;
        dots.textContent = rank >= u.max ? '★★★★★' : '●'.repeat(rank) + '○'.repeat(u.max - rank);
        btn.classList.toggle('can-buy', me.upgradePoints > 0 && rank < u.max);
        btn.classList.toggle('maxed', rank >= u.max);
      });

      const dashMax = me.dashMaxCd || 2.4;
      const dashReady = (me.dashCharges || 0) > 0;
      $('hudDashFill').style.width = `${dashReady ? 100 : clamp(1 - me.dashCd / dashMax, 0, 1) * 100}%`;
      $('hudDashLabel').textContent = me.maxDashCharges > 1 ? `💨 ${me.dashCharges}/2` : (dashReady ? '💨 ✓' : `💨 ${me.dashCd.toFixed(1)}`);
      $('hudDashChip').classList.toggle('ready', dashReady);

      const wDef = WEAPONS.find(w => w.id === me.weaponId) || WEAPONS[0];
      const spMax = me.specialMaxCd || wDef.specialCd || 6.0;
      const spReady = me.orbActive || me.specialCd <= 0.05;
      $('hudSpecialFill').style.width = `${spReady ? 100 : clamp(1 - me.specialCd / spMax, 0, 1) * 100}%`;
      $('hudSpecialLabel').textContent = me.orbActive ? '⚡ ТП!' : (spReady ? '⚡ ✓' : `${me.specialCd.toFixed(1)}с`);
      $('hudSpecialChip').title = `[E] ${wDef.specialName}: ${wDef.specialDesc}`;
      $('hudSpecialChip').classList.toggle('ready', spReady);

      const rfMax = me.reflectMaxCd || ARENA.REFLECT_CD;
      const rfReady = me.reflectCd <= 0.05;
      $('hudReflectFill').style.width = `${rfReady ? 100 : clamp(1 - me.reflectCd / rfMax, 0, 1) * 100}%`;
      $('hudReflectLabel').textContent = rfReady ? '🛡️ ✓' : `${me.reflectCd.toFixed(1)}с`;
      $('hudReflectChip').classList.toggle('ready', rfReady);
    } else if (isSpectator) {
      $('hudMyStats').textContent = '👁 Наблюдение';
    }
  }

  function showCountdown(left) {
    const roundTitle = currentRoundsTotal > 1 ? `<div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">Раунд ${currentRound} из ${currentRoundsTotal}</div>` : '';
    $('overlayBox').innerHTML = `
      ${roundTitle}
      <div style="font-size:34px; margin-bottom:6px;">✏️ ⚔️ ✏️</div>
      <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : 'БОЙ!'}</div>
      <p style="margin:8px 0 0; color:#666;">Используйте <b>[E]</b> спецприём, <b>[Q]</b> отражение пуль и <b>[Пробел]</b> рывок!</p>
    `;
    $('overlay').classList.remove('hidden');
  }

  function showIntermission(data) {
    const rowsHtml = (data.seriesStandings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '👑' : s.isLoser ? '🍕' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td>${s.weaponIcon}</td>
        <td><b>${s.score}★</b></td>
        <td>${s.kills} / ${s.deaths}</td>
      </tr>
    `).join('');

    $('overlayBox').innerHTML = `
      <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ИЗ ${data.roundsTotal} ЗАВЕРШЁН</div>
      <h3 style="margin:6px 0 10px;">Общий счёт серии</h3>
      <table class="standings-table">
        <thead>
          <tr><th>#</th><th>Игрок</th><th>Оруж.</th><th>Всего ★</th><th>К/С</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p style="margin:0; font-weight:bold; color:#b45309;">Раунд ${data.round + 1} через <span id="intermissionTimer">${data.left}</span> сек... (прокачка обнулится)</p>
    `;
    $('overlay').classList.remove('hidden');
  }

  function showGameOver(result) {
    if (!result || !result.loser) return;
    const loser = result.loser;
    const w = WEAPONS.find(x => x.id === loser.weaponId) || WEAPONS[0];
    const seriesLabel = (result.roundsTotal && result.roundsTotal > 1) ? `ПО ИТОГАМ ${result.roundsTotal} РАУНДОВ · ` : '';
    const rowsHtml = (result.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '👑' : s.isLoser ? '🍕' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td>${s.weaponIcon}</td>
        <td><b>${s.score}★</b></td>
        <td>${s.kills} / ${s.deaths}</td>
      </tr>
    `).join('');

    $('overlayBox').innerHTML = `
      <div class="loser-stamp">${seriesLabel}ЗАКАЗ ОПЛАЧЕН</div>
      <div style="font-size:13px; color:#777; margin-top:4px;">Проиграл и заказывает:</div>
      <div class="loser-name" style="color:${loser.color};">${w.icon} ${escapeHtml(loser.name)}</div>
      <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
      <table class="standings-table">
        <thead>
          <tr><th>#</th><th>Игрок</th><th>Оруж.</th><th>Очки</th><th>К/С</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 Сыграть ещё раз</button>
    `;
    $('overlay').classList.remove('hidden');

    $('btnPlayAgain').onclick = () => send({ type: 'return_to_lobby' });
  }

  function hideOverlay() {
    $('overlay').classList.add('hidden');
  }

  // ================= EVENT FX & SOUND =================
  function processServerEvents(snap) {
    if (!snap) return;

    if (Array.isArray(snap.events)) {
      snap.events.forEach(ev => {
        if (ev.kind === 'shoot') {
          if (ev.playerId === myId || Math.random() < 0.45) SoundFX.shoot(ev.weaponId);
          emitParticles(ev.x, ev.y, '#64748b', 3, 70);
        } else if (ev.kind === 'boom') {
          SoundFX.boom();
          shakeAmt = Math.max(shakeAmt, 4.2);
          emitParticles(ev.x, ev.y, '#f59e0b', 16, 170);
        } else if (ev.kind === 'hit') {
          if (ev.targetId === myId || ev.attackerId === myId) {
            SoundFX.hit();
            shakeAmt = Math.max(shakeAmt, 2.0);
          }
          emitParticles(ev.x, ev.y, '#ef4444', 5, 110);
        } else if (ev.kind === 'ko') {
          SoundFX.ko();
          shakeAmt = Math.max(shakeAmt, 3.8);
          emitParticles(ev.x, ev.y, '#facc15', 18, 190);
        } else if (ev.kind === 'dash' && ev.playerId === myId) {
          SoundFX.dash();
          emitParticles(ev.x, ev.y, '#38bdf8', 7, 100);
        } else if (ev.kind === 'dodge' && ev.playerId === myId) SoundFX.dodge();
        else if (ev.kind === 'special' && ev.playerId === myId) SoundFX.special();
        else if (ev.kind === 'hook' && ev.playerId === myId) SoundFX.hook();
        else if (ev.kind === 'blink' && ev.playerId === myId) { SoundFX.blink(); emitParticles(ev.x, ev.y, '#38bdf8', 10, 120); }
        else if (ev.kind === 'tesla' && ev.playerId === myId) SoundFX.tesla();
        else if (ev.kind === 'bite' && ev.playerId === myId) SoundFX.bite();
        else if (ev.kind === 'ice' && ev.playerId === myId) SoundFX.ice();
        else if (ev.kind === 'turret' && ev.playerId === myId) SoundFX.turret();
        else if (ev.kind === 'log') {
          if (ev.playerId === myId) SoundFX.log();
          emitParticles(ev.x, ev.y, '#92400e', 10, 140);
        } else if (ev.kind === 'blackhole') {
          SoundFX.blackhole();
          emitParticles(ev.x, ev.y, '#9333ea', 14, 150);
        } else if (ev.kind === 'hive') {
          if (ev.playerId === myId) SoundFX.hive();
          emitParticles(ev.x, ev.y, '#f59e0b', 10, 110);
        } else if (ev.kind === 'flame') {
          if (ev.playerId === myId) SoundFX.flame();
          emitParticles(ev.x, ev.y, '#f97316', 10, 130);
        } else if (ev.kind === 'clone') {
          if (ev.playerId === myId) SoundFX.clone();
          emitParticles(ev.x, ev.y, '#38bdf8', 10, 120);
        } else if (ev.kind === 'reflect') {
          if (ev.playerId === myId || ev.count > 0) SoundFX.reflect();
          if (ev.count > 0) shakeAmt = Math.max(shakeAmt, 2.5);
        } else if (ev.kind === 'spring') {
          SoundFX.spring();
          emitParticles(ev.x, ev.y, '#38bdf8', 9, 130);
        } else if (ev.kind === 'mine' && ev.playerId === myId) SoundFX.mine();
        else if (ev.kind === 'pickup' && ev.playerId === myId) SoundFX.pickup();
        else if ((ev.kind === 'levelup' || ev.kind === 'upgrade') && ev.playerId === myId) SoundFX.levelup();
      });
    }

    if (!isSpectator && snap.fighters) {
      const serverMe = snap.fighters.find(f => f.id === myId);
      if (serverMe && serverMe.alive) {
        if (!localPred) {
          localPred = {
            ...serverMe,
            dashTimer: 0, dashVx: 0, dashVy: 0,
            kbVx: 0, kbVy: 0,
            jumpFlyTimer: 0, jumpVx: 0, jumpVy: 0,
            stunTimer: serverMe.stunned ? 0.2 : 0,
            slowTimer: serverMe.slowed ? 0.2 : 0,
            overdriveTimer: serverMe.overdrive ? 0.2 : 0,
            iceBoostTimer: serverMe.iceBoost ? 0.2 : 0,
            rushBoostTimer: serverMe.rushBoost ? 0.2 : 0
          };
        } else {
          const err = Math.hypot(serverMe.x - localPred.x, serverMe.y - localPred.y);
          if (err > 85 || serverMe.airborne) {
            localPred.x = serverMe.x;
            localPred.y = serverMe.y;
          } else {
            localPred.x += (serverMe.x - localPred.x) * 0.26;
            localPred.y += (serverMe.y - localPred.y) * 0.26;
          }
          localPred.vx = serverMe.vx;
          localPred.vy = serverMe.vy;
          localPred.weaponId = serverMe.weaponId;
          localPred.upgrades = serverMe.upgrades;
          localPred.coffeeTimer = serverMe.coffee ? 1 : 0;
          localPred.overdriveTimer = serverMe.overdrive ? 1 : 0;
          localPred.iceBoostTimer = serverMe.iceBoost ? 1 : 0;
          localPred.rushBoostTimer = serverMe.rushBoost ? 1 : 0;
          localPred.stunTimer = serverMe.stunned ? 0.15 : 0;
          localPred.slowTimer = serverMe.slowed ? 0.15 : 0;
          localPred.isLastPlace = serverMe.isLastPlace;
          localPred.dashCd = serverMe.dashCd;
          localPred.dashCharges = serverMe.dashCharges;
          localPred.alive = true;
        }
      } else {
        localPred = null;
      }
    }
  }

  function emitParticles(x, y, color, count, maxSpeed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * maxSpeed;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.25 + Math.random() * 0.25, maxLife: 0.5,
        size: 2 + Math.random() * 3, color
      });
    }
  }

  // ================= CANVAS HAND-DRAWN SKETCH ENGINE =================
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  let sketchFrame = 0;
  let paperCache = null;
  const looseInkCache = new Map();

  function looseInk(points, color, pattern, variant) {
    const key = color + ':' + pattern + ':' + variant + ':' + points.length;
    if (looseInkCache.has(key)) return looseInkCache.get(key);

    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const width = maxX - minX, height = maxY - minY, pad = 16;

    const img = document.createElement('canvas');
    img.width = Math.ceil((width + pad * 2) * 2);
    img.height = Math.ceil((height + pad * 2) * 2);
    const p = img.getContext('2d');
    p.scale(2, 2);
    p.translate(pad - minX, pad - minY);
    p.strokeStyle = color;
    p.lineCap = 'round';

    const noise = n => {
      const v = Math.sin(n * 127.1 + pattern * 73.9) * 43758.5453;
      return v - Math.floor(v);
    };
    const redraw = (i, salt) => Math.sin(i * 1.79 + variant * 1.37 + salt * 3.17);

    function inside(x, y) {
      let yes = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
      }
      return yes;
    }

    const count = Math.min(540, Math.max(40, Math.ceil(width * height * 0.22)));
    for (let i = 0; i < count; i++) {
      const bx = minX + noise(i * 11 + 1) * width;
      const by = minY + noise(i * 11 + 2) * height;
      if (!inside(bx, by)) continue;
      const x = bx + redraw(i, 1) * 1.6;
      const y = by + redraw(i, 2) * 1.6;
      const a = Math.sin(bx * 0.08 + pattern) * 0.8 + Math.cos(by * 0.08 - pattern * 0.4) * 0.6;
      const len = (5 + noise(i * 11 + 4) * 6.5) * (1 + redraw(i, 4) * 0.16);
      const dx = Math.cos(a) * len, dy = Math.sin(a) * len;

      p.lineWidth = 0.65 + noise(i * 11 + 6) * 0.3;
      p.globalAlpha = 0.48 + noise(i * 11 + 7) * 0.28;
      p.beginPath();
      p.moveTo(x - dx * 0.5, y - dy * 0.5);
      p.lineTo(x + dx * 0.5, y + dy * 0.5);
      p.stroke();
    }

    p.globalAlpha = 0.85;
    p.lineWidth = 1.6;
    p.strokeStyle = '#3f3848';
    p.beginPath();
    points.forEach(([px, py], idx) => (idx ? p.lineTo(px, py) : p.moveTo(px, py)));
    p.closePath();
    p.stroke();

    const sprite = { image: img, x: minX - pad, y: minY - pad, width: img.width / 2, height: img.height / 2 };
    if (looseInkCache.size > 300) looseInkCache.delete(looseInkCache.keys().next().value);
    looseInkCache.set(key, sprite);
    return sprite;
  }

  function drawPaperBackground() {
    if (!paperCache) {
      paperCache = document.createElement('canvas');
      paperCache.width = ARENA.W;
      paperCache.height = ARENA.H;
      const p = paperCache.getContext('2d');

      p.fillStyle = '#fffdf4';
      p.fillRect(0, 0, ARENA.W, ARENA.H);

      p.strokeStyle = 'rgba(130, 165, 195, 0.16)';
      p.lineWidth = 1;
      for (let x = 28; x < ARENA.W; x += 34) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, ARENA.H); p.stroke(); }
      for (let y = 28; y < ARENA.H; y += 34) { p.beginPath(); p.moveTo(0, y); p.lineTo(ARENA.W, y); p.stroke(); }

      p.strokeStyle = 'rgba(215, 110, 120, 0.35)';
      p.lineWidth = 1.6;
      p.beginPath(); p.moveTo(54, 0); p.lineTo(54, ARENA.H); p.stroke();

      p.strokeStyle = '#6f6973';
      p.lineWidth = 2.4;
      p.setLineDash([12, 6]);
      p.strokeRect(ARENA.WALL, ARENA.WALL, ARENA.W - ARENA.WALL * 2, ARENA.H - ARENA.WALL * 2);
      p.setLineDash([]);

      p.strokeStyle = 'rgba(217, 119, 6, 0.25)';
      p.lineWidth = 2;
      p.setLineDash([8, 8]);
      p.beginPath(); p.arc(ARENA.W / 2, ARENA.H / 2, 115, 0, Math.PI * 2); p.stroke();
      p.setLineDash([]);
    }
    ctx.drawImage(paperCache, 0, 0);
  }

  function drawJumpPads(now) {
    JUMP_PADS.forEach(pad => {
      const ang = Math.atan2(pad.targetY - pad.y, pad.targetX - pad.x);
      const pulse = Math.sin(now * 6) * 2.5;
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, pad.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 14 + pulse * 0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(ang);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(10 + pulse, 0); ctx.lineTo(-2 + pulse, -7); ctx.lineTo(-2 + pulse, 7); ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawZones(now) {
    if (!latestSnap || !Array.isArray(latestSnap.zones)) return;
    latestSnap.zones.forEach(z => {
      ctx.save();
      ctx.translate(z.x, z.y);

      if (z.kind === 'cheese') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI * 2) / 16;
          const rr = z.r * (0.9 + Math.sin(a * 4 + now * 2) * 0.1);
          i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (z.kind === 'ice') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]);
        ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❄️', 0, 0);
      } else if (z.kind === 'whiteout') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (let i = 0; i < 14; i++) {
          const a = (i * Math.PI * 2) / 14;
          const rr = z.r * (0.88 + Math.cos(a * 3 + z.id) * 0.12);
          i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (z.kind === 'tack') {
        ctx.fillStyle = '#bfdbfe';
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -13); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
      } else if (z.kind === 'mine') {
        const isFriendly = isSpectator || z.ownerId === myId;
        ctx.globalAlpha = isFriendly ? 0.9 : 0.38;
        ctx.strokeStyle = z.armed ? '#dc2626' : '#9ca3af';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        if (isFriendly) {
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#b91c1c';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (Math.sin(now * 14) > 0) {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (z.kind === 'fire') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.34)';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 14; i++) {
          const a = (i * Math.PI * 2) / 14;
          const rr = z.r * (0.86 + Math.sin(a * 5 + now * 9) * 0.14);
          i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔥', 0, Math.sin(now * 12) * 2);
      } else if (z.kind === 'blackhole') {
        ctx.fillStyle = 'rgba(88, 28, 135, 0.32)';
        ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#9333ea';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([10, 7]);
        ctx.lineDashOffset = -now * 55;
        ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, z.r * 0.62, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(now * 10) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawTurrets() {
    if (!latestSnap || !Array.isArray(latestSnap.turrets)) return;
    latestSnap.turrets.forEach(tr => {
      ctx.save();
      ctx.translate(tr.x, tr.y);

      // Base
      ctx.fillStyle = tr.flash ? '#fef08a' : '#e2e8f0';
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating Pencil Barrel
      ctx.save();
      ctx.rotate(tr.aimAngle);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -4, 24, 8);
      ctx.strokeRect(0, -4, 24, 8);
      ctx.restore();

      // Center screw
      ctx.fillStyle = tr.color;
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();

      // HP bar
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-16, -26, 32, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-16, -26, 32 * clamp(tr.hp / tr.maxHp, 0, 1), 4);
      ctx.restore();
    });
  }

  function drawUnits(now) {
    if (!latestSnap || !Array.isArray(latestSnap.units)) return;
    latestSnap.units.forEach((u, idx) => {
      ctx.save();
      ctx.translate(u.x, u.y);
      if (u.kind === 'bee') {
        const buzz = Math.sin(now * 26 + idx * 2) * 2.5;
        ctx.translate(0, buzz);
        ctx.rotate(u.aimAngle);
        // Fluttering wings
        const flap = 0.7 + Math.sin(now * 42 + idx) * 0.35;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(-2, -9 * flap, 7, 4, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-2, 9 * flap, 7, 4, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Striped bee body
        ctx.fillStyle = u.flash ? '#ffffff' : '#facc15';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 0, u.r + 2, u.r - 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-4, -u.r + 2, 3, (u.r - 2) * 2);
        ctx.fillRect(2, -u.r + 2, 3, (u.r - 2) * 2);
        // Stinger
        ctx.beginPath(); ctx.moveTo(-u.r - 2, -2.5); ctx.lineTo(-u.r - 8, 0); ctx.lineTo(-u.r - 2, 2.5); ctx.closePath(); ctx.fill();
        ctx.rotate(-u.aimAngle);
      } else {
        // Mirror clone — drawn just like a real fighter so it fools opponents!
        ctx.fillStyle = 'rgba(50, 45, 40, 0.12)';
        ctx.beginPath(); ctx.ellipse(0, 18, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();

        const outline = [];
        for (let i = 0; i < 28; i++) {
          const a = (i * Math.PI) / 14;
          const r = 18.5 + Math.sin(a * 3 + idx * 1.1) * 1.6;
          outline.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        const sprite = looseInk(outline, u.flash ? '#ffffff' : u.color, idx, sketchFrame % 3);
        ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);

        const lookX = Math.cos(u.aimAngle) * 5.2;
        const lookY = Math.sin(u.aimAngle) * 5.2;
        const perpX = -Math.sin(u.aimAngle) * 4.2;
        const perpY = Math.cos(u.aimAngle) * 4.2;
        ctx.fillStyle = '#261e30';
        ctx.beginPath();
        ctx.arc(lookX + perpX, lookY + perpY, 2.2, 0, Math.PI * 2);
        ctx.arc(lookX - perpX, lookY - perpY, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(u.aimAngle);
        drawWeaponSprite(ctx, u.weaponId || 'mirror', u.color, 0);
        ctx.restore();

        ctx.font = '11px "Comic Sans MS", cursive';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#475569';
        ctx.fillText(u.name || 'Клон', 0, -30);
      }
      // Small HP bar above unit
      const bw = u.kind === 'bee' ? 24 : 34;
      const by = u.kind === 'bee' ? -18 : -25;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-bw / 2, by, bw, 4);
      ctx.fillStyle = u.kind === 'bee' ? '#f59e0b' : '#38bdf8';
      ctx.fillRect(-bw / 2, by, bw * clamp(u.hp / Math.max(1, u.maxHp), 0, 1), 4);
      ctx.restore();
    });
  }

  function drawBarrels() {
    if (!latestSnap || !Array.isArray(latestSnap.barrels)) return;
    latestSnap.barrels.forEach(b => {
      if (!b.alive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(50, 40, 30, 0.16)';
      ctx.beginPath(); ctx.ellipse(2, 16, b.r * 0.85, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = b.flash ? '#fef08a' : '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(-14, -18, 28, 34, 6); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -24, 20, 7);
      ctx.strokeRect(-10, -24, 20, 7);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 9px "Comic Sans MS", cursive';
      ctx.textAlign = 'center';
      ctx.fillText('БУМ', 0, 3);

      if (b.hp < b.maxHp) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-16, -32, 32, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-16, -32, 32 * clamp(b.hp / b.maxHp, 0, 1), 4);
      }
      ctx.restore();
    });
  }

  function drawObstacles() {
    OBSTACLES.forEach(obs => {
      ctx.save();
      if (obs.shape === 'rect') {
        ctx.fillStyle = 'rgba(60, 50, 40, 0.14)';
        ctx.beginPath(); ctx.roundRect(obs.x + 4, obs.y + 5, obs.w, obs.h, obs.r); ctx.fill();
        ctx.fillStyle = '#f4b6c2';
        ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.clip();
        ctx.fillStyle = '#a2cbe0';
        ctx.fillRect(obs.x + obs.w * 0.65, obs.y, obs.w * 0.35, obs.h);
        ctx.restore();

        ctx.strokeStyle = '#4e4856';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.stroke();
        ctx.fillStyle = '#4e4856';
        ctx.font = 'bold 10px "Comic Sans MS", cursive';
        ctx.textAlign = 'center';
        ctx.fillText('ЛАСТИК', obs.x + obs.w * 0.36, obs.y + obs.h / 2 + 4);
      } else {
        ctx.fillStyle = 'rgba(60, 50, 40, 0.15)';
        ctx.beginPath(); ctx.arc(obs.cx + 4, obs.cy + 5, obs.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d1dce5';
        ctx.beginPath(); ctx.arc(obs.cx, obs.cy, obs.radius, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#4e4856';
        ctx.stroke();

        ctx.fillStyle = '#9db3c4';
        ctx.fillRect(obs.cx - 12, obs.cy - 18, 24, 36);
        ctx.strokeRect(obs.cx - 12, obs.cy - 18, 24, 36);
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.arc(obs.cx, obs.cy, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawHooks() {
    if (!latestSnap || !Array.isArray(latestSnap.hooks)) return;
    latestSnap.hooks.forEach(h => {
      const owner = latestSnap.fighters.find(f => f.id === h.ownerId);
      if (!owner) return;
      const ox = (h.ownerId === myId && localPred) ? localPred.x : (remoteInterp.get(owner.id)?.x ?? owner.x);
      const oy = (h.ownerId === myId && localPred) ? localPred.y : (remoteInterp.get(owner.id)?.y ?? owner.y);

      ctx.save();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 3]);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(h.x, h.y); ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(h.y - oy, h.x - ox);
      ctx.translate(h.x, h.y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 5); ctx.stroke();
      ctx.restore();
    });
  }

  function drawWeaponSprite(targetCtx, weaponId, color, recoil = 0) {
    targetCtx.save();
    targetCtx.translate(-recoil * 5, 0);
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    targetCtx.strokeStyle = '#3f3848';
    targetCtx.lineWidth = 1.6;

    if (weaponId === 'rifle') {
      targetCtx.fillStyle = '#f4cf6e'; targetCtx.fillRect(8, -4, 24, 8); targetCtx.strokeRect(8, -4, 24, 8);
      targetCtx.fillStyle = '#f3a6b8'; targetCtx.fillRect(3, -4, 6, 8); targetCtx.strokeRect(3, -4, 6, 8);
      targetCtx.fillStyle = '#475569';
      targetCtx.beginPath(); targetCtx.moveTo(32, -4); targetCtx.lineTo(39, 0); targetCtx.lineTo(32, 4); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'shotgun') {
      targetCtx.fillStyle = '#e07a5f';
      targetCtx.beginPath(); targetCtx.moveTo(6, -5); targetCtx.lineTo(32, -8); targetCtx.lineTo(32, 8); targetCtx.lineTo(6, 5); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#facc15'; targetCtx.fillRect(28, -8, 4, 16); targetCtx.strokeRect(28, -8, 4, 16);
    } else if (weaponId === 'sniper') {
      targetCtx.fillStyle = '#94a3b8'; targetCtx.fillRect(6, -3, 36, 6); targetCtx.strokeRect(6, -3, 36, 6);
      targetCtx.fillStyle = '#38bdf8'; targetCtx.fillRect(14, -5, 10, 3); targetCtx.strokeRect(14, -5, 10, 3);
    } else if (weaponId === 'boomerang') {
      targetCtx.fillStyle = '#fcd34d';
      targetCtx.beginPath(); targetCtx.moveTo(10, -8); targetCtx.lineTo(32, 0); targetCtx.lineTo(10, 8); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#ef4444';
      targetCtx.beginPath(); targetCtx.arc(17, -1, 2.5, 0, Math.PI * 2); targetCtx.arc(23, 2, 2.2, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'bomber') {
      targetCtx.fillStyle = '#fef3c7';
      targetCtx.beginPath(); targetCtx.roundRect(6, -7, 25, 14, 4); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#ef4444'; targetCtx.fillRect(14, -7, 5, 14);
    } else if (weaponId === 'tesla') {
      // Coil Rod + Electric Orb
      targetCtx.fillStyle = '#bae6fd'; targetCtx.fillRect(8, -3, 18, 6); targetCtx.strokeRect(8, -3, 18, 6);
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 7, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'vampire') {
      // Curved Crimson Crescent Blade
      targetCtx.fillStyle = '#be123c';
      targetCtx.beginPath();
      targetCtx.arc(20, 0, 12, -1.2, 1.2);
      targetCtx.arc(15, 0, 9, 1.2, -1.2, true);
      targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'freezer') {
      // Frosted Cryo Wand
      targetCtx.fillStyle = '#e0f2fe'; targetCtx.fillRect(7, -3, 20, 6); targetCtx.strokeRect(7, -3, 20, 6);
      targetCtx.fillStyle = '#7dd3fc';
      targetCtx.beginPath();
      targetCtx.moveTo(27, -8); targetCtx.lineTo(35, 0); targetCtx.lineTo(27, 8); targetCtx.lineTo(22, 0); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'builder') {
      // Pencil Wrench!
      targetCtx.fillStyle = '#9ca3af'; targetCtx.fillRect(7, -3.5, 22, 7); targetCtx.strokeRect(7, -3.5, 22, 7);
      targetCtx.beginPath(); targetCtx.arc(31, 0, 7, 0.7, Math.PI * 2 - 0.7); targetCtx.stroke();
    } else if (weaponId === 'cactus') {
      // Prickly Cactus Twig
      targetCtx.fillStyle = '#4ade80';
      targetCtx.beginPath(); targetCtx.roundRect(10, -5, 22, 10, 5); targetCtx.fill(); targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(28, -5); targetCtx.lineTo(33, -10);
      targetCtx.moveTo(31, 0); targetCtx.lineTo(37, 0);
      targetCtx.moveTo(28, 5); targetCtx.lineTo(33, 10);
      targetCtx.stroke();
    } else if (weaponId === 'log') {
      // Clash-style Giant Wooden Log Cannon
      targetCtx.fillStyle = '#92400e';
      targetCtx.beginPath(); targetCtx.roundRect(7, -6, 26, 12, 3); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#64748b'; targetCtx.fillRect(14, -6, 4, 12); targetCtx.strokeRect(14, -6, 4, 12);
      targetCtx.fillStyle = '#475569';
      targetCtx.beginPath(); targetCtx.moveTo(25, -6); targetCtx.lineTo(29, -10); targetCtx.lineTo(31, -6); targetCtx.fill();
    } else if (weaponId === 'gravity') {
      // Void Staff + Swirling Blackhole Core
      targetCtx.fillStyle = '#4c1d95'; targetCtx.fillRect(7, -2.5, 19, 5); targetCtx.strokeRect(7, -2.5, 19, 5);
      targetCtx.fillStyle = '#a855f7';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 7, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#0f172a';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 3.3, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'orb') {
      // Puck Fairy Crystal Scepter
      targetCtx.fillStyle = '#0f766e'; targetCtx.fillRect(7, -2.5, 19, 5); targetCtx.strokeRect(7, -2.5, 19, 5);
      targetCtx.fillStyle = '#2dd4bf';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 6.5, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#f472b6';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 2.8, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'hive') {
      // Golden Honeycomb Jar-Blaster
      targetCtx.fillStyle = '#f59e0b';
      targetCtx.beginPath(); targetCtx.roundRect(8, -6.5, 22, 13, 4); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#78350f';
      targetCtx.fillRect(14, -6.5, 3, 13); targetCtx.fillRect(21, -6.5, 3, 13);
    } else if (weaponId === 'flame') {
      // Deadlock-style Pyromancer Torch
      targetCtx.fillStyle = '#dc2626'; targetCtx.fillRect(7, -4.5, 22, 9); targetCtx.strokeRect(7, -4.5, 22, 9);
      targetCtx.fillStyle = '#fb923c';
      targetCtx.beginPath(); targetCtx.moveTo(29, -4); targetCtx.lineTo(38, 0); targetCtx.lineTo(29, 4); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'mirror') {
      // Twin Prism Mirror Wand
      targetCtx.fillStyle = '#cbd5e1'; targetCtx.fillRect(7, -3, 18, 6); targetCtx.strokeRect(7, -3, 18, 6);
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath(); targetCtx.moveTo(24, -7); targetCtx.lineTo(35, -3); targetCtx.lineTo(25, -1); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
      targetCtx.beginPath(); targetCtx.moveTo(24, 7); targetCtx.lineTo(35, 3); targetCtx.lineTo(25, 1); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'boulder') {
      // Heavy Granite Sphere Sling
      targetCtx.fillStyle = '#334155'; targetCtx.fillRect(6, -3.5, 18, 7); targetCtx.strokeRect(6, -3.5, 18, 7);
      targetCtx.fillStyle = '#64748b';
      targetCtx.beginPath(); targetCtx.arc(28, 0, 8, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'wind') {
      // Emerald Windranger Bow
      targetCtx.strokeStyle = '#15803d'; targetCtx.lineWidth = 3;
      targetCtx.beginPath(); targetCtx.arc(17, 0, 14, -1.15, 1.15); targetCtx.stroke();
      targetCtx.strokeStyle = '#94a3b8'; targetCtx.lineWidth = 1.2;
      targetCtx.beginPath(); targetCtx.moveTo(22, -13); targetCtx.lineTo(14, 0); targetCtx.lineTo(22, 13); targetCtx.stroke();
      targetCtx.strokeStyle = '#06b6d4'; targetCtx.lineWidth = 2;
      targetCtx.beginPath(); targetCtx.moveTo(14, 0); targetCtx.lineTo(36, 0); targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function drawWeaponPreview(previewCanvas, weaponId, color) {
    const pctx = previewCanvas.getContext('2d');
    pctx.clearRect(0, 0, 60, 60);
    pctx.fillStyle = '#fffdf6';
    pctx.fillRect(0, 0, 60, 60);

    pctx.strokeStyle = 'rgba(130,165,195,0.22)';
    pctx.beginPath(); pctx.moveTo(0, 20); pctx.lineTo(60, 20); pctx.moveTo(0, 40); pctx.lineTo(60, 40); pctx.stroke();

    pctx.save();
    pctx.translate(22, 33);

    const outline = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const r = 13 + Math.sin(a * 3) * 1.4;
      outline.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const sprite = looseInk(outline, color, 1, 0);
    pctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);

    pctx.fillStyle = '#2d2638';
    pctx.beginPath(); pctx.arc(4, -3, 2, 0, Math.PI * 2); pctx.arc(4, 3, 2, 0, Math.PI * 2); pctx.fill();

    pctx.scale(0.8, 0.8);
    drawWeaponSprite(pctx, weaponId, color, 0);
    pctx.restore();
  }

  function drawPickups(now) {
    if (!latestSnap) return;

    if (latestSnap.pizzaBeacon) {
      const b = latestSnap.pizzaBeacon;
      const prog = 1 - (b.timer / b.maxTimer);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.strokeStyle = b.mega ? '#dc2626' : '#d97706';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(now * 8) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = b.mega ? '#facc15' : '#fdba74';
      ctx.beginPath(); ctx.arc(0, 0, 30 * prog, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = 'bold 12px "Comic Sans MS", cursive';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#b45309';
      ctx.fillText(`🍕 ${b.timer.toFixed(1)}с`, 0, -34);
      ctx.restore();
    }

    (latestSnap.pickups || []).forEach(pk => {
      const bob = Math.sin(now * 4 + pk.id) * 3;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);

      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.ellipse(0, 12 - bob * 0.5, 10, 4, 0, 0, Math.PI * 2); ctx.fill();

      if (pk.kind === 'star' || pk.kind === 'drop') {
        const outer = pk.kind === 'drop' ? 11 : 13;
        const inner = outer * 0.48;
        ctx.fillStyle = pk.kind === 'drop' ? '#fde047' : '#fbbf24';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const r = i % 2 === 0 ? outer : inner;
          i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (pk.kind === 'pizza') {
        ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🍕', 0, 1);
      } else if (pk.kind === 'coffee') {
        ctx.fillStyle = '#ede9fe'; ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☕', 0, 1);
      } else if (pk.kind === 'shield') {
        ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🫧', 0, 1);
      }
      ctx.restore();
    });
  }

  function drawProjectiles() {
    if (!latestSnap) return;
    (latestSnap.projectiles || []).forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);

      if (p.crit) {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 8;
      }

      if (p.kind === 'sniper') {
        ctx.rotate(ang);
        ctx.strokeStyle = p.crit ? '#eab308' : p.color;
        ctx.lineWidth = p.crit ? 4 : 3;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -3.5); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'boomerang') {
        ctx.rotate(p.spin || ang);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = p.crit ? '#dc2626' : '#92400e';
        ctx.lineWidth = p.crit ? 2.4 : 1.8;
        ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(14, 0); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(-1, -1, 2.5, 0, Math.PI * 2); ctx.arc(3, 2, 2, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bomber') {
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = p.crit ? '#dc2626' : '#854d0e';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(2, -p.r, 2.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'tesla') {
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'vampire') {
        ctx.rotate(ang);
        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, -1.3, 1.3);
        ctx.arc(-5, 0, p.r * 0.85, 1.3, -1.3, true);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'freezer') {
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'cactus') {
        ctx.rotate(ang);
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(9, 0); ctx.lineTo(-8, 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'builder') {
        ctx.rotate(ang);
        ctx.fillStyle = '#9ca3af';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-5, -4, 10, 8);
        ctx.strokeRect(-5, -4, 10, 8);
      } else if (p.kind === 'log_roll') {
        ctx.rotate(ang);
        const len = p.r * 2.1;
        const w = 18;
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(-w / 2, -len / 2, w, len, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-w / 2 + 1, -len * 0.28, w - 2, 5);
        ctx.fillRect(-w / 2 + 1, len * 0.22, w - 2, 5);
        // Rolling wood spikes
        ctx.fillStyle = '#334155';
        const rollOff = ((p.spin || 0) % 14) - 7;
        for (let sy = -len * 0.38; sy <= len * 0.38; sy += 14) {
          ctx.beginPath(); ctx.moveTo(w / 2, sy + rollOff * 0.3); ctx.lineTo(w / 2 + 6, sy + rollOff * 0.3); ctx.lineTo(w / 2, sy + 4 + rollOff * 0.3); ctx.closePath(); ctx.fill();
        }
      } else if (p.kind === 'log') {
        ctx.rotate(ang);
        ctx.fillStyle = '#a16207';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-8, -3.5, 16, 7);
        ctx.strokeRect(-8, -3.5, 16, 7);
      } else if (p.kind === 'gravity') {
        ctx.fillStyle = '#6b21a8';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'orb_roll') {
        ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a855f7';
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'orb') {
        ctx.fillStyle = '#5eead4';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'hive') {
        ctx.rotate(ang);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(8, 0); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'flame') {
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'mirror') {
        ctx.rotate(ang);
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(0, -3.5); ctx.lineTo(8, 0); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'boulder') {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.25, p.r * 0.3, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'wind_arrow') {
        ctx.rotate(ang);
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#064e3b';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(4, -7); ctx.lineTo(7, 0); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'wind') {
        ctx.rotate(ang);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(3, -3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = p.crit ? '#facc15' : p.color;
        ctx.strokeStyle = p.crit ? '#b45309' : '#2d2638';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawFighters(now) {
    if (!latestSnap) return;
    const drawings = [0, 1, 2, 1, 0, 2];

    (latestSnap.fighters || []).forEach((f, idx) => {
      if (!f.alive) return;

      let rx = f.x, ry = f.y, rAim = f.aimAngle;
      if (f.id === myId && !isSpectator && localPred) {
        rx = localPred.x;
        ry = localPred.y;
        rAim = mouse.inside
          ? Math.atan2(mouse.y - ry, mouse.x - rx)
          : (touchState.aimVec.active ? touchState.aimVec.angle : f.aimAngle);
      } else {
        const ip = remoteInterp.get(f.id);
        if (ip) { rx = ip.x; ry = ip.y; }
      }

      const lift = f.airborne ? 16 + Math.sin(now * 20) * 3 : 0;

      ctx.save();
      ctx.translate(rx, ry);

      ctx.fillStyle = f.airborne ? 'rgba(50, 45, 40, 0.22)' : 'rgba(50, 45, 40, 0.14)';
      ctx.beginPath(); ctx.ellipse(0, 18, f.airborne ? 13 : 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, -lift);

      if (f.id === latestSnap.lastPlaceId) {
        ctx.save();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]); ctx.lineDashOffset = -now * 24;
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      if (f.overdrive) {
        ctx.save();
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 4]); ctx.lineDashOffset = now * 35;
        ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      if (f.rushBoost) {
        ctx.save();
        ctx.strokeStyle = f.weaponId === 'flame' ? '#f97316' : '#10b981';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]); ctx.lineDashOffset = -now * 42;
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      if (f.burning) {
        ctx.save();
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
        ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 23 + Math.sin(now * 24) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      if (f.spawnShield) {
        ctx.save();
        ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (f.shieldHp > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      const outline = [];
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16;
        const r = 19.5 + Math.sin(a * 3 + idx * 1.4) * 1.8;
        outline.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const variant = drawings[(sketchFrame + idx) % drawings.length];
      const sprite = looseInk(outline, f.flash ? '#ffffff' : f.color, idx, variant);
      ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);

      if (f.flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
      }

      const lookX = Math.cos(rAim) * 5.5;
      const lookY = Math.sin(rAim) * 5.5;
      const perpX = -Math.sin(rAim) * 4.5;
      const perpY = Math.cos(rAim) * 4.5;

      ctx.fillStyle = '#261e30';
      ctx.beginPath();
      ctx.arc(lookX + perpX, lookY + perpY, 2.3, 0, Math.PI * 2);
      ctx.arc(lookX - perpX, lookY - perpY, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(rAim);
      drawWeaponSprite(ctx, f.weaponId, f.color, f.recoil || 0);
      ctx.restore();

      if (f.stunned) {
        ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💫 ОГЛУШЁН', 0, -44);
      } else if (f.id === latestSnap.leaderId) {
        ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.streak >= 3 ? `👑🔥` : '👑', 0, -42);
      } else if (f.id === latestSnap.lastPlaceId) {
        ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
        ctx.fillText('🍕 ЗАКАЗЫВАЕТ', 0, -42);
      } else if (f.streak >= 3) {
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#ea580c';
        ctx.fillText(`🔥x${f.streak}`, 0, -42);
      }

      ctx.font = f.id === myId ? 'bold 11.5px "Comic Sans MS", cursive' : '11px "Comic Sans MS", cursive';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.id === myId ? '#1e293b' : '#475569';
      ctx.fillText(f.name, 0, -31);

      const barW = 38;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-barW / 2, -26, barW, 5);
      ctx.fillStyle = f.slowed ? '#f59e0b' : (f.hp / f.maxHp > 0.4 ? '#22c55e' : '#ef4444');
      ctx.fillRect(-barW / 2, -26, barW * clamp(f.hp / f.maxHp, 0, 1), 5);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(-barW / 2, -26, barW, 5);

      ctx.restore();
    });
  }

  function drawEffectsAndParticles(dt) {
    if (latestSnap && Array.isArray(latestSnap.effects)) {
      latestSnap.effects.forEach(e => {
        const alpha = clamp(e.t / Math.max(0.01, e.maxT), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (e.kind === 'chain' && e.x2 !== undefined) {
          ctx.strokeStyle = e.color || '#0ea5e9';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          for (let s = 1; s < 5; s++) {
            const frac = s / 5;
            const jx = (Math.random() - 0.5) * 18;
            const jy = (Math.random() - 0.5) * 18;
            ctx.lineTo(e.x + (e.x2 - e.x) * frac + jx, e.y + (e.y2 - e.y) * frac + jy);
          }
          ctx.lineTo(e.x2, e.y2);
          ctx.stroke();
        } else if (e.kind === 'boom' || e.kind === 'ring' || e.kind === 'reflect') {
          const p = 1 - alpha;
          ctx.strokeStyle = e.color;
          ctx.lineWidth = e.kind === 'boom' ? 3.5 : e.kind === 'reflect' ? 4 : 2;
          ctx.beginPath(); ctx.arc(e.x, e.y, (e.radius || 50) * (0.35 + p * 0.65), 0, Math.PI * 2); ctx.stroke();
          if (e.kind === 'boom') { ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = '#fb923c'; ctx.fill(); }
          else if (e.kind === 'reflect') { ctx.globalAlpha = alpha * 0.16; ctx.fillStyle = '#a855f7'; ctx.fill(); }
        } else if (e.kind === 'dash') {
          ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x, e.y, 14 * alpha, 0, Math.PI * 2); ctx.fill();
        } else if (e.kind === 'banner') {
          ctx.font = 'bold 22px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
          ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(e.text, e.x, e.y);
          ctx.fillStyle = e.color || '#d97706'; ctx.fillText(e.text, e.x, e.y);
        } else if (e.kind === 'text' || e.kind === 'dmg' || e.kind === 'levelup') {
          const rise = (1 - alpha) * 18;
          ctx.font = e.kind === 'levelup' ? 'bold 14px "Comic Sans MS", cursive' : 'bold 13px "Comic Sans MS", cursive';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(e.text, e.x, e.y - rise);
          ctx.fillStyle = e.color || '#334155'; ctx.fillText(e.text, e.x, e.y - rise);
        }
        ctx.restore();
      });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function drawReticle() {
    if (isSpectator || roomStatus !== 'PLAYING' || !mouse.inside || touchState.enabled) return;

    if (localPred && (localPred.weaponId === 'bomber' || localPred.weaponId === 'boomerang')) {
      const wDef = WEAPONS.find(w => w.id === localPred.weaponId);
      const maxR = (wDef && wDef.range) || 340;
      const minR = localPred.weaponId === 'bomber' ? 85 : 130;
      const dx = mouse.x - localPred.x;
      const dy = mouse.y - localPred.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        const clampedD = clamp(d, minR, maxR);
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(localPred.x + (dx / d) * clampedD, localPred.y + (dy / d) * clampedD, localPred.weaponId === 'bomber' ? 24 : 11, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(mouse.x, mouse.y);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.moveTo(-14, 0); ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0); ctx.lineTo(14, 0);
    ctx.moveTo(0, -14); ctx.lineTo(0, -5);
    ctx.moveTo(0, 5); ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  // ================= MAIN LOOP =================
  let lastFrame = performance.now();
  function frameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    sketchFrame = Math.floor((now / 1000) * 8);

    let mx = 0, my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (touchState.moveVec.active) { mx = touchState.moveVec.x; my = touchState.moveVec.y; }

    if (roomStatus === 'PLAYING' && !isSpectator) {
      const refX = localPred ? localPred.x : ARENA.W / 2;
      const refY = localPred ? localPred.y : ARENA.H / 2;
      let aimAngle = touchState.aimVec.active ? touchState.aimVec.angle : Math.atan2(mouse.y - refY, mouse.x - refX);
      let aimDist = touchState.aimVec.active ? touchState.aimVec.dist : Math.hypot(mouse.x - refX, mouse.y - refY);
      const shoot = mouse.down || touchState.aimVec.active;

      if (pendingDash && localPred && (localPred.dashCharges || 0) > 0 && (localPred.dashTimer || 0) <= 0 && !localPred.stunTimer) {
        let dx = mx, dy = my;
        const mlen = Math.hypot(dx, dy);
        if (mlen > 0.05) { dx /= mlen; dy /= mlen; }
        else { dx = Math.cos(aimAngle); dy = Math.sin(aimAngle); }
        localPred.dashTimer = 0.16;
        localPred.dashVx = dx * 600;
        localPred.dashVy = dy * 600;
      }

      if (localPred) stepPlayerMovement(localPred, mx, my, dt);

      const sig = `${mx.toFixed(2)}:${my.toFixed(2)}:${aimAngle.toFixed(2)}:${shoot ? 1 : 0}`;
      if (pendingDash || pendingSpecial || pendingReflect || now - lastInputSentAt > 30 || sig !== prevInputSig) {
        send({
          type: 'input',
          moveX: mx, moveY: my, aimAngle, aimDist, shoot,
          dash: pendingDash, special: pendingSpecial, reflect: pendingReflect
        });
        pendingDash = false; pendingSpecial = false; pendingReflect = false;
        lastInputSentAt = now; prevInputSig = sig;
      }
    }

    if (latestSnap && latestSnap.fighters) {
      latestSnap.fighters.forEach(f => {
        if (f.id === myId && localPred) return;
        const cur = remoteInterp.get(f.id);
        if (!cur || Math.hypot(f.x - cur.x, f.y - cur.y) > 90) remoteInterp.set(f.id, { x: f.x, y: f.y });
        else { cur.x += (f.x - cur.x) * Math.min(1, dt * 16); cur.y += (f.y - cur.y) * Math.min(1, dt * 16); }
      });
    }

    ctx.clearRect(0, 0, ARENA.W, ARENA.H);
    ctx.save();
    if (shakeAmt > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt);
      shakeAmt *= 0.80;
    } else shakeAmt = 0;

    drawPaperBackground();
    drawZones(now / 1000);
    drawJumpPads(now / 1000);
    drawBarrels();
    drawTurrets();
    drawUnits(now / 1000);
    drawObstacles();
    drawPickups(now / 1000);
    drawHooks();
    drawProjectiles();
    drawFighters(now / 1000);
    drawEffectsAndParticles(dt);
    drawReticle();

    if (roomStatus === 'PLAYING' && !isSpectator && latestSnap) {
      const me = latestSnap.fighters.find(f => f.id === myId);
      if (me && !me.alive && latestSnap.phase === 'PLAYING') {
        ctx.save();
        ctx.fillStyle = 'rgba(255,253,244,0.6)'; ctx.fillRect(ARENA.W / 2 - 140, 18, 280, 38);
        ctx.strokeStyle = '#d95d4c'; ctx.lineWidth = 2; ctx.strokeRect(ARENA.W / 2 - 140, 18, 280, 38);
        ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#991b1b';
        ctx.fillText(`⏳ Возрождение через ${Math.max(0.1, me.respawnTimer).toFixed(1)}с`, ARENA.W / 2, 42);
        ctx.restore();
      }
    }

    ctx.restore();
    requestAnimationFrame(frameLoop);
  }

  // ================= EVENT BINDINGS =================
  $('inputName').value = myName;
  $('inputName').addEventListener('input', sendProfile);

  $('btnSound').onclick = () => SoundFX.toggleMute();
  updateSoundButton();

  document.querySelectorAll('.round-pill').forEach(btn => {
    btn.onclick = () => {
      const r = Number(btn.dataset.rounds) || 1;
      send({ type: 'set_rounds', rounds: r });
    };
  });

  $('btnReady').onclick = () => {
    SoundFX.unlock();
    myName = $('inputName').value.trim();
    if (!myName) { alert('Сначала введите ваше имя!'); $('inputName').focus(); return; }
    sendProfile();
    send({ type: 'toggle_ready' });
  };

  $('btnSoloPractice').onclick = () => {
    SoundFX.unlock();
    myName = $('inputName').value.trim() || 'Игрок';
    $('inputName').value = myName;
    sendProfile();
    send({ type: 'start_solo_practice' });
  };

  $('btnToggleSpectator').onclick = () => {
    isSpectator = !isSpectator;
    send({ type: 'toggle_spectator', isSpectator });
    updateSpectatorButton();
    updateReadyAndSoloButtons();
  };

  $('btnArenaExitSpec').onclick = () => {
    if (isAdmin) send({ type: 'admin_reset' });
    else enterLobbyMode();
  };

  $('btnServerConfig').onclick = () => {
    const cur = localStorage.getItem('pencil_server_url') || `${window.location.protocol}//${window.location.host}`;
    const next = prompt('Адрес сервера (пусто = текущий хост):', cur);
    if (next !== null) {
      if (next.trim()) localStorage.setItem('pencil_server_url', next.trim());
      else localStorage.removeItem('pencil_server_url');
      window.location.reload();
    }
  };

  $('btnOpenAdmin').onclick = () => $('adminModal').classList.remove('hidden');
  $('btnCloseAdmin').onclick = () => $('adminModal').classList.add('hidden');
  $('adminLoginForm').onsubmit = () => {
    send({ type: 'admin_login', user: $('adminUser').value.trim(), pass: $('adminPass').value.trim() });
    return false;
  };
  $('btnAdminStart').onclick = () => { send({ type: 'admin_start' }); $('adminModal').classList.add('hidden'); };
  $('btnAdminReset').onclick = () => { send({ type: 'admin_reset' }); $('adminModal').classList.add('hidden'); };
  $('adminDuration').onchange = () => send({ type: 'admin_settings', duration: Number($('adminDuration').value) });
  $('adminBots').onchange = () => send({ type: 'admin_settings', botCount: Number($('adminBots').value) });

  $('hudDashChip').onclick = () => { if (roomStatus === 'PLAYING') pendingDash = true; };
  $('hudSpecialChip').onclick = () => { if (roomStatus === 'PLAYING') pendingSpecial = true; };
  $('hudReflectChip').onclick = () => { if (roomStatus === 'PLAYING') pendingReflect = true; };

  window.addEventListener('keydown', e => {
    SoundFX.unlock();
    if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

    keys.add(e.code);
    if (roomStatus === 'PLAYING') {
      if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); pendingDash = true; }
      else if (e.code === 'KeyE') { e.preventDefault(); pendingSpecial = true; }
      else if (e.code === 'KeyQ') { e.preventDefault(); pendingReflect = true; }
      else if (e.code === 'Digit1' || e.code === 'Numpad1') sendUpgrade('dmg');
      else if (e.code === 'Digit2' || e.code === 'Numpad2') sendUpgrade('rate');
      else if (e.code === 'Digit3' || e.code === 'Numpad3') sendUpgrade('spd');
      else if (e.code === 'Digit4' || e.code === 'Numpad4') sendUpgrade('hp');
    }
  });

  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  function updateMouseCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((clientX - rect.left) / rect.width) * ARENA.W;
    mouse.y = ((clientY - rect.top) / rect.height) * ARENA.H;
    mouse.inside = true;
  }

  canvas.addEventListener('mousemove', e => updateMouseCoords(e.clientX, e.clientY));
  canvas.addEventListener('mouseenter', e => updateMouseCoords(e.clientX, e.clientY));
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; mouse.down = false; });
  canvas.addEventListener('mousedown', e => {
    SoundFX.unlock();
    updateMouseCoords(e.clientX, e.clientY);
    if (e.button === 0) mouse.down = true;
    else if (e.button === 2 && roomStatus === 'PLAYING') pendingDash = true;
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function bindVirtualStick(zone, knobEl, stateObj, isAim) {
    zone.addEventListener('touchstart', e => {
      e.preventDefault(); SoundFX.unlock();
      const t = e.changedTouches[0];
      stateObj.tid = t.identifier; stateObj.active = true; updateStick(t);
    }, { passive: false });

    zone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === stateObj.tid) updateStick(t);
    }, { passive: false });

    const endTouch = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === stateObj.tid) {
          stateObj.active = false; stateObj.tid = null; stateObj.x = 0; stateObj.y = 0;
          knobEl.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    zone.addEventListener('touchend', endTouch);
    zone.addEventListener('touchcancel', endTouch);

    function updateStick(t) {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const dx = t.clientX - cx, dy = t.clientY - cy;
      const maxR = 42, d = Math.hypot(dx, dy), clamped = Math.min(maxR, d), ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped, ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      stateObj.x = kx / maxR; stateObj.y = ky / maxR;
      if (isAim && d > 8) { stateObj.angle = ang; stateObj.dist = 140 + (clamped / maxR) * 240; }
    }
  }

  window.addEventListener('touchstart', () => {
    if (!touchState.enabled) {
      touchState.enabled = true;
      if (roomStatus === 'PLAYING' && !isSpectator) $('touchLayer').classList.remove('hidden');
    }
  }, { once: true, passive: true });

  bindVirtualStick($('touchMoveZone'), $('moveKnob'), touchState.moveVec, false);
  bindVirtualStick($('touchAimZone'), $('aimKnob'), touchState.aimVec, true);
  $('btnTouchDash').addEventListener('touchstart', e => { e.preventDefault(); pendingDash = true; }, { passive: false });
  $('btnTouchSpecial').addEventListener('touchstart', e => { e.preventDefault(); pendingSpecial = true; }, { passive: false });
  $('btnTouchReflect').addEventListener('touchstart', e => { e.preventDefault(); pendingReflect = true; }, { passive: false });

  renderColorSwatches();
  renderWeaponCards();
  connect();
  requestAnimationFrame(frameLoop);
})();
