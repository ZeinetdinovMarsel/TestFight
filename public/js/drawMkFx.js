(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, Shared } = App;
  const { clamp } = Shared;
  const INK = '#261e30';
  const walkPhases = new Map();

  function stepWalkPhase(id, vx, dt) {
    const prev = walkPhases.get(id) || 0;
    const next = prev + (Math.abs(vx) > 25 ? (Math.abs(vx) / 36) * dt : 2.2 * dt);
    walkPhases.set(id, next);
    return next;
  }

  function drawProjectile(pr, nowSec) {
    const dir = pr.vx >= 0 ? 1 : -1;
    ctx.save();
    if (pr.kind === 'pull') {
      // Golden ninja chain spear connected from throw point
      const x0 = Number.isFinite(pr.x0) ? pr.x0 : pr.x - dir * 120;
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3; ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(x0, pr.y); ctx.lineTo(pr.x, pr.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fef08a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pr.x + dir * 16, pr.y); ctx.lineTo(pr.x - dir * 10, pr.y - 8); ctx.lineTo(pr.x - dir * 10, pr.y + 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (pr.kind === 'freeze') {
      ctx.translate(pr.x, pr.y); ctx.rotate(nowSec * 9 * dir);
      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, r = i % 2 ? 15 : 8;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (pr.kind === 'fan') {
      ctx.translate(pr.x, pr.y); ctx.rotate(nowSec * 18);
      ctx.fillStyle = '#f472b6'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        ctx.rotate(2.094);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -7); ctx.lineTo(14, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.translate(pr.x, pr.y);
      ctx.fillStyle = pr.col || '#7c3aed'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(nowSec * 20) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(-4, -3, 3, 0, Math.PI * 2); ctx.arc(4, -3, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawFightFx(e) {
    ctx.save(); ctx.globalAlpha = clamp(e.ttl * 2.5, 0, 1);
    if (e.kind === 'bolt') {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(e.x, 80); ctx.lineTo(e.x - 18, 250); ctx.lineTo(e.x + 16, 375); ctx.lineTo(e.x, e.y); ctx.stroke();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(e.x + 6, 80); ctx.lineTo(e.x - 10, 260); ctx.lineTo(e.x + 12, 390); ctx.lineTo(e.x, e.y); ctx.stroke();
    } else if (e.kind === 'wave') {
      ctx.strokeStyle = e.col || '#dc2626'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1 - e.ttl), 0, Math.PI * 2); ctx.stroke();
    } else if (e.kind === 'slash') {
      const dir = e.dir || 1;
      ctx.translate(e.x, e.y); ctx.scale(dir, 1);
      ctx.strokeStyle = e.col || '#fde047'; ctx.lineWidth = e.heavy ? 7 : 4.5;
      ctx.beginPath(); ctx.arc(-10, 0, e.heavy ? 48 : 38, -1.1, 0.9); ctx.stroke();
    } else if (e.kind === 'flame') {
      const dir = e.dir || 1;
      ctx.translate(e.x, e.y); ctx.scale(dir, 1);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#f97316' : '#facc15';
        ctx.beginPath(); ctx.arc(i * 18, Math.sin(i * 2) * 10, 20 - i * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.kind === 'spark' || e.kind === 'shield') {
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = e.col || '#f97316'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + e.ttl * 6;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); ctx.stroke();
      }
    } else if (e.kind === 'text') {
      ctx.font = 'bold 18px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(e.text, e.x, e.y);
      ctx.fillStyle = e.col || '#dc2626'; ctx.fillText(e.text, e.x, e.y);
    }
    ctx.restore();
  }

  function drawParallelArenasStrip(snap) {
    const arenas = snap.arenas || [];
    if (arenas.length <= 1) return;
    const cardW = Math.min(240, 1000 / arenas.length - 8);
    const startX = 560 - (arenas.length * (cardW + 8)) * 0.5 + cardW * 0.5;
    arenas.forEach((ar, i) => {
      const cx = startX + i * (cardW + 8), cy = 576;
      const cur = i === snap.arenaIdx;
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = cur ? '#fef08a' : '#fffdf4';
      ctx.strokeStyle = cur ? '#dc2626' : INK; ctx.lineWidth = cur ? 2.6 : 1.6;
      ctx.beginPath(); ctx.roundRect(-cardW * 0.5, -18, cardW, 36, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      const status = ar.phase === 'FINISHED' ? `Поб: ${ar.winnerName}` : `${ar.aHp} vs ${ar.bHp}`;
      ctx.fillText(`Арена ${i + 1}: ${ar.aName.slice(0, 6)}-${ar.bName.slice(0, 6)} (${status})`, 0, 4, cardW - 10);
      ctx.restore();
    });
  }

  App.mkFx = { stepWalkPhase, drawProjectile, drawFightFx, drawParallelArenasStrip };
})();
