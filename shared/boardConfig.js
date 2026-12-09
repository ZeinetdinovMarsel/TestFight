(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilBoardConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOARD_CFG = {
    CELLS: 28,
    START_CELL: 3,
    TOTAL_ROUNDS: 6,
    PICK_SEC: 4.5,
    HOP_SEC: 2.0,
    RESOLVE_SEC: 2.1,
    TIE_SEC: 2.4
  };

  const SAFE_DIE = [1, 2, 3, 3, 4];
  const HEAVY_SAFE_DIE = [1, 2, 2, 3, 4];
  const CHAOS_DIE = [-2, 1, 2, 4, 6, '?'];

  const BOARD_TILE_META = {
    empty: { icon: '', label: '', bg: '#fef9c3', side: '#ca8a04' },
    start: { icon: '🚩', label: 'Старт', bg: '#dbeafe', side: '#2563eb' },
    hole: { icon: '🕳️', label: 'Яма!', bg: '#e2e8f0', side: '#475569' },
    ladder: { icon: '🪜', label: '+4', bg: '#bbf7d0', side: '#15803d' },
    snake: { icon: '🐍', label: '-4', bg: '#fecaca', side: '#b91c1c' },
    chest: { icon: '🎁', label: 'Клад', bg: '#fed7aa', side: '#c2410c' },
    bomb: { icon: '💣', label: 'Бум!', bg: '#fca5a5', side: '#991b1b' },
    sticky: { icon: '🕸️', label: 'Вязко', bg: '#f5d0fe', side: '#86198f' },
    swap1: { icon: '🔀', label: '⇄#1', bg: '#fbcfe8', side: '#be185d' },
    mystery: { icon: '❓', label: 'Сюрприз', bg: '#ddd6fe', side: '#6d28d9' },
    finish: { icon: '👑', label: 'Подиум', bg: '#fde047', side: '#b45309' }
  };

  const BOARD_ITEMS = {
    rocket: { id: 'rocket', icon: '🚀', name: 'Ранец +3', desc: '+3 шага к броску этого раунда' },
    shield: { id: 'shield', icon: '🛡️', name: 'Зонтик', desc: 'Блокирует змею, бомбу или чужой свап' },
    banana: { id: 'banana', icon: '🍌', name: 'Банан', desc: 'Ставит ловушку (-3) прямо перед #1' },
    double: { id: 'double', icon: '🎲', name: '2 Кубика', desc: 'Бросает 2 кубика и берёт больший' }
  };

  // Winding 4x7 S-snake board layout on 1120x660 canvas
  function getBoardCellCoords(idx) {
    const cols = 7;
    const clamped = Math.max(0, Math.min(27, idx));
    const row = Math.floor(clamped / cols);
    const colInRow = clamped % cols;
    const col = row % 2 === 0 ? colInRow : (cols - 1 - colInRow);
    const x0 = 118, y0 = 165, dx = 112, dy = 104;
    return { x: x0 + col * dx, y: y0 + row * dy, row, col };
  }

  return { BOARD_CFG, SAFE_DIE, HEAVY_SAFE_DIE, CHAOS_DIE, BOARD_TILE_META, BOARD_ITEMS, getBoardCellCoords };
});
