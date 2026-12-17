(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { MARBLE_CFG, MARBLE_SKILLS, clamp } = Shared;

  function sendSkill(skill, sx, sy) {
    if (state.gameMode !== 'marble_race' || state.roomStatus !== 'PLAYING' || state.isSpectator) return false;
    if (state.marbleTrack && state.marbleTrack.skillsEnabled === false) return false;
    const camY = (state.modeState && state.modeState.marbleCamY) || 0;
    const world = App.marbleScreenToWorld && Number.isFinite(sx) && Number.isFinite(sy)
      ? App.marbleScreenToWorld(sx, sy, camY)
      : { x: null, y: null };
    App.send({ type: 'input', skill, tx: world.x, ty: world.y });
    return true;
  }

  function cycleCam() {
    const order = ['me', 'lead', 'last', 'free'];
    const cur = state.modeState.marbleCamMode || 'me';
    state.modeState.marbleCamMode = order[(order.indexOf(cur) + 1) % order.length];
  }

  function mountMarbleHud(bar) {
    if (!bar) return;
    const skOn = !(state.marbleTrack && state.marbleTrack.skillsEnabled === false) && state.marbleSkills !== false;
    const btns = skOn ? Object.values(MARBLE_SKILLS).map(sk => `
      <button type="button" class="button secondary m-skill-btn" data-skill="${sk.id}" title="${sk.desc}" style="padding:5px 9px;font-size:12px;">
        [${sk.key.split('/')[0].trim()}] ${sk.name} <small>(${sk.cost})</small>
      </button>`).join('') : `<div class="hud-pill" style="background:#fef3c7;color:#92400e;">БЕЗ СКИЛЛОВ · ТОЛЬКО СПУСК</div>`;
    bar.innerHTML = `
      <div class="hud-pill" id="mProfitPill">Профит: —</div>
      ${skOn ? '<div class="hud-pill" id="mEnergyPill" style="background:#dbeafe;color:#1d4ed8;border-color:#93c5fd;">Энергия: 50/100</div>' : ''}
      <div id="mSkillsRow" style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">${btns}</div>
      <button type="button" id="mCamBtn" class="button secondary" style="padding:5px 8px;font-size:11.5px;">Камера: Я</button>
    `;
    bar.querySelectorAll('.m-skill-btn').forEach(btn => {
      btn.onclick = e => {
        sendSkill(btn.dataset.skill, App.mouse ? App.mouse.x : undefined, App.mouse ? App.mouse.y : undefined);
        e.currentTarget.blur();
      };
    });
    if ($('mCamBtn')) $('mCamBtn').onclick = e => { cycleCam(); e.currentTarget.blur(); };
  }

  function updateMarbleHud(snap, bar) {
    if (!snap || snap.mode !== 'marble_race' || !state.marbleTrack) return;
    const track = state.marbleTrack;
    const myIdx = (track.racers || []).findIndex(r => r.id === state.myId);
    const myRacer = track.racers && track.racers[myIdx];
    const myRow = (snap.m || []).find(row => row[0] === myIdx);
    const cds = snap.meCds || {};

    if ($('hudMyStats')) {
      if (myRow && myRacer) $('hudMyStats').textContent = `[${myRacer.roll}] ${myRow[6]}% · x${Number(myRacer.skillMult).toFixed(2)}`;
      else $('hudMyStats').textContent = 'Зритель';
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const phTxt = { ROLL: 'Ролл 0..100', PROFIT_REVEAL: 'Правило Профита!', RACE: snap.rule ? snap.rule.name : 'Спуск', FINISHED: 'Финиш' };
      badge.textContent = phTxt[snap.phase] || 'Шары Профита';
      badge.classList.remove('hidden');
    }
    if ($('mProfitPill') && myRacer) {
      const noSk = track.skillsEnabled === false;
      $('mProfitPill').textContent = snap.phase === 'ROLL'
        ? `Число: ${myRacer.roll}`
        : (noSk ? `#${myRacer.profitRank} · Скорость x${Number(myRacer.speedBonus).toFixed(2)}` : `#${myRacer.profitRank} · Скилл x${Number(myRacer.skillMult).toFixed(2)} · Щит:${myRow ? myRow[10] : myRacer.startShields}`);
    }
    if ($('mEnergyPill') && myRow) {
      $('mEnergyPill').textContent = `Энергия: ${myRow[9]}/100`;
    }
    if ($('mCamBtn')) {
      const lbls = { me: 'Камера: Я', lead: 'Камера: #1', last: 'Камера: Дно', free: 'Камера: Свобод [W/S]' };
      $('mCamBtn').textContent = lbls[state.modeState.marbleCamMode || 'me'] || 'Камера';
    }
    if (bar) {
      const canAct = snap.phase === 'RACE' && myRow && !(myRow[8] & 4);
      const en = myRow ? myRow[9] : 0;
      bar.querySelectorAll('.m-skill-btn').forEach(b => {
        const sid = b.dataset.skill;
        const sk = MARBLE_SKILLS[sid];
        const cdLeft = Number(cds[sid] || 0);
        b.disabled = !canAct || en < sk.cost || cdLeft > 0;
        b.style.opacity = b.disabled ? '0.55' : '1';
      });
    }
  }

  registerMode('marble_race', {
    onMessage(msg) {
      if (msg.marbleTrack) state.marbleTrack = msg.marbleTrack;
    },
    onReset() {
      state.marbleTrack = null;
      state.modeState.marbleCamY = 0;
      state.modeState.marbleCamMode = 'me';
      if (App.resetMarbleVisuals) App.resetMarbleVisuals();
    },
    sendInput(now, _mx, my) {
      const ms = state.modeState;
      if (ms.marbleCamMode === 'free' && state.marbleTrack && my) {
        ms.marbleCamY = clamp((ms.marbleCamY || 0) + my * 18, 0, Math.max(0, state.marbleTrack.h - 660));
      }
      void now;
    },
    drawScene(dt, nowSec, snap) {
      if (App.drawMarbleScene) App.drawMarbleScene(dt, nowSec, snap);
    },
    onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'KeyQ') { e.preventDefault(); return sendSkill('impulse', App.mouse.x, App.mouse.y); }
      if (e.code === 'Digit1') return sendSkill('blast', App.mouse.x, App.mouse.y);
      if (e.code === 'KeyE' || e.code === 'Digit2') return sendSkill('shield');
      if (e.code === 'KeyR' || e.code === 'Digit3') return sendSkill('sabotage', App.mouse.x, App.mouse.y);
      if (e.code === 'KeyF' || e.code === 'Tab') { e.preventDefault(); cycleCam(); return true; }
      return false;
    },
    onSpectatorKey(e) {
      if (e.code === 'KeyF' || e.code === 'Tab') { e.preventDefault(); cycleCam(); return true; }
      const ms = state.modeState;
      if (state.marbleTrack && (e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
        ms.marbleCamMode = 'free';
        const d = (e.code === 'KeyS' || e.code === 'ArrowDown') ? 190 : -190;
        ms.marbleCamY = clamp((ms.marbleCamY || 0) + d, 0, Math.max(0, state.marbleTrack.h - 660));
        return true;
      }
      return false;
    },
    onCanvasClick(x, y) {
      if (state.marbleTrack && x >= 1068 && y >= 88 && y <= 632) {
        const pct = clamp((y - 90) / 540, 0, 1);
        state.modeState.marbleCamMode = 'free';
        state.modeState.marbleCamY = clamp(pct * state.marbleTrack.h - 330, 0, Math.max(0, state.marbleTrack.h - 660));
        return;
      }
      sendSkill('blast', x, y);
    },
    onMouseBtn(btn, isDown) {
      if (btn === 2 && isDown) sendSkill('sabotage', App.mouse.x, App.mouse.y);
    },
    onSpectatorClick(x, y) {
      if (state.marbleTrack && x >= 1068 && y >= 88 && y <= 632) {
        const pct = clamp((y - 90) / 540, 0, 1);
        state.modeState.marbleCamMode = 'free';
        state.modeState.marbleCamY = clamp(pct * state.marbleTrack.h - 330, 0, Math.max(0, state.marbleTrack.h - 660));
      } else cycleCam();
    },
    getRoundBadge(snap) { return snap && snap.rule ? snap.rule.name : '0–100 Профит'; },
    mountHud: mountMarbleHud,
    updateHud: updateMarbleHud,
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>[${s.roll}]</b> -> #${s.profitRank} (x${Number(s.skillMult || 1).toFixed(2)})</td>
          <td>${s.finishTime > 0 ? `${s.finishTime}с` : `${s.pct}%`}</td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король трассы!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `ШАРЫ ПРОФИТА (${escapeHtml(res.ruleName || '')}) · #1 ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Докатился последним и заказывает еду на всех:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Ролл -> Профит', 'Финиш', 'Итог'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
  void MARBLE_CFG;
  if (typeof window !== 'undefined' && typeof $('canvas') === 'object' && $('canvas') && $('canvas').addEventListener) {
    $('canvas').addEventListener('wheel', e => {
      if (state.gameMode !== 'marble_race' || state.roomStatus !== 'PLAYING' || !state.marbleTrack) return;
      e.preventDefault();
      state.modeState.marbleCamMode = 'free';
      state.modeState.marbleCamY = clamp((state.modeState.marbleCamY || 0) + (e.deltaY > 0 ? 180 : -180), 0, Math.max(0, state.marbleTrack.h - 660));
    }, { passive: false });
  }
})();
