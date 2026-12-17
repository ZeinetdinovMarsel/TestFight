(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { MK_CONST, clamp } = Shared;
  const INK = '#261e30';

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
    const hw = w * 0.5, hh = h * 0.5;
    if (App.mkDrawWarrior && App.mkDrawWarrior.inkHatch) {
      ctx.save(); ctx.translate(cx, cy);
      App.mkDrawWarrior.inkHatch([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], col, pat, stroke, lw);
      ctx.restore();
    } else {
      ctx.fillStyle = col || '#fffdf4'; ctx.fillRect(cx - hw, cy - hh, w, h);
    }
  }

  function drawArenaFloor(snap, nowSec) {
    pencilBox(560, 545, 990, 82, '#d6c3a1', 601, INK, 2.6);
    pencilBox(560, 588, 990, 22, '#9c8664', 602, INK, 2.4);
    for (const px of [95, 1025]) pencilBox(px, 310, 42, 390, '#cbd5e1', 603, INK, 2.4);
    ctx.strokeStyle = 'rgba(38,30,48,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(90, MK_CONST.FLOOR_Y); ctx.lineTo(1030, MK_CONST.FLOOR_Y); ctx.stroke();

    const b = snap.bracket;
    if (b) {
      const idle = [...(b.upper || []), ...(b.lower || [])].slice(0, 6);
      idle.forEach((sp, i) => {
        const sx = 240 + i * 125, sy = 448 - Math.abs(Math.sin(nowSec * 5 + i)) * 8;
        pencilBox(sx, sy, 22, 32, sp.color || '#64748b', 604 + i, INK, 1.8);
        pencilBox(sx, sy - 22, 16, 15, '#fffdf4', 609, INK, 1.6);
      });
    }
  }

  function drawTopHud(snap) {
    const [fA, fB] = snap.fighters || [];
    if (!fA || !fB) return;
    const hpBar = (f, x, alignRight) => {
      const w = 390, h = 24, frac = clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
      pencilBox(x + w * 0.5, 58, w, h, '#334155', 632, INK, 2.4);
      const fillW = Math.max(2, w * frac), fx = alignRight ? (x + w - fillW) : x;
      ctx.fillStyle = frac > 0.35 ? (f.color || '#ef4444') : '#dc2626';
      ctx.fillRect(fx + 2, 48, Math.max(0, fillW - 4), 20);
      ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText(`${f.name}${f.id === state.myId ? ' (ВЫ)' : ''} (${f.hp}/${f.maxHp})`, alignRight ? x + w : x, 38);
      for (let r = 0; r < (snap.roundsToWin || 2); r++) {
        const mx = alignRight ? (x + w - 12 - r * 22) : (x + 12 + r * 22);
        ctx.fillStyle = r < f.roundWins ? '#facc15' : '#e2e8f0';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(mx, 84, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      if (f.comboShow && f.comboHits >= 2) {
        const cx = alignRight ? (x + w - 85) : (x + 85);
        pencilBox(cx, 114, 150, 30, '#fef08a', 636, '#dc2626', 2.2);
        ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
        ctx.fillText(`${f.comboHits} HIT КОМБО!`, cx, 119);
      }
    };
    hpBar(fA, 50, false); hpBar(fB, 680, true);
    pencilBox(560, 58, 96, 48, '#fffdf4', 633, INK, 2.4);
    ctx.font = 'bold 24px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(String(Math.ceil(snap.phaseLeft || 0)), 560, 66);
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#b45309';
    ctx.fillText(`${snap.tag || 'ТУРНИР'}${snap.totalArenas > 1 ? ` · Арена ${(snap.arenaIdx || 0) + 1}/${snap.totalArenas}` : ''}`, 560, 24);
    if (snap.phase !== 'FIGHT') {
      pencilBox(560, 200, 440, 52, '#fffdf4', 634, '#dc2626', 2.8);
      ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.fillStyle = '#dc2626';
      ctx.fillText(snap.banner || 'БОЙ!', 560, 208);
    }
    const b = snap.bracket;
    if (b) {
      pencilBox(560, 622, 1020, 40, '#fffdf4', 635, INK, 2);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(`Верх. сетка: ${(b.upper || []).map(x => x.name).join(', ')}   |   Нижн. сетка: ${(b.lower || []).map(x => x.name).join(', ') || '—'}   |   Выбыли: ${(b.eliminated || []).map(x => x.name).join(', ') || '—'}`, 560, 627, 995);
    }
  }

  App.drawMkFightScene = function drawMkFightScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'mk_fight') return;
    drawArenaFloor(snap, nowSec);
    if (App.mkDrawWarrior && App.mkDrawWarrior.drawWarrior) {
      (snap.fighters || []).forEach((f, idx) => App.mkDrawWarrior.drawWarrior(f, nowSec, idx, dt));
    }
    if (App.mkFx) {
      (snap.projectiles || []).forEach(pr => App.mkFx.drawProjectile(pr, nowSec));
      (snap.fx || []).forEach(e => App.mkFx.drawFightFx(e));
      App.mkFx.drawParallelArenasStrip(snap);
    }
    drawTopHud(snap);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
