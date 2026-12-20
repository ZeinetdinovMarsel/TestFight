(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  const sendGb = payload => {
    if (state.gameMode !== 'glass_bridge' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    App.send({ type: 'input', ...payload });
  };

  registerMode('glass_bridge', {
    onReset() {},
    sendInput() {
      if (state.gameMode !== 'glass_bridge' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
      if (state.pendingSpecial) { state.pendingSpecial = false; sendGb({ shove: true }); }
      if (state.pendingReflect) { state.pendingReflect = false; sendGb({ pebble: 0 }); }
    },
    onKeyDown(e) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return false;
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Digit1') { sendGb({ step: 0 }); return true; }
      if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'Digit2') { sendGb({ step: 1 }); return true; }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { sendGb({ back: true }); return true; }
      if (e.code === 'KeyE' || e.code === 'Space') { sendGb({ shove: true }); return true; }
      if (e.code === 'KeyQ') {
        const snap = state.latestSnap;
        const me = snap && (snap.players || []).find(p => p.id === state.myId);
        const side = me ? me.side : 0;
        sendGb({ pebble: side });
        return true;
      }
      return false;
    },
    onCanvasClick(x, y) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
      const side = App.glassHitTest ? App.glassHitTest(x, y, state.latestSnap) : -1;
      if (side === 0 || side === 1) sendGb({ step: side });
    },
    drawScene(_dt, _nowSec, snap) { if (App.drawGlassBridgeScene) App.drawGlassBridgeScene(snap); },
    getRoundBadge() { return 'Стеклянный Мост'; },
    mountHud(bar) {
      if (!bar) return;
      bar.innerHTML = `
        <button type="button" id="gbTopBtn" class="button" style="background:#0284c7;color:#fff;padding:6px 12px;font-size:13px;">[W] Верх</button>
        <button type="button" id="gbBotBtn" class="button" style="background:#0369a1;color:#fff;padding:6px 12px;font-size:13px;">[S] Низ</button>
        <button type="button" id="gbPebTop" class="button secondary" style="padding:6px 10px;font-size:12px;">[Q] Камень В</button>
        <button type="button" id="gbPebBot" class="button secondary" style="padding:6px 10px;font-size:12px;">Камень Н</button>
        <button type="button" id="gbShoveBtn" class="button" style="background:#dc2626;color:#fff;padding:6px 12px;font-size:13px;">[E] Толчок</button>
      `;
      if ($('gbTopBtn')) $('gbTopBtn').onclick = () => sendGb({ step: 0 });
      if ($('gbBotBtn')) $('gbBotBtn').onclick = () => sendGb({ step: 1 });
      if ($('gbPebTop')) $('gbPebTop').onclick = () => sendGb({ pebble: 0 });
      if ($('gbPebBot')) $('gbPebBot').onclick = () => sendGb({ pebble: 1 });
      if ($('gbShoveBtn')) $('gbShoveBtn').onclick = () => sendGb({ shove: true });
    },
    updateHud(snap) {
      if (!snap || snap.mode !== 'glass_bridge') return;
      const me = (snap.players || []).find(p => p.id === state.myId);
      const can = Boolean(me && me.alive && !me.finished && !state.isSpectator);
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? (me.finished ? `ФИНИШ #${me.finishRank}` : (me.alive ? `HP:${me.hp} · П:${Math.max(0, me.row + 1)}/10` : 'ВЫБЫЛ')) : 'Зритель';
      const badge = $('hudPhaseBadge');
      if (badge) { badge.textContent = me && me.pebbles > 0 ? 'Есть камешек!' : 'Вперёд!'; badge.classList.remove('hidden'); }
      if ($('gbTopBtn')) $('gbTopBtn').disabled = !can;
      if ($('gbBotBtn')) $('gbBotBtn').disabled = !can;
      if ($('gbPebTop')) $('gbPebTop').disabled = !can || !me || me.pebbles <= 0;
      if ($('gbPebBot')) $('gbPebBot').disabled = !can || !me || me.pebbles <= 0;
      if ($('gbShoveBtn')) {
        $('gbShoveBtn').disabled = !can || (me && me.shoveCd > 0);
        $('gbShoveBtn').textContent = me && me.shoveCd > 0 ? `Толчок (${me.shoveCd.toFixed(1)}с)` : '[E] Толчок';
      }
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td>${s.finished ? 'Финиш' : `${s.bestRow}/10`}</td>
          <td>${s.falls} пад. · ${s.hp} HP</td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Перешёл мост!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `СТЕКЛЯННЫЙ МОСТ · ЛИДЕР: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Разбил больше всех стёкол / отстал:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Прогресс', 'Падения/HP', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
