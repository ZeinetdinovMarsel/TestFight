(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { FB_CONST, clamp } = Shared;
  const INK = '#261e30';
  const ballTrail = [];
  const walkPhases = new Map();

  function stepAnimationState(snap, dt) {
    const stepDt = clamp(dt || 0.016, 0.001, 0.08);
    (snap.players || []).forEach(p => {
      const spd = Math.hypot(p.vx || 0, p.vy || 0);
      const prev = walkPhases.get(p.id) || 0;
      walkPhases.set(p.id, prev + (spd > 15 ? (spd / 32) * stepDt : 1.8 * stepDt));
    });
    const b = snap.ball;
    if (b) {
      ballTrail.unshift({ x: b.x, y: b.y, fire: b.fireT > 0, fast: Math.hypot(b.vx || 0, b.vy || 0) > 360 });
      if (ballTrail.length > 10) ballTrail.length = 10;
    }
  }

  function getWalkPhase(id) { return walkPhases.get(id) || 0; }

  function drawGoalDirectionCues(snap, myTeam, nowSec) {
    const { X0, X1, GY0, GY1 } = FB_CONST;
    const midY = (GY0 + GY1) * 0.5;
    const pulse = Math.sin(nowSec * 6) * 5;
    const drawGoalSign = (x, dir, isAttack, col) => {
      ctx.save(); ctx.translate(x + (isAttack ? dir * pulse : 0), midY);
      ctx.fillStyle = isAttack ? '#fef08a' : '#fffdf4';
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(-42, -92, 84, 24, 6); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = isAttack ? '#b45309' : col;
      ctx.fillText(isAttack ? (dir > 0 ? 'ГОЛ СЮДА ->' : '<- ГОЛ СЮДА') : 'ЗАЩИТА', 0, -76);
      ctx.restore();
    };
    if (myTeam === 'BLUE') {
      drawGoalSign(X0 - 16, -1, false, '#2563eb');
      drawGoalSign(X1 + 16, 1, true, '#dc2626');
    } else if (myTeam === 'RED') {
      drawGoalSign(X0 - 16, -1, true, '#2563eb');
      drawGoalSign(X1 + 16, 1, false, '#dc2626');
    }
    void snap;
  }

  function drawBallWithTrail(b, nowSec) {
    for (let i = ballTrail.length - 1; i >= 1; i--) {
      const t = ballTrail[i];
      if (!t.fire && !t.fast) continue;
      ctx.save();
      ctx.globalAlpha = (1 - i / ballTrail.length) * (t.fire ? 0.55 : 0.28);
      ctx.fillStyle = t.fire ? (i % 2 ? '#f97316' : '#facc15') : '#e2e8f0';
      const r = FB_CONST.BALL_R * (1 - i * 0.07);
      ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(38,30,48,0.22)';
    ctx.beginPath(); ctx.ellipse(0, FB_CONST.BALL_R - 1, FB_CONST.BALL_R * 0.9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    if (b.fireT > 0) {
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(nowSec * 22) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, FB_CONST.BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Spinning soccer pentagons
    const spin = b.spin || 0;
    ctx.fillStyle = INK;
    for (let k = 0; k < 3; k++) {
      const a = spin + k * 2.094;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCombatAndGoalFx(snap, nowSec) {
    (snap.slashes || []).forEach(sl => {
      const frac = clamp(sl.ttl * 4, 0, 1);
      ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.a); ctx.globalAlpha = frac;
      ctx.strokeStyle = sl.col || '#f97316'; ctx.lineWidth = 6 * frac;
      ctx.beginPath(); ctx.arc(0, 0, 32, -1.05, 1.05); ctx.stroke();
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 24, -0.75, 0.75); ctx.stroke();
      ctx.restore();
    });
    (snap.bullets || []).forEach(bl => {
      ctx.save();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bl.x - bl.vx * 0.03, bl.y - bl.vy * 0.03); ctx.lineTo(bl.x, bl.y); ctx.stroke();
      ctx.fillStyle = bl.col || '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = clamp(pp.ttl * 1.3, 0, 1);
      ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.col || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    if (snap.goalPauseT > 0 && snap.lastGoal) {
      const pop = clamp((1.6 - snap.goalPauseT) * 5, 0.4, 1.08);
      const col = snap.lastGoal.team === 'BLUE' ? '#2563eb' : '#dc2626';
      ctx.save(); ctx.translate(560, 330); ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(255,253,244,0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-195, -52, 390, 104, 14); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 34px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = col;
      ctx.fillText('ГОООООЛ!', 0, -6);
      ctx.font = 'bold 17px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.fillText(`Забил: ${snap.lastGoal.scorerName || 'Мастер'}`, 0, 28);
      ctx.restore();
      for (let i = 0; i < 14; i++) {
        const cx = 180 + ((i * 63 + nowSec * 190) % 760);
        const cy = 140 + Math.abs(Math.sin(nowSec * 6 + i)) * 340;
        ctx.fillStyle = i % 2 ? col : '#facc15';
        ctx.fillRect(cx, cy, 8, 5);
      }
    }
  }

  App.footballFx = { stepAnimationState, getWalkPhase, drawGoalDirectionCues, drawBallWithTrail, drawCombatAndGoalFx };
})();
