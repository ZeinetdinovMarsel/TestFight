(function (App) {
  const CACHE = {};
  const INK = '#1e293b';

  function inkLine(ctx, x1, y1, x2, y2, w = 1.4, col = INK) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function hatchBand(ctx, x, y, w, h, step = 6, alpha = 0.14) {
    ctx.strokeStyle = `rgba(30,41,59,${alpha})`; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -h; i < w; i += step) {
      ctx.moveTo(x + Math.max(0, i), y + (i < 0 ? -i : 0));
      ctx.lineTo(x + Math.min(w, i + h), y + Math.min(h, w - i));
    }
    ctx.stroke();
  }

  function drawCrateBox(ctx, x, y, w, h, bg, brace) {
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    const pad = 5;
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
    ctx.fillStyle = brace;
    ctx.fillRect(x + pad + 1, y + pad + 1, w - (pad + 1) * 2, 3);
    inkLine(ctx, x + pad, y + pad, x + w - pad, y + h - pad, 1.5, INK);
    inkLine(ctx, x + w - pad, y + pad, x + pad, y + h - pad, 1.5, INK);
    hatchBand(ctx, x + 2, y + h - 10, w - 4, 8, 5, 0.18);
  }

  function drawWallBase(ctx, mapId, pal) {
    ctx.fillStyle = pal.wallBg || '#f1ede4'; ctx.fillRect(0, 0, 64, 64);
    if (mapId === 'office') {
      ctx.fillStyle = '#dbe4ef'; ctx.fillRect(0, 42, 64, 22);
      ctx.fillStyle = '#64748b'; ctx.fillRect(0, 40, 64, 3);
      ctx.fillRect(0, 58, 64, 6);
      inkLine(ctx, 2, 8, 62, 8, 1.2, 'rgba(30,41,59,0.28)');
      hatchBand(ctx, 0, 44, 64, 14, 7, 0.08);
    } else if (mapId === 'cache') {
      ctx.fillStyle = 'rgba(71,85,105,0.16)'; ctx.fillRect(0, 32, 64, 32);
      inkLine(ctx, 0, 32, 64, 32, 2);
      inkLine(ctx, 32, 0, 32, 32, 1.3, 'rgba(30,41,59,0.35)');
      inkLine(ctx, 16, 32, 16, 64, 1.3, 'rgba(30,41,59,0.35)');
      ctx.fillStyle = '#eab308'; ctx.fillRect(0, 58, 64, 6);
      hatchBand(ctx, 0, 58, 64, 6, 8, 0.45);
    } else {
      const isMirage = mapId === 'mirage';
      ctx.fillStyle = isMirage ? 'rgba(180,83,9,0.18)' : 'rgba(180,140,85,0.18)';
      ctx.fillRect(0, 48, 64, 16);
      [16, 32, 48].forEach((y, row) => {
        inkLine(ctx, 0, y, 64, y, 1.2, 'rgba(30,41,59,0.34)');
        const sx = row % 2 ? 18 : 42;
        inkLine(ctx, sx, y - 16, sx, y, 1.1, 'rgba(30,41,59,0.34)');
      });
      if (isMirage) {
        ctx.fillStyle = pal.pillarBg || '#9a3412';
        ctx.fillRect(0, 22, 64, 5);
      }
      hatchBand(ctx, 0, 48, 64, 16, 6, 0.14);
    }
    inkLine(ctx, 0.5, 0, 0.5, 64, 1, 'rgba(30,41,59,0.25)');
  }

  function drawTower(ctx, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    ctx.fillStyle = 'rgba(30,41,59,0.16)'; ctx.fillRect(0, 0, 64, 7);
    inkLine(ctx, 0, 7, 64, 7, 2);
    inkLine(ctx, 0, 32, 64, 32, 2);
    const winPositions = [9, 39];
    for (const wx of winPositions) {
      ctx.fillStyle = mapId === 'office' ? '#93c5fd' : '#334155';
      ctx.fillRect(wx, 12, 16, 15);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(wx, 12, 16, 15);
      if (mapId !== 'office') {
        inkLine(ctx, wx + 8, 12, wx + 8, 27, 1.2, '#e2e8f0');
        inkLine(ctx, wx, 20, wx + 16, 20, 1.2, '#e2e8f0');
      } else {
        ctx.fillStyle = '#bae6fd'; ctx.fillRect(wx, 37, 16, 15);
        ctx.strokeRect(wx, 37, 16, 15);
        inkLine(ctx, wx + 2, 17, wx + 14, 17, 1, '#475569');
      }
    }
  }

  function drawPillarOrContainer(ctx, mapId, pal) {
    ctx.fillStyle = pal.pillarBg || '#475569'; ctx.fillRect(0, 0, 64, 64);
    if (mapId === 'cache') {
      for (let x = 4; x < 64; x += 6) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 4, 2, 56);
        inkLine(ctx, x, 4, x, 60, 1, 'rgba(255,255,255,0.22)');
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(1, 1, 62, 62);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(8, 10, 14, 7);
      inkLine(ctx, 20, 4, 20, 60, 2, '#334155');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, 0, 64, 9);
      ctx.fillRect(0, 55, 64, 9);
      inkLine(ctx, 0, 9, 64, 9, 1.8); inkLine(ctx, 0, 55, 64, 55, 1.8);
      for (let x = 10; x < 60; x += 11) inkLine(ctx, x, 10, x, 54, 1.2, 'rgba(15,23,42,0.4)');
      hatchBand(ctx, 0, 44, 64, 20, 5, 0.2);
    }
  }

  function drawDoors(ctx, pal) {
    ctx.fillStyle = pal.doorBg || '#7c4a21'; ctx.fillRect(0, 0, 64, 64);
    for (let x = 8; x < 64; x += 8) inkLine(ctx, x, 0, x, 64, 1, 'rgba(15,23,42,0.32)');
    inkLine(ctx, 32, 0, 32, 64, 2.6, '#0f172a');
    [0, 32].forEach((ox) => {
      inkLine(ctx, ox + 3, 4, ox + 29, 28, 2, INK);
      inkLine(ctx, ox + 29, 4, ox + 3, 28, 2, INK);
      inkLine(ctx, ox + 3, 36, ox + 29, 60, 2, INK);
      ctx.fillStyle = '#334155';
      ctx.fillRect(ox + 2, 12, 10, 4); ctx.fillRect(ox + 20, 48, 10, 4);
    });
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(26, 30, 3, 6); ctx.fillRect(35, 30, 3, 6);
  }

  function drawArch(ctx, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    ctx.fillStyle = 'rgba(15,23,42,0.28)'; ctx.fillRect(0, 46, 64, 18);
    inkLine(ctx, 0, 46, 64, 46, 2.2);
    for (let x = 8; x < 64; x += 12) inkLine(ctx, x, 24, x - 3, 46, 1.4, INK);
    ctx.fillStyle = pal.pillarBg || '#785a3c';
    ctx.fillRect(26, 26, 12, 20);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(26, 26, 12, 20);
    hatchBand(ctx, 0, 47, 64, 17, 5, 0.25);
  }

  function drawLowWall(ctx, mapId, pal) {
    if (mapId === 'office') {
      ctx.fillStyle = 'rgba(186,230,253,0.45)'; ctx.fillRect(0, 0, 64, 28);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 28, 64, 36);
      inkLine(ctx, 0, 2, 64, 2, 2); inkLine(ctx, 0, 28, 64, 28, 2.2);
      inkLine(ctx, 21, 0, 21, 28, 1.6); inkLine(ctx, 43, 0, 43, 28, 1.6);
      hatchBand(ctx, 0, 32, 64, 32, 6, 0.1);
    } else {
      drawWallBase(ctx, mapId, pal);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(0, 0, 64, 8);
      inkLine(ctx, 0, 8, 64, 8, 2);
      hatchBand(ctx, 0, 9, 64, 10, 5, 0.18);
    }
  }

  function drawDeckOrStairs(ctx, type, mapId, pal) {
    drawWallBase(ctx, mapId, pal);
    if (type === '=') {
      for (let y = 6; y < 64; y += 11) {
        ctx.fillStyle = 'rgba(255,255,255,0.34)'; ctx.fillRect(0, y - 4, 64, 4);
        ctx.fillStyle = 'rgba(15,23,42,0.28)'; ctx.fillRect(0, y, 64, 5);
        inkLine(ctx, 0, y, 64, y, 1.6);
      }
      return;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, 64, 9);
    ctx.fillStyle = 'rgba(15,23,42,0.28)'; ctx.fillRect(0, 9, 64, 6);
    inkLine(ctx, 0, 9, 64, 9, 2.2);
    hatchBand(ctx, 0, 15, 64, 49, 6, 0.16);
  }

  function drawDoubleBox(ctx, mapId, pal) {
    if (mapId === 'office') {
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(2, 2, 60, 60);
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(8, 8, 30, 34);
      ctx.strokeRect(8, 8, 30, 34);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(44, 12, 12, 6);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(44, 22, 12, 6);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(10, 48, 28, 9);
      return;
    }
    const bg = pal.crateBg || '#d4a36a';
    drawCrateBox(ctx, 0, 0, 64, 31, bg, 'rgba(0,0,0,0.14)');
    drawCrateBox(ctx, 0, 32, 64, 32, bg, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = INK; ctx.fillRect(0, 30, 64, 3);
  }

  function buildTex(type, mapDef) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const pal = (mapDef && mapDef.palette) || {};
    const mapId = (mapDef && mapDef.id) || 'dust2';
    if (type === 'X') drawCrateBox(ctx, 0, 0, 64, 64, pal.crateBg || '#d4a36a', 'rgba(255,255,255,0.22)');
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
