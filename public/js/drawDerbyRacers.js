(() => {
  'use strict';

  const App = window.PencilApp;
  const INK = '#261e30';

  function drawHatchFallback(ctx, pts, col, pat) {
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 253, 244, 0.85)';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = col; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.globalAlpha = 0.72;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs) - 10, maxX = Math.max(...xs) + 10;
    const minY = Math.min(...ys) - 10, maxY = Math.max(...ys) + 10;
    for (let s = minX + (pat % 3); s < maxX + (maxY - minY); s += 4.2) {
      ctx.beginPath();
      ctx.moveTo(s, minY);
      ctx.lineTo(s - (maxY - minY) * 0.55, maxY);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function polyInk(ctx, pts, color, pat, boil, extraStroke) {
    if (App && typeof App.looseInk === 'function') {
      const sp = App.looseInk(pts, color, pat, boil);
      ctx.drawImage(sp.image, sp.x, sp.y, sp.width, sp.height);
    } else {
      drawHatchFallback(ctx, pts, color, pat);
    }
    if (extraStroke !== false) {
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  function inkLine(ctx, x1, y1, x2, y2, w, col) {
    ctx.strokeStyle = col || INK; ctx.lineWidth = w || 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawEye(ctx, x, y, r, angry) {
    ctx.fillStyle = '#fffdf7'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + r * 0.25, y, r * 0.44, 0, Math.PI * 2); ctx.fill();
    if (angry) inkLine(ctx, x - r * 1.1, y - r * 1.15, x + r * 0.9, y - r * 0.45, 2.2, INK);
  }

  function drawSnail(ctx, t, col, boil, asleep) {
    const wave = asleep ? 0 : Math.sin(t * 10);
    const foot = [[-22, 12], [-12, 8], [2, 9], [16, 7], [22, 2], [20, 12], [6, 14], [-10, 14], [-21, 14]];
    polyInk(ctx, foot, col || '#38bdf8', 701, boil);
    // Swinging eyestalks & tall cartoon eyes
    ctx.save(); ctx.translate(15, 4); ctx.rotate(wave * 0.14);
    inkLine(ctx, -2, 0, 2, -13 + wave, 2.2, INK);
    inkLine(ctx, 2, 1, 8, -11 - wave * 0.8, 2.2, INK);
    drawEye(ctx, 2, -14 + wave, 4.1, false);
    drawEye(ctx, 9, -12 - wave * 0.8, 3.8, false);
    ctx.restore();
    // Tilted heavy coiled shell
    ctx.save(); ctx.translate(-5, -1); ctx.rotate(-0.08 + wave * 0.05);
    const shell = [[-16, 6], [-18, -6], [-11, -15], [0, -17], [11, -13], [15, -3], [12, 8], [-2, 10]];
    polyInk(ctx, shell, '#f59e0b', 702, boil);
    ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.6; a += 0.28) {
      const sr = 1.6 + a * 1.05;
      const sx = -1 + Math.cos(a) * sr, sy = -3 + Math.sin(a) * sr;
      if (a === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCockroach(ctx, t, col, boil, asleep) {
    const scuttle = asleep ? 0 : t * 24;
    // 6 articulated scuttling jointed legs
    [-12, -2, 7].forEach((lx, i) => {
      const sw = asleep ? 0 : Math.sin(scuttle + i * 2.1) * 4.5;
      inkLine(ctx, lx, 2, lx - 3 + sw * 0.6, 9, 1.9, '#7c2d12');
      inkLine(ctx, lx - 3 + sw * 0.6, 9, lx - 6 + sw, 14, 1.8, INK);
      inkLine(ctx, lx, -3, lx + sw * 0.5, -9, 1.6, '#7c2d12');
    });
    // Striped elongated abdomen & thorax
    const abd = [[-22, 1], [-17, -7], [-5, -9], [5, -6], [4, 7], [-9, 9], [-19, 6]];
    polyInk(ctx, abd, col || '#f97316', 711, boil);
    [-14, -8, -2].forEach(sx => inkLine(ctx, sx, -5.5, sx - 1, 6, 1.6, '#7c2d12'));
    const thorax = [[2, -6], [12, -7], [18, -1], [15, 7], [3, 6]];
    polyInk(ctx, thorax, '#ea580c', 712, boil);
    // Translucent fluttering wing
    ctx.save(); ctx.translate(4, -5); ctx.rotate(asleep ? -0.15 : -0.24 + Math.sin(t * 36) * 0.22);
    ctx.globalAlpha = 0.78;
    const wing = [[-20, -1], [-13, -7], [-3, -6], [2, -1], [-8, 3]];
    polyInk(ctx, wing, '#bae6fd', 713, boil);
    ctx.restore();
    // Panic eyes + twitching antennae
    drawEye(ctx, 14, -4, 3.6, false);
    const ant = asleep ? 0 : Math.sin(t * 18) * 4;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(16, -2); ctx.quadraticCurveTo(24, -10 + ant, 29, -15 + ant * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, 1); ctx.quadraticCurveTo(25, -3 - ant * 0.6, 31, -6 - ant); ctx.stroke();
  }

  function drawDuck(ctx, t, col, boil, asleep) {
    const stride = asleep ? 0 : Math.sin(t * 18);
    // Paddling orange webbed feet
    [stride * 6, -stride * 6].forEach((fx, i) => {
      ctx.save(); ctx.translate(-3 + fx, 11); ctx.rotate(fx * 0.04);
      inkLine(ctx, 0, -4, 0, 2, 2.2, '#ea580c');
      const foot = [[-3, 2], [7, 2], [9, 5], [-4, 5]];
      polyInk(ctx, foot, '#f97316', 719 + i, boil);
      ctx.restore();
    });
    // Golden hatched plump duck body + upright tilted head
    const body = [[-19, -2], [-11, -7], [5, -6], [10, 4], [1, 11], [-14, 10], [-22, 4]];
    polyInk(ctx, body, col || '#eab308', 721, boil);
    const head = [[0, -4], [2, -14], [11, -17], [17, -11], [15, -2], [6, 0]];
    polyInk(ctx, head, '#facc15', 722, boil);
    // Red berserk headband + fluttering ribbon tails
    inkLine(ctx, 1, -12, 16, -11, 4.2, '#dc2626');
    inkLine(ctx, 1, -12, -10, -14 + stride * 2.5, 2.6, '#dc2626');
    inkLine(ctx, 1, -11, -9, -8 - stride * 2, 2.2, '#ef4444');
    // Orange duck bill + angry brow eye
    const bill = [[14, -9], [25, -8], [24, -3], [14, -4]];
    polyInk(ctx, bill, '#f97316', 723, boil);
    drawEye(ctx, 10, -9, 3.6, true);
    // Flapping wing
    ctx.save(); ctx.translate(-3, 0); ctx.rotate(asleep ? 0 : Math.sin(t * 20) * 0.25);
    const wing = [[-12, -2], [-2, -4], [4, 2], [-6, 6]];
    polyInk(ctx, wing, '#f59e0b', 724, boil);
    ctx.restore();
  }

  function drawHedgehog(ctx, t, col, boil, asleep) {
    const hop = asleep ? 0 : Math.abs(Math.sin(t * 14)) * -2;
    // Skateboard deck + spinning spoked wheels
    const deck = [[-22, 7], [-16, 10], [16, 10], [22, 6], [21, 9], [15, 13], [-16, 13], [-23, 10]];
    polyInk(ctx, deck, '#14b8a6', 731, boil);
    [-12, 12].forEach(wx => {
      ctx.save(); ctx.translate(wx, 15);
      ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const ang = asleep ? 0 : t * 18;
      inkLine(ctx, Math.cos(ang) * -4, Math.sin(ang) * -4, Math.cos(ang) * 4, Math.sin(ang) * 4, 1.5, INK);
      inkLine(ctx, -Math.sin(ang) * 4, Math.cos(ang) * 4, Math.sin(ang) * 4, -Math.cos(ang) * 4, 1.5, INK);
      ctx.restore();
    });
    // Jagged spiky pink back + cream snout
    ctx.save(); ctx.translate(0, hop);
    const quills = [[-19, 6], [-23, 0], [-16, -3], [-20, -10], [-10, -10], [-11, -17], [-2, -13], [2, -18], [8, -11], [12, 5], [-4, 8]];
    polyInk(ctx, quills, col || '#ec4899', 732, boil);
    const snout = [[5, -7], [15, -6], [22, 0], [14, 7], [4, 6]];
    polyInk(ctx, snout, '#fde68a', 733, boil);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(22, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    drawEye(ctx, 11, -3, 3.3, true);
    ctx.restore();
  }

  function drawTurtle(ctx, t, col, boil, asleep) {
    const pad = asleep ? 0 : Math.sin(t * 15);
    // Paddling flippers
    [[-11, 1], [8, -1]].forEach(([fx, dir], i) => {
      ctx.save(); ctx.translate(fx, 8); ctx.rotate(pad * 0.35 * dir);
      const fin = [[-5, -2], [5, -1], [4, 7], [-4, 6]];
      polyInk(ctx, fin, '#16a34a', 738 + i, boil);
      ctx.restore();
    });
    // Rear red nitro booster tank strapped onto shell
    const tank = [[-22, -4], [-13, -7], [-11, 2], [-21, 4]];
    polyInk(ctx, tank, '#ef4444', 741, boil);
    inkLine(ctx, -22, -1, -25, 0, 3, '#64748b');
    if (!asleep) {
      const fl = 5 + Math.sin(t * 42) * 3;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(-25, -2); ctx.lineTo(-25 - fl, 0); ctx.lineTo(-25, 3); ctx.closePath(); ctx.fill();
    }
    // Domed emerald carapace + hexagonal scute lines
    const shell = [[-16, 7], [-14, -7], [-5, -14], [6, -13], [13, -4], [12, 7], [-2, 9]];
    polyInk(ctx, shell, col || '#22c55e', 742, boil);
    inkLine(ctx, -10, -2, -4, -9, 1.5, '#14532d');
    inkLine(ctx, -4, -9, 5, -9, 1.5, '#14532d');
    inkLine(ctx, 5, -9, 9, -2, 1.5, '#14532d');
    inkLine(ctx, -4, -9, -1, 5, 1.5, '#14532d');
    inkLine(ctx, 5, -9, 4, 5, 1.5, '#14532d');
    // Stretched turtle head + aviator goggles
    const head = [[10, -2], [18, -10], [25, -8], [26, 0], [18, 4], [11, 3]];
    polyInk(ctx, head, '#4ade80', 743, boil);
    inkLine(ctx, 13, -7, 25, -6, 3.2, '#475569');
    ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(20, -6.5, 4.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  const DRAWERS = {
    snail: drawSnail,
    cockroach: drawCockroach,
    duck: drawDuck,
    hedgehog: drawHedgehog,
    turtle: drawTurtle
  };

  App.drawDerbyRacer = function drawDerbyRacer(ctx, r, x, y, now, idx, scale, stationary) {
    const fn = DRAWERS[r.id];
    if (!fn) return false;
    const boil = (App.state && App.state.sketchFrame || 0) % 3;
    const asleep = Boolean(r.sleepT);
    const t = stationary ? 0.2 : now + idx * 0.7;
    ctx.save();
    ctx.translate(x, y);
    if (scale && scale !== 1) ctx.scale(scale, scale);
    if (!stationary && !asleep) ctx.rotate(Math.sin(t * 14) * 0.045);
    fn(ctx, t, r.color, boil, asleep);
    ctx.restore();
    return true;
  };
})();
