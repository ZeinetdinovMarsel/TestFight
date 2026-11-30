(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./arenaConfig'));
  } else {
    root.PencilMapGen = factory(root.PencilArenaConfig);
  }
})(typeof self !== 'undefined' ? self : this, function (cfg) {
  'use strict';

  const { ARENA, clamp } = cfg;
  const rand = (a, b) => a + Math.random() * (b - a);

  function getArenaDimensions(playerCount) {
    const n = Math.max(2, Number(playerCount) || 4);
    if (n <= 3) return { w: 1120, h: 680, scale: 'compact' };
    if (n <= 6) return { w: 1320, h: 790, scale: 'standard' };
    if (n <= 9) return { w: 1500, h: 900, scale: 'large' };
    return { w: 1680, h: 1000, scale: 'mega' };
  }

  function makeEraser(id, x, y, w = 88, h = 44) {
    return { id, kind: 'eraser', shape: 'rect', x: Math.round(x), y: Math.round(y), w, h, r: 12, label: 'ЛАСТИК', hp: 60, maxHp: 60, alive: true, respawnTimer: 0, flashTimer: 0 };
  }

  function makeRuler(id, x, y, vertical = false) {
    const w = vertical ? 24 : 132, h = vertical ? 132 : 24;
    return { id, kind: 'ruler', shape: 'rect', x: Math.round(x), y: Math.round(y), w, h, r: 6, label: 'ЛИНЕЙКА', alive: true };
  }

  function makeSharpener(id, cx, cy) {
    return { id, kind: 'sharpener', shape: 'circle', cx: Math.round(cx), cy: Math.round(cy), radius: 34, label: 'ТОЧИЛКА', alive: true };
  }

  function obsCenter(obs) {
    return obs.shape === 'circle'
      ? { x: obs.cx, y: obs.cy, r: obs.radius }
      : { x: obs.x + obs.w / 2, y: obs.y + obs.h / 2, r: Math.max(obs.w, obs.h) * 0.55 };
  }

  function overlapsAny(x, y, r, list, pad = 28) {
    for (const item of list) {
      const c = item.shape ? obsCenter(item) : { x: item.x, y: item.y, r: item.r || 24 };
      if (Math.hypot(x - c.x, y - c.y) < r + c.r + pad) return true;
    }
    return false;
  }

  function buildDynamicSpawns(w, h, obstacles) {
    const ring = [];
    const margin = 88;
    const pts = [
      [margin, margin], [w - margin, h - margin], [w - margin - 60, margin], [margin + 60, h - margin],
      [w * 0.5, margin - 6], [w * 0.5, h - margin + 6], [margin, h * 0.36], [w - margin, h * 0.64],
      [w * 0.33, margin - 6], [w * 0.67, h - margin + 6], [w * 0.67, margin - 6], [w * 0.33, h - margin + 6]
    ];
    for (const [px, py] of pts) {
      let x = clamp(Math.round(px), ARENA.WALL + 36, w - ARENA.WALL - 36);
      let y = clamp(Math.round(py), ARENA.WALL + 36, h - ARENA.WALL - 36);
      if (overlapsAny(x, y, ARENA.PLAYER_RADIUS + 8, obstacles, 14)) {
        const dx = w / 2 - x, dy = h / 2 - y, d = Math.hypot(dx, dy) || 1;
        x = Math.round(x + (dx / d) * 45);
        y = Math.round(y + (dy / d) * 45);
      }
      ring.push({ x, y });
    }
    return ring;
  }

  function addObstacleSafe(obstacles, candidate, w, h) {
    const c = obsCenter(candidate);
    if (c.x - c.r < ARENA.WALL + 68 || c.x + c.r > w - ARENA.WALL - 68) return false;
    if (c.y - c.r < ARENA.WALL + 68 || c.y + c.r > h - ARENA.WALL - 68) return false;
    if (overlapsAny(c.x, c.y, c.r, obstacles, 48)) return false;
    obstacles.push(candidate);
    return true;
  }

  function generateArenaMap(playerCount = 4) {
    const { w, h, scale } = getArenaDimensions(playerCount);
    const jx = () => rand(-32, 32);
    const jy = () => rand(-24, 24);
    const flipX = Math.random() < 0.5;
    const fx = ratio => (flipX ? (1 - ratio) : ratio) * w;
    const fy = ratio => ratio * h;

    const obstacles = [];
    const theme = Math.floor(Math.random() * 4);

    if (theme === 0) {
      // Classic Notebook: destructible erasers + sharp corners
      addObstacleSafe(obstacles, makeEraser('er_1', fx(0.24) - 44 + jx(), fy(0.27) - 22 + jy()), w, h);
      addObstacleSafe(obstacles, makeEraser('er_2', fx(0.76) - 44 + jx(), fy(0.73) - 22 + jy()), w, h);
      addObstacleSafe(obstacles, makeSharpener('sh_1', fx(0.74) + jx(), fy(0.29) + jy()), w, h);
      addObstacleSafe(obstacles, makeSharpener('sh_2', fx(0.26) + jx(), fy(0.71) + jy()), w, h);
    } else if (theme === 1) {
      // Ruler Canyon: wooden rulers + central erasers
      addObstacleSafe(obstacles, makeRuler('rl_1', fx(0.32) - 12 + jx() * 0.5, fy(0.28) - 66, true), w, h);
      addObstacleSafe(obstacles, makeRuler('rl_2', fx(0.68) - 12 + jx() * 0.5, fy(0.72) - 66, true), w, h);
      addObstacleSafe(obstacles, makeEraser('er_1', fx(0.50) - 44 + jx(), fy(0.25) - 22), w, h);
      addObstacleSafe(obstacles, makeEraser('er_2', fx(0.50) - 44 + jx(), fy(0.75) - 22), w, h);
      addObstacleSafe(obstacles, makeSharpener('sh_1', fx(0.20) + jx(), fy(0.50) + jy()), w, h);
    } else if (theme === 2) {
      // Sharpened Ring: twin sharpeners flanking center + 4 surrounding erasers
      addObstacleSafe(obstacles, makeSharpener('sh_1', w * 0.41 + jx() * 0.3, h * 0.5 + jy() * 0.3), w, h);
      addObstacleSafe(obstacles, makeSharpener('sh_2', w * 0.59 + jx() * 0.3, h * 0.5 + jy() * 0.3), w, h);
      addObstacleSafe(obstacles, makeEraser('er_1', fx(0.24) - 44 + jx(), fy(0.28) - 22), w, h);
      addObstacleSafe(obstacles, makeEraser('er_2', fx(0.76) - 44 + jx(), fy(0.28) - 22), w, h);
      addObstacleSafe(obstacles, makeEraser('er_3', fx(0.24) - 44 + jx(), fy(0.72) - 22), w, h);
      addObstacleSafe(obstacles, makeEraser('er_4', fx(0.76) - 44 + jx(), fy(0.72) - 22), w, h);
    } else {
      // Diagonal Cross: horizontal rulers + sharpeners + erasers
      addObstacleSafe(obstacles, makeRuler('rl_1', fx(0.28) - 66, fy(0.32) - 12 + jy() * 0.4, false), w, h);
      addObstacleSafe(obstacles, makeRuler('rl_2', fx(0.72) - 66, fy(0.68) - 12 + jy() * 0.4, false), w, h);
      addObstacleSafe(obstacles, makeEraser('er_1', fx(0.72) - 44 + jx(), fy(0.28) - 22), w, h);
      addObstacleSafe(obstacles, makeEraser('er_2', fx(0.28) - 44 + jx(), fy(0.72) - 22), w, h);
      addObstacleSafe(obstacles, makeSharpener('sh_1', w * 0.38 + jx() * 0.3, h * 0.5 + jy() * 0.3), w, h);
    }

    if (scale === 'large' || scale === 'mega') {
      addObstacleSafe(obstacles, makeEraser('er_x1', fx(0.18) - 44, fy(0.50) - 22 + jy()), w, h);
      addObstacleSafe(obstacles, makeEraser('er_x2', fx(0.82) - 44, fy(0.50) - 22 + jy()), w, h);
      if (scale === 'mega') {
        addObstacleSafe(obstacles, makeSharpener('sh_x1', fx(0.50) + jx(), fy(0.20) + jy()), w, h);
        addObstacleSafe(obstacles, makeSharpener('sh_x2', fx(0.50) + jx(), fy(0.80) + jy()), w, h);
      }
    }

    const jumpPads = [
      { id: 'pad_tr', x: Math.round(w - 108), y: Math.round(108), r: 24, targetX: Math.round(w * 0.56), targetY: Math.round(h * 0.46) },
      { id: 'pad_bl', x: Math.round(108), y: Math.round(h - 108), r: 24, targetX: Math.round(w * 0.44), targetY: Math.round(h * 0.54) }
    ];
    if (scale === 'large' || scale === 'mega') {
      jumpPads.push(
        { id: 'pad_tl', x: Math.round(108), y: Math.round(108), r: 24, targetX: Math.round(w * 0.44), targetY: Math.round(h * 0.46) },
        { id: 'pad_br', x: Math.round(w - 108), y: Math.round(h - 108), r: 24, targetX: Math.round(w * 0.56), targetY: Math.round(h * 0.54) }
      );
    }

    const barrelSpots = [
      { id: 'barrel_l', x: Math.round(w * 0.14), y: Math.round(h * 0.50), r: 20 },
      { id: 'barrel_r', x: Math.round(w * 0.86), y: Math.round(h * 0.50), r: 20 }
    ];
    if (scale !== 'compact') {
      barrelSpots.push(
        { id: 'barrel_t', x: Math.round(w * 0.50), y: Math.round(h * 0.14), r: 20 },
        { id: 'barrel_b', x: Math.round(w * 0.50), y: Math.round(h * 0.86), r: 20 }
      );
    }
    const cleanBarrels = barrelSpots.filter(b => !overlapsAny(b.x, b.y, b.r + 12, obstacles, 14));

    const boostPads = [];
    const boostCandidates = [
      { id: 'bp_1', x: Math.round(w * 0.50), y: Math.round(h * 0.34), angle: 0, r: 24 },
      { id: 'bp_2', x: Math.round(w * 0.50), y: Math.round(h * 0.66), angle: Math.PI, r: 24 }
    ];
    if (scale === 'large' || scale === 'mega') {
      boostCandidates.push(
        { id: 'bp_3', x: Math.round(w * 0.36), y: Math.round(h * 0.50), angle: -Math.PI / 2, r: 24 },
        { id: 'bp_4', x: Math.round(w * 0.64), y: Math.round(h * 0.50), angle: Math.PI / 2, r: 24 }
      );
    }
    for (const bp of boostCandidates) {
      if (!overlapsAny(bp.x, bp.y, bp.r + 6, obstacles, 10) && !overlapsAny(bp.x, bp.y, bp.r, cleanBarrels, 14)) {
        boostPads.push(bp);
      }
    }

    const portals = [];
    if (scale !== 'compact' && (scale === 'mega' || scale === 'large' || Math.random() < 0.7)) {
      const p1 = { id: 'pt_a', pairId: 'pt_b', x: Math.round(fx(0.14)), y: Math.round(h * 0.18), r: 22, color: '#8b5cf6' };
      const p2 = { id: 'pt_b', pairId: 'pt_a', x: Math.round(fx(0.86)), y: Math.round(h * 0.82), r: 22, color: '#06b6d4' };
      if (!overlapsAny(p1.x, p1.y, 26, [...obstacles, ...jumpPads, ...cleanBarrels], 18) &&
          !overlapsAny(p2.x, p2.y, 26, [...obstacles, ...jumpPads, ...cleanBarrels], 18)) {
        portals.push(p1, p2);
      }
    }

    return {
      w, h, scale, theme,
      obstacles,
      jumpPads,
      barrelSpots: cleanBarrels,
      boostPads,
      portals,
      spawnPoints: buildDynamicSpawns(w, h, obstacles)
    };
  }

  return { getArenaDimensions, generateArenaMap };
});
