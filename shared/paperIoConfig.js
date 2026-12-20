(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilPaperIoConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PAPER_CFG = {
    CANVAS_W: 1120,
    CANVAS_H: 680,
    COLS: 46,
    ROWS: 30,
    TILE: 18,
    OX: 28,
    OY: 102,
    DURATION: 75,
    BASE_SPEED: 7.4,
    SPRINT_SPEED: 10.6,
    RESPAWN_SEC: 3.0,
    MAX_PICKUPS: 4
  };

  // Up to 12 evenly spaced patch centers inside 46x30 grid
  const PAPER_SPAWNS = [
    [6, 6], [39, 23], [39, 6], [6, 23],
    [23, 5], [23, 24], [6, 15], [39, 15],
    [15, 11], [31, 19], [31, 11], [15, 19]
  ];

  function encodeRle(arr) {
    if (!arr || !arr.length) return '';
    let out = '', cur = arr[0], cnt = 1;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] === cur) cnt++;
      else { out += `${cur}:${cnt},`; cur = arr[i]; cnt = 1; }
    }
    return out + `${cur}:${cnt}`;
  }

  function decodeRle(str, total) {
    const out = new Array(total).fill(0);
    if (typeof str !== 'string' || !str) return out;
    let idx = 0;
    const parts = str.split(',');
    for (let i = 0; i < parts.length && idx < total; i++) {
      const sep = parts[i].indexOf(':');
      if (sep < 0) continue;
      const val = Number(parts[i].slice(0, sep)) || 0;
      const cnt = Number(parts[i].slice(sep + 1)) || 0;
      for (let k = 0; k < cnt && idx < total; k++) out[idx++] = val;
    }
    return out;
  }

  return { PAPER_CFG, PAPER_SPAWNS, encodeRle, decodeRle };
});
