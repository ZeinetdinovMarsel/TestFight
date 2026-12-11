(function (App) {
  const CACHE = {};
  const INK = '#261e30';

  function noise(n, s) {
    const v = Math.sin(n * 127.1 + s * 73.9) * 43758.5453;
    return v - Math.floor(v);
  }

  function inkLine(ctx, x1, y1, x2, y2, w = 1.5, col = INK, wobble = 0.9) {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineWidth = w;
    ctx.globalAlpha = 0.88;
    const mx = (x1 + x2) * 0.5 + (noise(x1 + y2, 3) - 0.5) * wobble * 2;
    const my = (y1 + y2) * 0.5 + (noise(y1 + x2, 7) - 0.5) * wobble * 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(mx, my); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(0.8, w * 0.65);
    ctx.beginPath(); ctx.moveTo(x1 + 0.6, y1 - 0.5); ctx.lineTo(x2 - 0.5, y2 + 0.6); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function pencilScribble(ctx, x, y, w, h, col, seed = 1, density = 0.34, alpha = 0.72) {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    const cnt = Math.min(420, Math.max(24, Math.ceil(w * h * density)));
    for (let i = 0; i < cnt; i++) {
      const bx = x + noise(i * 11 + 1, seed) * w;
      const by = y + noise(i * 11 + 2, seed) * h;
      const ang = Math.sin(bx * 0.1 + seed) * 0.72 + Math.cos(by * 0.1 - seed * 0.4) * 0.55;
      const len = 5 + noise(i * 11 + 4, seed) * 7.5;
      const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
      ctx.lineWidth = 0.75 + noise(i * 11 + 6, seed) * 0.55;
      ctx.globalAlpha = alpha * (0.55 + noise(i * 11 + 7, seed) * 0.45);
      ctx.beginPath();
      ctx.moveTo(Math.max(x, Math.min(x + w, bx - dx)), Math.max(y, Math.min(y + h, by - dy)));
      ctx.lineTo(Math.max(x, Math.min(x + w, bx + dx)), Math.max(y, Math.min(y + h, by + dy)));
      ctx.stroke();
    }
    ctx.restore();
  }

  function pencilPaper(ctx, bg = '#fbf7ec') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 64, 64);
    pencilScribble(ctx, 0, 0, 64, 64, 'rgba(148,163,184,0.32)', 9, 0.08, 0.35);
  }

  function hatchShade(ctx, x, y, w, h, alpha = 0.25) {
    pencilScribble(ctx, x, y, w, h, `rgba(38,30,48,${alpha})`, 41, 0.22, 0.8);
  }

  function inkRect(ctx, x, y, w, h, lw = 1.6, col = INK) {
    inkLine(ctx, x, y, x + w, y, lw, col, 0.7);
    inkLine(ctx, x + w, y, x + w, y + h, lw, col, 0.7);
    inkLine(ctx, x + w, y + h, x, y + h, lw, col, 0.7);
    inkLine(ctx, x, y + h, x, y, lw, col, 0.7);
  }

  function drawCrateBox(ctx, x, y, w, h, bg, brace) {
    ctx.fillStyle = '#fbf7ec'; ctx.fillRect(x, y, w, h);
    pencilScribble(ctx, x + 2, y + 2, w - 4, h - 4, bg, 17, 0.36, 0.84);
    const pad = 6;
    pencilScribble(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, brace || bg, 23, 0.16, 0.55);
    hatchShade(ctx, x + 2, y + h - 11, w - 4, 9, 0.28);
    inkRect(ctx, x + 1, y + 1, w - 2, h - 2, 1.8);
    inkRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 1.4);
    inkLine(ctx, x + pad, y + pad, x + w - pad, y + h - pad, 1.6);
    inkLine(ctx, x + w - pad, y + pad, x + pad, y + h - pad, 1.6);
  }

  function drawWallBase(ctx, mapId, pal) {
    pencilPaper(ctx, '#fcf8ee');
    pencilScribble(ctx, 0, 0, 64, 64, pal.wallBg || '#e7d5b2', 5, 0.28, 0.78);
    if (mapId === 'office') {
      pencilScribble(ctx, 0, 40, 64, 24, '#94a3b8', 12, 0.26, 0.55);
      inkLine(ctx, 0, 40, 64, 40, 1.8);
      inkLine(ctx, 0, 58, 64, 58, 1.6);
      inkLine(ctx, 2, 10, 62, 10, 1.0, 'rgba(38,30,48,0.45)');
    } else if (mapId === 'cache') {
      pencilScribble(ctx, 0, 32, 64, 26, '#64748b', 19, 0.28, 0.55);
      pencilScribble(ctx, 0, 56, 64, 8, '#eab308', 29, 0.4, 0.9);
      inkLine(ctx, 0, 32, 64, 32, 1.8);
      inkLine(ctx, 32, 0, 32, 32, 1.3);
      inkLine(ctx, 16, 32, 16, 56, 1.3);
      hatchShade(ctx, 0, 56, 64, 8, 0.45);
    } else {
      const accent = mapId === 'mirage' ? (pal.pillarBg || '#b45309') : '#b8945e';
      pencilScribble(ctx, 0, 46, 64, 18, accent, 14, 0.24, 0.5);
      if (mapId === 'mirage') pencilScribble(ctx, 0, 21, 64, 7, pal.pillarBg || '#9a3412', 31, 0.35, 0.75);
      [16, 32, 48].forEach((y, row) => {
        inkLine(ctx, 0, y, 64, y, 1.2, 'rgba(38,30,48,0.58)');
        const sx = row % 2 ? 18 : 44;
        inkLine(ctx, sx, y - 16, sx, y, 1.1, 'rgba(38,30,48,0.52)');
      });
      hatchShade(ctx, 0, 48, 64, 16, 0.22);
    }
    inkLine(ctx, 1, 0, 1, 64, 1.2, 'rgba(38,30,48,0.35)');
  }

  function drawTower(ctx, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    hatchShade(ctx, 0, 0, 64, 8, 0.28);
    inkLine(ctx, 0, 8, 64, 8, 1.8);
    inkLine(ctx, 0, 32, 64, 32, 1.8);
    for (const wx of [9, 39]) {
      ctx.fillStyle = '#fbf7ec'; ctx.fillRect(wx, 12, 16, 15);
      pencilScribble(ctx, wx, 12, 16, 15, mapId === 'office' ? '#38bdf8' : '#334155', wx, 0.4, 0.78);
      inkRect(ctx, wx, 12, 16, 15, 1.5);
      if (mapId !== 'office') {
        inkLine(ctx, wx + 8, 12, wx + 8, 27, 1.2, '#e2e8f0');
        inkLine(ctx, wx, 20, wx + 16, 20, 1.2, '#e2e8f0');
      } else {
        pencilScribble(ctx, wx, 37, 16, 15, '#7dd3fc', wx + 5, 0.35, 0.75);
        inkRect(ctx, wx, 37, 16, 15, 1.5);
      }
    }
  }

  function drawPillarOrContainer(ctx, mapId, pal) {
    pencilPaper(ctx, '#fcf8ee');
    pencilScribble(ctx, 0, 0, 64, 64, pal.pillarBg || '#475569', 7, 0.38, 0.85);
    if (mapId === 'cache') {
      for (let x = 6; x < 60; x += 7) inkLine(ctx, x, 4, x, 60, 1.4, 'rgba(15,23,42,0.55)');
      pencilScribble(ctx, 8, 10, 16, 8, '#eab308', 9, 0.4, 0.9);
      inkRect(ctx, 2, 2, 60, 60, 2.0);
    } else {
      hatchShade(ctx, 0, 0, 64, 9, 0.22);
      hatchShade(ctx, 0, 54, 64, 10, 0.32);
      inkLine(ctx, 0, 9, 64, 9, 1.8); inkLine(ctx, 0, 54, 64, 54, 1.8);
      for (let x = 10; x < 60; x += 12) inkLine(ctx, x, 10, x, 54, 1.1, 'rgba(38,30,48,0.45)');
    }
  }

  function drawDoors(ctx, pal) {
    pencilPaper(ctx, '#fcf7eb');
    pencilScribble(ctx, 0, 0, 64, 64, pal.doorBg || '#92400e', 13, 0.4, 0.88);
    for (let x = 8; x < 64; x += 8) inkLine(ctx, x, 0, x, 64, 1, 'rgba(38,30,48,0.4)');
    inkLine(ctx, 32, 0, 32, 64, 2.4);
    for (const ox of [0, 32]) {
      inkLine(ctx, ox + 3, 4, ox + 29, 28, 1.8);
      inkLine(ctx, ox + 29, 4, ox + 3, 28, 1.8);
      inkLine(ctx, ox + 3, 36, ox + 29, 60, 1.8);
      pencilScribble(ctx, ox + 2, 12, 10, 4, '#334155', ox + 1, 0.4, 0.9);
    }
    inkRect(ctx, 1, 1, 62, 62, 1.6);
  }

  function drawArch(ctx, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    hatchShade(ctx, 0, 44, 64, 20, 0.35);
    inkLine(ctx, 0, 44, 64, 44, 2.0);
    for (let x = 8; x < 64; x += 12) inkLine(ctx, x, 24, x - 3, 44, 1.4);
    pencilScribble(ctx, 26, 26, 12, 18, pal.pillarBg || '#785a3c', 33, 0.35, 0.85);
    inkRect(ctx, 26, 26, 12, 18, 1.5);
  }

  function drawLowWall(ctx, mapId, pal) {
    pencilPaper(ctx, '#fcf8ee');
    if (mapId === 'office') {
      pencilScribble(ctx, 0, 0, 64, 28, '#93c5fd', 21, 0.22, 0.65);
      pencilScribble(ctx, 0, 28, 64, 36, '#94a3b8', 22, 0.28, 0.72);
      inkLine(ctx, 0, 2, 64, 2, 1.8); inkLine(ctx, 0, 28, 64, 28, 2.0);
      inkLine(ctx, 21, 0, 21, 28, 1.5); inkLine(ctx, 43, 0, 43, 28, 1.5);
    } else {
      drawWallBase(ctx, mapId, pal);
      hatchShade(ctx, 0, 0, 64, 8, 0.16);
      inkLine(ctx, 0, 8, 64, 8, 1.9);
    }
  }

  function drawDeckOrStairs(ctx, type, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    if (type === '=') {
      for (let y = 7; y < 64; y += 11) {
        hatchShade(ctx, 0, y, 64, 5, 0.32);
        inkLine(ctx, 0, y, 64, y, 1.6);
      }
      return;
    }
    hatchShade(ctx, 0, 10, 64, 14, 0.28);
    inkLine(ctx, 0, 10, 64, 10, 2.0);
  }

  function drawDoubleBox(ctx, mapId, pal) {
    if (mapId === 'office') {
      pencilPaper(ctx, '#eef2f7');
      pencilScribble(ctx, 0, 0, 64, 64, '#475569', 8, 0.34, 0.8);
      inkRect(ctx, 2, 2, 60, 60, 1.8);
      pencilScribble(ctx, 8, 8, 30, 34, '#38bdf8', 9, 0.28, 0.72);
      inkRect(ctx, 8, 8, 30, 34, 1.5);
      pencilScribble(ctx, 44, 12, 12, 6, '#ef4444', 10, 0.4, 0.9);
      pencilScribble(ctx, 44, 22, 12, 6, '#22c55e', 11, 0.4, 0.9);
      return;
    }
    const bg = pal.crateBg || '#d4a36a';
    drawCrateBox(ctx, 0, 0, 64, 31, bg, '#92400e');
    drawCrateBox(ctx, 0, 32, 64, 32, bg, '#78350f');
    inkLine(ctx, 0, 31, 64, 31, 2.2);
  }

  function buildTex(type, mapDef) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const pal = (mapDef && mapDef.palette) || {};
    const mapId = (mapDef && mapDef.id) || 'dust2';
    if (type === 'X') drawCrateBox(ctx, 0, 0, 64, 64, pal.crateBg || '#d4a36a', '#92400e');
    else if (type === 'B') drawDoubleBox(ctx, mapId, pal);
    else if (type === '^') drawTower(ctx, mapId, pal);
    else if (type === 'C') drawPillarOrContainer(ctx, mapId, pal);
    else if (type === 'D') drawDoors(ctx, pal);
    else if (type === 'A') drawArch(ctx, mapId, pal);
    else if (type === 'W') drawLowWall(ctx, mapId, pal);
    else if (type === 'H' || type === '=') drawDeckOrStairs(ctx, type, mapId, pal);
    else drawWallBase(ctx, mapId, pal);
    return c;
  }

  function getFpsTexture(type, mapDef) {
    const id = (mapDef && mapDef.id) || 'dust2';
    const key = `${id}:${type}`;
    if (!CACHE[key]) CACHE[key] = buildTex(type, mapDef);
    return CACHE[key];
  }

  App.getFpsTexture = getFpsTexture;
})(window.PencilApp = window.PencilApp || {});
