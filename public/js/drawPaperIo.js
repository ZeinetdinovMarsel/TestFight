(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { PAPER_CFG, decodeRle } = Shared;
  const C = PAPER_CFG;
  const TOTAL = C.COLS * C.ROWS;
  const INK = '#2c2535';
  const pk = () => App.pencilKit || {};
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 6) => {
    if (pk().sketchBox) return pk().sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
    ctx.fillStyle = col; ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h); }
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 910, INK, 2.4, 8);
    tape(52, 16, 28, -0.32); tape(1068, 16, 28, 0.32);
    ctx.save();
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText('ЗАХВАТ ТЕТРАДКИ  |  PAPER.IO', 48, 39);
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.banner || '', 48, 62, 820);
    const tl = Math.max(0, Number(snap.timeLeft) || 0);
    const pulse = tl <= 10 ? 1 + Math.sin(now * 10) * 0.06 : 1;
    ctx.save(); ctx.translate(1018, 44); ctx.scale(pulse, pulse);
    box(0, 0, 104, 42, tl <= 10 ? '#fee2e2' : '#dcfce7', 911, INK, 2.1, 6);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = tl <= 10 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawGrid(snap, now) {
    const bw = C.COLS * C.TILE, bh = C.ROWS * C.TILE;
    box(C.OX + bw * 0.5, C.OY + bh * 0.5 + 4, bw + 14, bh + 14, '#cbd5e1', 912, INK, 2.6, 6);
    ctx.save();
    ctx.fillStyle = '#fffdf5'; ctx.fillRect(C.OX, C.OY, bw, bh);

    // Notebook graph lines
    ctx.strokeStyle = 'rgba(100,116,139,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= C.COLS; c++) { const x = C.OX + c * C.TILE; ctx.moveTo(x, C.OY); ctx.lineTo(x, C.OY + bh); }
    for (let r = 0; r <= C.ROWS; r++) { const y = C.OY + r * C.TILE; ctx.moveTo(C.OX, y); ctx.lineTo(C.OX + bw, y); }
    ctx.stroke();

    const bySlot = new Map((snap.players || []).map(p => [p.slot, p]));
    const owners = decodeRle(snap.ownerRle, TOTAL);
    const trails = decodeRle(snap.trailRle, TOTAL);
    const hatch = App.sketchIcons && App.sketchIcons.getHatchPattern ? App.sketchIcons.getHatchPattern(ctx, 'rgba(44,37,53,0.28)', 6) : null;

    // Claimed territories with dense pencil cross-hatching & inked outer borders
    for (let i = 0; i < TOTAL; i++) {
      const s = owners[i];
      if (!s) continue;
      const p = bySlot.get(s);
      if (!p) continue;
      const x = C.OX + (i % C.COLS) * C.TILE, y = C.OY + Math.floor(i / C.COLS) * C.TILE;
      ctx.globalAlpha = 0.62; ctx.fillStyle = p.color; ctx.fillRect(x, y, C.TILE, C.TILE);
    }
    if (hatch) {
      ctx.globalAlpha = 0.72; ctx.fillStyle = hatch;
      ctx.beginPath();
      for (let i = 0; i < TOTAL; i++) {
        if (!owners[i]) continue;
        ctx.rect(C.OX + (i % C.COLS) * C.TILE, C.OY + Math.floor(i / C.COLS) * C.TILE, C.TILE, C.TILE);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 0.85; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < TOTAL; i++) {
      const s = owners[i];
      if (!s) continue;
      const c = i % C.COLS, r = Math.floor(i / C.COLS);
      const x = C.OX + c * C.TILE, y = C.OY + r * C.TILE;
      if (r === 0 || owners[i - C.COLS] !== s) { ctx.moveTo(x, y); ctx.lineTo(x + C.TILE, y); }
      if (r === C.ROWS - 1 || owners[i + C.COLS] !== s) { ctx.moveTo(x, y + C.TILE); ctx.lineTo(x + C.TILE, y + C.TILE); }
      if (c === 0 || owners[i - 1] !== s) { ctx.moveTo(x, y); ctx.lineTo(x, y + C.TILE); }
      if (c === C.COLS - 1 || owners[i + 1] !== s) { ctx.moveTo(x + C.TILE, y); ctx.lineTo(x + C.TILE, y + C.TILE); }
    }
    ctx.stroke();

    // Open trails (hand-sketched wet ink dabs)
    ctx.globalAlpha = 0.92 + Math.sin(now * 10) * 0.06;
    for (let i = 0; i < TOTAL; i++) {
      const t = trails[i];
      if (!t) continue;
      const p = bySlot.get(t);
      if (!p) continue;
      const cx = C.OX + (i % C.COLS + 0.5) * C.TILE, cy = C.OY + (Math.floor(i / C.COLS) + 0.5) * C.TILE;
      if (pk().sketchCircle) pk().sketchCircle(ctx, cx, cy, C.TILE * 0.44, p.color, INK, 1.4, i);
      else { ctx.fillStyle = p.color; ctx.fillRect(cx - 7, cy - 7, 14, 14); }
    }
    ctx.globalAlpha = 1;

    // Pickups
    for (const u of (snap.pickups || [])) {
      const px = C.OX + (u.c + 0.5) * C.TILE, py = C.OY + (u.r + 0.5) * C.TILE + Math.sin(now * 6 + u.id) * 2;
      if (pk().sketchCircle) pk().sketchCircle(ctx, px, py, 10, '#fffdf4', u.kind === 'speed' ? '#0284c7' : '#0d9488', 2.4, 915 + u.id);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = u.kind === 'speed' ? '#0284c7' : '#0d9488';
      ctx.fillText(u.kind === 'speed' ? 'С' : 'Щ', px, py + 4);
    }

    // Hand-drawn players
    for (const p of (snap.players || [])) {
      if (!p.alive) continue;
      const isMe = p.id === state.myId;
      if (p.shield && pk().sketchCircle) pk().sketchCircle(ctx, p.x, p.y, 18, null, '#0d9488', 2.5, 920 + p.slot);
      box(p.x, p.y, 22, 22, p.color, 925 + p.slot, isMe ? '#0284c7' : INK, isMe ? 2.8 : 2.1, 5);
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath(); ctx.arc(p.x - 3.5, p.y - 2, 2.6, 0, Math.PI * 2); ctx.arc(p.x + 3.5, p.y - 2, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(p.x - 3.5, p.y - 2, 1.2, 0, Math.PI * 2); ctx.arc(p.x + 3.5, p.y - 2, 1.2, 0, Math.PI * 2); ctx.fill();
      const lbl = isMe ? 'ТЫ' : String(p.name || '').replace(/^\[Бот\]\s*/i, '').slice(0, 8);
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 3; ctx.strokeText(lbl, p.x, p.y - 16);
      ctx.fillStyle = isMe ? '#0369a1' : INK; ctx.fillText(lbl, p.x, p.y - 16);
    }

    if (pk().sketchRectStroke) pk().sketchRectStroke(ctx, C.OX, C.OY, bw, bh, INK, 2.6, 912);
    ctx.restore();
  }

  function drawSidebar(snap) {
    box(988, 372, 224, 540, '#fffdf4', 918, INK, 2.4, 8);
    tape(914, 106, 24, -0.3); tape(1062, 106, 24, 0.3);
    ctx.save();
    ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ЗАХВАТ ЛИСТА (%)', 988, 132);
    const list = [...(snap.players || [])].sort((a, b) => b.pct - a.pct || b.kills - a.kills);
    const show = list.slice(0, 12), step = show.length > 8 ? 35 : 42, rh = show.length > 8 ? 30 : 36;
    const dangerId = list.length > 1 ? list[list.length - 1].id : null;
    show.forEach((p, i) => {
      const ry = 148 + i * step, isLast = p.id === dangerId;
      const bg = isLast ? '#fee2e2' : (p.id === state.myId ? '#e0f2fe' : '#f8fafc');
      box(988, ry + rh * 0.5, 200, rh, bg, 930 + i, isLast ? '#dc2626' : '#64748b', 1.6, 5);
      if (pk().sketchCircle) pk().sketchCircle(ctx, 902, ry + rh * 0.5, 5.5, p.color, INK, 1.4, 940 + i);
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 10), 914, ry + rh * 0.45, 110);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(p.alive ? `Срезы: ${p.kills}` : `Возрожд. ${p.respawn}с`, 914, ry + rh * 0.85, 110);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
      ctx.fillStyle = isLast ? '#b91c1c' : '#15803d';
      ctx.fillText(`${p.pct.toFixed(1)}%`, 1078, ry + rh * 0.6);
    });
    ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
    ctx.fillText('WASD / Стрелки / Клик', 988, 608);
    ctx.fillText('С — спринт · Щ — щит', 988, 625);
    ctx.restore();
  }

  App.drawPaperIoScene = function drawPaperIoScene(snap) {
    if (!snap || snap.mode !== 'paper_io') return;
    const now = performance.now() / 1000;
    drawTopBanner(snap, now);
    drawGrid(snap, now);
    drawSidebar(snap);
  };
})();
