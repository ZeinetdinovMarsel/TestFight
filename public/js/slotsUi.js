(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  function sendSlotAction(action, reelIdx = 0) {
    if (state.gameMode !== 'slots' || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'input', action, reelIdx });
  }

  function mountSlotsHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <button type="button" id="sBtnReel1" class="button" style="background:#ea580c;color:#fff;padding:8px 12px;font-size:13px;"> Ре-ролл #1</button>
      <button type="button" id="sBtnReel2" class="button" style="background:#ea580c;color:#fff;padding:8px 12px;font-size:13px;"> Ре-ролл #2</button>
      <button type="button" id="sBtnBoth" class="button hidden" style="background:#9333ea;color:#fff;padding:8px 12px;font-size:13px;">[x2] Оба (Раунд 5 · Отстающим)</button>
      <button type="button" id="sBtnLock" class="button" style="background:#16a34a;color:#fff;padding:8px 14px;font-size:13px;"> В Сейф</button>
      <div class="hud-pill" id="sDangerPill" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">[Заказ] Заказывает: —</div>
    `;
    if ($('sBtnReel1')) $('sBtnReel1').onclick = () => sendSlotAction('respin', 0);
    if ($('sBtnReel2')) $('sBtnReel2').onclick = () => sendSlotAction('respin', 1);
    if ($('sBtnBoth')) $('sBtnBoth').onclick = () => sendSlotAction('respinAll', 2);
    if ($('sBtnLock')) $('sBtnLock').onclick = () => sendSlotAction('lock', -1);
  }

  function updateSlotsHud(snap) {
    if (!snap || snap.mode !== 'slots') return;
    const players = snap.players || [];
    const sorted = [...players].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.stars - a.stars;
    });
    const cont = sorted.filter(p => p.inContention !== false);
    const me = players.find(p => p.id === state.myId);
    const rank = me ? (sorted.findIndex(p => p.id === me.id) + 1) : 0;
    const bottom = cont[cont.length - 1] || sorted[sorted.length - 1];

    if ($('hudMyStats')) $('hudMyStats').textContent = me ? `$ ${me.stars} зв. · #${rank}/${sorted.length}${me.shielded ? ' · [Щит]' : ''}` : ' Зритель';
    const badge = $('hudPhaseBadge');
    if (badge) {
      const phLbl = { SPIN1: ' Крутим!', REROLL_PICK: ` Ре-ролл или Сейф? (${snap.phaseLeft}с)`, SPIN2: ' Докрутка!', RESOLVE: ' Итог!', TIEBREAKER: ' Ничья!', FINISHED: ' Финиш!' };
      badge.textContent = phLbl[snap.phase] || ' Слот-Замес';
      badge.classList.remove('hidden');
    }
    if ($('sDangerPill') && bottom) $('sDangerPill').textContent = `[Заказ] Сейчас на дне: ${bottom.name} (${bottom.stars} зв.)`;

    const can = snap.phase === 'REROLL_PICK';
    if ($('sBtnReel1')) { $('sBtnReel1').disabled = !can; $('sBtnReel1').style.outline = me && me.respinTarget === 0 ? '3px solid #fde047' : 'none'; }
    if ($('sBtnReel2')) { $('sBtnReel2').disabled = !can; $('sBtnReel2').style.outline = me && me.respinTarget === 1 ? '3px solid #fde047' : 'none'; }
    if ($('sBtnLock')) { $('sBtnLock').disabled = !can; $('sBtnLock').style.outline = me && me.choice === 'lock' ? '3px solid #fde047' : 'none'; }
    if ($('sBtnBoth')) {
      $('sBtnBoth').classList.toggle('hidden', !(me && me.canRespinAll));
      $('sBtnBoth').disabled = !can;
      $('sBtnBoth').style.outline = me && me.respinTarget === 2 ? '3px solid #fde047' : 'none';
    }
  }

  registerMode('slots', {
    onReset() {},
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawSlotsScene) App.drawSlotsScene(snap); },
    onKeyDown(e) {
      if (e.code === 'Digit1') { sendSlotAction('respin', 0); return true; }
      if (e.code === 'Digit2') { sendSlotAction('respin', 1); return true; }
      if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); sendSlotAction('lock', -1); return true; }
      return false;
    },
    onCanvasClick(x, y) {
      const r = App.slotsHitTestReel ? App.slotsHitTestReel(x, y) : -1;
      if (r >= 0) sendSlotAction('respin', r);
    },
    getRoundBadge(snap) { return snap ? ` Раунд ${snap.round}/${snap.roundsTotal}` : ''; },
    mountHud: mountSlotsHud,
    updateHud: updateSlotsHud,
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.stars} зв.</b>${s.diceVal ? ` ( ${s.diceVal})` : ''}</td>
          <td>${s.isLoser ? ' ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король Вегаса!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: ` СЛОТ-ЗАМЕС · КОРОЛЬ КАЗИНО: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Проиграл последние звёзды и заказывает:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Банк', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
