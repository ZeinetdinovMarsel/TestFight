(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, ctx, state, keys, mouse, touchState, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_GRENADES } = Shared;

  let dragPrev = null, unlockedDragged = false, canvasMouseDown = false, hadLockOnDown = false;
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('blur', () => { canvasMouseDown = false; hadLockOnDown = false; if (App.fpsNet) App.fpsNet.scoped = false; });

  function adjustSens(delta) {
    if (!App.fpsNet) return;
    const nv = App.fpsNet.setSens(App.fpsNet.getSens() + delta);
    if ($('fpsSensHudVal')) $('fpsSensHudVal').textContent = ` ${nv.toFixed(1)}x`;
    if ($('fpsSensLobby')) $('fpsSensLobby').value = String(nv);
    if ($('fpsSensLobbyVal')) $('fpsSensLobbyVal').textContent = `${nv.toFixed(1)}x`;
  }

  function mountFpsHud(modeId, bar) {
    const isFfa = modeId !== 'fps', isGg = modeId === 'fps_gg', canShop = modeId === 'fps' || modeId === 'fps_dm';
    if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = 'ОГОНЬ';
    if ($('btnTouchDash')) $('btnTouchDash').textContent = modeId === 'fps' ? 'C4' : (modeId === 'fps_dm' ? 'ГРАН' : (isGg ? 'НОЖ' : 'ВЗЯТЬ'));
    if ($('btnTouchReflect')) $('btnTouchReflect').textContent = 'ПРЫГ';
    if (!bar) return;
    bar.innerHTML = `
      <div style="display:flex;gap:3px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="button secondary fps-slot-btn" data-slot="primary" style="padding:4px 7px;font-size:12px;">[1] Осн</button>
        <button type="button" class="button secondary fps-slot-btn" data-slot="secondary" style="padding:4px 7px;font-size:12px;">[2] Пист</button>
        <button type="button" class="button secondary fps-slot-btn" data-slot="melee" style="padding:4px 7px;font-size:12px;">[3] Нож</button>
        <button type="button" class="button secondary fps-n-btn" data-n="1" style="padding:4px 6px;font-size:12px;">[4] HE</button>
        <button type="button" class="button secondary fps-n-btn" data-n="2" style="padding:4px 6px;font-size:12px;">[5] Дым</button>
        <button type="button" class="button secondary fps-n-btn" data-n="3" style="padding:4px 6px;font-size:12px;">[6] Флеш</button>
        <button type="button" class="button secondary" id="fpsReloadBtn" style="padding:4px 6px;font-size:12px;">[R]</button>
        ${isGg ? '' : '<button type="button" class="button secondary" id="fpsDropBtn" style="padding:4px 6px;font-size:12px;">[Q] Брос</button>'}
        ${canShop ? '<button type="button" class="button" id="fpsBuyBtn" style="padding:4px 8px;font-size:12px;background:#15803d;color:#fff;">[B] Магазин</button>' : ''}
        ${isGg ? '' : `<button type="button" class="button secondary" id="fpsC4Btn" style="padding:4px 6px;font-size:12px;">[E] ${modeId === 'fps' ? 'C4' : 'Взять'}</button>`}
      </div>
      <div class="hud-pill" id="fpsAmmoPill"> 12/12</div>
      <div class="hud-pill" id="fpsTeamPill">${isFfa ? ' 0' : 'CT 0 : 0 T · $800'}</div>
      <div style="display:flex;gap:2px;align-items:center;">
        <button type="button" class="button secondary" id="fpsSensDec" style="padding:2px 6px;font-size:12px;">[</button>
        <div class="hud-pill" id="fpsSensHudVal"> ${(App.fpsNet ? App.fpsNet.getSens() : 1).toFixed(1)}x</div>
        <button type="button" class="button secondary" id="fpsSensInc" style="padding:2px 6px;font-size:12px;">]</button>
      </div>
      <div class="hud-pill" id="fpsPingPill"> 40мс</div>
    `;
    bar.querySelectorAll('.fps-slot-btn').forEach(b => { b.onclick = () => { if (App.fpsNet) App.fpsNet.selectSlot(b.dataset.slot); b.blur(); }; });
    bar.querySelectorAll('.fps-n-btn').forEach(b => { b.onclick = () => { if (App.fpsNet) App.fpsNet.latched.nade = Number(b.dataset.n); b.blur(); }; });
    if ($('fpsReloadBtn')) $('fpsReloadBtn').onclick = e => { if (App.fpsNet) App.fpsNet.latched.reload = true; e.currentTarget.blur(); };
    if ($('fpsDropBtn')) $('fpsDropBtn').onclick = e => { if (App.fpsNet) App.fpsNet.latched.drop = true; e.currentTarget.blur(); };
    if ($('fpsBuyBtn')) $('fpsBuyBtn').onclick = e => { if (App.toggleFpsBuyMenu) App.toggleFpsBuyMenu(); e.currentTarget.blur(); };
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

  function updateFpsHud(modeId, snap, bar) {
    const net = App.fpsNet;
    if (!net || !snap || !snap.r) return;
    const isInfect = modeId === 'fps_infect', isFfa = modeId !== 'fps' && !isInfect, isGg = modeId === 'fps_gg', isLoot = modeId === 'fps_loot';
    const me = net.lastAuthByIdx.get(net.myIdx), meta = net.rosterByIdx.get(net.myIdx);
    const teamTag = isInfect ? (meta && meta.team === 'T' ? 'МУТАНТ' : 'ВЫЖИВШИЙ') : (isFfa ? '' : (meta && meta.team === 'CT' ? 'CT' : 'T'));
    const w = net.wIdx >= 8 ? (FPS_GRENADES[net.wIdx - 8] || FPS_GRENADES[0]) : (FPS_WEAPONS[net.wIdx] || FPS_WEAPONS[0]);

    if ($('hudMyStats')) {
      if (me && me.alive) $('hudMyStats').textContent = `${teamTag ? teamTag + ' · ' : ''}HP${me.hp}${me.armor > 0 ? ` [${me.armor}]` : ''} · ${net.meHud.kills}/${net.meHud.deaths}`;
      else $('hudMyStats').textContent = `${teamTag ? teamTag + ' · ' : ''}${net.meHud.respawnLeft > 0 ? `${net.meHud.respawnLeft.toFixed(1)}с` : 'Обзор'} · ${net.meHud.kills}/${net.meHud.deaths}`;
    }
    const timerEl = $('hudTimer');
    if (timerEl) {
      const sec = modeId === 'fps' && net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
      timerEl.textContent = modeId === 'fps' && net.c4.state === 'planted' ? `C4 ${Math.ceil(sec)}с` : `${Math.ceil(sec)}с`;
      timerEl.classList.toggle('hot', (modeId === 'fps' && net.c4.state === 'planted') || sec <= 5);
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      if (isGg) badge.textContent = `Ур. ${net.ggLevel + 1}/8 · ${w.short}`;
      else if (isLoot) badge.textContent = `Лут-Арена · ${net.map ? net.map.name : ''}`;
      else if (isInfect) badge.textContent = `${meta && meta.team === 'T' ? 'Заражай!' : 'Выживай!'} · ${net.map ? net.map.name : ''}`;
      else if (isFfa) badge.textContent = `Дезматч · ${net.map ? net.map.name : ''}`;
      else badge.textContent = { PREP: 'Закуп!', LIVE: 'Бой!', ROUND_END: net.roundInfo.winner ? `Раунд: ${net.roundInfo.winner}` : 'Финиш' }[net.roundInfo.phase] || 'КС';
      badge.classList.remove('hidden');
    }
    if ($('fpsAmmoPill')) {
      if (w.melee) $('fpsAmmoPill').textContent = 'Нож';
      else if (net.wIdx >= 8) $('fpsAmmoPill').textContent = `${w.short}: ${net.nades[net.wIdx - 8] || 0}`;
      else $('fpsAmmoPill').textContent = net.meHud.reloadLeft > 0 ? `Перезарядка ${net.meHud.reloadLeft.toFixed(1)}с` : `${w.short} ${net.meHud.mag}/${w.mag}`;
    }
    if ($('fpsTeamPill')) {
      if (isGg) $('fpsTeamPill').textContent = `Ур. ${net.ggLevel + 1}/8 · ${net.meHud.kills} фр`;
      else if (isFfa || isInfect) $('fpsTeamPill').textContent = `${me ? me.score : 0} очк · ${net.meHud.kills} фр`;
      else $('fpsTeamPill').textContent = `CT ${net.roundInfo.ctWins}:${net.roundInfo.tWins} T · $${net.money}`;
    }
    if ($('fpsPingPill')) $('fpsPingPill').textContent = `${Math.round(net.rttMs || 0)} мс`;
    if ($('fpsBuyBtn')) $('fpsBuyBtn').disabled = !net.canBuy;
    if (bar) {
      bar.querySelectorAll('.fps-slot-btn').forEach(b => {
        const s = b.dataset.slot;
        const idx = s === 'primary' ? net.slots.primary : (s === 'secondary' ? net.slots.secondary : 0);
        b.disabled = idx === null;
        b.classList.toggle('ready-active', idx !== null && net.wIdx === idx);
      });
      bar.querySelectorAll('.fps-n-btn').forEach(b => {
        const ni = Number(b.dataset.n) - 1;
        b.disabled = (net.nades[ni] || 0) <= 0;
        b.classList.toggle('ready-active', net.wIdx === ni + 8);
      });
    }
  }

  function cycleSpectator(isFfa) {
    const net = App.fpsNet;
    if (!net) return;
    const team = (net.rosterByIdx.get(net.myIdx) || {}).team;
    const allies = isFfa ? [] : Array.from(net.lastAuthByIdx.values()).filter(p => p.alive && (net.rosterByIdx.get(p.idx) || {}).team === team);
    const list = allies.length ? allies : Array.from(net.lastAuthByIdx.values()).filter(p => p.alive);
    if (!list.length) return;
    net.specIdx = list[(list.findIndex(p => p.idx === net.specIdx) + 1) % list.length].idx;
  }

  function createFpsDriver(modeId) {
    const isFfa = modeId !== 'fps' && modeId !== 'fps_infect';
    const isRankFfa = modeId !== 'fps';
    return {
      onMessage(msg) { if (App.fpsNet && (msg.fpsMap || msg.fpsRoster)) App.fpsNet.onInitMessage(msg); },
      onReset() {
        if (App.fpsNet) App.fpsNet.resetNet();
        dragPrev = null; unlockedDragged = false; canvasMouseDown = false; hadLockOnDown = false; state.modeState.fpsInteract = false;
        if ($('btnTouchSpecial')) $('btnTouchSpecial').textContent = 'E';
        if ($('btnTouchDash')) $('btnTouchDash').textContent = 'РЫВОК';
        if ($('btnTouchReflect')) $('btnTouchReflect').textContent = 'Q';
        if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      },
      onTickSnap(snap) { if (App.fpsNet) App.fpsNet.onSnapshot(snap, performance.now()); },
      onLookDelta(dx, dy) {
        const net = App.fpsNet;
        if (!net || net.buyOpen) return;
        const w = FPS_WEAPONS[net.wIdx], maxP = FPS_CONST.PITCH_LIMIT || 1.05;
        const sens = (net.scoped && w && (w.zoom || 1) > 1 ? 0.0014 : 0.0024) * net.getSens();
        net.yaw = net.wrapYaw(net.yaw + (Number(dx) || 0) * sens);
        net.pitch = Math.max(-maxP, Math.min(maxP, net.pitch - (Number(dy) || 0) * sens));
      },
      onMouseBtn(btn, isDown) {
        const net = App.fpsNet;
        if (btn === 2 && net) {
          const w = FPS_WEAPONS[net.wIdx], wasSc = net.scoped;
          net.scoped = Boolean(isDown && !net.buyOpen && w && (w.zoom || 1) > 1 && net.meHud.reloadLeft <= 0 && net.meHud.drawCd <= 0);
          if (net.scoped !== wasSc && App.fpsAudio && App.fpsAudio.playZoom) App.fpsAudio.playZoom(net.scoped, net.wIdx);
        }
        if (btn === 0 && isDown && net && !net.buyOpen && state.roomStatus === 'PLAYING' && !state.isSpectator) {
          hadLockOnDown = document.pointerLockElement === $('canvas');
          if (hadLockOnDown) net.latched.fire = true;
        }
        if (btn === 0 && !isDown && net) {
          if (canvasMouseDown && !net.buyOpen && !unlockedDragged && !hadLockOnDown && document.pointerLockElement !== $('canvas') && state.roomStatus === 'PLAYING' && !state.isSpectator) net.latched.fire = true;
          canvasMouseDown = false; hadLockOnDown = false; dragPrev = null; unlockedDragged = false; state.modeState.fpsInteract = false;
        }
      },
      onSpectatorClick() { cycleSpectator(isFfa); },
      onCanvasClick(x, y, e) {
        const net = App.fpsNet;
        if (net && net.buyOpen) return;
        const auth = net && net.lastAuthByIdx.get(net.myIdx);
        if (auth && !auth.alive) { cycleSpectator(isFfa); return; }
        canvasMouseDown = true;
        const c = $('canvas');
        if (c && c.requestPointerLock && document.pointerLockElement !== c && !(e && e.touches)) {
          try { Promise.resolve(c.requestPointerLock()).catch(() => {}); } catch {}
        }
        unlockedDragged = false;
        dragPrev = { x, y };
      },
      onCanvasMove(x, y) {
        if (state.roomStatus !== 'PLAYING' || document.pointerLockElement === $('canvas') || (App.fpsNet && App.fpsNet.buyOpen)) return;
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
        if (e.code === 'KeyB' && App.toggleFpsBuyMenu) { App.toggleFpsBuyMenu(); return true; }
        if (net.buyOpen) {
          if (e.code === 'Escape') { App.toggleFpsBuyMenu(false); return true; }
          const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9, KeyZ: 10, KeyX: 11 }[e.code];
          if (n !== undefined && App.buyFpsShopIndex) { App.buyFpsShopIndex(n); return true; }
          return false;
        }
        if (e.code === 'Digit1') { net.selectSlot('primary'); return true; }
        if (e.code === 'Digit2') { net.selectSlot('secondary'); return true; }
        if (e.code === 'Digit3') { net.selectSlot('melee'); return true; }
        if (e.code === 'Digit4') { net.setWeapon(8); return true; }
        if (e.code === 'Digit5') { net.setWeapon(9); return true; }
        if (e.code === 'Digit6') { net.setWeapon(10); return true; }
        if (e.code === 'KeyQ') { net.latched.drop = true; return true; }
        if (e.code === 'KeyG') { net.latched.nade = net.nades[0] > 0 ? 1 : (net.nades[1] > 0 ? 2 : (net.nades[2] > 0 ? 3 : 0)); return true; }
        if (e.code === 'KeyT') { net.inspectT = 1.6; App.fpsAudio && App.fpsAudio.playInspect && App.fpsAudio.playInspect(net.wIdx); return true; }
        if (e.code === 'KeyR') { net.latched.reload = true; return true; }
        if (e.code === 'BracketLeft' || e.code === 'Minus') { adjustSens(-0.1); return true; }
        if (e.code === 'BracketRight' || e.code === 'Equal') { adjustSens(0.1); return true; }
        return false;
      },
      formatHudTimer() {
        const net = App.fpsNet;
        if (!net) return '0с';
        const sec = modeId === 'fps' && net.c4.state === 'planted' ? net.c4.bombLeft : net.roundInfo.left;
        return modeId === 'fps' && net.c4.state === 'planted' ? `C4 ${Math.ceil(sec)}с` : `${Math.ceil(sec)}с`;
      },
      sendInput(now, _mx, _my, io) {
        const net = App.fpsNet;
        if (!net) return;
        const dt = io.dt || 0.016, sens = net.getSens(), maxP = FPS_CONST.PITCH_LIMIT || 1.05;
        if (!net.buyOpen) {
          if (keys.has('ArrowLeft')) net.yaw -= 2.3 * sens * dt;
          if (keys.has('ArrowRight')) net.yaw += 2.3 * sens * dt;
          if (keys.has('ArrowUp')) net.pitch = Math.min(maxP, net.pitch + 1.5 * sens * dt);
          if (keys.has('ArrowDown')) net.pitch = Math.max(-maxP, net.pitch - 1.5 * sens * dt);
          if (io.touchState && io.touchState.aimVec.active) {
            net.yaw += io.touchState.aimVec.x * 2.8 * sens * dt;
            net.pitch = Math.max(-maxP, Math.min(maxP, net.pitch - io.touchState.aimVec.y * 1.6 * sens * dt));
          }
          net.yaw = net.wrapYaw(net.yaw);
        }
        const mv = io.touchState && io.touchState.moveVec, locked = typeof document !== 'undefined' && document.pointerLockElement === $('canvas');
        if (state.pendingSpecial) net.latched.fire = true;
        if (state.pendingDash) { if (modeId === 'fps_dm' && net.nades[0] > 0) net.latched.nade = 1; else if (modeId === 'fps_gg') net.setWeapon(0); else net.latched.interact = true; }
        state.pendingSpecial = false; state.pendingDash = false;
        const w = FPS_WEAPONS[net.wIdx];
        const cmd = {
          fwd: !net.buyOpen && (keys.has('KeyW') || (mv && mv.active && mv.y < -0.25)) ? 1 : 0,
          back: !net.buyOpen && (keys.has('KeyS') || (mv && mv.active && mv.y > 0.25)) ? 1 : 0,
          left: !net.buyOpen && (keys.has('KeyA') || (mv && mv.active && mv.x < -0.25)) ? 1 : 0,
          right: !net.buyOpen && (keys.has('KeyD') || (mv && mv.active && mv.x > 0.25)) ? 1 : 0,
          jump: !net.buyOpen && (keys.has('Space') || Boolean(touchState.reflectHeld)),
          crouch: !net.buyOpen && (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC')),
          scoped: !net.buyOpen && net.scoped && w && (w.zoom || 1) > 1 && net.meHud.reloadLeft <= 0 && net.meHud.drawCd <= 0,
          wIdx: net.wIdx, fire: !net.buyOpen && ((mouse.down && (locked || canvasMouseDown)) || Boolean(touchState.specialHeld)), reload: false,
          interact: !net.buyOpen && (keys.has('KeyE') || keys.has('KeyF') || Boolean(state.modeState.fpsInteract) || Boolean(touchState.dashHeld))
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
        if (modeId === 'fps_gg') return `Ган Гейм · ${m ? m.name : ''}`;
        if (modeId === 'fps_loot') return `Лут-Арена · ${m ? m.name : ''}`;
        if (modeId === 'fps_dm') return `Дезматч · ${m ? m.name : ''}`;
        if (modeId === 'fps_infect') return `Вирус 3D · ${m ? m.name : ''}`;
        return `${m ? m.name : 'КС'} R${r.num} (${r.ctWins}:${r.tWins})`;
      },
      mountHud: bar => mountFpsHud(modeId, bar),
      updateHud: (snap, bar) => updateFpsHud(modeId, snap, bar),
      renderGameOverHtml(res) {
        const champ = res.champion || {}, loser = res.loser || {};
        const rows = (res.standings || []).map(s => `
          <tr class="${s.isLoser ? 'row-loser' : ''}">
            <td>${isRankFfa ? `#${s.rank}` : (s.team === 'CT' ? '[CT]' : '[T]')}</td>
            <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}${modeId === 'fps_gg' ? ` <small>(Ур.${Math.min(8, (s.ggLevel || 0) + 1)})</small>` : ''}${!isRankFfa && s.armorBonus ? ' <small>+25</small>' : ''}</td>
            <td><b>${s.kills}</b>/${s.deaths} (${s.dmgDealt} ур.)</td>
            <td><b>${s.score}</b></td>
            <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (isRankFfa ? (s.rank === 1 ? 'Лидер' : 'Спасён') : (s.team === res.winnerTeam ? 'Победа' : 'Спасён'))}</td>
          </tr>`).join('');
        const title = isRankFfa ? `${modeId === 'fps_gg' ? 'ГАН ГЕЙМ' : modeId === 'fps_loot' ? 'ЛУТ-АРЕНА' : modeId === 'fps_infect' ? 'ЧЕРНИЛЬНЫЙ ВИРУС' : 'ДЕЗМАТЧ'} (${escapeHtml(res.mapName || '')}) · Лидер: ${escapeHtml(champ.name || '—')}`
          : `${res.winnerTeam === 'CT' ? 'СИНИЕ (CT)' : 'КРАСНЫЕ (T)'} ПОБЕДИЛИ (${res.ctWins}:${res.tWins}) · MVP: ${escapeHtml(champ.name || '—')}`;
        return renderVerdictShell({
          stamp: title, subtitle: isRankFfa ? 'Набрал меньше всех и оплачивает еду:' : 'Проигравшая команда выбрала плательщика заказа:',
          loserIcon: '', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
          tableHtml: buildStandingsTable([isRankFfa ? '#' : 'Ком.', 'Игрок', 'K/D (Урон)', 'Очки', 'Вердикт'], rows),
          orderSuggestion: res.orderSuggestion
        });
      }
    };
  }

  ['fps', 'fps_dm', 'fps_gg', 'fps_loot', 'fps_infect'].forEach(id => registerMode(id, createFpsDriver(id)));
})();
