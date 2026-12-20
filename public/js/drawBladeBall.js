(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { BLADE_CFG } = Shared;
  const C = BLADE_CFG;
  const INK = '#2c2535';
  const pk = () => App.pencilKit || {};
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 6) => {
    if (pk().sketchBox) return pk().sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
    ctx.fillStyle = col; ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h); }
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 940, INK, 2.4, 8);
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
    box(0, 0, 104, 42, tl <= 10 ? '#fee2e2' : '#dcfce7', 941, INK, 2.1, 6);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = tl <= 10 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawArena() {
    if (pk().sketchCircle) {
      pk().sketchCircle(ctx, C.CX, C.CY + 7, C.ARENA_R + 10, 'rgba(100,116,139,0.2)', null, 0, 940, 'rgba(44,37,53,0.16)', true);
      pk().sketchCircle(ctx, C.CX, C.CY, C.ARENA_R + 3, '#fffdf5', INK, 3.0, 941, 'rgba(44,37,53,0.11)', true);
      pk().sketchCircle(ctx, C.CX, C.CY, C.ARENA_R * 0.65, null, 'rgba(100,116,139,0.45)', 1.8, 942);
      pk().sketchCircle(ctx, C.CX, C.CY, C.ARENA_R * 0.30, null, 'rgba(217,119,6,0.45)', 1.8, 943);
    } else {
      ctx.fillStyle = '#fffdf5'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(C.CX, C.CY, C.ARENA_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  function drawPlayersAndBalls(snap, now) {
    const pMap = new Map((snap.players || []).map(p => [p.id, p]));
    const balls = snap.balls || [];

    for (const b of balls) {
      const tgt = pMap.get(b.targetId);
      if (!tgt || !tgt.alive) continue;
      const isMe = tgt.id === state.myId;
      const d = Math.hypot(b.x - tgt.x, b.y - tgt.y);
      ctx.save();
      ctx.setLineDash([8, 6]);
      if (pk().sketchLine) pk().sketchLine(ctx, b.x, b.y, tgt.x, tgt.y, isMe ? '#dc2626' : 'rgba(220,38,38,0.55)', isMe ? 2.8 : 2.0, Math.round(now * 6) + b.id, 1);
      ctx.setLineDash([]);
      if (isMe && d <= C.PARRY_RANGE + 35 && pk().sketchCircle) {
        pk().sketchCircle(ctx, tgt.x, tgt.y, C.PARRY_RANGE * 0.52, null, d <= C.PARRY_RANGE ? '#f59e0b' : '#dc2626', 2.8 + Math.sin(now * 24) * 1.1, 955);
      }
      ctx.restore();
    }

    for (const p of (snap.players || [])) {
      if (!p.alive) continue;
      const isMe = p.id === state.myId;
      const targeted = balls.some(b => b.targetId === p.id);
      ctx.save();
      ctx.fillStyle = 'rgba(44,37,53,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 18, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (p.parryOn && pk().sketchCircle) {
        pk().sketchCircle(ctx, p.x, p.y, C.PLAYER_R + 14, 'rgba(56,189,248,0.25)', '#0284c7', 3.0, 960, 'rgba(2,132,199,0.2)');
      } else if (targeted && pk().sketchCircle) {
        pk().sketchCircle(ctx, p.x, p.y, C.PLAYER_R + 9, null, '#dc2626', 2.6, 961 + Math.round(now * 4) % 3);
      }
      const pSeed = 965 + (p.name ? p.name.length : 1);
      if (pk().sketchCircle) {
        pk().sketchCircle(ctx, p.x, p.y, C.PLAYER_R, p.flash ? '#fde047' : p.color, isMe ? '#0284c7' : INK, isMe ? 3.2 : 2.3, pSeed, 'rgba(44,37,53,0.28)', true);
        pk().sketchCircle(ctx, p.x, p.y - 3, 9, '#fffdf4', INK, 1.8, pSeed + 5);
      } else {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, C.PLAYER_R, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(p.x - 3, p.y - 4, 1.8, 0, Math.PI * 2); ctx.arc(p.x + 3, p.y - 4, 1.8, 0, Math.PI * 2); ctx.fill();
      const lbl = isMe ? 'ТЫ' : String(p.name || '').replace(/^\[Бот\]\s*/i, '').slice(0, 8);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 3; ctx.strokeText(lbl, p.x, p.y - 26);
      ctx.fillStyle = targeted ? '#b91c1c' : INK; ctx.fillText(lbl, p.x, p.y - 26);
      ctx.restore();
    }

    for (const b of balls) {
      const alpha = b.ghost ? (0.28 + Math.abs(Math.sin(now * 12)) * 0.4) : 1;
      ctx.save(); ctx.globalAlpha = alpha;
      const tr = b.trail || [];
      for (let i = 1; i < tr.length; i++) {
        const f = i / tr.length;
        if (pk().sketchLine) pk().sketchLine(ctx, tr[i - 1][0], tr[i - 1][1], tr[i][0], tr[i][1], b.speed > 450 ? '#dc2626' : '#f97316', 3 + f * 9, i + b.id, 1);
      }
      if (pk().sketchCircle) {
        pk().sketchCircle(ctx, b.x, b.y, C.BALL_R, b.speed > 450 ? '#ef4444' : '#f97316', INK, 2.7, 990 + (Math.round(now * 8) % 3), 'rgba(124,45,18,0.38)', true);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(b.x - 4, b.y - 4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawSidebar(snap) {
    box(938, 374, 292, 566, '#fffdf4', 945, INK, 2.4, 8);
    tape(836, 94, 26, -0.3); tape(1040, 94, 26, 0.3);
    ctx.save();
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ИГРОКИ И ОТБИВЫ', 938, 122);
    const list = [...(snap.players || [])].sort((a, b) => (a.alive !== b.alive ? (a.alive ? -1 : 1) : b.score - a.score));
    const show = list.slice(0, 12), step = show.length > 8 ? 37 : 44, rh = show.length > 8 ? 32 : 38;
    show.forEach((p, i) => {
      const ry = 138 + i * step;
      const bg = !p.alive ? '#fee2e2' : (p.id === state.myId ? '#e0f2fe' : '#f8fafc');
      box(938, ry + rh * 0.5, 260, rh, bg, 946 + i, !p.alive ? '#dc2626' : '#64748b', 1.6, 5);
      if (pk().sketchCircle) pk().sketchCircle(ctx, 824, ry + rh * 0.5, 6, p.color, INK, 1.4, 950 + i);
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
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 3.5; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    drawSidebar(snap);
  };
})();
