(() => {
  'use strict';

  const App = window.PencilApp;
  const {
    $, ctx, state, escapeHtml, remoteInterp, Shared,
    registerMode, renderVerdictShell, buildStandingsTable
  } = App;
  const { ARENA, WEAPONS, UPGRADES, stepPlayerMovement, clamp } = Shared;

  function buildUpgradeBar() {
    const bar = $('upgradeBar');
    if (!bar) return;
    bar.replaceChildren();
    UPGRADES.forEach(u => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'up-btn';
      btn.id = `up-btn-${u.id}`;
      btn.title = `${u.short} · ${u.mastery}`;
      btn.innerHTML = `<span><b>[${u.key}]</b> ${u.icon} ${u.name}</span><span class="up-dots" id="up-dots-${u.id}">.....</span>`;
      btn.onclick = () => sendUpgrade(u.id);
      bar.appendChild(btn);
    });
  }

  function sendUpgrade(upgradeId) {
    if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'upgrade', upgradeId });
  }

  function buildStandingsRowsHtml(standings) {
    return (standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${App.safeColor ? App.safeColor(s.color) : escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td>${s.weaponIcon}</td><td><b>${s.score} зв.</b></td><td>${s.kills} / ${s.deaths}</td>
      </tr>`).join('');
  }

  registerMode('arena', {
    onReset() { state.localPred = null; },
    sendInput(now, mx, my, { mouse, touchState, mapW, mapH }) {
      const pred = state.localPred;
      const refX = pred ? pred.x : mapW / 2, refY = pred ? pred.y : mapH / 2;
      const aimAngle = touchState.aimVec.active ? touchState.aimVec.angle : Math.atan2(mouse.y - refY, mouse.x - refX);
      const aimDist = touchState.aimVec.active ? touchState.aimVec.dist : Math.hypot(mouse.x - refX, mouse.y - refY);
      const shoot = mouse.down || touchState.aimVec.active;

      if (state.pendingDash && pred && (pred.dashCharges || 0) > 0 && (pred.dashTimer || 0) <= 0 && !pred.stunTimer) {
        let dx = mx, dy = my;
        const mlen = Math.hypot(dx, dy);
        if (mlen > 0.05) { dx /= mlen; dy /= mlen; } else { dx = Math.cos(aimAngle); dy = Math.sin(aimAngle); }
        pred.dashTimer = 0.16; pred.dashVx = dx * 600; pred.dashVy = dy * 600;
      }
      if (pred) stepPlayerMovement(pred, mx, my, 0.016, state.currentMap);

      const sig = `${mx.toFixed(2)}:${my.toFixed(2)}:${aimAngle.toFixed(2)}:${shoot ? 1 : 0}`;
      if (state.pendingDash || state.pendingSpecial || state.pendingReflect || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({
          type: 'input', moveX: mx, moveY: my, aimAngle, aimDist, shoot,
          dash: state.pendingDash, special: state.pendingSpecial, reflect: state.pendingReflect
        });
        state.pendingDash = false; state.pendingSpecial = false; state.pendingReflect = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    },
    drawScene(dt, nowSec, snap) {
      const { w: mapW } = App.getMapDims();
      App.drawZones(nowSec); App.drawBoostPads(nowSec); App.drawJumpPads(nowSec); App.drawPortals(nowSec);
      App.drawBarrels(); App.drawTurrets(); App.drawUnits(nowSec); App.drawObstacles();
      App.drawPickups(nowSec); App.drawHooks(); App.drawProjectiles(); App.drawFighters(nowSec);
      App.drawEffectsAndParticles(dt); App.drawReticle();
      if (state.roomStatus === 'PLAYING' && !state.isSpectator && snap) {
        const me = snap.fighters.find(f => f.id === state.myId);
        if (me && !me.alive && snap.phase === 'PLAYING') {
          ctx.save();
          ctx.fillStyle = 'rgba(255,253,244,0.6)'; ctx.fillRect(mapW / 2 - 140, 18, 280, 38);
          ctx.strokeStyle = '#d95d4c'; ctx.lineWidth = 2; ctx.strokeRect(mapW / 2 - 140, 18, 280, 38);
          ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#991b1b';
          ctx.fillText(` Возрождение через ${Math.max(0.1, me.respawnTimer).toFixed(1)}с`, mapW / 2, 42);
          ctx.restore();
        }
      }
    },
    onTickSnap(snap) {
      if (snap.fighters) {
        snap.fighters.forEach(f => {
          if (f.id === state.myId && state.localPred) return;
          const cur = remoteInterp.get(f.id);
          if (!cur || Math.hypot(f.x - cur.x, f.y - cur.y) > 90) remoteInterp.set(f.id, { x: f.x, y: f.y });
          else { cur.x += (f.x - cur.x) * 0.35; cur.y += (f.y - cur.y) * 0.35; }
        });
      }
      if (state.isSpectator || !snap.fighters) return;
      const serverMe = snap.fighters.find(f => f.id === state.myId);
      if (serverMe && serverMe.alive) {
        if (!state.localPred) {
          state.localPred = { ...serverMe, dashTimer: 0, dashVx: 0, dashVy: 0, kbVx: 0, kbVy: 0, jumpFlyTimer: 0, jumpVx: 0, jumpVy: 0 };
        } else {
          const pred = state.localPred, err = Math.hypot(serverMe.x - pred.x, serverMe.y - pred.y);
          if (err > 85 || serverMe.airborne) { pred.x = serverMe.x; pred.y = serverMe.y; }
          else { pred.x += (serverMe.x - pred.x) * 0.26; pred.y += (serverMe.y - pred.y) * 0.26; }
          Object.assign(pred, {
            vx: serverMe.vx, vy: serverMe.vy, weaponId: serverMe.weaponId, upgrades: serverMe.upgrades,
            coffeeTimer: serverMe.coffee ? 1 : 0, overdriveTimer: serverMe.overdrive ? 1 : 0,
            iceBoostTimer: serverMe.iceBoost ? 1 : 0, rushBoostTimer: serverMe.rushBoost ? 1 : 0,
            stunTimer: serverMe.stunned ? 0.15 : 0, slowTimer: serverMe.slowed ? 0.15 : 0, isLastPlace: serverMe.isLastPlace
          });
          if (serverMe.maxHp) pred.maxHp = serverMe.maxHp;
          pred.dashTimer = Math.max(pred.dashTimer || 0, serverMe.dashing ? 0.08 : 0);
          pred.dashCd = serverMe.dashCd; pred.dashCharges = serverMe.dashCharges; pred.alive = true;
        }
      } else state.localPred = null;
    },
    onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); state.pendingDash = true; return true; }
      if (e.code === 'KeyE') { e.preventDefault(); state.pendingSpecial = true; return true; }
      if (e.code === 'KeyQ') { e.preventDefault(); state.pendingReflect = true; return true; }
      const num = { Digit1: 'dmg', Numpad1: 'dmg', Digit2: 'rate', Numpad2: 'rate', Digit3: 'spd', Numpad3: 'spd', Digit4: 'hp', Numpad4: 'hp' }[e.code];
      if (num) { sendUpgrade(num); return true; }
      return false;
    },
    getRoundBadge() { return state.currentRoundsTotal > 1 ? `Раунд ${state.currentRound}/${state.currentRoundsTotal}` : ''; },
    updateHud(snap) {
      const pb = $('hudPhaseBadge');
      if (pb) {
        if (snap.phase === 'OVERTIME') { pb.textContent = '[x2] ОВЕРТАЙМ — ДУЭЛЬ ЗА ЗАКАЗ!'; pb.classList.remove('hidden'); }
        else if (snap.hotTime) { pb.textContent = '[!] ЖАРА x2 ОЧКИ!'; pb.classList.remove('hidden'); }
        else pb.classList.add('hidden');
      }
      const sorted = [...snap.fighters].sort((a, b) => b.score - a.score || b.kills - a.kills);
      const king = sorted[0] && sorted[0].score > 0 ? sorted[0] : null;
      if ($('hudLeaderName')) $('hudLeaderName').textContent = king ? `${king.name} (${king.score} зв.)` : '—';
      const mb = $('miniBoard');
      if (mb) {
        mb.replaceChildren();
        const rows = sorted.slice(0, 4);
        const meIdx = sorted.findIndex(f => f.id === state.myId);
        if (meIdx >= 4) rows.push(sorted[meIdx]);
        rows.forEach(f => {
          const rank = sorted.indexOf(f) + 1, row = document.createElement('div');
          row.className = 'mini-row' + (f.id === state.myId ? ' is-me' : '');
          row.innerHTML = `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:95px;">${rank === 1 && f.score > 0 ? '[1]' : `${rank}.`} ${escapeHtml(f.name)}</span><span>${f.score} зв.</span>`;
          mb.appendChild(row);
        });
      }
      const me = snap.fighters.find(f => f.id === state.myId);
      if (!me || state.isSpectator) return;
      $('hudMyStats').textContent = ` #${sorted.indexOf(me) + 1} · ${me.score}  зв.`;
      $('hudLevel').textContent = `УР. ${me.level}`;
      $('hudXpFill').style.width = `${Math.min(100, (me.xp / Math.max(1, me.xpNeeded)) * 100)}%`;
      const pts = $('hudPointsBadge');
      if (me.upgradePoints > 0) { pts.textContent = `+${me.upgradePoints}`; pts.classList.remove('hidden'); } else pts.classList.add('hidden');
      UPGRADES.forEach(u => {
        const rank = (me.upgrades && me.upgrades[u.id]) || 0, btn = $(`up-btn-${u.id}`), dots = $(`up-dots-${u.id}`);
        if (!btn || !dots) return;
        dots.textContent = rank >= u.max ? '[5]' : '*'.repeat(rank) + '.'.repeat(u.max - rank);
        btn.classList.toggle('can-buy', me.upgradePoints > 0 && rank < u.max);
        btn.classList.toggle('maxed', rank >= u.max);
      });
      const dMax = me.dashMaxCd || 2.4, dReady = (me.dashCharges || 0) > 0;
      $('hudDashFill').style.width = `${dReady ? 100 : clamp(1 - me.dashCd / dMax, 0, 1) * 100}%`;
      $('hudDashLabel').textContent = me.maxDashCharges > 1 ? ` ${me.dashCharges}/2` : (dReady ? ' [OK]' : ` ${me.dashCd.toFixed(1)}`);
      $('hudDashChip').classList.toggle('ready', dReady);
      const wDef = WEAPONS.find(w => w.id === me.weaponId) || WEAPONS[0], spMax = me.specialMaxCd || wDef.specialCd || 6, spReady = me.orbActive || me.specialCd <= 0.05;
      $('hudSpecialFill').style.width = `${spReady ? 100 : clamp(1 - me.specialCd / spMax, 0, 1) * 100}%`;
      $('hudSpecialLabel').textContent = me.orbActive ? '[!] ТП!' : (spReady ? '[!] [OK]' : `${me.specialCd.toFixed(1)}с`);
      $('hudSpecialChip').classList.toggle('ready', spReady);
      const rfMax = me.reflectMaxCd || ARENA.REFLECT_CD, rfReady = me.reflectCd <= 0.05;
      $('hudReflectFill').style.width = `${rfReady ? 100 : clamp(1 - me.reflectCd / rfMax, 0, 1) * 100}%`;
      $('hudReflectLabel').textContent = rfReady ? '[Щит] [OK]' : `${me.reflectCd.toFixed(1)}с`;
      $('hudReflectChip').classList.toggle('ready', rfReady);
    },
    renderIntermissionHtml(data) {
      return `
        <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ИЗ ${data.roundsTotal} ЗАВЕРШЁН</div>
        <h3 style="margin:6px 0 10px;">Общий счёт серии</h3>
        ${buildStandingsTable(['#', 'Игрок', 'Оруж.', 'Всего  зв.', 'К/С'], buildStandingsRowsHtml(data.seriesStandings))}
        <p style="margin:0; font-weight:bold; color:#b45309;">Раунд ${data.round + 1} через <span id="intermissionTimer">${data.left}</span> сек... (прокачка обнулится)</p>
      `;
    },
    renderGameOverHtml(res) {
      const loser = res.loser || {}, w = WEAPONS.find(x => x.id === loser.weaponId) || WEAPONS[0];
      const seriesLabel = (res.roundsTotal && res.roundsTotal > 1) ? `ПО ИТОГАМ ${res.roundsTotal} РАУНДОВ · ` : '';
      return renderVerdictShell({
        stamp: `${seriesLabel}ЗАКАЗ ОПЛАЧЕН`,
        subtitle: 'Проиграл и заказывает:',
        loserIcon: w.icon, loserName: loser.name, loserColor: loser.color,
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Оруж.', 'Очки', 'К/С'], buildStandingsRowsHtml(res.standings)),
        orderSuggestion: res.orderSuggestion, btnLabel: ' Сыграть ещё раз'
      });
    }
  });

  App.buildUpgradeBar = buildUpgradeBar;
  App.sendUpgrade = sendUpgrade;
})();
