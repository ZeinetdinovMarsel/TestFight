(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, touchState, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let clickDir = null;

  registerMode('paper_io', {
    onReset() { clickDir = null; },
    onCanvasClick(x, y) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
      const me = state.latestSnap && (state.latestSnap.players || []).find(p => p.id === state.myId);
      if (!me) return;
      clickDir = { mx: x - me.x, my: y - me.y };
    },
    sendInput() {
      if (state.gameMode !== 'paper_io' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
      let mx = 0, my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      if (mx || my) clickDir = null;
      else if (touchState && touchState.moveVec && touchState.moveVec.active) {
        if (Math.hypot(touchState.moveVec.x, touchState.moveVec.y) > 0.25) {
          mx = touchState.moveVec.x; my = touchState.moveVec.y; clickDir = null;
        }
      } else if (clickDir) {
        mx = clickDir.mx; my = clickDir.my;
      }
      if (mx || my) App.send({ type: 'input', mx, my });
    },
    drawScene(_dt, _nowSec, snap) { if (App.drawPaperIoScene) App.drawPaperIoScene(snap); },
    getRoundBadge() { return 'Захват Тетрадки'; },
    mountHud(bar) {
      if (!bar) return;
      bar.innerHTML = `
        <div class="hud-pill" id="piPctPill">Площадь: 0%</div>
        <div class="hud-pill" id="piKillsPill">Срезы: 0</div>
        <div class="hud-pill">WASD / Стрелки — Замкни петлю!</div>
      `;
    },
    updateHud(snap) {
      if (!snap || snap.mode !== 'paper_io') return;
      const me = (snap.players || []).find(p => p.id === state.myId);
      if ($('piPctPill') && me) $('piPctPill').textContent = `Площадь: ${me.pct.toFixed(1)}%`;
      if ($('piKillsPill') && me) $('piKillsPill').textContent = `Срезы: ${me.kills}`;
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? (me.alive ? `${me.pct.toFixed(1)}% · ${me.kills} ср.` : `Возр. ${me.respawn}с`) : 'Зритель';
      const badge = $('hudPhaseBadge');
      if (badge) { badge.textContent = me && me.shield ? 'ЩИТ!' : (me && me.sprint ? 'СПРИНТ!' : 'Захват!'); badge.classList.remove('hidden'); }
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${Number(s.pct || 0).toFixed(1)}%</b></td>
          <td>${s.kills || 0} ср.</td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король Тетрадки!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `ЗАХВАТ ТЕТРАДКИ · КОРОЛЬ: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Закрасил меньше всех листа и заказывает:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Площадь', 'Срезы', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
