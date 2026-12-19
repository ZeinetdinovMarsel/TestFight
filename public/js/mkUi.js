(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, keys, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let mLight = false, mHeavy = false, mSp1 = false, mSp2 = false, mJump = false, mGrab = false;
  let lastMkSentAt = 0, lastMkSig = '';

  function sendMkInput() {
    if (state.gameMode !== 'mk_fight' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    const ts = App.touchState, mv = ts && ts.moveVec;
    let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (!mx && mv && mv.active) mx = mv.x > 0.25 ? 1 : (mv.x < -0.25 ? -1 : 0);
    const jump = keys.has('KeyW') || keys.has('ArrowUp') || mJump || Boolean(ts && ts.dashHeld) || Boolean(mv && mv.active && mv.y < -0.5);
    const crouch = keys.has('KeyS') || keys.has('ArrowDown') || Boolean(mv && mv.active && mv.y > 0.45);
    const block = keys.has('Space') || keys.has('ShiftLeft') || Boolean(ts && ts.reflectHeld);
    if (state.pendingSpecial) { mLight = true; state.pendingSpecial = false; }
    state.pendingDash = false; state.pendingReflect = false;
    if (ts) {
      if (ts.mkHeavy) { mHeavy = true; ts.mkHeavy = false; }
      if (ts.mkGrab) { mGrab = true; ts.mkGrab = false; }
      if (ts.mkSp1) { mSp1 = true; ts.mkSp1 = false; }
      if (ts.mkSp2) { mSp2 = true; ts.mkSp2 = false; }
    }
    const hasEdge = mLight || mHeavy || mSp1 || mSp2 || mJump || mGrab;
    const sig = `${mx}:${jump ? 1 : 0}:${crouch ? 1 : 0}:${block ? 1 : 0}`;
    const now = performance.now();
    if (!hasEdge && sig === lastMkSig && now - lastMkSentAt < 65) return;
    lastMkSentAt = now; lastMkSig = sig;
    App.send({ type: 'input', mx, jump, crouch, block, light: mLight, heavy: mHeavy, sp1: mSp1, sp2: mSp2, grab: mGrab });
    mLight = false; mHeavy = false; mSp1 = false; mSp2 = false; mJump = false; mGrab = false;
  }

  function mountMkHud(bar) {
    if (!bar) return;
    if (state.isSpectator) {
      bar.innerHTML = `<div class="hud-pill">Зритель · Выберите арену ниже</div>`;
      return;
    }
    bar.innerHTML = `
      <div class="hud-pill"><b>A/D/W/S</b> Движ · <b>Пробел</b> Блок</div>
      <button type="button" id="mkBtnL" class="button secondary" style="padding:7px 10px;font-size:12px;">[J/ЛКМ] Комбо</button>
      <button type="button" id="mkBtnH" class="button secondary" style="padding:7px 10px;font-size:12px;">[K/ПКМ] Апперкот</button>
      <button type="button" id="mkBtnG" class="button" style="background:#f59e0b;color:#fff;padding:7px 10px;font-size:12px;">[G/F] Захват</button>
      <button type="button" id="mkBtn1" class="button" style="background:#0284c7;color:#fff;padding:7px 10px;font-size:12px;">[E] Спец 1</button>
      <button type="button" id="mkBtn2" class="button" style="background:#ea580c;color:#fff;padding:7px 10px;font-size:12px;">[Q] Спец 2</button>
    `;
    $('mkBtnL').onclick = e => { mLight = true; e.currentTarget.blur(); };
    $('mkBtnH').onclick = e => { mHeavy = true; e.currentTarget.blur(); };
    $('mkBtnG').onclick = e => { mGrab = true; e.currentTarget.blur(); };
    $('mkBtn1').onclick = e => { mSp1 = true; e.currentTarget.blur(); };
    $('mkBtn2').onclick = e => { mSp2 = true; e.currentTarget.blur(); };
  }

  function updateMkHud(snap) {
    if (!snap || snap.mode !== 'mk_fight') return;
    const me = (snap.fighters || []).find(f => f.id === state.myId);
    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me ? `${me.name}: ${me.hp}/${me.maxHp} HP` : `Зритель · ${snap.tag || 'Турнир'}`;
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      badge.textContent = `${snap.tag || 'Турнир'} · Раунд ${snap.round}`;
      badge.classList.remove('hidden');
    }
    if (me && $('mkBtn1') && $('mkBtn2')) {
      $('mkBtn1').textContent = me.sp1Cd > 0 ? `[E] (${me.sp1Cd.toFixed(1)}с)` : me.sp1Name;
      $('mkBtn1').disabled = me.sp1Cd > 0;
      $('mkBtn2').textContent = me.sp2Cd > 0 ? `[Q] (${me.sp2Cd.toFixed(1)}с)` : me.sp2Name;
      $('mkBtn2').disabled = me.sp2Cd > 0;
      if ($('mkBtnG')) {
        $('mkBtnG').textContent = me.grabCd > 0 ? `[G] (${me.grabCd.toFixed(1)}с)` : '[G/F] Захват';
        $('mkBtnG').disabled = me.grabCd > 0;
      }
    }
    const bar = $('modeHudBar');
    if (bar && typeof document !== 'undefined') {
      let wrap = $('mkArenaTabs');
      if (!snap.arenas || snap.arenas.length <= 1) { if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); }
      else {
        if (!wrap) {
          wrap = document.createElement('div');
          wrap.id = 'mkArenaTabs';
          wrap.style.cssText = 'display:flex;gap:4px;align-items:center;';
          bar.appendChild(wrap);
        }
        const sig = snap.arenas.map(a => `${a.idx}:${a.phase}:${a.idx === snap.arenaIdx}`).join('|');
        if (wrap.dataset.sig !== sig) {
          wrap.dataset.sig = sig;
          wrap.innerHTML = snap.arenas.map(a => `<button type="button" class="button ${a.idx === snap.arenaIdx ? '' : 'secondary'}" data-arena="${a.idx}" style="padding:5px 8px;font-size:11px;">#${a.idx + 1} ${escapeHtml(a.aName.slice(0, 5))}v${escapeHtml(a.bName.slice(0, 5))}</button>`).join('');
          wrap.querySelectorAll('button[data-arena]').forEach(btn => {
            btn.onclick = () => { App.send({ type: 'mode_action', action: 'watch_arena', idx: Number(btn.dataset.arena) || 0 }); btn.blur(); };
          });
        }
      }
    }
  }

  function renderMkIntermissionHtml(d) {
    const b = d.mkBracket || {};
    const nxt = d.nextMatch || b.currentTag || '';
    const wList = (d.waveResults && d.waveResults.length)
      ? d.waveResults.map(r => `<div>[${escapeHtml(r.tag)}] <b>${escapeHtml(r.winnerName)}</b> победил ${escapeHtml(r.loserName)}</div>`).join('')
      : (b.history || []).map(h => `<div>[${escapeHtml(h.tag)}] <b>${escapeHtml(h.winnerName)}</b> победил ${escapeHtml(h.loserName)}</div>`).join('');
    return `
      <div style="text-align:center;">
        <div class="winner-stamp" style="background:#f59e0b;color:#fff;padding:8px 18px;border-radius:8px;display:inline-block;margin-bottom:10px;">
          ПОБЕДИТЕЛИ ВОЛНЫ: ${escapeHtml((d.mkWinner && d.mkWinner.name) || '—')}
        </div>
        <p style="font-weight:bold;color:#1e293b;">Верхняя сетка: ${(b.upper || []).map(x => escapeHtml(x.name)).join(', ') || '—'}<br>Нижняя сетка (последний шанс): ${(b.lower || []).map(x => escapeHtml(x.name)).join(', ') || '—'}</p>
        <div style="font-size:13px;color:#475569;margin-top:8px;">${wList}</div>
        <p style="margin-top:10px;font-weight:bold;color:#dc2626;">Следующие бои: ${escapeHtml(nxt)} (${d.left}с)</p>
      </div>`;
  }

  function renderMkGameOverHtml(res) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.wins}В / ${s.losses}П</b></td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Чемпион Сетки!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `ТУРНИР МК · ЧЕМПИОН: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Вылетел в нижней сетке раньше всех и оплачивает заказ:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Боец', 'Счёт', 'Итог'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('mk_fight', {
    onReset() { mLight = mHeavy = mSp1 = mSp2 = mJump = mGrab = false; lastMkSentAt = 0; lastMkSig = ''; },
    onMessage(msg) {
      if (msg.type === 'match_countdown' && msg.spectatorIds) state.isSpectator = msg.spectatorIds.includes(state.myId);
    },
    sendInput: sendMkInput,
    drawScene(dt, nowSec, snap) { if (App.drawMkFightScene) App.drawMkFightScene(snap, nowSec, dt); },
    onKeyDown(e) {
      if (e.code === 'KeyJ') { mLight = true; return true; }
      if (e.code === 'KeyK') { mHeavy = true; return true; }
      if (e.code === 'KeyG' || e.code === 'KeyF') { mGrab = true; return true; }
      if (e.code === 'KeyE' || e.code === 'KeyU') { mSp1 = true; return true; }
      if (e.code === 'KeyQ' || e.code === 'KeyI') { mSp2 = true; return true; }
      if (e.code === 'KeyW' || e.code === 'ArrowUp') mJump = true;
      return false;
    },
    onMouseBtn(btn, down) {
      if (!down || state.isSpectator) return;
      if (btn === 0) mLight = true;
      if (btn === 2) mHeavy = true;
    },
    getRoundBadge(snap) { return snap ? `Бой #${snap.round}` : 'МК Турнир'; },
    mountHud: mountMkHud,
    updateHud: updateMkHud,
    renderIntermissionHtml: renderMkIntermissionHtml,
    renderGameOverHtml: renderMkGameOverHtml
  });

  App.renderMkGameOverHtml = renderMkGameOverHtml;
})();
