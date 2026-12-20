(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const INK = '#2c2535';

  // Deterministic pseudo-random based on coordinates/seed (zero flicker!)
  function hash(n, seed = 1) {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function sketchLine(ctx, x1, y1, x2, y2, stroke = INK, lw = 2.0, seed = 1, passes = 2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1) return;
    const segs = Math.max(2, Math.min(9, Math.round(len / 28)));
    const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let p = 0; p < passes; p++) {
      ctx.globalAlpha = p === 0 ? 0.92 : 0.44;
      ctx.lineWidth = p === 0 ? lw : Math.max(0.9, lw * 0.62);
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const wob = (hash(i * 13 + p * 31, seed) - 0.5) * (p === 0 ? 2.1 : 3.2);
        const px = x1 + (x2 - x1) * t + nx * wob;
        const py = y1 + (y2 - y1) * t + ny * wob;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function sketchRectStroke(ctx, x, y, w, h, stroke = INK, lw = 2.0, seed = 1, dash = null) {
    const ov = 2.2;
    ctx.save();
    if (dash && ctx.setLineDash) ctx.setLineDash(dash);
    sketchLine(ctx, x - ov, y, x + w + ov, y, stroke, lw, seed + 1, dash ? 1 : 2);
    sketchLine(ctx, x + w, y - ov, x + w, y + h + ov, stroke, lw, seed + 2, dash ? 1 : 2);
    sketchLine(ctx, x + w + ov, y + h, x - ov, y + h, stroke, lw, seed + 3, dash ? 1 : 2);
    sketchLine(ctx, x, y + h + ov, x, y - ov, stroke, lw, seed + 4, dash ? 1 : 2);
    if (dash && ctx.setLineDash) ctx.setLineDash([]);
    ctx.restore();
  }

  function sketchHatchFill(ctx, x, y, w, h, color = 'rgba(44,37,53,0.18)', step = 7, seed = 1, cross = false) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    let idx = 0;
    for (let d = -h; d < w + h; d += step) {
      idx++;
      const j = (hash(idx * 7, seed) - 0.5) * 2.2;
      const g = (hash(idx * 11, seed + 9) - 0.5) * 1.4;
      ctx.lineWidth = 0.8 + hash(idx * 5, seed + 3) * 0.65;
      ctx.globalAlpha = 0.45 + hash(idx * 3, seed + 5) * 0.35;
      ctx.beginPath();
      ctx.moveTo(x + d + j, y + h + 2);
      ctx.lineTo(x + d + h + g, y - 2);
      ctx.stroke();
      if (cross && idx % 2 === 0) {
        ctx.globalAlpha *= 0.65;
        ctx.beginPath();
        ctx.moveTo(x + d - j, y - 2);
        ctx.lineTo(x + d + h - g, y + h + 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function sketchBox(ctx, cx, cy, w, h, fill, pat = 900, stroke = INK, lw = 2.0, frame = 0, rad = 6) {
    const hw = w * 0.5, hh = h * 0.5, x = cx - hw, y = cy - hh;
    ctx.save();
    ctx.fillStyle = fill || '#fffdf4';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.restore();

    if (App.looseInk && w <= 360 && h <= 360 && fill && fill !== 'transparent') {
      const spr = App.looseInk([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], fill, pat, frame % 3);
      ctx.save(); ctx.translate(cx, cy);
      ctx.globalAlpha = 0.58;
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
      ctx.restore();
    } else if (fill && fill !== 'transparent') {
      sketchHatchFill(ctx, x, y, w, h, 'rgba(44,37,53,0.065)', 11, pat + (frame % 2), false);
    }

    if (stroke) sketchRectStroke(ctx, x, y, w, h, stroke, lw, pat + Math.round(cx * 0.1 + cy * 0.1));
  }

  function sketchCircle(ctx, cx, cy, r, fill, stroke = INK, lw = 2.1, seed = 1, hatchColor = null, cross = false) {
    const segs = Math.max(12, Math.min(28, Math.round(r * 0.72)));
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const dr = (hash(i * 19, seed) - 0.5) * Math.min(3.2, r * 0.085);
      pts.push([cx + Math.cos(a) * (r + dr), cy + Math.sin(a) * (r + dr)]);
    }
    ctx.save();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
      if (hatchColor) {
        ctx.save(); ctx.clip();
        sketchHatchFill(ctx, cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4, hatchColor, Math.max(4, Math.min(9, r * 0.25)), seed + 7, cross);
        ctx.restore();
      }
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let p = 0; p < 2; p++) {
        ctx.globalAlpha = p === 0 ? 0.94 : 0.44;
        ctx.lineWidth = p === 0 ? lw : Math.max(0.85, lw * 0.58);
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const pt = pts[i % segs];
          const jx = p === 0 ? 0 : (hash(i * 23, seed + 41) - 0.5) * 2.4;
          const jy = p === 0 ? 0 : (hash(i * 29, seed + 53) - 0.5) * 2.4;
          if (i === 0) ctx.moveTo(pt[0] + jx, pt[1] + jy); else ctx.lineTo(pt[0] + jx, pt[1] + jy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function sketchPoly(ctx, pts, fill, stroke = INK, lw = 2.0, seed = 1, hatchColor = null) {
    if (!pts || pts.length < 3) return;
    ctx.save();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
      if (hatchColor) {
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const minX = Math.min(...xs), minY = Math.min(...ys);
        ctx.save(); ctx.clip();
        sketchHatchFill(ctx, minX, minY, Math.max(...xs) - minX, Math.max(...ys) - minY, hatchColor, 6, seed + 5, false);
        ctx.restore();
      }
    }
    ctx.restore();
    if (stroke) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        sketchLine(ctx, a[0], a[1], b[0], b[1], stroke, lw, seed + i * 7, 2);
      }
    }
  }

  App.pencilKit = { hash, sketchLine, sketchRectStroke, sketchHatchFill, sketchBox, sketchCircle, sketchPoly };
  App.drawPencilBox = sketchBox;
})();
