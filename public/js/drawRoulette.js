(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { ROULETTE_CFG, ROULETTE_EVENTS, clamp } = Shared;
  const INK = '#261e30';
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
    if (App.pencilKit && App.pencilKit.sketchBox) { App.pencilKit.sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, 7); return; }
    const hw = w * 0.5, hh = h * 0.5;
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    ctx.save(); ctx.translate(cx, cy);
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(-hw, -hh, w, h);
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 9); ctx.stroke();
    }
    ctx.restore();
  }

  function pencilWedge(cx, cy, r, a0, a1, col, pat) {
    const pts = [[0, 0]];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const a = a0 + ((a1 - a0) * s) / steps;
      pts.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]);
    }
    ctx.save(); ctx.translate(cx, cy);
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col; ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1; ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.stroke();
    ctx.restore();
  }

  function drawBanner(snap, now) {
    ctx.save();
    pencilBox(560, 62, 1076, 92, '#fffdf4', 950, INK, 2.6);
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { PICK: 'ВЫБИРАЙ ПЛИТКУ', SPIN: 'КОЛЕСО КРУТИТСЯ!', RESOLVE: 'СОБЫТИЕ РАУНДА', TIEBREAKER: 'ДУЭЛЬ НА ДНЕ', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : INK;
    ctx.fillText(`КОЛЕСО ХАОСА  |  РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' [x2!]' : ''}  |  ${ph[snap.phase] || ''}`, 40, 48);

    const ev = snap.activeEvent;
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = ev && snap.phase === 'RESOLVE' ? (ev.color || '#dc2626') : '#475569';
    ctx.fillText((ev && snap.phase !== 'PICK' ? `${ev.name}: ` : '') + (snap.eventSummary || ''), 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.2 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    pencilBox(0, 0, 112, 48, left <= 1.2 ? '#fee2e2' : '#fef3c7', 951, INK, 2.2);
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.2 ? '#b91c1c' : '#b45309';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawFateWheel(snap, now) {
    const cx = 156, cy = 370, R = 132;
    const n = ROULETTE_EVENTS.length, seg = (Math.PI * 2) / n;
    ctx.save();
    // 2.5D Wheel drop shadow & rim
    ctx.fillStyle = 'rgba(38,30,48,0.2)';
    ctx.beginPath(); ctx.arc(cx + 4, cy + 12, R + 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy + 7, R + 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ROULETTE_EVENTS.forEach((ev, i) => {
      const a0 = -Math.PI * 0.5 + snap.wheelAngle + i * seg - seg * 0.5;
      const a1 = a0 + seg, mid = (a0 + a1) * 0.5;
      const lit = snap.activeEvent && snap.activeEvent.id === ev.id && snap.phase === 'RESOLVE';
      pencilWedge(cx, cy, R, a0, a1, lit ? '#fef08a' : ev.color, 960 + i);
      drawIco(ev.id, cx + Math.cos(mid) * R * 0.67, cy + Math.sin(mid) * R * 0.67, lit ? 16 : 12.5, '#fffdf4');
      // Brass rim peg
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a0) * (R + 2), cy + Math.sin(a0) * (R + 2), 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    // Center hub + active event tooltip plate underneath
    ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawIco(snap.activeEvent ? snap.activeEvent.id : 'dice', cx, cy, 15, snap.activeEvent ? snap.activeEvent.color : '#f59e0b');

    // Animated red flapper pointer at top 12 o'clock
    const clack = snap.phase === 'SPIN' ? Math.sin(snap.wheelAngle * n) * 0.35 : 0;
    ctx.save(); ctx.translate(cx, cy - R - 10); ctx.rotate(clack);
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(0, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    if (snap.activeEvent && snap.phase !== 'PICK') {
      pencilBox(cx, cy + R + 44, 248, 42, '#fffdf4', 952, snap.activeEvent.color || INK, 2.4);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = INK;
      ctx.fillText(snap.activeEvent.name, cx, cy + R + 48, 232);
    }
    ctx.restore();
  }

  function drawTilesGrid(snap, now) {
    const { GRID, BOARD_X, BOARD_Y, TILE_W, TILE_H, TILE_GAP } = ROULETTE_CFG;
    const stateColors = { idle: ['#cbd5e1', '#fffdf4'], safe: ['#86efac', '#dcfce7'], boom: ['#fca5a5', '#fee2e2'], gold: ['#f59e0b', '#fef08a'], chest: ['#eab308', '#fef3c7'], bolt: ['#a78bfa', '#ede9fe'] };

    (snap.tiles || []).forEach(t => {
      const row = Math.floor(t.idx / GRID), col = t.idx % GRID;
      const x = BOARD_X + col * (TILE_W + TILE_GAP), y = BOARD_Y + row * (TILE_H + TILE_GAP);
      const isBonus = t.idx === snap.bonusTileIdx;
      const hov = state.rouletteHoverTile === t.idx && snap.phase === 'PICK';
      const [sideCol, topCol] = stateColors[t.state] || stateColors.idle;
      const cx = x + TILE_W * 0.5, cy = y + TILE_H * 0.5;

      pencilBox(cx, cy + 7, TILE_W, TILE_H, sideCol, 953, INK, 2);
      pencilBox(cx, cy, TILE_W, TILE_H, hov ? '#bae6fd' : (isBonus && t.state === 'idle' ? '#fef9c3' : topCol), 954, hov ? '#0284c7' : INK, hov ? 3 : 2);

      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`#${t.idx + 1}`, x + 7, y + 16);
      if (isBonus) {
        const pulse = 1 + Math.sin(now * 9) * 0.1;
        ctx.save(); ctx.translate(x + TILE_W - 22, y + 16); ctx.scale(pulse, pulse);
        drawIco('star', 0, 0, 9, '#facc15');
        ctx.font = 'bold 9.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
        ctx.fillText('x2', 0, 3);
        ctx.restore();
      }
      if (t.state === 'boom') {
        drawIco('bomb', cx, cy + 4, 18);
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b91c1c';
        ctx.fillText('БАХ!', cx, y + TILE_H - 9);
      } else if (t.state === 'gold') {
        drawIco('crown', cx, cy + 2, 18);
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
        ctx.fillText('+ЗОЛОТО!', cx, y + TILE_H - 9);
      } else if (t.state === 'bolt') {
        drawIco('lightning', cx, cy + 4, 18);
      } else if (t.state === 'chest') {
        drawIco('chest', cx, cy + 4, 18);
      }
    });
  }

  function drawPlayersAndSidebar(snap, now) {
    const sorted = [...(snap.players || [])].sort((a, b) => (Boolean(a.inContention) !== Boolean(b.inContention)) ? (a.inContention ? -1 : 1) : (b.stars - a.stars));
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);

    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach((p, idx) => {
      const bob = Math.sin(now * 6 + idx) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
      pencilBox(p.x, p.y - 2 - bob, 22, 24, p.color, 972 + (idx % 8), p.id === state.myId ? '#0284c7' : INK, p.id === state.myId ? 2.8 : 2.1);
      pencilBox(p.x, p.y - 19 - bob, 20, 16, '#fffdf4', 982, INK, 2.0);
      for (const ex of [-3.5, 4]) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(p.x + ex, p.y - 19 - bob, 2.8, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x + ex + 0.6, p.y - 19 - bob, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (p.shielded) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(p.x, p.y - 9 - bob, 21, 0, Math.PI * 2); ctx.stroke(); }
      if (snap.hotPizzaId === p.id) drawIco('pizza', p.x + 17, p.y - 26 - bob, 10);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = p.id === state.myId ? '#0284c7' : INK;
      ctx.fillText(p.name.slice(0, 7), p.x, p.y + 26);
      ctx.restore();
    });

    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 39 : 44, rowH = show.length > 8 ? 32 : 36;
    ctx.save();
    pencilBox(978, 355, 224, 444, '#fffdf4', 955, INK, 2.4);
    tape(896, 136, 26, -0.3); tape(1062, 136, 26, 0.3);
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ПОЗИЦИИ И ЗВЁЗДЫ', 978, 158);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 174 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.78)' : (p.id === state.myId ? 'rgba(186,230,253,0.72)' : 'rgba(241,245,249,0.92)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(878, ry, 200, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 9)}`, 886, ry + rowH * 0.48, 122);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(p.card ? p.card.name : (p.shielded ? 'Щит активен' : ''), 886, ry + rowH * 0.86, 120);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.stars}`, 1070, ry + rowH * 0.62);
    });
    ctx.restore();
  }

  App.rouletteHitTestTile = function rouletteHitTestTile(cx, cy) {
    const { GRID, BOARD_X, BOARD_Y, TILE_W, TILE_H, TILE_GAP } = ROULETTE_CFG;
    for (let i = 0; i < GRID * GRID; i++) {
      const row = Math.floor(i / GRID), col = i % GRID;
      const x = BOARD_X + col * (TILE_W + TILE_GAP), y = BOARD_Y + row * (TILE_H + TILE_GAP);
      if (cx >= x && cx <= x + TILE_W && cy >= y && cy <= y + TILE_H) return i;
    }
    return -1;
  };

  App.drawRouletteScene = function drawRouletteScene(snap, dt) {
    if (!snap || snap.mode !== 'roulette') return;
    const now = performance.now() / 1000;
    drawBanner(snap, now);
    drawFateWheel(snap, now);
    drawTilesGrid(snap, now);
    drawPlayersAndSidebar(snap, now);
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = clamp(pp.ttl, 0, 1);
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.lineWidth = 3.2; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt || 0.016);
  };
})();
