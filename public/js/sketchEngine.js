(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, particles, mouse, touchState, Shared } = App;
  const { ARENA, WEAPONS, clamp } = Shared;

  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  let paperCache = null;
  let paperCacheMode = '';
  const looseInkCache = new Map();

  function emitParticles(x, y, color, count, maxSpeed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * maxSpeed;
      particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.25 + Math.random() * 0.25, maxLife: 0.5, size: 2 + Math.random() * 3, color
      });
    }
  }

  function looseInk(points, color, pattern, variant) {
    let h = 2166136261;
    for (let i = 0; i < points.length; i++) {
      h = Math.imul(h ^ Math.round(points[i][0] * 2), 16777619);
      h = Math.imul(h ^ Math.round(points[i][1] * 2), 16777619);
    }
    const key = `${color}:${pattern}:${variant}:${points.length}:${h >>> 0}`;
    if (looseInkCache.has(key)) {
      const hit = looseInkCache.get(key);
      looseInkCache.delete(key);
      looseInkCache.set(key, hit);
      return hit;
    }

    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const width = maxX - minX, height = maxY - minY, pad = 16;

    const img = document.createElement('canvas');
    img.width = Math.ceil((width + pad * 2) * 2);
    img.height = Math.ceil((height + pad * 2) * 2);
    const p = img.getContext('2d');
    p.scale(2, 2);
    p.translate(pad - minX, pad - minY);
    p.strokeStyle = color;
    p.lineCap = 'round';

    const noise = n => {
      const v = Math.sin(n * 127.1 + pattern * 73.9) * 43758.5453;
      return v - Math.floor(v);
    };
    const redraw = (i, salt) => Math.sin(i * 1.79 + variant * 1.37 + salt * 3.17);
    function inside(x, y) {
      let yes = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
      }
      return yes;
    }

    const count = Math.min(540, Math.max(40, Math.ceil(width * height * 0.22)));
    for (let i = 0; i < count; i++) {
      const bx = minX + noise(i * 11 + 1) * width;
      const by = minY + noise(i * 11 + 2) * height;
      if (!inside(bx, by)) continue;
      const x = bx + redraw(i, 1) * 1.6;
      const y = by + redraw(i, 2) * 1.6;
      const a = Math.sin(bx * 0.08 + pattern) * 0.8 + Math.cos(by * 0.08 - pattern * 0.4) * 0.6;
      const len = (5 + noise(i * 11 + 4) * 6.5) * (1 + redraw(i, 4) * 0.16);
      const dx = Math.cos(a) * len, dy = Math.sin(a) * len;

      p.lineWidth = 0.65 + noise(i * 11 + 6) * 0.3;
      p.globalAlpha = 0.48 + noise(i * 11 + 7) * 0.28;
      p.beginPath();
      p.moveTo(x - dx * 0.5, y - dy * 0.5);
      p.lineTo(x + dx * 0.5, y + dy * 0.5);
      p.stroke();
    }

    p.globalAlpha = 0.85;
    p.lineWidth = 1.6;
    p.strokeStyle = '#3f3848';
    p.beginPath();
    points.forEach(([px, py], idx) => (idx ? p.lineTo(px, py) : p.moveTo(px, py)));
    p.closePath();
    p.stroke();

    const sprite = { image: img, x: minX - pad, y: minY - pad, width: img.width / 2, height: img.height / 2 };
    if (looseInkCache.size > 600) looseInkCache.delete(looseInkCache.keys().next().value);
    looseInkCache.set(key, sprite);
    return sprite;
  }

  function drawPaperBackground() {
    const { w, h } = App.getMapDims();
    const meta = Shared.GAME_MODES_BY_ID && Shared.GAME_MODES_BY_ID[state.gameMode];
    const isAuto = meta ? meta.paperStyle === 'lined' : state.gameMode === 'autobattle';
    if (!paperCache || paperCache.width !== w || paperCache.height !== h || paperCacheMode !== state.gameMode) {
      paperCache = document.createElement('canvas');
      paperCache.width = w;
      paperCache.height = h;
      paperCacheMode = state.gameMode;
      const p = paperCache.getContext('2d');
      p.fillStyle = '#fffdf4';
      p.fillRect(0, 0, w, h);
      p.strokeStyle = 'rgba(130, 165, 195, 0.16)';
      p.lineWidth = 1;
      if (!isAuto) for (let x = 28; x < w; x += 34) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, h); p.stroke(); }
      for (let y = 28; y < h; y += 34) { p.beginPath(); p.moveTo(0, y); p.lineTo(w, y); p.stroke(); }
      p.strokeStyle = 'rgba(215, 110, 120, 0.35)';
      p.lineWidth = 1.6;
      p.beginPath(); p.moveTo(54, 0); p.lineTo(54, h); p.stroke();
      if (!isAuto) {
        p.strokeStyle = '#6f6973';
        p.lineWidth = 2.4;
        p.setLineDash([12, 6]);
        p.strokeRect(ARENA.WALL, ARENA.WALL, w - ARENA.WALL * 2, h - ARENA.WALL * 2);
        p.setLineDash([]);
        p.strokeStyle = 'rgba(217, 119, 6, 0.25)';
        p.lineWidth = 2;
        p.setLineDash([8, 8]);
        p.beginPath(); p.arc(w / 2, h / 2, 115, 0, Math.PI * 2); p.stroke();
        p.setLineDash([]);
      }
    }
    ctx.drawImage(paperCache, 0, 0);
  }

  function drawEffectsAndParticles(dt) {
    const snap = state.latestSnap;
    if (snap && Array.isArray(snap.effects)) {
      snap.effects.forEach(e => {
        const alpha = clamp(e.t / Math.max(0.01, e.maxT), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (e.kind === 'chain' && e.x2 !== undefined) {
          ctx.strokeStyle = e.color || '#0ea5e9';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          for (let s = 1; s < 5; s++) {
            const frac = s / 5;
            ctx.lineTo(e.x + (e.x2 - e.x) * frac + (Math.random() - 0.5) * 18, e.y + (e.y2 - e.y) * frac + (Math.random() - 0.5) * 18);
          }
          ctx.lineTo(e.x2, e.y2);
          ctx.stroke();
        } else if (e.kind === 'boom' || e.kind === 'ring' || e.kind === 'reflect') {
          const p = 1 - alpha;
          ctx.strokeStyle = e.color;
          ctx.lineWidth = e.kind === 'boom' ? 3.5 : e.kind === 'reflect' ? 4 : 2;
          ctx.beginPath(); ctx.arc(e.x, e.y, (e.radius || 50) * (0.35 + p * 0.65), 0, Math.PI * 2); ctx.stroke();
          if (e.kind === 'boom') { ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = '#fb923c'; ctx.fill(); }
          else if (e.kind === 'reflect') { ctx.globalAlpha = alpha * 0.16; ctx.fillStyle = '#a855f7'; ctx.fill(); }
        } else if (e.kind === 'dash') {
          ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x, e.y, 14 * alpha, 0, Math.PI * 2); ctx.fill();
        } else if (e.kind === 'banner') {
          ctx.font = 'bold 22px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
          ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(e.text, e.x, e.y);
          ctx.fillStyle = e.color || '#d97706'; ctx.fillText(e.text, e.x, e.y);
        } else if (e.kind === 'text' || e.kind === 'dmg' || e.kind === 'levelup') {
          const rise = (1 - alpha) * 18;
          ctx.font = e.kind === 'levelup' ? 'bold 14px "Comic Sans MS", cursive' : 'bold 13px "Comic Sans MS", cursive';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(e.text, e.x, e.y - rise);
          ctx.fillStyle = e.color || '#334155'; ctx.fillText(e.text, e.x, e.y - rise);
        }
        ctx.restore();
      });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function drawReticle() {
    if (state.isSpectator || state.roomStatus !== 'PLAYING' || !mouse.inside || touchState.enabled) return;
    const pred = state.localPred;
    if (pred && (pred.weaponId === 'bomber' || pred.weaponId === 'boomerang')) {
      const wDef = WEAPONS.find(w => w.id === pred.weaponId);
      const maxR = (wDef && wDef.range) || 340;
      const minR = pred.weaponId === 'bomber' ? 85 : 130;
      const dx = mouse.x - pred.x, dy = mouse.y - pred.y, d = Math.hypot(dx, dy);
      if (d > 10) {
        const clampedD = clamp(d, minR, maxR);
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(pred.x + (dx / d) * clampedD, pred.y + (dy / d) * clampedD, pred.weaponId === 'bomber' ? 24 : 11, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(mouse.x, mouse.y);
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.moveTo(-14, 0); ctx.lineTo(-5, 0); ctx.moveTo(5, 0); ctx.lineTo(14, 0);
    ctx.moveTo(0, -14); ctx.lineTo(0, -5); ctx.moveTo(0, 5); ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  App.canvas = canvas;
  App.ctx = ctx;
  App.resetPaperCache = () => { paperCache = null; };
  App.emitParticles = emitParticles;
  App.looseInk = looseInk;
  App.drawPaperBackground = drawPaperBackground;
  App.drawEffectsAndParticles = drawEffectsAndParticles;
  App.drawReticle = drawReticle;
})();
