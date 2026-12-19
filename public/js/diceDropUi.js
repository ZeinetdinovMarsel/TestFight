(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, keys, state, touchState, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let ddLastSent = 0, ddPrevSig = '';
  function sendDiceDropInput() {
    if (state.gameMode !== 'dice_drop' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (touchState && touchState.enabled && touchState.moveVec.active) {
      mx = touchState.moveVec.x;
      my = touchState.moveVec.y;
    }
    const dash = Boolean(state.pendingDash);
    const sig = `${mx.toFixed(2)}:${my.toFixed(2)}`, now = performance.now();
    if (!dash && sig === ddPrevSig && now - ddLastSent < 33) return;
    ddLastSent = now; ddPrevSig = sig;
    state.pendingDash = false;
    App.send({ type: 'input', moveX: mx, moveY: my, dash });
  }

  function mountDiceDropHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <div class="hud-pill"><b>WASD / Стрелки</b> — Бег</div>
      <button type="button" id="ddDashBtn" class="button" style="background:#0284c7;color:#fff;padding:8px 14px;font-size:13px;">[Пробел / ЛКМ] Рывок (Неуязв.)</button>
      <div class="hud-pill" id="ddDangerPill" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">[Заказ] Крайний: —</div>
    `;
    $('ddDashBtn').onclick = () => { state.pendingDash = true; };
  }

  function updateDiceDropHud(snap) {
    if (!snap || snap.mode !== 'dice_drop') return;
    const players = snap.players || [];
    const sorted = [...players].sort((a, b) => b.stars - a.stars);
    const cont = sorted.filter(p => p.inContention !== false);
    const me = players.find(p => p.id === state.myId);
    const bottom = cont[cont.length - 1] || sorted[sorted.length - 1];

    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me ? `Звёзды: ${me.stars}${me.crushedT > 0 ? ' (РАЗДАВЛЕН!)' : ''}` : 'Зритель';
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const die = snap.die || {};
      badge.textContent = snap.phase === 'TIEBREAKER'
        ? 'Кубик судьбы решает ничью!'
        : (die.state === 'TELEGRAPH' ? `КУБИК ПАДАЕТ! (${snap.timeLeft}с)` : `ГРАНЬ ${die.face || 1}! (${snap.timeLeft}с)`);
      badge.classList.remove('hidden');
    }
    if ($('ddDangerPill') && bottom) {
      $('ddDangerPill').textContent = `[Заказ] На дне: ${bottom.name} (${bottom.stars} зв.)`;
    }
    if ($('ddDashBtn') && me) {
      $('ddDashBtn').disabled = (me.dashCd || 0) > 0 || (me.crushedT || 0) > 0;
      $('ddDashBtn').textContent = (me.dashCd || 0) > 0 ? `Рывок (${me.dashCd.toFixed(1)}с)` : '[Пробел / ЛКМ] Рывок!';
    }
  }

  function renderDiceDropGameOverHtml(res) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.stars}</b> зв.</td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Выжил под кубиком!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `КУБИК СУДЬБЫ · ЧЕМПИОН: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Попался под кубик чаще всех и заказывает:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Звёзды', 'Вердикт'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('dice_drop', {
    onReset() {},
    sendInput: sendDiceDropInput,
    drawScene(dt, nowSec, snap) { if (App.drawDiceDropScene) App.drawDiceDropScene(snap, nowSec); },
    onKeyDown(e) {
      if (e.code === 'Space') { e.preventDefault(); state.pendingDash = true; return true; }
      return false;
    },
    onMouseBtn(btn, down) {
      if (btn === 0 && down) state.pendingDash = true;
    },
    getRoundBadge(snap) { return snap ? `Бросок #${snap.dropCount || 0}` : ''; },
    mountHud: mountDiceDropHud,
    updateHud: updateDiceDropHud,
    renderGameOverHtml: renderDiceDropGameOverHtml
  });

  App.updateDiceDropHud = updateDiceDropHud;
  App.renderDiceDropGameOverHtml = renderDiceDropGameOverHtml;
})();
