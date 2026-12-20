(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const INK = '#1e293b';
  const hatchCache = new Map();

  function getHatchPattern(ctx, color = 'rgba(30,41,59,0.16)', step = 8) {
    if (typeof document === 'undefined' || !ctx || !ctx.createPattern) return null;
    const key = `${color}:${step}`;
    if (hatchCache.has(key)) return hatchCache.get(key);
    const c = document.createElement('canvas');
    c.width = step * 2; c.height = step * 2;
    const g = c.getContext('2d');
    if (g) {
      g.strokeStyle = color; g.lineWidth = 1.1; g.lineCap = 'round';
      g.beginPath();
      for (let x = -c.width; x < c.width * 2; x += step) {
        g.moveTo(x, c.height); g.lineTo(x + c.height, 0);
      }
      g.stroke();
    }
    const pat = ctx.createPattern(c, 'repeat');
    hatchCache.set(key, pat);
    return pat;
  }

  function drawHatchRect(ctx, x, y, w, h, color = 'rgba(30,41,59,0.12)', step = 8, rad = 10) {
    const pat = getHatchPattern(ctx, color, step);
    ctx.fillStyle = pat || color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h);
    ctx.fill();
  }

  function drawTape(ctx, x, y, w = 34, ang = -0.22) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)'; ctx.lineWidth = 1;
    ctx.fillRect(-w * 0.5, -6, w, 12);
    ctx.strokeRect(-w * 0.5, -6, w, 12);
    ctx.restore();
  }

  function poly(g, pts, fill, stroke = INK, lw = 2) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }

  const ALIAS = {
    minefield: 'bomb', dice_duel: 'dice', russian_roulette: 'blast', mimic_chests: 'chest',
    magnifier: 'diamond', tea: 'shield', cuffs: 'hole', saw: 'blast', eject: 'lightning',
    hot_pizza: 'pizza', robin_hood: 'star', lightning_cross: 'lightning', golden_bunker: 'shield',
    butterfly_swap: 'star', coin_storm: 'coin', sticky: 'hole', swap1: 'lightning',
    mystery: 'dice', finish: 'crown', start: 'flag', grenade: 'bomb',
    cockroach: 'roach', hedgehog: 'hog', pepper: 'chili', double: 'dice', sleep: 'hole', kinder: 'chest'
  };

  function drawSketchIcon(g, key, x, y, r = 14, col = '#f59e0b') {
    if (!g) return;
    const raw = String(key || 'star').toLowerCase();
    const k = ALIAS[raw] || raw;
    g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
    if (k === 'star' || k === 'safe') {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r : r * 0.45;
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      poly(g, pts, '#facc15', INK, 2);
    } else if (k === 'crown' || k === 'gold') {
      poly(g, [[-r * 0.85, r * 0.5], [-r * 0.95, -r * 0.45], [-r * 0.35, 0], [0, -r * 0.72], [r * 0.35, 0], [r * 0.95, -r * 0.45], [r * 0.85, r * 0.5]], '#facc15', INK, 2);
    } else if (k === 'bomb' || k === 'blast' || k === 'skull') {
      g.fillStyle = '#334155'; g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.arc(-r * 0.05, r * 0.14, r * 0.68, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(r * 0.3, -r * 0.4); g.quadraticCurveTo(r * 0.65, -r * 0.85, r * 0.85, -r * 0.55); g.stroke();
      g.fillStyle = '#f97316'; g.beginPath(); g.arc(r * 0.85, -r * 0.55, r * 0.22, 0, Math.PI * 2); g.fill();
    } else if (k === 'shield') {
      poly(g, [[0, -r * 0.85], [r * 0.78, -r * 0.48], [r * 0.65, r * 0.28], [0, r * 0.9], [-r * 0.65, r * 0.28], [-r * 0.78, -r * 0.48]], '#38bdf8', INK, 2);
      g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(0, r * 0.55); g.stroke();
    } else if (k === 'lightning' || k === 'bolt' || k === 'zap') {
      poly(g, [[r * 0.15, -r * 0.9], [-r * 0.48, r * 0.08], [r * 0.05, r * 0.08], [-r * 0.18, r * 0.92], [r * 0.52, -r * 0.08], [0, -r * 0.08]], '#fde047', INK, 2);
    } else if (k === 'diamond') {
      poly(g, [[-r * 0.55, -r * 0.65], [r * 0.55, -r * 0.65], [r * 0.92, -r * 0.1], [0, r * 0.85], [-r * 0.92, -r * 0.1]], '#38bdf8', INK, 2);
      g.strokeStyle = '#e0f2fe'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-r * 0.85, -r * 0.1); g.lineTo(r * 0.85, -r * 0.1); g.stroke();
    } else if (k === 'coin') {
      g.fillStyle = '#facc15'; g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, r * 0.78, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#92400e'; g.beginPath(); g.moveTo(0, -r * 0.4); g.lineTo(0, r * 0.4); g.stroke();
    } else if (k === 'pizza') {
      poly(g, [[-r * 0.75, -r * 0.55], [r * 0.75, -r * 0.55], [0, r * 0.88]], '#fde047', INK, 2);
      poly(g, [[-r * 0.82, -r * 0.55], [r * 0.82, -r * 0.55], [r * 0.68, -r * 0.78], [-r * 0.68, -r * 0.78]], '#d97706', INK, 1.8);
      g.fillStyle = '#dc2626';
      g.beginPath(); g.arc(-r * 0.18, -r * 0.18, r * 0.16, 0, Math.PI * 2); g.arc(r * 0.16, r * 0.12, r * 0.15, 0, Math.PI * 2); g.fill();
    } else if (k === 'chest' || k === 'gift') {
      g.fillStyle = '#f59e0b'; g.strokeStyle = INK; g.lineWidth = 2;
      g.fillRect(-r * 0.72, -r * 0.45, r * 1.44, r * 1.15); g.strokeRect(-r * 0.72, -r * 0.45, r * 1.44, r * 1.15);
      g.fillStyle = '#ef4444'; g.fillRect(-r * 0.14, -r * 0.45, r * 0.28, r * 1.15); g.fillRect(-r * 0.72, -r * 0.08, r * 1.44, r * 0.26);
    } else if (k === 'vampire' || k === 'mimic') {
      poly(g, [[-r * 0.7, -r * 0.6], [r * 0.7, -r * 0.6], [r * 0.55, r * 0.65], [-r * 0.55, r * 0.65]], '#a855f7', INK, 2);
      poly(g, [[-r * 0.4, 0], [-r * 0.22, r * 0.45], [-r * 0.05, 0]], '#fff', INK, 1.4);
      poly(g, [[r * 0.05, 0], [r * 0.22, r * 0.45], [r * 0.4, 0]], '#fff', INK, 1.4);
    } else if (k === 'seven') {
      g.font = `bold ${Math.round(r * 1.5)}px "Comic Sans MS", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#dc2626'; g.strokeStyle = INK; g.lineWidth = 2;
      g.strokeText('7', 0, 1); g.fillText('7', 0, 1);
    } else if (k === 'ladder') {
      g.strokeStyle = '#92400e'; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-r * 0.4, -r * 0.8); g.lineTo(-r * 0.2, r * 0.8); g.moveTo(r * 0.2, -r * 0.8); g.lineTo(r * 0.4, r * 0.8);
      for (let ry = -0.45; ry <= 0.5; ry += 0.45) { g.moveTo(-r * 0.35, r * ry); g.lineTo(r * 0.35, r * ry); }
      g.stroke();
    } else if (k === 'snake') {
      g.strokeStyle = '#16a34a'; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.6); g.bezierCurveTo(r * 0.7, -r * 0.3, -r * 0.7, r * 0.3, r * 0.5, r * 0.65); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    } else if (k === 'hole') {
      g.fillStyle = '#1e293b'; g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, r * 0.1, r * 0.78, r * 0.48, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (k === 'banana') {
      poly(g, [[-r * 0.7, r * 0.35], [-r * 0.1, -r * 0.7], [r * 0.7, r * 0.35], [0, 0]], '#fde047', INK, 2);
    } else if (k === 'skate') {
      g.strokeStyle = INK; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(-r * 0.78, -r * 0.15); g.lineTo(r * 0.78, -r * 0.15); g.stroke();
      g.fillStyle = '#0284c7'; g.fillRect(-r * 0.72, -r * 0.35, r * 1.44, r * 0.25); g.strokeRect(-r * 0.72, -r * 0.35, r * 1.44, r * 0.25);
      g.fillStyle = '#facc15';
      for (const wx of [-0.45, 0.45]) { g.beginPath(); g.arc(wx * r, r * 0.18, r * 0.22, 0, Math.PI * 2); g.fill(); g.stroke(); }
    } else if (k === 'snail' || k === 'roach' || k === 'duck' || k === 'hog' || k === 'turtle') {
      g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(0, 2, r * 0.78, r * 0.55, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (k === 'snail' || k === 'turtle') {
        g.strokeStyle = INK; g.lineWidth = 1.6;
        g.beginPath(); g.arc(-r * 0.1, 0, r * 0.36, 0, Math.PI * 1.5); g.stroke();
      } else if (k === 'roach') {
        g.beginPath(); g.moveTo(r * 0.6, -2); g.lineTo(r * 0.95, -r * 0.55); g.moveTo(r * 0.6, 2); g.lineTo(r * 0.95, r * 0.45); g.stroke();
      } else if (k === 'duck') {
        poly(g, [[r * 0.65, -2], [r * 1.05, 0], [r * 0.65, 4]], '#f97316', INK, 1.5);
      } else {
        for (let sx = -0.5; sx <= 0.3; sx += 0.25) { g.beginPath(); g.moveTo(sx * r, -r * 0.45); g.lineTo(sx * r - 3, -r * 0.85); g.stroke(); }
      }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.42, -r * 0.15, 3.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(r * 0.48, -r * 0.15, 1.6, 0, Math.PI * 2); g.fill();
    } else if (k === 'flag') {
      g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-r * 0.45, r * 0.75); g.lineTo(-r * 0.45, -r * 0.78); g.stroke();
      poly(g, [[-r * 0.45, -r * 0.78], [r * 0.62, -r * 0.42], [-r * 0.45, -r * 0.05]], '#ef4444', INK, 1.8);
    } else if (k === 'rocket' || k === 'boost' || k === 'chili') {
      poly(g, [[r * 0.75, 0], [-r * 0.45, -r * 0.48], [-r * 0.25, 0], [-r * 0.45, r * 0.48]], col || '#ef4444', INK, 2);
    } else {
      g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.roundRect(-r * 0.68, -r * 0.68, r * 1.36, r * 1.36, 4); g.fill(); g.stroke();
      g.fillStyle = INK;
      [[-0.3, -0.3], [0.3, 0.3], [0, 0]].forEach(([px, py]) => { g.beginPath(); g.arc(px * r, py * r, 2.1, 0, Math.PI * 2); g.fill(); });
    }
    g.restore();
  }

  const SVG_PATHS = {
    star: '<polygon points="12 2 15 9 22 9 16 14 18 21 12 17 6 21 8 14 2 9 9 9" fill="#facc15"/>',
    crown: '<path d="M3 18h18l-2-10-4 4-3-6-3 6-4-4z" fill="#facc15"/>',
    gear: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10l2 2M19 5l-2 2M7 17l-2 2"/>',
    sound: '<polygon points="4 9 9 9 14 4 14 20 9 15 4 15" fill="currentColor"/><path d="M17 8a5 5 0 0 1 0 8"/>',
    mute: '<polygon points="4 9 9 9 14 4 14 20 9 15 4 15" fill="currentColor"/><path d="M17 9l4 6m0-6l-4 6"/>',
    sword: '<path d="M5 19l14-14M15 4h5v5M7 13l4 4"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="3" fill="#fffdf4"/><circle cx="8.5" cy="8.5" r="1.5" fill="#1e293b"/><circle cx="15.5" cy="15.5" r="1.5" fill="#1e293b"/><circle cx="12" cy="12" r="1.5" fill="#1e293b"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9v3m-3-3v2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a12 12 0 0 1 0 18M12 3a12 12 0 0 0 0 18"/>',
    home: '<path d="M3 11l9-8 9 8v9H5v-9z"/>',
    bolt: '<polygon points="13 2 5 14 11 14 9 22 19 10 13 10" fill="#fde047"/>',
    shield: '<path d="M12 3l7 4v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V7z" fill="#38bdf8"/>',
    skull: '<circle cx="12" cy="10" r="6" fill="#e9d5ff"/><path d="M9 16v3h6v-3M10 10h.01M14 10h.01"/>',
    crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'
  };

  const SVG_ALIASES = {
    arena: 'sword', autobattle: 'shield', race: 'bolt', fallguys: 'crown',
    buckshot: 'crosshair', dice_drop: 'dice', board: 'star', roulette: 'dice', derby: 'bolt',
    mk_fight: 'sword', football: 'bolt', mind_luck: 'dice', marble_race: 'star', bomberman: 'bomb',
    blade_ball: 'bolt', glass_bridge: 'shield', paper_io: 'star',
    fps: 'crosshair', fps_dm: 'crosshair', fps_gg: 'crosshair', fps_loot: 'crosshair', fps_infect: 'skull', koth: 'crown'
  };

  function sketchIconSvg(key = 'star', size = 16) {
    const mapped = SVG_ALIASES[key] || key;
    const inner = SVG_PATHS[mapped] || SVG_PATHS.star;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:3px">${inner}</svg>`;
  }

  function drawPencilBox(ctx, cx, cy, w, h, col, pat = 900, stroke = INK, lw = 2.0, frame = 0, rad = 8) {
    if (App.pencilKit && App.pencilKit.sketchBox) {
      App.pencilKit.sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, frame, rad);
      return;
    }
    const hw = w * 0.5, hh = h * 0.5;
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    ctx.save(); ctx.translate(cx, cy);
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, frame % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(-hw, -hh, w, h);
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-hw, -hh, w, h, rad); else ctx.rect(-hw, -hh, w, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  App.sketchIcons = { getHatchPattern, drawHatchRect, drawTape, drawSketchIcon, sketchIconSvg, drawPencilBox };
  App.drawSketchIcon = drawSketchIcon;
  App.sketchIconSvg = sketchIconSvg;
  App.drawPencilBox = drawPencilBox;
})();
