(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilBombermanConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOMBER_CFG = {
    COLS: 15,
    ROWS: 11,
    TILE: 50,
    OX: 48,
    OY: 100,
    CANVAS_W: 1120,
    CANVAS_H: 680,
    DURATION: 75,
    BASE_SPEED: 162,
    SPEED_STEP: 24,
    MAX_SPEED_LVL: 4,
    BASE_BOMBS: 1,
    MAX_BOMBS: 6,
    BASE_RANGE: 2,
    MAX_RANGE: 7,
    FUSE_SEC: 2.35,
    FLAME_SEC: 0.44,
    KICK_SPEED: 320,
    CRATE_CHANCE: 0.72,
    POWERUP_CHANCE: 0.40,
    SD_START_LEFT: 28,
    SD_INTERVAL: 0.72,
    INVULN_SEC: 1.25
  };

  // 12 symmetric even-even spawn coordinates (never on odd-odd pillars)
  const BOMBER_SPAWNS = [
    [0, 0], [14, 10], [14, 0], [0, 10],
    [6, 0], [8, 10], [0, 4], [14, 6],
    [4, 4], [10, 6], [10, 4], [4, 6]
  ];

  const BOMBER_POWERUPS = {
    bomb: { id: 'bomb', label: '+Б', color: '#334155', weight: 30, desc: '+1 бомба' },
    fire: { id: 'fire', label: '+О', color: '#ea580c', weight: 30, desc: '+1 огонь' },
    speed: { id: 'speed', label: '+С', color: '#0284c7', weight: 20, desc: '+скорость' },
    kick: { id: 'kick', label: 'П', color: '#7c3aed', weight: 10, desc: 'Пинок бомб' },
    shield: { id: 'shield', label: 'Щ', color: '#0d9488', weight: 10, desc: 'Щит (1 хит)' }
  };

  function buildBomberSpiral(cols = BOMBER_CFG.COLS, rows = BOMBER_CFG.ROWS) {
    const out = [];
    let top = 0, bottom = rows - 1, left = 0, right = cols - 1;
    while (top <= bottom && left <= right && (right - left >= 2 || bottom - top >= 2)) {
      for (let c = left; c <= right; c++) out.push([c, top]);
      top++;
      for (let r = top; r <= bottom; r++) out.push([right, r]);
      right--;
      if (top <= bottom) {
        for (let c = right; c >= left; c--) out.push([c, bottom]);
        bottom--;
      }
      if (left <= right) {
        for (let r = bottom; r >= top; r--) out.push([left, r]);
        left++;
      }
    }
    return out;
  }

  return { BOMBER_CFG, BOMBER_SPAWNS, BOMBER_POWERUPS, buildBomberSpiral };
});
