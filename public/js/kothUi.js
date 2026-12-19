(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  registerMode('koth', {
    onReset() {
      state.modeState.id = 'koth'; state.modeState.kothYaw = 0; state.modeState.kothDash = false; state.modeState.kothWave = false; state.modeState.kothFire = false;
      state.modeState.kothPrevX = null; state.modeState.kothDragDist = 0; state.modeState.kothCanvasDown = false;
      if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = 'E';
      if ($('btnTouchDash')) $('btnTouchDash').textContent = 'РЫВОК';
      if ($('btnTouchReflect')) $('btnTouchReflect').textContent = 'Q';
    },
    onMessage() { state.modeState.id = 'koth'; },
    onLookDelta(dx) { state.modeState.kothYaw = (state.modeState.kothYaw || 0) + (Number(dx) || 0) * 0.004; },
    onCanvasMove(x) {
      if (state.modeState.kothCanvasDown && App.mouse && App.mouse.down && state.modeState.kothPrevX !== null) {
        const dx = x - state.modeState.kothPrevX;
        state.modeState.kothDragDist = (state.modeState.kothDragDist || 0) + Math.abs(dx);
        state.modeState.kothYaw = (state.modeState.kothYaw || 0) + dx * 0.006;
      }
      state.modeState.kothPrevX = x;
    },
    onMouseBtn(btn, isDown) {
      const canPlay = state.roomStatus === 'PLAYING' && !state.isSpectator;
      if (btn === 0 && isDown && canPlay) { state.modeState.kothCanvasDown = true; state.modeState.kothDragDist = 0; }
      if (btn === 0 && !isDown) {
        if (canPlay && state.modeState.kothCanvasDown && (state.modeState.kothDragDist || 0) < 6) state.modeState.kothFire = true;
        state.modeState.kothCanvasDown = false; state.modeState.kothPrevX = null; state.modeState.kothDragDist = 0;
      }
      if (btn === 2 && isDown && canPlay) state.modeState.kothWave = true;
    },
    onCanvasClick() {
      if (state.roomStatus === 'PLAYING' && !state.isSpectator) { state.modeState.kothCanvasDown = true; state.modeState.kothDragDist = 0; }
    },
    onKeyDown(e) {
      if (e.code === 'Space') { e.preventDefault(); state.pendingDash = true; return true; }
      if (e.code === 'KeyE') { e.preventDefault(); state.modeState.kothDash = true; return true; }
      if (e.code === 'KeyQ') { e.preventDefault(); state.modeState.kothWave = true; return true; }
      if (e.code === 'KeyF') { e.preventDefault(); state.modeState.kothFire = true; return true; }
      return false;
    },
    sendInput(now, mx, my, io) {
      state.modeState.id = 'koth';
      if (keys.has('ArrowLeft')) state.modeState.kothYaw = (state.modeState.kothYaw || 0) - 0.04;
      if (keys.has('ArrowRight')) state.modeState.kothYaw = (state.modeState.kothYaw || 0) + 0.04;
      const yaw = state.modeState.kothYaw || 0;
      const fx = Math.cos(yaw), fy = Math.sin(yaw);
      const rx = -fy, ry = fx;
      const wx = fx * (-my) + rx * mx;
      const wy = fy * (-my) + ry * mx;
      const jump = state.pendingDash || keys.has('Space');
      const dash = Boolean(state.modeState.kothDash);
      const fire = Boolean(state.modeState.kothFire || state.pendingSpecial);
      const wave = Boolean(state.modeState.kothWave || state.pendingReflect);
      if (jump || dash || wave || fire || now - state.lastInputSentAt > 32) {
        App.send({ type: 'input', mx: wx, my: wy, yaw, jump, dash, wave, fire });
        state.pendingDash = false; state.pendingSpecial = false; state.pendingReflect = false;
        state.modeState.kothDash = false;
        state.modeState.kothWave = false;
        state.modeState.kothFire = false;
        state.lastInputSentAt = now;
      }
      if (io && io.touchState && io.touchState.aimVec.active) {
        state.modeState.kothYaw = (state.modeState.kothYaw || 0) + io.touchState.aimVec.x * 0.05;
      }
    },
    drawScene(dt) {
      if (App.threeFps) App.threeFps.renderFrame(performance.now(), dt || 0.016);
    },
    getRoundBadge(snap) {
      if (!snap) return 'Царь горы 3D';
      return snap.outerGone ? 'АРЕНА СЖАЛАСЬ!' : (snap.heat ? 'ЖАРА x2 ОЧКИ!' : 'Удерживай корону!');
    },
    mountHud(bar) {
      if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = 'УДАР';
      if ($('btnTouchDash')) $('btnTouchDash').textContent = 'ПРЫЖ';
      if ($('btnTouchReflect')) $('btnTouchReflect').textContent = 'ВОЛНА';
      if (!bar) return;
      bar.innerHTML = `
        <div class="hud-pill" id="kothScorePill">Очки: 0</div>
        <div class="hud-pill" id="kothWepPill">[ЛКМ / F] Бита</div>
        <div class="hud-pill" id="kothDashPill">[E] Таран: Готов</div>
        <div class="hud-pill" id="kothWavePill">[ПКМ / Q] Волна: Готова</div>
      `;
    },
    updateHud(snap) {
      const me = (snap.players || []).find(p => p.id === state.myId);
      const badge = $('hudPhaseBadge');
      if (badge) {
        badge.textContent = snap.heat ? 'ЖАРА x2 КОРОНА!' : (snap.outerGone ? 'ВНЕШНИЙ КРУГ РУХНУЛ' : '');
        badge.classList.toggle('hidden', !snap.heat && !snap.outerGone);
      }
      if (!me) return;
      if ($('kothScorePill')) $('kothScorePill').textContent = `Очки: ${me.score} | КО: ${me.kos}`;
      const wn = { bat: 'Бита', blaster: 'Черниломёт', harpoon: 'Гарпун', bomb_gl: 'Бомбомёт' }[me.weaponId] || 'Бита';
      if ($('kothWepPill')) $('kothWepPill').textContent = `[ЛКМ/F] ${wn}${me.weaponId !== 'bat' ? ` (${me.ammo})` : ''}`;
      if ($('kothDashPill')) $('kothDashPill').textContent = `[E] Таран: ${me.dashCd > 0 ? me.dashCd.toFixed(1) + 'с' : 'Готов'}`;
      if ($('kothWavePill')) $('kothWavePill').textContent = `[Q/ПКМ] Волна: ${me.waveCd > 0 ? me.waveCd.toFixed(1) + 'с' : 'Готова'}`;
    },
    renderCountdownHtml(left) {
      return `
        <div style="font-size:16px;font-weight:bold;color:#b45309;margin-bottom:4px;">ЦАРЬ ГОРЫ 3D</div>
        <div style="font-size:56px;font-weight:bold;color:#dc2626;line-height:1;">${left > 0 ? left : 'НА ГОРУ!'}</div>
        <p style="margin:8px 0 0;color:#555;">Стой в золотом круге на вершине! На 35с край острова обрушится!<br><b>WASD</b> — бег · <b>Пробел</b> — прыжок · <b>ЛКМ/F</b> — удар · <b>E</b> — таран · <b>ПКМ/Q</b> — отброс волной</p>
      `;
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.score}</b></td>
          <td>${s.kos} КО / ${s.falls} пад.</td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Царь горы!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `ЦАРЬ ГОРЫ 3D · ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Набрал меньше всех очков на вершине:',
        loserName: loser.name || '—',
        loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Очки', 'КО / Пад.', 'Итог'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
