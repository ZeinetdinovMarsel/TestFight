(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { DICE_DROP_CFG, diceGridToScreen } = Shared;

  const INK = '#261e30';

  function inkHatch(pts, col, pat, stroke = INK, lw = 2.0) {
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

  function polyLocal(pts, ox, oy, col, pat, stroke = INK, lw = 2.0) {
    ctx.save(); ctx.translate(ox, oy);
    inkHatch(pts, col, pat, stroke, lw);
    ctx.restore();
  }

  function tileQuad(gx, gy, w = 1, h = 1, z = 0) {
    const p0 = diceGridToScreen(gx, gy, z);
    const p1 = diceGridToScreen(gx + w, gy, z);
    const p2 = diceGridToScreen(gx + w, gy + h, z);
    const p3 = diceGridToScreen(gx, gy + h, z);
    return [p0, p1, p2, p3];
  }

  function strokeQuad(q, fill, stroke = INK, lw = 1.8) {
    ctx.beginPath();
    q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function drawArenaSlab25D() {
    const tl = diceGridToScreen(0, 0, 0);
    const tr = diceGridToScreen(DICE_DROP_CFG.COLS, 0, 0);
    const br = diceGridToScreen(DICE_DROP_CFG.COLS, DICE_DROP_CFG.ROWS, 0);
    const bl = diceGridToScreen(0, DICE_DROP_CFG.ROWS, 0);
    // Drop shadow under floating 2.5D grid board
    ctx.fillStyle = 'rgba(30,27,36,0.16)';
    ctx.beginPath();
    ctx.moveTo(tl.x + 12, tl.y + 40); ctx.lineTo(tr.x + 12, tr.y + 40);
    ctx.lineTo(br.x + 12, br.y + 42); ctx.lineTo(bl.x + 12, bl.y + 42);
    ctx.closePath(); ctx.fill();

    // Front & side 2.5D thickness faces
    const depth = 26;
    strokeQuad([bl, br, { x: br.x, y: br.y + depth }, { x: bl.x, y: bl.y + depth }], '#cbd5e1', INK, 2.4);
    strokeQuad([tr, br, { x: br.x, y: br.y + depth }, { x: tr.x, y: tr.y + depth }], '#94a3b8', INK, 2.4);

    // Individual pencil tiles
    for (let gy = 0; gy < DICE_DROP_CFG.ROWS; gy++) {
      for (let gx = 0; gx < DICE_DROP_CFG.COLS; gx++) {
        const q = tileQuad(gx, gy, 1, 1, 0);
        const odd = (gx + gy) % 2 === 1;
        strokeQuad(q, odd ? '#fefce8' : '#fffdf7', '#94a3b8', 1.4);
      }
    }
    strokeQuad([tl, tr, br, bl], null, INK, 2.8);
  }

  function drawHolesAndInk(snap) {
    (snap.inkTiles || []).forEach(t => {
      const c = diceGridToScreen(t.gx + 0.5, t.gy + 0.5, 0);
      polyLocal([[-34, -10], [8, -22], [38, -4], [24, 20], [-22, 18]], c.x, c.y, 'rgba(30,41,59,0.72)', 856, INK, 1.5);
    });
    (snap.holes || []).forEach(h => {
      const q = tileQuad(h.gx + 0.08, h.gy + 0.08, 0.84, 0.84, 0);
      if (h.warnT > 0) {
        strokeQuad(q, 'rgba(245,158,11,0.38)', '#dc2626', 2.2);
      } else {
        strokeQuad(q, '#1e1b24', INK, 2.4);
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); ctx.lineTo(q[1].x, q[1].y); ctx.lineTo(q[1].x, q[1].y + 16); ctx.stroke();
      }
    });
  }

  function drawPipsOnQuad(center, rx, ry, face) {
    const map = {
      1: [[0, 0]],
      2: [[-0.45, -0.42], [0.45, 0.42]],
      3: [[-0.48, -0.45], [0, 0], [0.48, 0.45]],
      4: [[-0.44, -0.42], [0.44, -0.42], [-0.44, 0.42], [0.44, 0.42]],
      5: [[-0.45, -0.44], [0.45, -0.44], [0, 0], [-0.45, 0.44], [0.45, 0.44]],
      6: [[-0.44, -0.45], [0.44, -0.45], [-0.44, 0], [0.44, 0], [-0.44, 0.45], [0.44, 0.45]]
    };
    ctx.fillStyle = face === 1 || face === 5 ? '#dc2626' : INK;
    (map[face] || map[1]).forEach(([px, py]) => {
      ctx.beginPath();
      ctx.ellipse(center.x + px * rx, center.y + py * ry, 5.2, 4.1, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawTumblingCube(cenFloor, die, nowSec) {
    const sc = diceGridToScreen(die.gx + 1, die.gy + 1, die.z + 0.85);
    const sz = 66, ax = die.rollA || nowSec * 5, ay = die.rollB || nowSec * 4, az = die.rollC || nowSec * 3;
    const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc2 = Math.sin(az);
    const rot = ([x, y, z]) => {
      const y1 = y * ca - z * sa, z1 = y * sa + z * ca;
      const x2 = x * cb + z1 * sb, z2 = -x * sb + z1 * cb;
      const x3 = x2 * cc - y1 * sc2, y3 = x2 * sc2 + y1 * cc;
      return { sx: sc.x + x3 * sz, sy: sc.y + y3 * sz * 0.72 - z2 * sz * 0.5, z: z2 };
    };
    const V = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(rot);
    const F = [
      { idx: [4,5,6,7], col: '#fffdf4', f: 6 }, { idx: [0,1,2,3], col: '#e2e8f0', f: 1 },
      { idx: [0,1,5,4], col: '#fef9c3', f: 2 }, { idx: [2,3,7,6], col: '#f1f5f9', f: 5 },
      { idx: [1,2,6,5], col: '#cbd5e1', f: 3 }, { idx: [0,3,7,4], col: '#e2e8f0', f: 4 }
    ];
    F.map(fd => ({ ...fd, pts: fd.idx.map(i => V[i]), depth: fd.idx.reduce((s, i) => s + V[i].z, 0) }))
      .sort((a, b) => a.depth - b.depth).slice(3)
      .forEach(fd => {
        const q = fd.pts.map(p => ({ x: p.sx, y: p.sy }));
        strokeQuad(q, fd.col, INK, 2.4);
        const cx = (q[0].x + q[2].x) * 0.5, cy = (q[0].y + q[2].y) * 0.5;
        drawPipsOnQuad({ x: cx, y: cy }, 26, 20, fd.f);
      });
  }

  function drawGiant3DDie(die, nowSec) {
    if (!die) return;
    const warnQ = tileQuad(die.gx, die.gy, die.w, die.h, 0);
    const cenFloor = diceGridToScreen(die.gx + 1, die.gy + 1, 0);
    const shScale = Math.max(0.38, 1 - die.z * 0.085);
    ctx.fillStyle = 'rgba(30,27,36,0.28)';
    ctx.beginPath(); ctx.ellipse(cenFloor.x, cenFloor.y, 92 * shScale, 42 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    if (die.state === 'TELEGRAPH') {
      const pulse = 0.25 + 0.16 * Math.sin(nowSec * 14);
      strokeQuad(warnQ, `rgba(239,68,68,${pulse.toFixed(2)})`, '#dc2626', 2.8);
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(warnQ[0].x, warnQ[0].y); ctx.lineTo(warnQ[2].x, warnQ[2].y);
      ctx.moveTo(warnQ[1].x, warnQ[1].y); ctx.lineTo(warnQ[3].x, warnQ[3].y);
      ctx.stroke(); ctx.setLineDash([]);
      drawTumblingCube(cenFloor, die, nowSec);
      return;
    }

    // Impact cracks + upright 2.5D cube revealing rolled face ONLY on slam
    ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath(); ctx.moveTo(cenFloor.x + Math.cos(a) * 48, cenFloor.y + Math.sin(a) * 28);
      ctx.lineTo(cenFloor.x + Math.cos(a) * 112, cenFloor.y + Math.sin(a) * 62); ctx.stroke();
    }
    const bot = tileQuad(die.gx + 0.06, die.gy + 0.06, 1.88, 1.88, 0);
    const top = tileQuad(die.gx + 0.06, die.gy + 0.06, 1.88, 1.88, 1.65);
    strokeQuad([bot[3], bot[2], top[2], top[3]], '#e2e8f0', INK, 2.6);
    strokeQuad([bot[1], bot[2], top[2], top[1]], '#cbd5e1', INK, 2.6);
    strokeQuad(top, '#fffdf4', INK, 2.8);
    const tc = { x: (top[0].x + top[2].x) * 0.5, y: (top[0].y + top[2].y) * 0.5 };
    polyLocal([[-68, -42], [68, -42], [64, 40], [-64, 40]], tc.x, tc.y, 'rgba(253,224,71,0.34)', 862, null, 0);
    drawPipsOnQuad(tc, 64, 42, die.face || 1);
  }

  function drawMonstersAndHazards(snap, nowSec) {
    (snap.pickups || []).forEach(pk => {
      const p = diceGridToScreen(pk.gx, pk.gy, 0.1 + Math.sin(nowSec * 5 + pk.t) * 0.08);
      if (App.drawSketchIcon) App.drawSketchIcon(ctx, pk.val > 1 ? 'crown' : 'star', p.x, p.y, pk.val > 1 ? 14 : 11, '#facc15');
    });

    (snap.hazards || []).forEach(hz => {
      const p = diceGridToScreen(hz.gx, hz.gy, 0);
      if (hz.kind === 'wave') {
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, hz.r * 98, hz.r * 66, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (!hz.fired) {
        ctx.strokeStyle = hz.kind === 'lightning' ? '#eab308' : '#ef4444';
        ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 38, 24, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        if (hz.kind === 'mini_die') {
          const dropZ = Math.max(0.15, (hz.waitT || 0) * 4.2);
          const dp = diceGridToScreen(hz.gx, hz.gy, dropZ);
          polyLocal([[-16, -16], [16, -16], [16, 16], [-16, 16]], dp.x, dp.y, '#fca5a5', 865, INK, 2);
        }
      } else if (hz.kind === 'lightning') {
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(p.x - 16, p.y - 260); ctx.lineTo(p.x + 12, p.y - 120); ctx.lineTo(p.x - 10, p.y - 60); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      } else {
        const dp = diceGridToScreen(hz.gx, hz.gy, 0);
        polyLocal([[-18, -12], [18, -12], [18, 14], [-18, 14]], dp.x, dp.y, '#ef4444', 865, INK, 2);
      }
    });

    (snap.monsters || []).forEach(m => {
      const p = diceGridToScreen(m.gx, m.gy, 0);
      const bob = Math.sin(nowSec * 12) * 3;
      ctx.fillStyle = 'rgba(30,27,36,0.22)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
      polyLocal([[-18, -8], [0, -24], [18, -8], [22, 8], [0, 12], [-22, 8]], p.x, p.y - 10 + bob, '#7c3aed', 870, INK, 2.2);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(p.x - 6, p.y - 12 + bob, 3.2, 0, Math.PI * 2); ctx.arc(p.x + 6, p.y - 12 + bob, 3.2, 0, Math.PI * 2); ctx.fill();
    });
  }

  function drawPlayers25D(snap) {
    const sorted = [...(snap.players || [])].sort((a, b) => a.gy - b.gy);
    sorted.forEach((p, idx) => {
      const sc = diceGridToScreen(p.gx, p.gy, 0);
      const isMe = p.id === state.myId;
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.fillStyle = 'rgba(30,27,36,0.2)';
      ctx.beginPath(); ctx.ellipse(0, 6, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
      if (p.dashT > 0) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(0, -10, 26, 16, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.save();
      if (p.crushedT > 0) ctx.scale(1.38, 0.36);
      inkHatch([[-13, -24], [13, -24], [16, 4], [-16, 4]], p.color || '#38bdf8', 880 + (idx % 8), INK, 2.2);
      inkHatch([[-12, -42], [12, -42], [12, -20], [-12, -20]], '#fffdf4', 889, INK, 2.1);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-4.5, -31, 2.2, 0, Math.PI * 2); ctx.arc(4.5, -31, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.font = 'bold 11px "Comic Sans MS", cursive';
      ctx.textAlign = 'center';
      ctx.fillStyle = isMe ? '#1d4ed8' : INK;
      ctx.fillText(`${isMe ? '> ' : ''}${p.name} (${p.stars})`, 0, p.crushedT > 0 ? -24 : -50);
      ctx.restore();
    });
  }

  function drawDiceDropScene(snap, nowSec) {
    if (!snap || snap.mode !== 'dice_drop') return;
    drawArenaSlab25D();
    drawHolesAndInk(snap);
    drawMonstersAndHazards(snap, nowSec || 0);
    drawPlayers25D(snap);
    drawGiant3DDie(snap.die, nowSec || 0);

    ctx.save(); ctx.translate(560, 44);
    polyLocal([[-330, -21], [330, -21], [326, 19], [-326, 19]], 0, 0, '#fffdf4', 892, INK, 2.2);
    ctx.font = 'bold 15px "Comic Sans MS", cursive';
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.fillText(snap.banner || 'Кубик Судьбы!', 0, 5);
    ctx.restore();
  }

  App.drawDiceDropScene = drawDiceDropScene;
})();
