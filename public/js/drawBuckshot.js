(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, mouse, Shared } = App;
  const { BUCKSHOT_ITEMS, clamp } = Shared;

  const INK = '#261e30';
  let gunAngle = -Math.PI * 0.5;
  const fxState = () => (App.buckshotFx ? App.buckshotFx.state : { recoil: 0, flashT: 0 });

  function inkHatch(pts, col, pat, stroke = INK, lw = 2.2) {
    const v = (state.sketchFrame || 0) % 3;
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, v);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
    }
  }

  function octPts(rx, ry) {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push([Math.round(Math.cos(a) * rx), Math.round(Math.sin(a) * ry)]);
    }
    return pts;
  }

  function ovalPts(rx, ry, n = 10) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([Math.round(Math.cos(a) * rx), Math.round(Math.sin(a) * ry)]);
    }
    return pts;
  }

  function buckshotHitTestSeat(mx, my, snap) {
    const s = snap || state.latestSnap;
    if (!s || s.mode !== 'buckshot' || !Array.isArray(s.players)) return null;
    for (const p of s.players) {
      if (p.ko || p.hp <= 0) continue;
      if (Math.hypot(mx - p.x, my - p.y) <= 58) return p;
    }
    return null;
  }

  function drawTable25D() {
    ctx.save();
    ctx.translate(560, 360);
    // Floor pencil shadow
    inkHatch(octPts(305, 178), 'rgba(38,30,48,0.14)', 800, null, 0);
    // Extruded wooden table depth skirt (2.5D)
    ctx.save(); ctx.translate(0, 18);
    inkHatch(octPts(284, 162), '#b45309', 801, INK, 2.6);
    ctx.restore();
    // Main wooden tabletop rim & green felt mat
    inkHatch(octPts(284, 162), '#d97706', 802, INK, 2.6);
    inkHatch(octPts(246, 134), '#15803d', 803, INK, 2.2);
    // Double pencil ring detail on felt
    ctx.strokeStyle = 'rgba(255,253,244,0.35)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.ellipse(0, 0, 210, 110, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawSingleShell(x, isLive, faded) {
    ctx.save(); ctx.translate(x, 0);
    if (faded) ctx.globalAlpha = 0.72;
    inkHatch([[-6, -12], [6, -12], [6, 8], [-6, 8]], isLive ? '#dc2626' : '#38bdf8', isLive ? 805 : 806, INK, 1.5);
    ctx.fillStyle = '#facc15'; ctx.fillRect(-6, 8, 12, 5);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.strokeRect(-6, 8, 12, 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-2.5, -9); ctx.lineTo(-2.5, 5); ctx.stroke();
    if (faded) {
      ctx.strokeStyle = 'rgba(38,30,48,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(4, 5); ctx.moveTo(4, -9); ctx.lineTo(-4, 5); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRackBox(cx, bg, pat, label, items, faded, peek) {
    ctx.save(); ctx.translate(cx, 124);
    inkHatch([[-118, -22], [118, -22], [122, 22], [-122, 22]], bg, pat, INK, 2);
    const sp = Math.min(22, 206 / Math.max(1, items.length)), sx = -((items.length - 1) * sp) / 2;
    items.forEach((isL, i) => drawSingleShell(sx + i * sp, isL, faded));
    ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(label, 0, -28);
    if (peek) {
      const isL = peek === 'live';
      inkHatch([[-96, 30], [96, 30], [92, 54], [-92, 54]], isL ? '#fee2e2' : '#e0f2fe', isL ? 807 : 8070, INK, 1.8);
      ctx.fillStyle = isL ? '#b91c1c' : '#0369a1';
      ctx.fillText(`ЛУПА: СВЕРХУ ${isL ? 'БОЕВОЙ!' : 'ХОЛОСТОЙ!'}`, 0, 46);
    }
    ctx.restore();
  }

  function drawShellTray(snap) {
    const live = snap.liveLeft || 0, blank = snap.blankLeft || 0, total = snap.chamberTotal || 0;
    const rem = Array.from({ length: total }, (_, i) => i < live);
    drawRackBox(158, '#fef3c7', 804, `В БАРАБАНЕ: ${live} БОЕВ · ${blank} ХОЛ`, rem, false, snap.peekShell);
    const allDisc = Array.isArray(snap.discarded) ? snap.discarded : [];
    const dLive = allDisc.filter(s => s === 'live').length;
    const discFlags = allDisc.slice(-9).map(s => s === 'live');
    drawRackBox(962, '#f1f5f9', 8040, discFlags.length ? `ВЫШЛИ: ${dLive} БОЕВ · ${allDisc.length - dLive} ХОЛ` : 'СБРОС ПУСТ', discFlags, true, null);
  }

  function drawRevolver25D(snap, nowSec, hovered) {
    const actor = (snap.players || []).find(p => p.id === snap.activeId);
    let desired = gunAngle;
    if (snap.phase === 'RESOLVE' && snap.lastAction && snap.lastAction.targetId) {
      const tgt = snap.players.find(p => p.id === snap.lastAction.targetId);
      if (tgt) desired = Math.atan2(tgt.y - 365, tgt.x - 560);
    } else if (actor) {
      const tgt = (hovered && snap.activeId === state.myId) ? hovered : actor;
      desired = Math.atan2(tgt.y - 365, tgt.x - 560);
    }
    const diff = Math.atan2(Math.sin(desired - gunAngle), Math.cos(desired - gunAngle));
    gunAngle += diff * 0.24;

    if (snap.activeId === state.myId && snap.phase === 'TURN_DECIDE' && hovered && !hovered.ko) {
      ctx.save(); ctx.strokeStyle = hovered.id === state.myId ? '#d97706' : '#dc2626';
      ctx.lineWidth = 2.4; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(560, 365); ctx.lineTo(hovered.x, hovered.y); ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(560 - Math.cos(gunAngle) * fxState().recoil, 365 - Math.sin(gunAngle) * fxState().recoil);
    ctx.rotate(gunAngle);
    if (snap.sawed) {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.ellipse(18, 0, 68, 28, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(30,27,36,0.22)';
    ctx.beginPath(); ctx.ellipse(4, 12, 54, 14, 0, 0, Math.PI * 2); ctx.fill();
    const bLen = snap.sawed ? 46 : 74;
    inkHatch([[-48, -6], [-20, -10], [-24, 18], [-54, 14]], '#b45309', 808, INK, 2.1);
    inkHatch([[-20, -14], [12, -14], [12, 12], [-20, 12]], '#94a3b8', 809, INK, 2.2);
    inkHatch([[12, -8], [bLen, -7], [bLen, 4], [12, 5]], '#cbd5e1', snap.sawed ? 812 : 810, INK, 2.2);
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(8, -6); ctx.moveTo(-16, 4); ctx.lineTo(8, 4); ctx.stroke();

    if (fxState().flashT > 0 && snap.lastAction && snap.lastAction.kind === 'shot') {
      const live = snap.lastAction.result === 'live';
      const pulse = (live ? 36 : 16) * (0.6 + 0.4 * Math.sin(nowSec * 36));
      ctx.fillStyle = live ? '#f97316' : '#38bdf8';
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bLen, -8); ctx.lineTo(bLen + pulse, -18);
      ctx.lineTo(bLen + pulse * 0.72, 0); ctx.lineTo(bLen + pulse, 16);
      ctx.lineTo(bLen, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawSeatedPlayer(p, isActive, isMe, isHovered, isLastLoser, snap, nowSec) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.ko) ctx.globalAlpha = 0.45;

    // Ground ink oval
    ctx.fillStyle = isActive ? 'rgba(250,204,21,0.34)' : 'rgba(30,27,36,0.13)';
    ctx.beginPath(); ctx.ellipse(0, 28, 36, 13, 0, 0, Math.PI * 2); ctx.fill();

    // Target ring if active turn & hovered
    if (isHovered && !p.ko && snap.activeId === state.myId && snap.phase === 'TURN_DECIDE') {
      ctx.strokeStyle = isMe ? '#d97706' : '#dc2626';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 48 + Math.sin(nowSec * 12) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Torso & head with colored-pencil hatching
    const patBase = 820 + (p.seatIdx % 10);
    inkHatch([[-20, -4], [20, -4], [24, 24], [-24, 24]], p.color || '#38bdf8', patBase, INK, 2.2);
    inkHatch(ovalPts(16, 15, 10), '#fffdf4', 832, INK, 2.2);
    // Expressive tall cartoon eyes looking toward table center (560, 360)
    const lookA = Math.atan2(360 - p.y, 560 - p.x);
    const lx = Math.cos(lookA) * 3.2, ly = Math.sin(lookA) * 2.2;
    for (const ex of [-5.5, 5.5]) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(ex, -2, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.ko ? '#dc2626' : '#1e1b24';
      ctx.beginPath(); ctx.arc(ex + lx, -2 + ly, p.ko ? 1.5 : 2.1, 0, Math.PI * 2); ctx.fill();
    }

    // Cuffed chain indicator
    if (p.cuffed) {
      ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-22, 16); ctx.lineTo(22, 16); ctx.stroke();
      ctx.fillStyle = '#ede9fe'; ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillText('[ПРОПУСК]', 0, 38);
    }

    // Nameplate & Hearts & Stars
    ctx.font = 'bold 12px "Comic Sans MS", cursive';
    ctx.textAlign = 'center';
    ctx.fillStyle = isMe ? '#1d4ed8' : INK;
    ctx.fillText((isMe ? '> ' : '') + p.name, 0, -24);

    // HP hearts as hatched circles/gems
    const startHx = -((p.maxHp - 1) * 14) / 2;
    for (let h = 0; h < p.maxHp; h++) {
      const alive = h < p.hp;
      ctx.fillStyle = alive ? '#ef4444' : '#e2e8f0';
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(startHx + h * 14, -40, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.font = 'bold 11px "Comic Sans MS", cursive';
    ctx.fillStyle = isLastLoser ? '#dc2626' : '#92400e';
    ctx.fillText(`Звёзды: ${p.stars}`, 0, 50);

    // Item mini chips below stars
    if (Array.isArray(p.items) && p.items.length > 0 && App.drawSketchIcon) {
      const ix0 = -((p.items.length - 1) * 20) / 2;
      p.items.forEach((it, idx) => {
        const meta = BUCKSHOT_ITEMS[it];
        App.drawSketchIcon(ctx, it, ix0 + idx * 20, 66, 8, (meta && meta.color) || '#64748b');
      });
    }

    // Bluff comic speech bubble
    if (p.bluffClaim) {
      const isLiveClaim = p.bluffClaim === 'live';
      ctx.save(); ctx.translate(0, -68);
      inkHatch([[-48, -14], [48, -14], [48, 8], [8, 8], [0, 17], [-6, 8], [-48, 8]], isLiveClaim ? '#fee2e2' : '#e0f2fe', 835, INK, 1.8);
      ctx.font = 'bold 10px "Comic Sans MS", cursive';
      ctx.fillStyle = isLiveClaim ? '#991b1b' : '#075985';
      ctx.fillText(isLiveClaim ? 'ТАМ БОЕВОЙ!' : 'ТАМ ХОЛОСТОЙ!', 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBuckshotScene(snap, nowSec, dt = 0.016) {
    if (!snap || snap.mode !== 'buckshot') return;
    drawTable25D();
    drawShellTray(snap);
    const players = snap.players || [];
    const cont = players.filter(p => p.inContention !== false);
    const minS = cont.length ? Math.min(...cont.map(p => p.stars)) : 0;
    const hovered = buckshotHitTestSeat(mouse.x, mouse.y, snap);

    players.forEach(p => {
      const isActive = p.id === snap.activeId;
      const isMe = p.id === state.myId;
      const isLoser = p.inContention !== false && p.stars === minS;
      drawSeatedPlayer(p, isActive, isMe, hovered && hovered.id === p.id, isLoser, snap, nowSec || 0);
      if (isActive && snap.phase === 'TURN_DECIDE') {
        ctx.save(); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 28, 42 + Math.sin((nowSec || 0) * 8) * 3, 16, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    });

    drawRevolver25D(snap, nowSec || 0, hovered);
    if (App.buckshotFx) App.buckshotFx.stepAndDraw(snap, dt);

    ctx.save(); ctx.translate(560, 48);
    inkHatch([[-330, -22], [330, -22], [326, 20], [-326, 20]], '#fffdf4', 840, INK, 2.2);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(snap.banner || 'Блеф-Револьвер', 0, 5);
    ctx.restore();
  }

  App.drawBuckshotScene = drawBuckshotScene;
  App.buckshotHitTestSeat = buckshotHitTestSeat;
})();
