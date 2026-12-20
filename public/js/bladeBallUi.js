(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, mouse, touchState, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let parryQueued = false;

  registerMode('blade_ball', {
    onReset() { parryQueued = false; },
    onKeyDown(e) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return false;
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyF') { parryQueued = true; return true; }
      return false;
    },
    onCanvasClick() {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
      parryQueued = true;
    },
    sendInput(_now, mxCursor, myCursor) {
      if (state.gameMode !== 'blade_ball' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
      let mx = 0, my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      if (touchState && touchState.moveVec && touchState.moveVec.active) {
        if (Math.abs(touchState.moveVec.x) > 0.2) mx = touchState.moveVec.x;
        if (Math.abs(touchState.moveVec.y) > 0.2) my = touchState.moveVec.y;
      }
      if (state.pendingDash) { parryQueued = true; state.pendingDash = false; }
      const snap = state.latestSnap;
      const me = snap && (snap.players || []).find(p => p.id === state.myId);
      const ax = me && Number.isFinite(mxCursor) ? (mxCursor - me.x) / 200 : mx;
      const ay = me && Number.isFinite(myCursor) ? (myCursor - me.y) / 200 : my;
      App.send({ type: 'input', mx, my, ax, ay, parry: parryQueued });
      parryQueued = false;
    },
    drawScene(_dt, _nowSec, snap) { if (App.drawBladeBallScene) App.drawBladeBallScene(snap); },
    getRoundBadge() { return 'Мяч-Рикошет'; },
    mountHud(bar) {
      if (!bar) return;
      bar.innerHTML = `
        <div class="hud-pill" id="bbAlivePill">Живых: —</div>
        <div class="hud-pill" id="bbSpeedPill">Скорость: 235</div>
        <button type="button" id="bbParryBtn" class="button" style="background:#0284c7;color:#fff;padding:6px 16px;font-size:13px;">[Пробел] ПАРРИ!</button>
      `;
      const btn = $('bbParryBtn');
      if (btn) btn.onclick = () => { parryQueued = true; btn.blur(); };
    },
    updateHud(snap) {
      if (!snap || snap.mode !== 'blade_ball') return;
      const alive = (snap.players || []).filter(p => p.alive).length;
      const me = (snap.players || []).find(p => p.id === state.myId);
      const maxSpd = Math.max(0, ...(snap.balls || []).map(b => b.speed || 0));
      if ($('bbAlivePill')) $('bbAlivePill').textContent = `Живых: ${alive}/${(snap.players || []).length}`;
      if ($('bbSpeedPill')) $('bbSpeedPill').textContent = `Мяч: ${maxSpd}`;
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? (me.alive ? `Парри: ${me.parries} · ${me.score}` : 'ВЫБИТ') : 'Зритель';
      const badge = $('hudPhaseBadge');
      if (badge) {
        const tgt = (snap.balls || []).some(b => b.targetId === state.myId);
        badge.textContent = tgt ? 'В ТЕБЯ!!' : `${alive} живых`;
        badge.classList.remove('hidden');
      }
      const btn = $('bbParryBtn');
      if (btn) btn.disabled = !me || !me.alive || state.isSpectator;
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.parries}</b> / ${s.kills} фр.</td>
          <td><b>${s.score}</b></td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Мастер Парри!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `МЯЧ-РИКОШЕТ · ПОБЕДИТЕЛЬ: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Промахнулся первым и заказывает:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Парри/Фраги', 'Очки', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
