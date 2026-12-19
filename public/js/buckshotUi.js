(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, mouse, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable, Shared } = App;
  const { BUCKSHOT_ITEMS } = Shared;

  let selectedTargetId = null;

  function pickDefaultTarget(snap) {
    const alive = (snap.players || []).filter(p => !p.ko && p.hp > 0 && p.id !== state.myId);
    if (!alive.length) return state.myId;
    if (selectedTargetId && alive.some(p => p.id === selectedTargetId)) return selectedTargetId;
    return alive[0].id;
  }

  function sendShot(targetId) {
    if (state.gameMode !== 'buckshot' || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'input', action: 'shoot', targetId });
  }

  function sendUseItem(slot) {
    if (state.gameMode !== 'buckshot' || state.roomStatus !== 'PLAYING') return;
    const snap = state.latestSnap;
    const targetId = snap ? pickDefaultTarget(snap) : null;
    App.send({ type: 'input', action: 'use_item', slot, targetId });
  }

  function sendBluff(claim) {
    if (state.gameMode !== 'buckshot' || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'input', action: 'bluff', claim });
  }

  function mountBuckshotHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <button type="button" id="bsBtnSelf" class="button" style="background:#0284c7;color:#fff;padding:8px 13px;font-size:13px;">[S] В себя (Холостой = +2)</button>
      <button type="button" id="bsBtnItem0" class="button secondary" style="padding:7px 10px;font-size:12px;">[1] —</button>
      <button type="button" id="bsBtnItem1" class="button secondary" style="padding:7px 10px;font-size:12px;">[2] —</button>
      <button type="button" id="bsBtnItem2" class="button secondary" style="padding:7px 10px;font-size:12px;">[3] —</button>
      <button type="button" id="bsBluffLive" class="button" style="background:#dc2626;color:#fff;padding:7px 10px;font-size:12px;">[Q] Крикнуть: Боевой</button>
      <button type="button" id="bsBluffBlank" class="button" style="background:#0369a1;color:#fff;padding:7px 10px;font-size:12px;">[E] Холостой</button>
      <div class="hud-pill" id="bsDangerPill" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">[Заказ] Крайний: —</div>
    `;
    $('bsBtnSelf').onclick = () => sendShot(state.myId);
    for (let i = 0; i < 3; i++) $(`bsBtnItem${i}`).onclick = () => sendUseItem(i);
    $('bsBluffLive').onclick = () => sendBluff('live');
    $('bsBluffBlank').onclick = () => sendBluff('blank');
  }

  function updateBuckshotHud(snap) {
    if (!snap || snap.mode !== 'buckshot') return;
    const players = snap.players || [];
    const me = players.find(p => p.id === state.myId);
    const isMyTurn = snap.phase === 'TURN_DECIDE' && snap.activeId === state.myId && me && !me.ko;

    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me
        ? `HP: ${me.hp}/${me.maxHp} · Звёзды: ${me.stars}${isMyTurn ? ' · ВАШ ХОД!' : ''}`
        : 'Зритель';
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const left = Math.ceil(snap.phaseTimer || 0);
      const actP = players.find(p => p.id === snap.activeId);
      const phLbl = {
        CHAMBER_INTRO: `Зарядка камеры ${snap.round}/${snap.roundsTotal}...`,
        TURN_DECIDE: isMyTurn ? `ВАШ ХОД (${left}с) — клик по цели или [S]` : `Ход: ${actP ? actP.name : '...'} (${left}с)`,
        RESOLVE: snap.lastAction ? snap.lastAction.text : 'Выстрел!',
        TIEBREAKER: 'Перестрелка судьбы!',
        FINISHED: 'Финал!'
      };
      badge.textContent = phLbl[snap.phase] || 'Блеф-Револьвер';
      badge.classList.remove('hidden');
    }

    const cont = players.filter(p => p.inContention !== false).sort((a, b) => a.stars - b.stars);
    if ($('bsDangerPill') && cont[0]) {
      $('bsDangerPill').textContent = `[Заказ] Крайний: ${cont[0].name} (${cont[0].stars} зв.)`;
    }
    const canBluff = !state.isSpectator && me && !me.ko && snap.phase !== 'FINISHED';
    if ($('bsBtnSelf')) $('bsBtnSelf').disabled = !isMyTurn;
    if ($('bsBluffLive')) $('bsBluffLive').disabled = !canBluff;
    if ($('bsBluffBlank')) $('bsBluffBlank').disabled = !canBluff;
    for (let i = 0; i < 3; i++) {
      const btn = $(`bsBtnItem${i}`);
      if (!btn) continue;
      const itemId = me && me.items ? me.items[i] : null;
      const meta = itemId ? BUCKSHOT_ITEMS[itemId] : null;
      btn.disabled = !isMyTurn || !meta;
      btn.textContent = meta ? `[${i + 1}] ${meta.name} (${meta.short})` : `[${i + 1}] —`;
      btn.title = meta ? meta.desc : '';
    }
  }

  function renderBuckshotGameOverHtml(res) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.stars}</b> зв.</td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король стола!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `БЛЕФ-РЕВОЛЬВЕР · ПОБЕДИТЕЛЬ: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Проиграл раунды блефа и оплачивает заказ:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Звёзды', 'Вердикт'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('buckshot', {
    onReset() { selectedTargetId = null; },
    sendInput() {},
    drawScene(dt, nowSec, snap) {
      if (App.drawBuckshotScene) App.drawBuckshotScene(snap, nowSec, dt);
      if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt || 0.016);
    },
    onKeyDown(e) {
      const snap = state.latestSnap;
      const isTurn = Boolean(snap && snap.phase === 'TURN_DECIDE' && snap.activeId === state.myId);
      if (e.code === 'KeyS') { if (isTurn) { sendShot(state.myId); return true; } return false; }
      if (e.code === 'Digit1') { if (isTurn) { sendUseItem(0); return true; } return false; }
      if (e.code === 'Digit2') { if (isTurn) { sendUseItem(1); return true; } return false; }
      if (e.code === 'Digit3') { if (isTurn) { sendUseItem(2); return true; } return false; }
      if (e.code === 'KeyQ') { sendBluff('live'); return true; }
      if (e.code === 'KeyE') { sendBluff('blank'); return true; }
      if (e.code === 'Space' && isTurn) {
        e.preventDefault();
        const hov = App.buckshotHitTestSeat ? App.buckshotHitTestSeat(mouse.x, mouse.y, snap) : null;
        sendShot(hov ? hov.id : pickDefaultTarget(snap));
        return true;
      }
      return false;
    },
    onCanvasClick(x, y) {
      const snap = state.latestSnap;
      if (!snap || snap.phase !== 'TURN_DECIDE' || snap.activeId !== state.myId) return;
      const seat = App.buckshotHitTestSeat ? App.buckshotHitTestSeat(x, y, snap) : null;
      if (seat) {
        if (seat.id !== state.myId) selectedTargetId = seat.id;
        sendShot(seat.id);
      }
    },
    getRoundBadge(snap) { return snap ? `Камера ${snap.round}/${snap.roundsTotal}` : ''; },
    formatHudTimer(snap) {
      const v = snap && snap.phaseTimer;
      return `${Number.isFinite(v) ? Math.max(0, Math.ceil(v)) : 0}с`;
    },
    isHudTimerHot(snap) { return Boolean(snap && Number.isFinite(snap.phaseTimer) && snap.phaseTimer <= 3); },
    mountHud: mountBuckshotHud,
    updateHud: updateBuckshotHud,
    renderGameOverHtml: renderBuckshotGameOverHtml
  });

  App.updateBuckshotHud = updateBuckshotHud;
  App.renderBuckshotGameOverHtml = renderBuckshotGameOverHtml;
})();
