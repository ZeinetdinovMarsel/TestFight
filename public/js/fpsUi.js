(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, ctx, state, keys, mouse, touchState, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { FPS_WEAPONS } = Shared;

  let dragPrev = null;
  let unlockedDragged = false;

  function mountFpsHud(bar) {
    if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = '🔥 ОГОНЬ';
    if ($('btnTouchDash')) $('btnTouchDash').textContent = '💣 C4';
    if ($('btnTouchReflect')) $('btnTouchReflect').textContent = '🦘 ПРЫГ';
    if (!bar) return;
    bar.innerHTML = `
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="button secondary fps-w-btn" data-w="0" style="padding:4px 8px;font-size:12px;">[1] АК</button>
        <button type="button" class="button secondary fps-w-btn" data-w="1" style="padding:4px 8px;font-size:12px;">[2] AWP</button>
        <button type="button" class="button secondary fps-w-btn" data-w="2" style="padding:4px 8px;font-size:12px;">[3] Степлер</button>
        <button type="button" class="button secondary" id="fpsReloadBtn" style="padding:4px 8px;font-size:12px;">[R] Перезарядка</button>
        <button type="button" class="button secondary" id="fpsC4Btn" style="padding:4px 8px;font-size:12px;">[E] C4</button>
      </div>
      <div class="hud-pill" id="fpsAmmoPill">🔫 30/30</div>
      <div class="hud-pill" id="fpsTeamPill">CT 0 : 0 T</div>
      <div class="hud-pill" id="fpsPingPill" title="Сетевая задержка">📡 40мс</div>
    `;
    bar.querySelectorAll('.fps-w-btn').forEach(btn => {
      btn.onclick = () => { if (App.fpsNet) App.fpsNet.setWeapon(Number(btn.dataset.w)); };
    });
    if ($('fpsReloadBtn')) $('fpsReloadBtn').onclick = () => { state.modeState.fpsReload = true; };
    const c4Btn = $('fpsC4Btn');
    if (c4Btn) {
      c4Btn.onmousedown = () => { state.modeState.fpsInteract = true; };
      c4Btn.onmouseup = () => { state.modeState.fpsInteract = false; };
      c4Btn.onmouseleave = () => { state.modeState.fpsInteract = false; };
      c4Btn.ontouchstart = e => { e.preventDefault(); state.modeState.fpsInteract = true; };
      c4Btn.ontouchend = () => { state.modeState.fpsInteract = false; };
    }
  }

  function updateFpsHud(snap, bar) {
    const net = App.fpsNet;
    if (!net || !snap || !snap.r) return;
    const me = net.lastAuthByIdx.get(net.myIdx);
    const meta = net.rosterByIdx.get(net.myIdx);
    const teamTag = meta ? (meta.team === 'CT' ? '🟦CT' : '🟥T') : '👁';
    const w = FPS_WEAPONS[net.wIdx] || FPS_WEAPONS[0];

    if ($('hudMyStats')) {
      if (me && me.alive) {
        const arm = me.armor > 0 ? ` 🛡️${me.armor}` : '';
        $('hudMyStats').textContent = `${teamTag} · ❤️${me.hp}${arm} · 🎯${net.meHud.kills}/${net.meHud.deaths}`;
      } else {
        $('hudMyStats').textContent = `${teamTag} 💀 Наблюдение · 🎯${net.meHud.kills}/${net.meHud.deaths}`;
      }
    }
    const timerEl = $('hudTimer');
    if (timerEl) {
      const sec = net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
      timerEl.textContent = net.c4.state === 'planted' ? `💣 ${Math.ceil(sec)}с` : `⏱ ${Math.ceil(sec)}с`;
      timerEl.classList.toggle('hot', net.c4.state === 'planted' || sec <= 5);
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const mapPh = { PREP: '⏳ Подготовка', LIVE: '⚔️ Бой!', ROUND_END: net.roundInfo.winner ? `🏆 Раунд: ${net.roundInfo.winner}` : 'Раунд завершён' };
      badge.textContent = mapPh[net.roundInfo.phase] || '🎯 КС';
      badge.classList.remove('hidden');
    }
    if ($('fpsAmmoPill')) $('fpsAmmoPill').textContent = net.meHud.reloadLeft > 0 ? `🔄 ${net.meHud.reloadLeft.toFixed(1)}с` : `🔫 ${net.meHud.mag}/${w.mag}`;
    if ($('fpsTeamPill')) {
      const bonus = (meta && meta.armorBonus > 0) ? ' ⚖️+25🛡️' : '';
      $('fpsTeamPill').textContent = `CT ${net.roundInfo.ctWins} : ${net.roundInfo.tWins} T${bonus}`;
    }
    if ($('fpsPingPill')) $('fpsPingPill').textContent = `📡 ${Math.round(net.rttMs || 0)}мс`;
    if (bar) bar.querySelectorAll('.fps-w-btn').forEach(b => b.classList.toggle('ready-active', Number(b.dataset.w) === net.wIdx));
  }

  function cycleSpectator() {
    const net = App.fpsNet;
    if (!net) return;
    const team = (net.rosterByIdx.get(net.myIdx) || {}).team;
    const allies = Array.from(net.lastAuthByIdx.values()).filter(p => p.alive && (net.rosterByIdx.get(p.idx) || {}).team === team);
    const list = allies.length ? allies : Array.from(net.lastAuthByIdx.values()).filter(p => p.alive);
    if (!list.length) return;
    const i = list.findIndex(p => p.idx === net.specIdx);
    net.specIdx = list[(i + 1) % list.length].idx;
  }

  registerMode('fps', {
    onMessage(msg) {
      if (App.fpsNet && (msg.fpsMap || msg.fpsRoster)) App.fpsNet.onInitMessage(msg);
    },
    onReset() {
      if (App.fpsNet) App.fpsNet.resetNet();
      dragPrev = null; unlockedDragged = false; state.modeState.fpsInteract = false;
      if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = '⚡ E';
      if ($('btnTouchDash')) $('btnTouchDash').textContent = '💨 РЫВОК';
      if ($('btnTouchReflect')) $('btnTouchReflect').textContent = '🛡️ Q';
      if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    },
    onTickSnap(snap) {
      if (App.fpsNet) App.fpsNet.onSnapshot(snap, performance.now());
    },
    onLookDelta(dx, dy) {
      const net = App.fpsNet;
      if (!net) return;
      const sens = net.scoped && net.wIdx === 1 ? 0.0014 : 0.0024;
      net.yaw += (Number(dx) || 0) * sens;
      net.pitch = Math.max(-0.62, Math.min(0.62, net.pitch - (Number(dy) || 0) * sens));
    },
    onMouseBtn(btn, isDown) {
      if (btn === 2 && App.fpsNet) {
        App.fpsNet.scoped = Boolean(isDown && App.fpsNet.wIdx === 1 && App.fpsNet.meHud.reloadLeft <= 0 && App.fpsNet.meHud.drawCd <= 0);
      }
      if (btn === 0 && !isDown) {
        if (!unlockedDragged && document.pointerLockElement !== $('canvas') && state.roomStatus === 'PLAYING' && !state.isSpectator) {
          state.modeState.fpsClickFire = true;
        }
        dragPrev = null; unlockedDragged = false;
        state.modeState.fpsInteract = false;
      }
    },
    onSpectatorClick() { cycleSpectator(); },
    onCanvasClick(x, y, e) {
      const net = App.fpsNet;
      const auth = net && net.lastAuthByIdx.get(net.myIdx);
      if (auth && !auth.alive) { cycleSpectator(); return; }
      const c = $('canvas');
      if (c && c.requestPointerLock && document.pointerLockElement !== c && !(e && e.touches)) {
        try { c.requestPointerLock(); } catch {}
      }
      unlockedDragged = false;
      dragPrev = (e && e.touches && e.touches[0]) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : { x, y };
    },
    onCanvasMove(x, y) {
      if (document.pointerLockElement === $('canvas')) return;
      if (mouse.down && dragPrev && App.fpsNet) {
        const dx = x - dragPrev.x, dy = y - dragPrev.y;
        if (Math.hypot(dx, dy) > 3) unlockedDragged = true;
        this.onLookDelta(dx * 1.15, dy * 1.15);
      }
      dragPrev = { x, y };
    },
    onKeyDown(e) {
      const net = App.fpsNet;
      if (!net) return false;
      if (e.code === 'Digit1') { net.setWeapon(0); return true; }
      if (e.code === 'Digit2') { net.setWeapon(1); return true; }
      if (e.code === 'Digit3') { net.setWeapon(2); return true; }
      if (e.code === 'KeyR') { state.modeState.fpsReload = true; return true; }
      return false;
    },
    formatHudTimer() {
      const net = App.fpsNet;
      if (!net) return '⏱ 0с';
      const sec = net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
      return net.c4.state === 'planted' ? `💣 ${Math.ceil(sec)}с` : `⏱ ${Math.ceil(sec)}с`;
    },
    sendInput(now, _mx, _my, io) {
      const net = App.fpsNet;
      if (!net) return;
      const dt = io.dt || 0.016;
      if (keys.has('ArrowLeft') || keys.has('KeyQ')) net.yaw -= 2.3 * dt;
      if (keys.has('ArrowRight')) net.yaw += 2.3 * dt;
      if (keys.has('ArrowUp')) net.pitch = Math.min(0.62, net.pitch + 1.5 * dt);
      if (keys.has('ArrowDown')) net.pitch = Math.max(-0.62, net.pitch - 1.5 * dt);
      if (io.touchState && io.touchState.aimVec.active) {
        net.yaw += io.touchState.aimVec.x * 2.8 * dt;
        net.pitch = Math.max(-0.62, Math.min(0.62, net.pitch - io.touchState.aimVec.y * 1.6 * dt));
      }

      const mv = io.touchState && io.touchState.moveVec;
      const fwd = keys.has('KeyW') || (mv && mv.active && mv.y < -0.25);
      const back = keys.has('KeyS') || (mv && mv.active && mv.y > 0.25);
      const left = keys.has('KeyA') || (mv && mv.active && mv.x < -0.25);
      const right = keys.has('KeyD') || (mv && mv.active && mv.x > 0.25);
      const locked = typeof document !== 'undefined' && document.pointerLockElement === $('canvas');
      const fireHeld = (locked && mouse.down) || Boolean(state.modeState.fpsClickFire) || Boolean(touchState.specialHeld) || Boolean(state.pendingSpecial);

      const cmd = {
        fwd: fwd ? 1 : 0, back: back ? 1 : 0, left: left ? 1 : 0, right: right ? 1 : 0,
        jump: keys.has('Space') || Boolean(touchState.reflectHeld),
        crouch: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC'),
        scoped: net.scoped && net.wIdx === 1 && net.meHud.reloadLeft <= 0 && net.meHud.drawCd <= 0,
        wIdx: net.wIdx, fire: fireHeld,
        reload: Boolean(state.modeState.fpsReload),
        interact: keys.has('KeyE') || keys.has('KeyF') || Boolean(state.modeState.fpsInteract) || Boolean(touchState.dashHeld)
      };
      state.modeState.fpsReload = false;
      state.modeState.fpsClickFire = false;
      state.pendingSpecial = false;
      state.pendingDash = false;
      net.stepLocal(dt, cmd, now);
    },
    drawScene() { if (App.renderFpsScene) App.renderFpsScene(ctx, performance.now()); },
    getRoundBadge() {
      const r = App.fpsNet && App.fpsNet.roundInfo;
      return r ? `🎯 Раунд ${r.num} (${r.ctWins}:${r.tWins})` : '';
    },
    mountHud: mountFpsHud,
    updateHud: updateFpsHud,
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const winLbl = res.winnerTeam === 'CT' ? '🟦 СИНИЕ (CT) ПОБЕДИЛИ' : '🟥 КРАСНЫЕ (T) ПОБЕДИЛИ';
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.team === 'CT' ? '🟦CT' : '🟥T'}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}${s.armorBonus ? ' <small title="Бонус меньшинства">⚖️+25</small>' : ''}</td>
          <td><b>${s.kills}</b>/${s.deaths} (${s.dmgDealt} 💥)</td>
          <td><b>${s.score}</b></td>
          <td>${s.isLoser ? '🍕 ЗАКАЗЫВАЕТ' : (s.team === res.winnerTeam ? '🏆 Победа' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `${winLbl} · Счёт ${res.ctWins}:${res.tWins} · MVP: 👑 ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Проигравшая команда выбрала плательщика заказа:',
        loserIcon: '🍕', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['Ком.', 'Игрок', 'K/D (Урон)', 'Очки', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
