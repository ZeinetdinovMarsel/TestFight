(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { BOMBER_CFG, BOMBER_POWERUPS } = Shared;
  const C = BOMBER_CFG;
  const INK = '#261e30';
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 6, solid = false) => {
    if (solid) {
      ctx.save(); ctx.fillStyle = col;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, rad); else ctx.rect(cx - w * 0.5, cy - h * 0.5, w, h);
      ctx.fill(); ctx.restore();
    }
    if (App.drawPencilBox) return App.drawPencilBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
    ctx.fillStyle = col; ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h); }
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);

  function parseGrid(str) {
    return typeof str === 'string' && str.length ? str.split('|') : [];
  }

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 960, INK, 2.4, 10, true);
    tape(52, 16, 28, -0.32); tape(1068, 16, 28, 0.32);
    ctx.save();
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = snap.sdActive ? '#dc2626' : INK;
    ctx.fillText(`БУМ-КЛЕТКА  |  ${snap.sdActive ? 'ЛАСТИК СТИРАЕТ ПОЛЕ!' : 'КЛАССИЧЕСКИЙ БОМБЕРМЕН'}`, 48, 39);
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.banner || '', 48, 62, 820);

    const tl = Math.max(0, Number(snap.timeLeft) || 0);
    const hot = snap.sdActive || tl <= 10;
    const pulse = hot ? 1 + Math.sin(now * 10) * 0.06 : 1;
    ctx.save(); ctx.translate(1018, 44); ctx.scale(pulse, pulse);
    box(0, 0, 104, 42, hot ? '#fee2e2' : '#dcfce7', 961, INK, 2.1, 8, true);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = hot ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawBoard(rows) {
    const bw = C.COLS * C.TILE, bh = C.ROWS * C.TILE;
    box(C.OX + bw * 0.5, C.OY + bh * 0.5 + 4, bw + 16, bh + 16, '#cbd5e1', 962, INK, 2.6, 8, true);
    box(C.OX + bw * 0.5, C.OY + bh * 0.5, bw + 6, bh + 6, '#f8fafc', 963, INK, 2.2, 6, true);

    // Subtle checkerboard notebook floor
    for (let r = 0; r < C.ROWS; r++) {
      for (let c = 0; c < C.COLS; c++) {
        const tx = C.OX + c * C.TILE, ty = C.OY + r * C.TILE;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#fffdf5' : '#f1f5f9';
        ctx.fillRect(tx, ty, C.TILE, C.TILE);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)'; ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, C.TILE, C.TILE);
      }
    }

    // Draw walls, crates & sudden-death pink eraser blocks
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '0') continue;
        const cx = C.OX + (c + 0.5) * C.TILE, cy = C.OY + (r + 0.5) * C.TILE;
        if (ch === '1') {
          box(cx, cy + 4, C.TILE - 3, C.TILE - 3, '#475569', 964, INK, 2, 5);
          box(cx, cy - 2, C.TILE - 5, C.TILE - 7, '#94a3b8', 965, INK, 1.9, 5);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(cx - 17, cy - 17); ctx.lineTo(cx + 15, cy - 17); ctx.stroke();
        } else if (ch === '2') {
          box(cx, cy + 3, C.TILE - 5, C.TILE - 5, '#b45309', 966, INK, 1.8, 4);
          box(cx, cy - 2, C.TILE - 7, C.TILE - 8, '#f5c181', 967, INK, 1.9, 4);
          ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx - 15, cy - 14); ctx.lineTo(cx + 15, cy + 10);
          ctx.moveTo(cx + 15, cy - 14); ctx.lineTo(cx - 15, cy + 10);
          ctx.stroke();
        } else if (ch === '3') {
          box(cx, cy + 4, C.TILE - 2, C.TILE - 2, '#be123c', 968, INK, 2.1, 6);
          box(cx, cy - 3, C.TILE - 4, C.TILE - 6, '#fda4af', 969, INK, 2.0, 6);
          ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
          ctx.fillStyle = '#881337'; ctx.fillText('СТЕР', cx, cy + 2);
        }
      }
    }
  }

  function drawPowerups(powerups, now) {
    for (const u of (powerups || [])) {
      const def = BOMBER_POWERUPS[u.kind] || BOMBER_POWERUPS.bomb;
      const cx = C.OX + (u.c + 0.5) * C.TILE;
      const cy = C.OY + (u.r + 0.5) * C.TILE + Math.sin(now * 6 + u.c + u.r) * 3;
      ctx.save();
      ctx.fillStyle = 'rgba(255,253,244,0.92)'; ctx.strokeStyle = def.color; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(cx - 17, cy - 17, 34, 34, 8); ctx.fill(); ctx.stroke();
      const ico = u.kind === 'bomb' ? 'bomb' : u.kind === 'fire' ? 'lightning' : u.kind === 'shield' ? 'shield' : u.kind === 'speed' ? 'star' : 'bolt';
      drawIco(ico, cx, cy - 4, 9, def.color);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = def.color; ctx.fillText(def.label, cx, cy + 13);
      ctx.restore();
    }
  }

  function drawBombs(bombs, now) {
    for (const b of (bombs || [])) {
      const frac = Math.max(0, b.fuse / (b.maxFuse || C.FUSE_SEC));
      const pulse = 1 + Math.sin(now * (frac < 0.35 ? 28 : 12)) * (frac < 0.35 ? 0.16 : 0.08);
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 15, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = frac < 0.3 ? '#dc2626' : '#334155';
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 2, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(-5, -4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(4, -13); ctx.quadraticCurveTo(10, -24, 15, -18); ctx.stroke();
      ctx.fillStyle = Math.sin(now * 36) > 0 ? '#fde047' : '#f97316';
      ctx.beginPath(); ctx.arc(15, -18, 4.5 + (1 - frac) * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawFlames(flames, now) {
    for (const f of (flames || [])) {
      const cx = C.OX + (f.c + 0.5) * C.TILE, cy = C.OY + (f.r + 0.5) * C.TILE;
      const alpha = Math.max(0.25, f.t);
      ctx.save(); ctx.globalAlpha = alpha;
      const s = C.TILE * (0.78 + Math.sin(now * 40 + f.c) * 0.1);
      const w = f.dir === 'h' ? C.TILE + 4 : s;
      const h = f.dir === 'v' ? C.TILE + 4 : s;
      ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.roundRect(cx - w * 0.3, cy - h * 0.3, w * 0.6, h * 0.6, 8); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayers(players, now) {
    const sorted = [...(players || [])].filter(p => p.alive).sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (p.invuln && Math.floor(now * 16) % 2 === 0) continue;
      const isMe = p.id === state.myId;
      const bob = Math.sin(now * 8 + p.x * 0.05) * 1.8;
      ctx.save();
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      box(p.x, p.y + 2 - bob, 24, 24, p.color, 970, isMe ? '#0284c7' : INK, isMe ? 2.8 : 2.1, 8);
      box(p.x, p.y - 13 - bob, 22, 16, '#fffdf4', 971, INK, 2, 6);
      const exOff = (p.dirX || 0) * 2.5, eyOff = (p.dirY || 0) * 1.2;
      for (const ex of [-4, 4]) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.x + ex, p.y - 13 - bob, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x + ex + exOff * 0.45, p.y - 13 - bob + eyOff * 0.45, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (p.shield) {
        ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(p.x, p.y - 4 - bob, 22, 0, Math.PI * 2); ctx.stroke();
      }
      const lbl = isMe ? 'ТЫ' : String(p.name || '').replace(/^\[Бот\]\s*/i, '').slice(0, 8);
      ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      const tw = Math.min(64, lbl.length * 6.8 + 8);
      ctx.fillStyle = 'rgba(255,253,244,0.88)';
      ctx.fillRect(p.x - tw * 0.5, p.y - 36 - bob, tw, 13);
      ctx.fillStyle = isMe ? '#0369a1' : INK;
      ctx.fillText(lbl, p.x, p.y - 26 - bob);
      ctx.restore();
    }
  }

  function drawSidebar(snap) {
    box(958, 375, 256, 566, '#fffdf4', 975, INK, 2.4, 10, true);
    tape(868, 95, 26, -0.3); tape(1048, 95, 26, 0.3);
    ctx.save();
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ИГРОКИ НА ПОЛЕ', 958, 122);

    const list = [...(snap.players || [])].sort((a, b) => (a.alive !== b.alive ? (a.alive ? -1 : 1) : b.score - a.score));
    const show = list.slice(0, 12);
    const step = show.length > 8 ? 37 : 44, rh = show.length > 8 ? 32 : 38;
    show.forEach((p, i) => {
      const ry = 136 + i * step;
      ctx.fillStyle = !p.alive ? 'rgba(254,202,202,0.72)' : (p.id === state.myId ? 'rgba(186,230,253,0.78)' : 'rgba(241,245,249,0.92)');
      ctx.strokeStyle = !p.alive ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(844, ry, 228, rh, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(858, ry + rh * 0.5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 12), 870, ry + rh * 0.45, 126);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      const stats = p.alive ? `Б:${p.maxBombs} О:${p.range}${p.canKick ? ' П' : ''}${p.shield ? ' Щ' : ''}` : 'ВЫБЫЛ';
      ctx.fillText(stats, 870, ry + rh * 0.85, 130);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
      ctx.fillStyle = p.alive ? '#15803d' : '#b91c1c';
      ctx.fillText(`${p.kills}ф · ${p.score}`, 1062, ry + rh * 0.6);
    });

    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
    ctx.fillText('WASD — ход · Пробел — бомба', 958, 626);
    ctx.fillText('+Б бомба · +О огонь · +С ск.', 958, 643);
    ctx.restore();
  }

  App.drawBombermanScene = function drawBombermanScene(snap) {
    if (!snap || snap.mode !== 'bomberman') return;
    const now = performance.now() / 1000;
    const rows = parseGrid(snap.grid);
    drawTopBanner(snap, now);
    drawBoard(rows);
    drawPowerups(snap.powerups, now);
    drawFlames(snap.flames, now);
    drawBombs(snap.bombs, now);
    drawPlayers(snap.players, now);
    drawSidebar(snap);
  };
})();
