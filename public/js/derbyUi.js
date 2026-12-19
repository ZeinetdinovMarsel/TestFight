(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { DERBY_RACERS } = Shared;

  function sendDerbyBet(laneIdx) {
    if (state.gameMode !== 'derby' || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'input', betLane: laneIdx });
  }

  function sendDerbyToken(laneIdx) {
    if (state.gameMode !== 'derby' || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'input', tokenLane: laneIdx });
  }

  function mountDerbyHud(bar) {
    if (!bar) return;
    const betBtns = (DERBY_RACERS || []).map((r, i) => `<button type="button" class="button secondary d-bet-btn" data-lane="${i}" style="padding:5px 8px;font-size:12px;"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${r.color};margin-right:4px;"></span>${r.name.split(/[-\s]/)[0]}</button>`).join('');
    const tokBtns = (DERBY_RACERS || []).map((r, i) => `<button type="button" class="button d-tok-btn" data-lane="${i}" style="background:#7c3aed;color:#fff;padding:5px 8px;font-size:12px;">${r.name.split(/[-\s]/)[0]}</button>`).join('');
    bar.innerHTML = `
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;"><b style="font-size:12px;">Ставка:</b>${betBtns}</div>
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;"><b style="font-size:12px;" id="dMyTokLbl">? Токен:</b>${tokBtns}</div>
      <div class="hud-pill" id="dDangerPill" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">[Заказ] Заказывает: —</div>
    `;
    bar.querySelectorAll('.d-bet-btn').forEach(btn => { btn.onclick = () => sendDerbyBet(Number(btn.dataset.lane)); });
    bar.querySelectorAll('.d-tok-btn').forEach(btn => { btn.onclick = () => sendDerbyToken(Number(btn.dataset.lane)); });
  }

  function updateDerbyHud(snap, bar) {
    if (!snap || snap.mode !== 'derby') return;
    const players = snap.players || [];
    const sorted = [...players].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.stars - a.stars;
    });
    const cont = sorted.filter(p => p.inContention !== false);
    const me = players.find(p => p.id === state.myId);
    const rank = me ? (sorted.findIndex(p => p.id === me.id) + 1) : 0;
    const bottom = cont[cont.length - 1] || sorted[sorted.length - 1];

    if ($('hudMyStats')) $('hudMyStats').textContent = me ? `${me.stars} зв. · #${rank}/${sorted.length}` : 'Зритель';
    const badge = $('hudPhaseBadge');
    if (badge) {
      const pLeft = Number.isFinite(snap.phaseLeft) ? Math.max(0, Math.ceil(snap.phaseLeft)) : 0;
      const phLbl = { BET_PICK: `Ставки (${pLeft}с)`, RACE: 'Забег!', PAYOUT: 'Награды!', TIEBREAKER: 'Ничья!', FINISHED: 'Финиш!' };
      badge.textContent = phLbl[snap.phase] || 'Скачки';
      badge.classList.remove('hidden');
    }
    if ($('dDangerPill') && bottom) $('dDangerPill').textContent = `[Заказ] Сейчас на дне: ${bottom.name} (${bottom.stars} зв.)`;
    if ($('dMyTokLbl') && me && me.tokenInfo) {
      const kTag = me.tokenInfo.kind === 'buff' ? 'Бафф' : (me.tokenInfo.kind === 'sabotage' ? 'Подстава' : 'Хаос');
      $('dMyTokLbl').textContent = `${me.tokenInfo.name} (${kTag}) в:`;
      $('dMyTokLbl').title = `${me.tokenInfo.name}: ${me.tokenInfo.desc}`;
    }
    if (bar) {
      const can = Boolean(me) && snap.phase === 'BET_PICK';
      const maxPer = snap.maxPerLane || 2;
      const counts = snap.laneBoxCounts || [0, 0, 0, 0, 0];
      bar.querySelectorAll('.d-bet-btn').forEach(b => {
        b.disabled = !can;
        b.classList.toggle('ready-active', me && Number(b.dataset.lane) === me.realBetLane);
      });
      bar.querySelectorAll('.d-tok-btn').forEach(b => {
        const lIdx = Number(b.dataset.lane);
        const full = (counts[lIdx] || 0) >= maxPer && !(me && me.tokenLane === lIdx);
        b.disabled = !can || full;
        b.title = full ? 'Дорожка заполнена!' : (me && me.tokenInfo ? `${me.tokenInfo.name}: ${me.tokenInfo.desc}` : '');
        b.style.outline = me && lIdx === me.tokenLane ? '3px solid #fde047' : 'none';
      });
    }
  }

  registerMode('derby', {
    onReset() { state.modeState.hoverTarget = -1; },
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawDerbyScene) App.drawDerbyScene(snap); },
    onKeyDown(e) {
      if (state.isSpectator) return false;
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[e.code];
      if (n !== undefined) { sendDerbyBet(n); return true; }
      return false;
    },
    onCanvasClick(x, y) {
      const lane = App.derbyHitTestLane ? App.derbyHitTestLane(x, y) : -1;
      if (lane >= 0) sendDerbyBet(lane);
    },
    onCanvasMove(x, y) {
      state.modeState.hoverTarget = App.derbyHitTestLane ? App.derbyHitTestLane(x, y) : -1;
    },
    getRoundBadge(snap) { return snap ? ` Забег ${snap.round}/${snap.roundsTotal}` : ''; },
    mountHud: mountDerbyHud,
    updateHud: updateDerbyHud,
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.stars} зв.</b>${s.diceVal ? ` ( ${s.diceVal})` : ''}</td>
          <td>${s.isLoser ? ' ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король тотализатора!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: ` ТЕТРАДНЫЕ СКАЧКИ · ПРОФИ: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Слил ставки и заказывает на всех:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Выигрыш', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
