(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, ctx, state, keys, mouse, touchState, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { FPS_WEAPONS, FPS_GRENADES } = Shared;

  let dragPrev = null;
  let unlockedDragged = false;

  function adjustSens(delta) {
    if (!App.fpsNet) return;
    const nv = App.fpsNet.setSens(App.fpsNet.getSens() + delta);
    if ($('fpsSensHudVal')) $('fpsSensHudVal').textContent = `🎯 ${nv.toFixed(1)}x`;
    if ($('fpsSensLobby')) $('fpsSensLobby').value = String(nv);
    if ($('fpsSensLobbyVal')) $('fpsSensLobbyVal').textContent = `${nv.toFixed(1)}x`;
  }

  function mountFpsHud(isDm, bar) {
    if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = '🔥 ОГОНЬ';
    if ($('btnTouchDash')) $('btnTouchDash').textContent = isDm ? '💣 ГРАН' : '💣 C4';
    if ($('btnTouchReflect')) $('btnTouchReflect').textContent = '🦘 ПРЫГ';
    if (!bar) return;
    bar.innerHTML = `
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="button secondary fps-w-btn" data-w="0" style="padding:4px 7px;font-size:12px;">[1] АК</button>
        <button type="button" class="button secondary fps-w-btn" data-w="1" style="padding:4px 7px;font-size:12px;">[2] AWP</button>
        <button type="button" class="button secondary fps-w-btn" data-w="2" style="padding:4px 7px;font-size:12px;">[3] Степл</button>
        <button type="button" class="button secondary fps-n-btn" data-n="1" style="padding:4px 7px;font-size:12px;">[4]💣</button>
        <button type="button" class="button secondary fps-n-btn" data-n="2" style="padding:4px 7px;font-size:12px;">[5]💨</button>
        <button type="button" class="button secondary fps-n-btn" data-n="3" style="padding:4px 7px;font-size:12px;">[6]⚡</button>
        <button type="button" class="button secondary" id="fpsReloadBtn" style="padding:4px 7px;font-size:12px;">[R]</button>
        ${isDm ? '' : '<button type="button" class="button secondary" id="fpsC4Btn" style="padding:4px 7px;font-size:12px;">[E] C4</button>'}
      </div>
      <div class="hud-pill" id="fpsAmmoPill">🔫 30/30</div>
      <div class="hud-pill" id="fpsTeamPill">${isDm ? '💀 0 фрагов' : 'CT 0 : 0 T'}</div>
      <div style="display:flex;gap:2px;align-items:center;">
        <button type="button" class="button secondary" id="fpsSensDec" style="padding:2px 6px;font-size:12px;" title="Снизить сенсу [">[</button>
        <div class="hud-pill" id="fpsSensHudVal" title="Чувствительность мыши ([ / ])">🎯 ${(App.fpsNet ? App.fpsNet.getSens() : 1).toFixed(1)}x</div>
        <button type="button" class="button secondary" id="fpsSensInc" style="padding:2px 6px;font-size:12px;" title="Повысить сенсу ]">]</button>
      </div>
      <div class="hud-pill" id="fpsPingPill">📡 40мс</div>
    `;
    bar.querySelectorAll('.fps-w-btn').forEach(btn => {
      btn.onclick = () => { if (App.fpsNet) App.fpsNet.setWeapon(Number(btn.dataset.w)); btn.blur(); };
    });
    bar.querySelectorAll('.fps-n-btn').forEach(btn => {
      btn.onclick = () => { if (App.fpsNet) App.fpsNet.latched.nade = Number(btn.dataset.n); btn.blur(); };
    });
    if ($('fpsReloadBtn')) $('fpsReloadBtn').onclick = e => { if (App.fpsNet) App.fpsNet.latched.reload = true; e.currentTarget.blur(); };
    if ($('fpsSensDec')) $('fpsSensDec').onclick = e => { adjustSens(-0.1); e.currentTarget.blur(); };
    if ($('fpsSensInc')) $('fpsSensInc').onclick = e => { adjustSens(0.1); e.currentTarget.blur(); };
    const c4Btn = $('fpsC4Btn');
    if (c4Btn) {
      c4Btn.onmousedown = () => { state.modeState.fpsInteract = true; };
      c4Btn.onmouseup = () => { state.modeState.fpsInteract = false; c4Btn.blur(); };
      c4Btn.onmouseleave = () => { state.modeState.fpsInteract = false; };
      c4Btn.ontouchstart = e => { e.preventDefault(); state.modeState.fpsInteract = true; };
      c4Btn.ontouchend = () => { state.modeState.fpsInteract = false; };
    }
  }

  function updateFpsHud(isDm, snap, bar) {
    const net = App.fpsNet;
    if (!net || !snap || !snap.r) return;
    const me = net.lastAuthByIdx.get(net.myIdx);
    const meta = net.rosterByIdx.get(net.myIdx);
    const teamTag = isDm ? '💀' : (meta ? (meta.team === 'CT' ? '🟦CT' : '🟥T') : '👁');
    const isNade = net.wIdx >= 3;
    const w = isNade ? (FPS_GRENADES[net.wIdx - 3] || FPS_GRENADES[0]) : (FPS_WEAPONS[net.wIdx] || FPS_WEAPONS[0]);

    if ($('hudMyStats')) {
      if (me && me.alive) {
        const arm = me.armor > 0 ? ` 🛡️${me.armor}` : '';
        $('hudMyStats').textContent = `${teamTag} · ❤️${me.hp}${arm} · 🎯${net.meHud.kills}/${net.meHud.deaths}`;
      } else {
        $('hudMyStats').textContent = `${teamTag} 💀 ${isDm && net.meHud.respawnLeft > 0 ? `${net.meHud.respawnLeft.toFixed(1)}с` : 'Наблюдение'} · 🎯${net.meHud.kills}/${net.meHud.deaths}`;
      }
    }
    const timerEl = $('hudTimer');
    if (timerEl) {
      const sec = !isDm && net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
      timerEl.textContent = !isDm && net.c4.state === 'planted' ? `💣 ${Math.ceil(sec)}с` : `⏱ ${Math.ceil(sec)}с`;
      timerEl.classList.toggle('hot', (!isDm && net.c4.state === 'planted') || sec <= 5);
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      if (isDm) badge.textContent = `💀 Дезматч · ${net.map ? net.map.name : ''}`;
      else {
        const mapPh = { PREP: '⏳ Подготовка', LIVE: '⚔️ Бой!', ROUND_END: net.roundInfo.winner ? `🏆 Раунд: ${net.roundInfo.winner}` : 'Раунд завершён' };
        badge.textContent = mapPh[net.roundInfo.phase] || '🎯 КС';
      }
      badge.classList.remove('hidden');
    }
    if ($('fpsAmmoPill')) {
      if (isNade) $('fpsAmmoPill').textContent = `${w.icon} ${net.nades[net.wIdx - 3] || 0}`;
      else $('fpsAmmoPill').textContent = net.meHud.reloadLeft > 0 ? `🔄 ${net.meHud.reloadLeft.toFixed(1)}с` : `🔫 ${net.meHud.mag}/${w.mag}`;
    }
    if ($('fpsTeamPill')) {
      if (isDm) $('fpsTeamPill').textContent = `💀 ${me ? me.score : 0} очк · ${net.meHud.kills} фр`;
      else $('fpsTeamPill').textContent = `CT ${net.roundInfo.ctWins} : ${net.roundInfo.tWins} T${meta && meta.armorBonus > 0 ? ' ⚖️+25🛡️' : ''}`;
    }
    if ($('fpsPingPill')) $('fpsPingPill').textContent = `📡 ${Math.round(net.rttMs || 0)}мс`;
    if (bar) {
      bar.querySelectorAll('.fps-w-btn').forEach(b => b.classList.toggle('ready-active', Number(b.dataset.w) === net.wIdx));
      bar.querySelectorAll('.fps-n-btn').forEach(b => {
        const ni = Number(b.dataset.n) - 1;
        b.disabled = (net.nades[ni] || 0) <= 0;
        b.classList.toggle('ready-active', net.wIdx === ni + 3);
      });
    }
  }

  function cycleSpectator(isDm) {
    const net = App.fpsNet;
    if (!net) return;
    const team = (net.rosterByIdx.get(net.myIdx) || {}).team;
    const allies = isDm ? [] : Array.from(net.lastAuthByIdx.values()).filter(p => p.alive && (net.rosterByIdx.get(p.idx) || {}).team === team);
    const list = allies.length ? allies : Array.from(net.lastAuthByIdx.values()).filter(p => p.alive);
    if (!list.length) return;
    const i = list.findIndex(p => p.idx === net.specIdx);
    net.specIdx = list[(i + 1) % list.length].idx;
  }

  function createFpsDriver(isDm) {
    return {
      onMessage(msg) { if (App.fpsNet && (msg.fpsMap || msg.fpsRoster)) App.fpsNet.onInitMessage(msg); },
      onReset() {
        if (App.fpsNet) App.fpsNet.resetNet();
        dragPrev = null; unlockedDragged = false; state.modeState.fpsInteract = false;
        if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = '⚡ E';
        if ($('btnTouchDash')) $('btnTouchDash').textContent = '💨 РЫВОК';
        if ($('btnTouchReflect')) $('btnTouchReflect').textContent = '🛡️ Q';
        if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      },
      onTickSnap(snap) { if (App.fpsNet) App.fpsNet.onSnapshot(snap, performance.now()); },
      onLookDelta(dx, dy) {
        const net = App.fpsNet;
        if (!net) return;
        const sens = (net.scoped && net.wIdx === 1 ? 0.0014 : 0.0024) * net.getSens();
        net.yaw += (Number(dx) || 0) * sens;
        net.pitch = Math.max(-0.62, Math.min(0.62, net.pitch - (Number(dy) || 0) * sens));
      },
      onMouseBtn(btn, isDown) {
        if (btn === 2 && App.fpsNet) App.fpsNet.scoped = Boolean(isDown && App.fpsNet.wIdx === 1 && App.fpsNet.meHud.reloadLeft <= 0 && App.fpsNet.meHud.drawCd <= 0);
        if (btn === 0 && !isDown) {
          if (!unlockedDragged && App.fpsNet && document.pointerLockElement !== $('canvas') && state.roomStatus === 'PLAYING' && !state.isSpectator) {
            App.fpsNet.latched.fire = true;
          }
          dragPrev = null; unlockedDragged = false; state.modeState.fpsInteract = false;
        }
      },
      onSpectatorClick() { cycleSpectator(isDm); },
      onCanvasClick(x, y, e) {
        const net = App.fpsNet;
        const auth = net && net.lastAuthByIdx.get(net.myIdx);
        if (auth && !auth.alive) { cycleSpectator(isDm); return; }
        const c = $('canvas');
        if (c && c.requestPointerLock && document.pointerLockElement !== c && !(e && e.touches)) { try { c.requestPointerLock(); } catch {} }
        unlockedDragged = false;
        dragPrev = (e && e.touches && e.touches[0]) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : { x, y };
      },
      onCanvasMove(x, y) {
        if (document.pointerLockElement === $('canvas')) return;
        if (mouse.down && dragPrev && App.fpsNet) {
          const dx = x - dragPrev.x, dy = y - dragPrev.y;
          if (Math.hypot(dx, dy) > 3) unlockedDragged = true;
          this.onLookDelta(dx * 1.15, dy * 1.15);
        }
        dragPrev = { x, y };
      },
      onKeyDown(e) {
        const net = App.fpsNet;
        if (!net) return false;
        const wMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 };
        if (wMap[e.code] !== undefined) { net.setWeapon(wMap[e.code]); return true; }
        if (e.code === 'KeyG') { net.latched.nade = net.nades[0] > 0 ? 1 : (net.nades[1] > 0 ? 2 : (net.nades[2] > 0 ? 3 : 0)); return true; }
        if (e.code === 'KeyR') { net.latched.reload = true; return true; }
        if (e.code === 'BracketLeft' || e.code === 'Minus') { adjustSens(-0.1); return true; }
        if (e.code === 'BracketRight' || e.code === 'Equal') { adjustSens(0.1); return true; }
        return false;
      },
      formatHudTimer() {
        const net = App.fpsNet;
        if (!net) return '⏱ 0с';
        const sec = !isDm && net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
        return !isDm && net.c4.state === 'planted' ? `💣 ${Math.ceil(sec)}с` : `⏱ ${Math.ceil(sec)}с`;
      },
      sendInput(now, _mx, _my, io) {
        const net = App.fpsNet;
        if (!net) return;
        const dt = io.dt || 0.016, sens = net.getSens();
        if (keys.has('ArrowLeft')) net.yaw -= 2.3 * sens * dt;
        if (keys.has('ArrowRight')) net.yaw += 2.3 * sens * dt;
        if (keys.has('ArrowUp')) net.pitch = Math.min(0.62, net.pitch + 1.5 * sens * dt);
        if (keys.has('ArrowDown')) net.pitch = Math.max(-0.62, net.pitch - 1.5 * sens * dt);
        if (io.touchState && io.touchState.aimVec.active) {
          net.yaw += io.touchState.aimVec.x * 2.8 * sens * dt;
          net.pitch = Math.max(-0.62, Math.min(0.62, net.pitch - io.touchState.aimVec.y * 1.6 * sens * dt));
        }
        const mv = io.touchState && io.touchState.moveVec;
        const locked = typeof document !== 'undefined' && document.pointerLockElement === $('canvas');
        if (state.pendingSpecial) net.latched.fire = true;
        if (state.pendingDash) { if (isDm && net.nades[0] > 0) net.latched.nade = 1; else net.latched.interact = true; }
        state.pendingSpecial = false; state.pendingDash = false;
        const cmd = {
          fwd: (keys.has('KeyW') || (mv && mv.active && mv.y < -0.25)) ? 1 : 0,
          back: (keys.has('KeyS') || (mv && mv.active && mv.y > 0.25)) ? 1 : 0,
          left: (keys.has('KeyA') || (mv && mv.active && mv.x < -0.25)) ? 1 : 0,
          right: (keys.has('KeyD') || (mv && mv.active && mv.x > 0.25)) ? 1 : 0,
          jump: keys.has('Space') || Boolean(touchState.reflectHeld),
          crouch: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC'),
          scoped: net.scoped && net.wIdx === 1 && net.meHud.reloadLeft <= 0 && net.meHud.drawCd <= 0,
          wIdx: net.wIdx,
          fire: (locked && mouse.down) || Boolean(touchState.specialHeld),
          reload: false,
          interact: !isDm && (keys.has('KeyE') || keys.has('KeyF') || Boolean(state.modeState.fpsInteract) || Boolean(touchState.dashHeld))
        };
        net.stepLocal(dt, cmd, now);
      },
      drawScene(dt) {
        if (App.fpsNet) App.fpsNet.stepVisuals(dt || 0.016, performance.now());
        if (App.renderFpsScene) App.renderFpsScene(ctx, performance.now());
      },
      getRoundBadge() {
        const r = App.fpsNet && App.fpsNet.roundInfo, m = App.fpsNet && App.fpsNet.map;
        if (!r) return '';
        return isDm ? `💀 ${m ? m.name : 'Дезматч'}` : `🎯 ${m ? m.name : 'КС'} R${r.num} (${r.ctWins}:${r.tWins})`;
      },
      mountHud: bar => mountFpsHud(isDm, bar),
      updateHud: (snap, bar) => updateFpsHud(isDm, snap, bar),
      renderGameOverHtml(res) {
        const champ = res.champion || {}, loser = res.loser || {};
        const rows = (res.standings || []).map(s => `
          <tr class="${s.isLoser ? 'row-loser' : ''}">
            <td>${isDm ? `#${s.rank}` : (s.team === 'CT' ? '🟦CT' : '🟥T')}</td>
            <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}${!isDm && s.armorBonus ? ' <small title="Бонус меньшинства">⚖️+25</small>' : ''}</td>
            <td><b>${s.kills}</b>/${s.deaths} (${s.dmgDealt} 💥)</td>
            <td><b>${s.score}</b></td>
            <td>${s.isLoser ? '🍕 ЗАКАЗЫВАЕТ' : (isDm ? (s.rank === 1 ? '🏆 Лидер' : 'Спасён') : (s.team === res.winnerTeam ? '🏆 Победа' : 'Спасён'))}</td>
          </tr>`).join('');
        const title = isDm
          ? `💀 ДЕЗМАТЧ (${escapeHtml(res.mapName || '')}) · КОРОЛЬ: 👑 ${escapeHtml(champ.name || '—')}`
          : `${res.winnerTeam === 'CT' ? '🟦 СИНИЕ (CT)' : '🟥 КРАСНЫЕ (T)'} ПОБЕДИЛИ (${res.ctWins}:${res.tWins}) · MVP: 👑 ${escapeHtml(champ.name || '—')}`;
        return renderVerdictShell({
          stamp: title,
          subtitle: isDm ? 'Набрал меньше всех очков и оплачивает еду:' : 'Проигравшая команда выбрала плательщика заказа:',
          loserIcon: '🍕', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
          tableHtml: buildStandingsTable([isDm ? '#' : 'Ком.', 'Игрок', 'K/D (Урон)', 'Очки', 'Вердикт'], rows),
          orderSuggestion: res.orderSuggestion
        });
      }
    };
  }

  registerMode('fps', createFpsDriver(false));
  registerMode('fps_dm', createFpsDriver(true));
})();
