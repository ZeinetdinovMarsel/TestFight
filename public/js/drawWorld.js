(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { OBSTACLES, JUMP_PADS, clamp } = Shared;

  function drawJumpPads(now) {
    const pads = (state.currentMap && state.currentMap.jumpPads) || JUMP_PADS;
    pads.forEach(pad => {
      const ang = Math.atan2(pad.targetY - pad.y, pad.targetX - pad.x);
      const pulse = Math.sin(now * 6) * 2.5;
      ctx.save(); ctx.translate(pad.x, pad.y);
      ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, pad.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 14 + pulse * 0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(ang); ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.moveTo(10 + pulse, 0); ctx.lineTo(-2 + pulse, -7); ctx.lineTo(-2 + pulse, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  function drawBoostPads(now) {
    const pads = (state.currentMap && state.currentMap.boostPads) || [];
    pads.forEach(bp => {
      ctx.save(); ctx.translate(bp.x, bp.y); ctx.rotate(bp.angle);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)'; ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(-22, -16, 44, 32, 8); ctx.fill(); ctx.stroke();
      const shift = (now * 24) % 10;
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2.5;
      for (let x = -14; x <= 6; x += 10) {
        ctx.beginPath(); ctx.moveTo(x + shift * 0.4, -8); ctx.lineTo(x + 7 + shift * 0.4, 0); ctx.lineTo(x + shift * 0.4, 8); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawPortals(now) {
    const portals = (state.currentMap && state.currentMap.portals) || [];
    portals.forEach(pt => {
      ctx.save(); ctx.translate(pt.x, pt.y);
      ctx.fillStyle = 'rgba(139, 92, 246, 0.22)';
      ctx.beginPath(); ctx.arc(0, 0, pt.r + 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pt.color || '#7c3aed'; ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]); ctx.lineDashOffset = -now * 38;
      ctx.beginPath(); ctx.arc(0, 0, pt.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, 8 + Math.sin(now * 6) * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawWobblyZone(r, count, wobbleFn, fill, stroke, lw = 2) {
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count, rr = r * wobbleFn(a);
      i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  function drawZones(now) {
    const snap = state.latestSnap;
    if (!snap || !Array.isArray(snap.zones)) return;
    snap.zones.forEach(z => {
      ctx.save(); ctx.translate(z.x, z.y);
      if (z.kind === 'cheese') drawWobblyZone(z.r, 16, a => 0.9 + Math.sin(a * 4 + now * 2) * 0.1, 'rgba(250, 204, 21, 0.38)', '#d97706');
      else if (z.kind === 'ice') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.45)'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 4]); ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('', 0, 0);
      } else if (z.kind === 'whiteout') {
        ctx.setLineDash([6, 4]);
        drawWobblyZone(z.r, 14, a => 0.88 + Math.cos(a * 3 + z.id) * 0.12, 'rgba(248, 250, 252, 0.85)', '#94a3b8');
      } else if (z.kind === 'tack') {
        ctx.fillStyle = '#bfdbfe'; ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -13); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
      } else if (z.kind === 'mine') {
        const isFriendly = state.isSpectator || z.ownerId === state.myId;
        ctx.globalAlpha = isFriendly ? 0.9 : 0.38;
        ctx.strokeStyle = z.armed ? '#dc2626' : '#9ca3af'; ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        if (isFriendly) {
          ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (Math.sin(now * 14) > 0) { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
        }
      } else if (z.kind === 'fire') {
        drawWobblyZone(z.r, 14, a => 0.86 + Math.sin(a * 5 + now * 9) * 0.14, 'rgba(249, 115, 22, 0.34)', '#ea580c');
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('[x2]', 0, Math.sin(now * 12) * 2);
      } else if (z.kind === 'bard') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)'; ctx.strokeStyle = '#059669'; ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]); ctx.lineDashOffset = now * 30;
        ctx.beginPath(); ctx.arc(0, 0, z.r + Math.sin(now * 8) * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('', 0, Math.sin(now * 6) * 3);
      } else if (z.kind === 'blackhole') {
        ctx.fillStyle = 'rgba(88, 28, 135, 0.32)'; ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#9333ea'; ctx.lineWidth = 2.2; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -now * 55;
        ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, z.r * 0.62, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(now * 10) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawBarrels() {
    const snap = state.latestSnap;
    if (!snap || !Array.isArray(snap.barrels)) return;
    snap.barrels.forEach(b => {
      if (!b.alive) {
        ctx.save(); ctx.strokeStyle = 'rgba(148,163,184,0.45)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        return;
      }
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(50, 40, 30, 0.16)'; ctx.beginPath(); ctx.ellipse(2, 16, b.r * 0.85, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.flash ? '#fef08a' : '#f8fafc'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(-14, -18, 28, 34, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-10, -24, 20, 7); ctx.strokeRect(-10, -24, 20, 7);
      ctx.fillStyle = '#dc2626'; ctx.font = 'bold 9px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillText('БУМ', 0, 3);
      if (b.hp < b.maxHp) {
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-16, -32, 32, 4);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-16, -32, 32 * clamp(b.hp / b.maxHp, 0, 1), 4);
      }
      ctx.restore();
    });
  }

  function drawObstacles() {
    const obstacles = (state.currentMap && state.currentMap.obstacles) || OBSTACLES;
    const eraserMap = new Map(((state.latestSnap && state.latestSnap.erasers) || []).map(e => [e.id, e]));
    obstacles.forEach(obs => {
      ctx.save();
      if (obs.kind === 'eraser') {
        const er = eraserMap.get(obs.id);
        if (er && !er.alive) {
          ctx.strokeStyle = 'rgba(244, 182, 194, 0.65)'; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.stroke();
          ctx.fillStyle = '#9ca3af'; ctx.font = '10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
          ctx.fillText(' стёрто', obs.x + obs.w / 2, obs.y + obs.h / 2 + 3);
          ctx.restore();
          return;
        }
        const ratio = er ? clamp(er.hp / Math.max(1, er.maxHp), 0.25, 1) : 1;
        const flash = er && er.flash;
        ctx.fillStyle = 'rgba(60, 50, 40, 0.14)'; ctx.beginPath(); ctx.roundRect(obs.x + 4, obs.y + 5, obs.w, obs.h, obs.r); ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#f4b6c2'; ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.clip();
        ctx.fillStyle = flash ? '#fef08a' : '#a2cbe0'; ctx.fillRect(obs.x + obs.w * (1 - 0.35 * ratio), obs.y, obs.w * 0.35 * ratio, obs.h); ctx.restore();
        ctx.strokeStyle = '#4e4856'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.stroke();
        ctx.fillStyle = '#4e4856'; ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.fillText('СТЁРКА', obs.x + obs.w * 0.36, obs.y + obs.h / 2 + 4);
        if (er && er.hp < er.maxHp) {
          ctx.fillStyle = '#e2e8f0'; ctx.fillRect(obs.x + 12, obs.y - 8, obs.w - 24, 4);
          ctx.fillStyle = '#ec4899'; ctx.fillRect(obs.x + 12, obs.y - 8, (obs.w - 24) * (er.hp / er.maxHp), 4);
        }
      } else if (obs.kind === 'ruler') {
        ctx.fillStyle = 'rgba(60, 50, 40, 0.14)'; ctx.beginPath(); ctx.roundRect(obs.x + 4, obs.y + 5, obs.w, obs.h, obs.r); ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(obs.x, obs.y, obs.w, obs.h, obs.r); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        if (obs.w > obs.h) {
          for (let tx = obs.x + 10; tx < obs.x + obs.w - 6; tx += 12) { ctx.moveTo(tx, obs.y); ctx.lineTo(tx, obs.y + 7); }
        } else {
          for (let ty = obs.y + 10; ty < obs.y + obs.h - 6; ty += 12) { ctx.moveTo(obs.x, ty); ctx.lineTo(obs.x + 7, ty); }
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(60, 50, 40, 0.15)'; ctx.beginPath(); ctx.arc(obs.cx + 4, obs.cy + 5, obs.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d1dce5'; ctx.beginPath(); ctx.arc(obs.cx, obs.cy, obs.radius, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = '#4e4856'; ctx.stroke();
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(obs.cx, obs.cy, obs.radius + 9, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#9db3c4'; ctx.fillRect(obs.cx - 12, obs.cy - 18, 24, 36); ctx.strokeRect(obs.cx - 12, obs.cy - 18, 24, 36);
        ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(obs.cx, obs.cy, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawPickups(now) {
    const snap = state.latestSnap;
    if (!snap) return;
    if (snap.pizzaBeacon) {
      const b = snap.pizzaBeacon, prog = 1 - (b.timer / b.maxTimer);
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.strokeStyle = b.mega ? '#dc2626' : '#d97706'; ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(now * 8) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.25; ctx.fillStyle = b.mega ? '#facc15' : '#fdba74';
      ctx.beginPath(); ctx.arc(0, 0, 30 * prog, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
      ctx.fillText(`[Заказ] ${b.timer.toFixed(1)}с`, 0, -34);
      ctx.restore();
    }
    (snap.pickups || []).forEach(pk => {
      const bob = Math.sin(now * 4 + pk.id) * 3;
      ctx.save(); ctx.translate(pk.x, pk.y + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 12 - bob * 0.5, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      if (pk.kind === 'star' || pk.kind === 'drop') {
        const outer = pk.kind === 'drop' ? 11 : 13, inner = outer * 0.48;
        ctx.fillStyle = pk.kind === 'drop' ? '#fde047' : '#fbbf24'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 === 0 ? outer : inner;
          i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        const badge = pk.kind === 'pizza' ? ['#fef3c7', '#92400e', 17, '18px', '[Заказ]']
          : pk.kind === 'coffee' ? ['#ede9fe', '#6d28d9', 15, '16px', ''] : ['#e0f2fe', '#0284c7', 15, '16px', ''];
        ctx.fillStyle = badge[0]; ctx.strokeStyle = badge[1]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, badge[2], 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = `${badge[3]} sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(badge[4], 0, 1);
      }
      ctx.restore();
    });
  }

  App.drawJumpPads = drawJumpPads; App.drawBoostPads = drawBoostPads; App.drawPortals = drawPortals;
  App.drawZones = drawZones; App.drawBarrels = drawBarrels; App.drawObstacles = drawObstacles; App.drawPickups = drawPickups;
})();
