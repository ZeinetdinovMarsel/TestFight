(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, keys, mouse, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable, Shared } = App;
  const { FB_EGOS } = Shared;

  let qKick = false, qPower = 1.05, qKnife = false, qGun = false, qEgo = false, chargeStartMs = 0;

  function sendFootballInput() {
    if (state.gameMode !== 'football' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    const ts = App.touchState, mv = ts && ts.moveVec, av = ts && ts.aimVec;
    let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (!mx && !my && mv && mv.active) { mx = mv.x; my = mv.y; }
    if (ts) {
      if (ts.fbKick) { qPower = 0.8 + (ts.fbKickFrac || 0.5) * 0.55; qKick = true; ts.fbKick = false; }
      if (ts.fbKnife) { qKnife = true; ts.fbKnife = false; }
      if (ts.fbGun) { qGun = true; ts.fbGun = false; }
      if (ts.fbEgo) { qEgo = true; ts.fbEgo = false; }
    }
    const me = (state.latestSnap && state.latestSnap.players || []).find(p => p.id === state.myId);
    const aimAngle = (av && av.active) ? av.angle : (ts && ts.enabled && Number.isFinite(ts.fbLastAngle) ? ts.fbLastAngle : (me ? Math.atan2(mouse.y - me.y, mouse.x - me.x) : 0));
    const touchFrac = (av && av.active) ? Math.min(1, (performance.now() - (ts.aimDownAt || performance.now())) / 480) : 0;
    App.footballChargeFrac = Math.max(touchFrac, chargeStartMs > 0 ? Math.min(1, (performance.now() - chargeStartMs) / 480) : 0);
    App.send({ type: 'input', mx, my, aimAngle, kick: qKick, power: qPower, knife: qKnife, gun: qGun, ego: qEgo });
    qKick = qKnife = qGun = qEgo = false;
  }

  function mountFbHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <div id="fbTeamPill" class="hud-pill"><b>WASD</b> Бег · <b>ЛКМ (зажми)</b> Сила удара</div>
      <button type="button" id="fbBtnKnife" class="button" style="background:#dc2626;color:#fff;padding:7px 11px;font-size:12px;">[E] Нож-Отбор</button>
      <button type="button" id="fbBtnGun" class="button" style="background:#1e293b;color:#fff;padding:7px 11px;font-size:12px;">[Q/ПКМ] Выстрел</button>
      <button type="button" id="fbBtnEgo" class="button" style="background:#f97316;color:#fff;padding:7px 11px;font-size:12px;">[Пробел] Эго-Скилл</button>
    `;
    $('fbBtnKnife').onclick = () => { qKnife = true; };
    $('fbBtnGun').onclick = () => { qGun = true; };
    $('fbBtnEgo').onclick = () => { qEgo = true; };
  }

  function updateFbHud(snap) {
    if (!snap || snap.mode !== 'football') return;
    const me = (snap.players || []).find(p => p.id === state.myId);
    if ($('hudMyStats')) $('hudMyStats').textContent = me ? `${me.team === 'BLUE' ? 'СИНИЕ -> вправо' : 'КРАСНЫЕ <- влево'} · Голы: ${me.goals} · Очки: ${me.score}` : 'Зритель';
    const badge = $('hudPhaseBadge');
    if (badge) { badge.textContent = `${snap.scoreBlue} : ${snap.scoreRed}`; badge.classList.remove('hidden'); }
    if (!me) return;
    const ego = (FB_EGOS && FB_EGOS[me.egoId]) || { name: 'Эго-Скилл', desc: '' };
    if ($('fbTeamPill')) $('fbTeamPill').innerHTML = `<b>${me.team === 'BLUE' ? 'СИНИЕ -> бей вправо' : 'КРАСНЫЕ <- бей влево'}</b> · ${escapeHtml(ego.desc || '')}`;
    if ($('fbBtnKnife')) { $('fbBtnKnife').disabled = me.knifeCd > 0; $('fbBtnKnife').textContent = me.knifeCd > 0 ? `[E] Нож (${me.knifeCd}с)` : '[E] Нож-Отбор'; }
    if ($('fbBtnGun')) { $('fbBtnGun').disabled = me.gunCd > 0; $('fbBtnGun').textContent = me.gunCd > 0 ? `[Q] Стан (${me.gunCd}с)` : '[Q/ПКМ] Выстрел'; }
    if ($('fbBtnEgo')) { $('fbBtnEgo').disabled = me.egoCd > 0; $('fbBtnEgo').textContent = me.egoCd > 0 ? `[Пробел] (${me.egoCd}с)` : `[Пробел] ${ego.name}`; }
  }

  function renderFbGameOverHtml(res) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.goals}</b> г. / <b>${s.score}</b> оч.</td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'MVP Матча!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `АНИМЕ-ФУТБОЛ · MVP: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Проиграл футбольное дерби и оплачивает заказ:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Голы / Очки', 'Итог'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('football', {
    onReset() { qKick = qKnife = qGun = qEgo = false; chargeStartMs = 0; App.footballChargeFrac = 0; },
    sendInput: sendFootballInput,
    drawScene(dt, nowSec, snap) { if (App.drawFootballScene) App.drawFootballScene(snap, nowSec, dt); },
    onKeyDown(e) {
      if (e.code === 'KeyE' || e.code === 'Digit1') { qKnife = true; return true; }
      if (e.code === 'KeyQ' || e.code === 'Digit2') { qGun = true; return true; }
      if (e.code === 'Space') { e.preventDefault(); qEgo = true; return true; }
      return false;
    },
    onMouseBtn(btn, down) {
      if (state.isSpectator || state.roomStatus !== 'PLAYING') {
        if (!down) { chargeStartMs = 0; App.footballChargeFrac = 0; }
        return;
      }
      if (btn === 0) {
        if (down) chargeStartMs = performance.now();
        else if (chargeStartMs > 0) {
          const frac = Math.min(1, (performance.now() - chargeStartMs) / 480);
          qPower = 0.8 + frac * 0.55;
          qKick = true; chargeStartMs = 0; App.footballChargeFrac = 0;
        }
      }
      if (btn === 2 && down) qGun = true;
    },
    getRoundBadge(snap) { return snap ? `${snap.scoreBlue}:${snap.scoreRed} · ${Math.ceil(snap.timeLeft || 0)}с` : 'Футбол'; },
    mountHud: mountFbHud,
    updateHud: updateFbHud,
    renderGameOverHtml: renderFbGameOverHtml
  });

  App.renderFootballGameOverHtml = renderFbGameOverHtml;
})();
