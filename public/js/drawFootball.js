(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { FB_CONST, FB_EGOS, clamp } = Shared;
  const INK = '#261e30';

  function inkHatch(pts, col, pat, stroke = INK, lw = 2.0) {
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col; ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.stroke();
    }
  }

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
    if (App.pencilKit && App.pencilKit.sketchBox) { App.pencilKit.sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, 6); return; }
    const hw = w * 0.5, hh = h * 0.5;
    ctx.save(); ctx.translate(cx, cy);
    inkHatch([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], col, pat, stroke, lw);
    ctx.restore();
  }

  function drawPitch(snap) {
    const { X0, X1, Y0, Y1, GY0, GY1 } = FB_CONST;
    const pw = X1 - X0, ph = Y1 - Y0;
    pencilBox(560, (Y0 + Y1) * 0.5 + 10, pw, ph, '#166534', 650, INK, 2.4);
    pencilBox(560, (Y0 + Y1) * 0.5, pw, ph, '#86efac', 651, INK, 2.6);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,244,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(560, Y0); ctx.lineTo(560, Y1);
    ctx.rect(X0, GY0 - 50, 95, (GY1 - GY0) + 100);
    ctx.rect(X1 - 95, GY0 - 50, 95, (GY1 - GY0) + 100);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(560, (Y0 + Y1) * 0.5, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // 2.5D Goals with net hatching
    pencilBox(X0 - 18, (GY0 + GY1) * 0.5, 36, GY1 - GY0, 'rgba(37,99,235,0.28)', 652, '#2563eb', 3);
    pencilBox(X1 + 18, (GY0 + GY1) * 0.5, 36, GY1 - GY0, 'rgba(220,38,38,0.28)', 653, '#dc2626', 3);

    // Top Scoreboard
    pencilBox(560, 44, 540, 52, '#fffdf4', 654, INK, 2.4);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = '#2563eb'; ctx.fillText(`СИНИЕ ${snap.scoreBlue}`, 382, 50);
    ctx.fillStyle = INK; ctx.fillText(`${Math.ceil(snap.timeLeft || 0)}с`, 560, 50);
    ctx.fillStyle = '#dc2626'; ctx.fillText(`${snap.scoreRed} КРАСНЫЕ`, 738, 50);
  }

  function drawKeepers(keepers) {
    (keepers || []).forEach(gk => {
      const dive = gk.saveT > 0 ? Math.sin(gk.saveT * 18) * 6 : 0;
      ctx.save(); ctx.translate(gk.x + (gk.team === 'BLUE' ? 5 : -5) * (gk.saveT > 0 ? 1 : 0), gk.y + dive);
      pencilBox(0, 0, 26, 38, gk.color, 655, INK, 2.2);
      pencilBox(0, -21, 18, 16, '#fffdf4', 656, INK, 1.8);
      // Keeper gloves reaching out
      const gx = gk.team === 'BLUE' ? 14 : -14;
      const spread = gk.saveT > 0 ? 22 : 13;
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gx, -spread, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, spread, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
  }

  function drawSoccerPlayer(p, i, snap, nowSec) {
    const isMe = p.id === state.myId;
    const hasBall = snap.ball && snap.ball.ownerId === p.id;
    const spd = Math.hypot(p.vx || 0, p.vy || 0);
    const phase = App.footballFx ? App.footballFx.getWalkPhase(p.id) : 0;
    const stride = spd > 18 ? Math.sin(phase) * 7.5 : 0;

    ctx.save(); ctx.translate(p.x, p.y);
    if (p.ghostOn) ctx.globalAlpha = 0.55;
    if (isMe) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 14, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.meteorArmed) {
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 27 + Math.sin(nowSec * 14) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    // Shadow + animated running feet
    ctx.fillStyle = 'rgba(38,30,48,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 15, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-6, 12 + stride, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, 12 - stride, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Jersey & head with subtle run bounce
    const bob = spd > 20 ? -Math.abs(Math.cos(phase)) * 2.5 : 0;
    ctx.translate(0, bob);
    inkHatch([[-12, -14], [12, -14], [15, 10], [-15, 10]], p.color, 660 + (i % 8), isMe ? '#facc15' : INK, isMe ? 3 : 2.2);
    inkHatch([[-10, -28], [10, -28], [10, -10], [-10, -10]], '#fffdf4', 669, INK, 2);

    // Held Revolver or Knife along aim angle
    const cosA = Math.cos(p.aimAngle), sinA = Math.sin(p.aimAngle);
    if (isMe && hasBall) {
      const charge = App.footballChargeFrac || 0;
      const rayLen = 85 + charge * 130;
      ctx.save(); ctx.setLineDash([7, 6]);
      ctx.strokeStyle = charge > 0.05 ? '#f97316' : 'rgba(250,204,21,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cosA * 22, sinA * 22); ctx.lineTo(cosA * rayLen, sinA * rayLen); ctx.stroke();
      ctx.restore();
      if (charge > 0.04) {
        ctx.strokeStyle = charge > 0.7 ? '#ef4444' : '#22c55e'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 29, -Math.PI * 0.5, -Math.PI * 0.5 + charge * Math.PI * 2); ctx.stroke();
      }
    }
    ctx.save(); ctx.rotate(p.aimAngle + (p.swingOn ? Math.sin(nowSec * 36) * 0.9 : 0));
    ctx.fillStyle = p.swingOn ? '#e2e8f0' : '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.fillRect(12, -3, p.swingOn ? 18 : 13, 5); ctx.strokeRect(12, -3, p.swingOn ? 18 : 13, 5);
    if (p.shootOn) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(28, 0, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    if (p.stunOn) {
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
      ctx.fillText('СТАН!', 0, -36);
    } else if (isMe) {
      const tagY = hasBall ? -46 : -37;
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
      ctx.fillText(hasBall ? 'ТЫ (МЯЧ!)' : 'ТЫ', 0, tagY + Math.sin(nowSec * 7) * 2.5);
    }
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(p.name.slice(0, 8), 0, 29);
    ctx.restore();
    void FB_EGOS;
  }

  App.drawFootballScene = function drawFootballScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'football') return;
    if (App.footballFx) App.footballFx.stepAnimationState(snap, dt);
    drawPitch(snap);
    const me = (snap.players || []).find(x => x.id === state.myId);
    if (App.footballFx && me) App.footballFx.drawGoalDirectionCues(snap, me.team, nowSec);
    drawKeepers(snap.keepers);
    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach((p, i) => drawSoccerPlayer(p, i, snap, nowSec));
    if (snap.ball && App.footballFx) App.footballFx.drawBallWithTrail(snap.ball, nowSec);
    if (App.footballFx) App.footballFx.drawCombatAndGoalFx(snap, nowSec);
    if (snap.banner) {
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(snap.banner, 560, 628, 960);
    }
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
