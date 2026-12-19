(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state } = App;

  function drawCircleShot(fill, stroke, r, lw = 1.6) {
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function drawProjectiles() {
    const snap = state.latestSnap;
    if (!snap) return;

    (snap.projectiles || []).forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);

      if (p.crit) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(0, 0, (p.radius || 6) + 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (p.kind === 'sniper') {
        ctx.rotate(ang);
        ctx.strokeStyle = p.crit ? '#eab308' : p.color; ctx.lineWidth = p.crit ? 4 : 3;
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -3.5); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'boomerang') {
        ctx.rotate(p.spin || ang);
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = p.crit ? '#dc2626' : '#92400e'; ctx.lineWidth = p.crit ? 2.4 : 1.8;
        ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(14, 0); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(-1, -1, 2.5, 0, Math.PI * 2); ctx.arc(3, 2, 2, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bomber') {
        drawCircleShot('#fef08a', p.crit ? '#dc2626' : '#854d0e', p.r, 2);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(2, -p.r, 2.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'tesla') {
        drawCircleShot('#e0f2fe', '#0284c7', p.r, 2.2);
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'vampire') {
        ctx.rotate(ang);
        ctx.fillStyle = '#e11d48'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, p.r, -1.3, 1.3); ctx.arc(-5, 0, p.r * 0.85, 1.3, -1.3, true); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'freezer') {
        drawCircleShot('#bae6fd', '#0369a1', p.r, 1.6);
      } else if (p.kind === 'cactus') {
        ctx.rotate(ang);
        ctx.fillStyle = '#16a34a'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(9, 0); ctx.lineTo(-8, 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'builder') {
        ctx.rotate(ang);
        ctx.fillStyle = '#9ca3af'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.5;
        ctx.fillRect(-5, -4, 10, 8); ctx.strokeRect(-5, -4, 10, 8);
      } else if (p.kind === 'log_roll') {
        ctx.rotate(ang);
        const len = p.r * 2.1, w = 18;
        ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(-w / 2, -len / 2, w, len, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-w / 2 + 1, -len * 0.28, w - 2, 5);
        ctx.fillRect(-w / 2 + 1, len * 0.22, w - 2, 5);
        ctx.fillStyle = '#334155';
        const rollOff = ((p.spin || 0) % 14) - 7;
        for (let sy = -len * 0.38; sy <= len * 0.38; sy += 14) {
          ctx.beginPath(); ctx.moveTo(w / 2, sy + rollOff * 0.3); ctx.lineTo(w / 2 + 6, sy + rollOff * 0.3); ctx.lineTo(w / 2, sy + 4 + rollOff * 0.3); ctx.closePath(); ctx.fill();
        }
      } else if (p.kind === 'log') {
        ctx.rotate(ang);
        ctx.fillStyle = '#a16207'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.6;
        ctx.fillRect(-8, -3.5, 16, 7); ctx.strokeRect(-8, -3.5, 16, 7);
      } else if (p.kind === 'gravity') {
        drawCircleShot('#6b21a8', '#c084fc', p.r, 2);
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'orb_roll') {
        drawCircleShot('rgba(45, 212, 191, 0.35)', '#2dd4bf', p.r, 2.6);
        ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'orb') {
        drawCircleShot('#5eead4', '#0f766e', p.r, 1.6);
      } else if (p.kind === 'hive') {
        ctx.rotate(ang);
        ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(8, 0); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'flame') {
        drawCircleShot('#fb923c', '#dc2626', p.r, 1.6);
      } else if (p.kind === 'mirror') {
        ctx.rotate(ang);
        ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(0, -3.5); ctx.lineTo(8, 0); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'boulder') {
        drawCircleShot('#475569', '#0f172a', p.r, 2);
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.25, p.r * 0.3, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'wind_arrow') {
        ctx.rotate(ang);
        ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = '#10b981'; ctx.strokeStyle = '#064e3b'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(4, -7); ctx.lineTo(7, 0); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'wind') {
        ctx.rotate(ang);
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(3, -3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'magnet') {
        drawCircleShot('#ef4444', '#1d4ed8', p.r, 2);
        ctx.fillStyle = '#93c5fd'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'ink' || p.kind === 'ink_drop') {
        drawCircleShot('#1e1b4b', '#6366f1', p.r, 1.8);
      } else if (p.kind === 'blades') {
        ctx.rotate((p.x + p.y) * 0.08);
        ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (p.r + 4), Math.sin(a) * (p.r + 4));
          ctx.lineTo(Math.cos(a + 0.4) * 3, Math.sin(a + 0.4) * 3);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'chrono') {
        ctx.rotate(ang);
        ctx.fillStyle = '#22d3ee'; ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(0, -4); ctx.lineTo(8, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'brawler') {
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.78)'; ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r, -1.1, 1.1); ctx.arc(-5, 0, p.r * 0.75, 1.1, -1.1, true); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'bard') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.3)'; ctx.strokeStyle = '#059669'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#065f46'; ctx.fillText('', 0, 0);
      } else {
        drawCircleShot(p.crit ? '#facc15' : p.color, p.crit ? '#b45309' : '#2d2638', p.r, 1.5);
      }
      ctx.restore();
    });

    (snap.fighters || []).forEach(f => {
      if (!f.alive || f.orbitalAngle === null || f.orbitalAngle === undefined) return;
      for (let k = 0; k < 3; k++) {
        const a = f.orbitalAngle + (k * Math.PI * 2) / 3;
        const bx = f.x + Math.cos(a) * 48, by = f.y + Math.sin(a) * 48;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(a * 2.5);
        ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let t = 0; t < 6; t++) {
          const sa = (t * Math.PI) / 3, sr = t % 2 === 0 ? 12 : 6;
          t === 0 ? ctx.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr) : ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    });
  }

  App.drawProjectiles = drawProjectiles;
})();
