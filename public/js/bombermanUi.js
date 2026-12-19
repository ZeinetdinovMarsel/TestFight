(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, touchState, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let bombQueued = false;

  registerMode('bomberman', {
    onReset() { bombQueued = false; },
    onKeyDown(e) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return false;
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
        bombQueued = true;
        return true;
      }
      return false;
    },
    onCanvasClick() {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
      bombQueued = true;
    },
    sendInput() {
      if (state.gameMode !== 'bomberman' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
      let mx = 0, my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      if (touchState && touchState.moveVec && touchState.moveVec.active) {
        if (Math.abs(touchState.moveVec.x) > 0.25) mx = touchState.moveVec.x;
        if (Math.abs(touchState.moveVec.y) > 0.25) my = touchState.moveVec.y;
      }
      if (state.pendingDash) { bombQueued = true; state.pendingDash = false; }
      App.send({ type: 'input', mx, my, bomb: bombQueued });
      bombQueued = false;
    },
    drawScene(_dt, _nowSec, snap) {
      if (App.drawBombermanScene) App.drawBombermanScene(snap);
    },
    getRoundBadge() { return 'Бум-Клетка'; },
    mountHud(bar) {
      if (!bar) return;
      bar.innerHTML = `
        <div class="hud-pill" id="bmAlivePill">Живых: —</div>
        <div class="hud-pill" id="bmStatsPill">Бомбы: 1 · Огонь: 2</div>
        <button type="button" id="bmDropBtn" class="button" style="background:#dc2626;color:#fff;padding:6px 14px;font-size:13px;">[Пробел] БОМБА</button>
      `;
      const btn = $('bmDropBtn');
      if (btn) btn.onclick = () => { bombQueued = true; btn.blur(); };
    },
    updateHud(snap) {
      if (!snap || snap.mode !== 'bomberman') return;
      const alive = (snap.players || []).filter(p => p.alive).length;
      const me = (snap.players || []).find(p => p.id === state.myId);
      if ($('bmAlivePill')) $('bmAlivePill').textContent = `Живых: ${alive}/${(snap.players || []).length}`;
      if ($('bmStatsPill') && me) $('bmStatsPill').textContent = `Б:${me.maxBombs} · О:${me.range}${me.canKick ? ' · Пинок' : ''}${me.shield ? ' · Щит' : ''}`;
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? (me.alive ? `Фраги: ${me.kills} · ${me.score}` : 'ВЫБЫЛ') : 'Зритель';
      const badge = $('hudPhaseBadge');
      if (badge) {
        badge.textContent = snap.sdActive ? 'ЛАСТИК!' : `${alive} живых`;
        badge.classList.remove('hidden');
      }
      const btn = $('bmDropBtn');
      if (btn) btn.disabled = !me || !me.alive || state.isSpectator;
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.kills}</b> / ${s.crates} ящ.</td>
          <td><b>${s.score}</b></td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Выжил последним!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `БУМ-КЛЕТКА · ПОБЕДИТЕЛЬ: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Подорвался первым и оплачивает заказ:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Фраги/Ящики', 'Очки', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
