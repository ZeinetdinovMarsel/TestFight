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
    // Chalk mowed strips + midline + center circle + penalty areas
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,244,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(560, Y0); ctx.lineTo(560, Y1);
    ctx.rect(X0, GY0 - 50, 95, (GY1 - GY0) + 100);
    ctx.rect(X1 - 95, GY0 - 50, 95, (GY1 - GY0) + 100);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(560, (Y0 + Y1) * 0.5, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // 2.5D Goals (left BLUE, right RED)
    pencilBox(X0 - 18, (GY0 + GY1) * 0.5, 36, GY1 - GY0, 'rgba(37,99,235,0.28)', 652, '#2563eb', 3);
    pencilBox(X1 + 18, (GY0 + GY1) * 0.5, 36, GY1 - GY0, 'rgba(220,38,38,0.28)', 653, '#dc2626', 3);

    // Scoreboard banner
    pencilBox(560, 44, 520, 52, '#fffdf4', 654, INK, 2.4);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = '#2563eb'; ctx.fillText(`СИНИЕ ${snap.scoreBlue}`, 390, 50);
    ctx.fillStyle = INK; ctx.fillText(`${Math.ceil(snap.timeLeft || 0)}с`, 560, 50);
    ctx.fillStyle = '#dc2626'; ctx.fillText(`${snap.scoreRed} КРАСНЫЕ`, 730, 50);
  }

  function drawPlayersAndBall(snap, nowSec) {
    (snap.keepers || []).forEach(gk => {
      pencilBox(gk.x, gk.y, 26, 38, gk.color, 655, INK, 2.2);
      pencilBox(gk.x, gk.y - 20, 18, 16, '#fffdf4', 656, INK, 1.8);
    });

    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach((p, i) => {
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.ghostOn) ctx.globalAlpha = 0.55;
      if (p.meteorArmed) {
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(nowSec * 14) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
      inkHatch([[-12, -14], [12, -14], [15, 10], [-15, 10]], p.color, 660 + (i % 8), p.id === state.myId ? '#facc15' : INK, p.id === state.myId ? 3 : 2.2);
      inkHatch([[-10, -28], [10, -28], [10, -10], [-10, -10]], '#fffdf4', 669, INK, 2);
      // Aim needle
      ctx.strokeStyle = p.id === state.myId ? '#facc15' : INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(p.aimAngle) * 26, Math.sin(p.aimAngle) * 26); ctx.stroke();
      if (p.stunOn) {
        ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
        ctx.fillText('СТАН!', 0, -34);
      }
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 8), 0, 27);
      ctx.restore();
    });

    const b = snap.ball;
    if (b) {
      ctx.save(); ctx.translate(b.x, b.y);
      if (b.fireT > 0) {
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(nowSec * 22) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, FB_CONST.BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    (snap.slashes || []).forEach(sl => {
      ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.a); ctx.globalAlpha = clamp(sl.ttl * 4, 0, 1);
      ctx.strokeStyle = sl.col || '#f97316'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 28, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    });
    (snap.bullets || []).forEach(bl => {
      ctx.fillStyle = bl.col || '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = clamp(pp.ttl * 1.3, 0, 1);
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.col || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    void FB_EGOS;
  }

  App.drawFootballScene = function drawFootballScene(snap, nowSec, dt = 0.016) {
    if (!snap || snap.mode !== 'football') return;
    drawPitch(snap);
    drawPlayersAndBall(snap, nowSec || 0);
    if (snap.banner) {
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(snap.banner, 560, 628, 960);
    }
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
