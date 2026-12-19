(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, SoundFX, emitParticles, registerMode, renderVerdictShell } = App;
  const lastAutoHp = new Map();
  let lastAutoRound = 0;

  registerMode('autobattle', {
    onReset() { lastAutoHp.clear(); lastAutoRound = 0; },
    sendInput() {},
    drawScene(dt, nowSec) {
      if (App.drawAutobattleScene) App.drawAutobattleScene(dt, nowSec);
    },
    onTickSnap(snap) {
      if (snap.round && snap.round !== lastAutoRound) { lastAutoRound = snap.round; lastAutoHp.clear(); }
      (snap.fighters || []).forEach(f => {
        const prev = lastAutoHp.get(f.id);
        if (prev !== undefined && f.hp < prev) {
          const dmg = prev - f.hp;
          state.shakeAmt = Math.max(state.shakeAmt, Math.min(3.5, 0.8 + dmg * 0.12));
          emitParticles(f.x, f.y, f.color || '#ef4444', dmg > 14 ? 8 : 4, 110);
          if (Math.random() < 0.4) SoundFX.hit();
        }
        lastAutoHp.set(f.id, f.hp);
      });
      (snap.effects || []).forEach(e => {
        if (e.isUlt && e.t > e.max - 0.06) {
          state.shakeAmt = Math.max(state.shakeAmt, 5.2);
          SoundFX.boom();
          emitParticles(e.x, e.y, e.color || '#f59e0b', 16, 170);
        } else if ((e.explosion || e.burst) && e.t > e.max - 0.06) {
          state.shakeAmt = Math.max(state.shakeAmt, 2.2);
        }
      });
    },
    getRoundBadge(snap) {
      if (!snap) return `Раунд ${state.currentRound}`;
      const n = (snap.fighters || []).length;
      return n === 2 ? 'Финал' : n === 3 ? 'Полуфинал' : `Раунд ${state.currentRound}`;
    },
    updateHud(snap) {
      if ($('hudPhaseBadge')) $('hudPhaseBadge').classList.add('hidden');
      const liveCnt = (snap.fighters || []).filter(f => f.alive).length;
      const totalCnt = (snap.fighters || []).length;
      if ($('hudMyStats')) {
        $('hudMyStats').textContent = state.isSpectator ? ` Зритель · :) ${liveCnt}/${totalCnt}` : `:) В строю: ${liveCnt} / ${totalCnt}`;
      }
    },
    renderCountdownHtml(left) {
      return `
        <div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">Автобой · Раунд ${state.currentRound}</div>
        <div style="font-size:34px; margin-bottom:6px;">  </div>
        <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : 'БОЙ!'}</div>
        <p style="margin:8px 0 0; color:#666;">Шарики дерутся сами — болейте за своего бойца!</p>
      `;
    },
    renderIntermissionHtml(data) {
      return `
        <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ОКОНЧЕН</div>
        <div style="background:#eaf6ec; border:1.5px solid #8ab893; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#2b6938;">[OK] Спаслись от проигрыша:</b>
          <div>${(data.saved || []).map(s => `<b>${escapeHtml(s.name)}</b> (${escapeHtml(s.role)})`).join(', ') || '—'}</div>
        </div>
        <div style="background:#fdeeee; border:1.5px solid #d88a82; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#a83226;">[!] В опасности (Раунд ${data.nextRound}):</b>
          <div>${(data.danger || []).map(d => `<b>${escapeHtml(d.name)}</b> (${escapeHtml(d.role)})`).join(', ')}</div>
        </div>
        <p style="margin:0; font-weight:bold; color:#b45309;">Следующий раунд через <span id="intermissionTimer">${data.left}</span> сек...</p>
      `;
    },
    renderGameOverHtml(res) {
      const loser = res.loser || {};
      const brk = (res.bracketHistory || []).length
        ? `<div class="bracket-log"><b>Ход турнира:</b>${res.bracketHistory.map(b => `<div class="bracket-row"><b>${escapeHtml(b.title)}:</b> Спаслись: <i>${b.saved.map(escapeHtml).join(', ')}</i> | В опасности: <i>${b.danger.map(escapeHtml).join(', ')}</i></div>`).join('')}</div>`
        : '';
      return renderVerdictShell({
        stamp: 'ОХОТА НА ПРОИГРАВШЕГО · ИТОГ',
        subtitle: 'Главный проигравший (заказывает!):',
        loserIcon: loser.raceIcon || '',
        loserName: loser.name,
        loserColor: loser.color,
        metaHtml: `<div style="font-size:13px; color:#555;">${escapeHtml(loser.roleName || '—')} · ${escapeHtml(loser.weaponName || '—')}</div>`,
        extraHtml: brk,
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
