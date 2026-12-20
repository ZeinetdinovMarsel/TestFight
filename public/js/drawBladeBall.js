(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { BLADE_CFG } = Shared;
  const C = BLADE_CFG;
  const INK = '#261e30';
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 8) => {
    ctx.save(); ctx.fillStyle = col;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, rad); else ctx.rect(cx - w * 0.5, cy - h * 0.5, w, h);
    ctx.fill(); ctx.restore();
    if (App.drawPencilBox) App.drawPencilBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 940, INK, 2.4, 10);
    tape(52, 16, 28, -0.32); tape(1068, 16, 28, 0.32);
    ctx.save();
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = snap.activeEvent ? '#dc2626' : INK;
    ctx.fillText(`МЯЧ-РИКОШЕТ  |  ${snap.activeEvent ? 'ИВЕНТ!' : 'BLADE BALL'}`, 48, 39);
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.banner || '', 48, 62, 820);
    const tl = Math.max(0, Number(snap.timeLeft) || 0);
    const pulse = tl <= 10 ? 1 + Math.sin(now * 10) * 0.06 : 1;
    ctx.save(); ctx.translate(1018, 44); ctx.scale(pulse, pulse);
    box(0, 0, 104, 42, tl <= 10 ? '#fee2e2' : '#dcfce7', 941, INK, 2.1, 8);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = tl <= 10 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawArena() {
    ctx.save();
    ctx.fillStyle = 'rgba(203,213,225,0.45)';
    ctx.beginPath(); ctx.arc(C.CX, C.CY + 7, C.ARENA_R + 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffdf5'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(C.CX, C.CY, C.ARENA_R + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(100,116,139,0.28)'; ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(C.CX, C.CY, C.ARENA_R * 0.65, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(C.CX, C.CY, C.ARENA_R * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (App.sketchIcons && App.sketchIcons.getHatchPattern) {
      const pat = App.sketchIcons.getHatchPattern(ctx, 'rgba(38,30,48,0.06)', 12);
      if (pat) {
        ctx.fillStyle = pat;
        ctx.beginPath(); ctx.arc(C.CX, C.CY, C.ARENA_R, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPlayersAndBalls(snap, now) {
    const pMap = new Map((snap.players || []).map(p => [p.id, p]));
    const balls = snap.balls || [];

    // Draw dashed red targeting lines from ball to victim
    for (const b of balls) {
      const tgt = pMap.get(b.targetId);
      if (!tgt || !tgt.alive) continue;
      const isMe = tgt.id === state.myId;
      const d = Math.hypot(b.x - tgt.x, b.y - tgt.y);
      ctx.save();
      ctx.strokeStyle = isMe ? '#dc2626' : 'rgba(220,38,38,0.45)';
      ctx.lineWidth = isMe ? 3 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(tgt.x, tgt.y); ctx.stroke();
      ctx.setLineDash([]);
      if (isMe && d <= C.PARRY_RANGE + 35) {
        ctx.strokeStyle = d <= C.PARRY_RANGE ? '#f59e0b' : '#dc2626';
        ctx.lineWidth = 3 + Math.sin(now * 26) * 1.4;
        ctx.beginPath(); ctx.arc(tgt.x, tgt.y, C.PARRY_RANGE * 0.52, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Players
    for (const p of (snap.players || [])) {
      if (!p.alive) continue;
      const isMe = p.id === state.myId;
      const targeted = balls.some(b => b.targetId === p.id);
      ctx.save();
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 18, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (p.parryOn) {
        ctx.strokeStyle = '#0284c7'; ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, C.PLAYER_R + 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (targeted) {
        ctx.strokeStyle = `rgba(220,38,38,${0.65 + Math.sin(now * 16) * 0.3})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, C.PLAYER_R + 9, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = p.flash ? '#fde047' : p.color;
      ctx.strokeStyle = isMe ? '#0284c7' : INK; ctx.lineWidth = isMe ? 3.2 : 2.3;
      ctx.beginPath(); ctx.arc(p.x, p.y, C.PLAYER_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath(); ctx.arc(p.x, p.y - 3, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(p.x - 3, p.y - 4, 1.8, 0, Math.PI * 2); ctx.arc(p.x + 3, p.y - 4, 1.8, 0, Math.PI * 2); ctx.fill();
      const lbl = isMe ? 'ТЫ' : String(p.name || '').replace(/^\[Бот\]\s*/i, '').slice(0, 8);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = targeted ? '#b91c1c' : INK;
      ctx.fillText(lbl, p.x, p.y - 26);
      ctx.restore();
    }

    // Homing balls with comet trail
    for (const b of balls) {
      const alpha = b.ghost ? (0.28 + Math.abs(Math.sin(now * 12)) * 0.4) : 1;
      ctx.save(); ctx.globalAlpha = alpha;
      const tr = b.trail || [];
      for (let i = 0; i < tr.length; i++) {
        const f = (i + 1) / (tr.length + 1);
        ctx.fillStyle = b.speed > 450 ? `rgba(220,38,38,${f * 0.55})` : `rgba(249,115,22,${f * 0.5})`;
        ctx.beginPath(); ctx.arc(tr[i][0], tr[i][1], C.BALL_R * f * 0.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = b.speed > 450 ? '#ef4444' : '#f97316';
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(b.x, b.y, C.BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(b.x - 4, b.y - 4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawSidebar(snap) {
    box(938, 374, 292, 566, '#fffdf4', 945, INK, 2.4, 10);
    tape(836, 94, 26, -0.3); tape(1040, 94, 26, 0.3);
    ctx.save();
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ИГРОКИ И ОТБИВЫ', 938, 122);
    const list = [...(snap.players || [])].sort((a, b) => (a.alive !== b.alive ? (a.alive ? -1 : 1) : b.score - a.score));
    const show = list.slice(0, 12), step = show.length > 8 ? 37 : 44, rh = show.length > 8 ? 32 : 38;
    show.forEach((p, i) => {
      const ry = 138 + i * step;
      ctx.fillStyle = !p.alive ? 'rgba(254,202,202,0.72)' : (p.id === state.myId ? 'rgba(186,230,253,0.78)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = !p.alive ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(808, ry, 260, rh, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(824, ry + rh * 0.5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 13), 838, ry + rh * 0.48, 140);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(p.alive ? `Парри: ${p.parries} · Фраги: ${p.kills}` : 'ВЫБИТ', 838, ry + rh * 0.85, 140);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
      ctx.fillStyle = p.alive ? '#15803d' : '#b91c1c';
      ctx.fillText(`${p.score}`, 1058, ry + rh * 0.6);
    });
    const maxSpd = Math.max(0, ...(snap.balls || []).map(b => b.speed || 0));
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b91c1c';
    ctx.fillText(`Скорость мяча: ${maxSpd}`, 938, 616);
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText('WASD — ход · [Пробел / ЛКМ] — Парри', 938, 638);
    ctx.restore();
  }

  App.drawBladeBallScene = function drawBladeBallScene(snap) {
    if (!snap || snap.mode !== 'blade_ball') return;
    const now = performance.now() / 1000;
    drawTopBanner(snap, now);
    drawArena();
    drawPlayersAndBalls(snap, now);
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, pp.ttl * 1.4));
      ctx.font = 'bold 18px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = pp.color || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    drawSidebar(snap);
  };
})();
