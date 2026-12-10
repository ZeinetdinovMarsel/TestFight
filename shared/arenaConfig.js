(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PencilArenaConfig = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ARENA = {
    W: 1120,
    H: 680,
    WALL: 26,
    PLAYER_RADIUS: 20,
    DEFAULT_DURATION: 90,
    HOT_TIME_SEC: 20,
    OVERTIME_DURATION: 15,
    REFLECT_CD: 8.5,
    REFLECT_RADIUS: 118
  };

  const PLAYER_COLORS = [
    '#e11d48', '#ea580c', '#d97706', '#eab308', '#65a30d', '#16a34a',
    '#0d9488', '#06b6d4', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed',
    '#c026d3', '#db2777', '#9f1239', '#854d0e', '#334155', '#18181b'
  ];

  function normalizeHexColor(raw) {
    if (typeof raw !== 'string') return null;
    const s = raw.trim().toLowerCase();
    let hex = null;
    if (/^#[0-9a-f]{6}$/.test(s)) hex = s;
    else if (/^#[0-9a-f]{3}$/.test(s)) hex = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
    if (!hex) return null;
    let r = parseInt(hex.slice(1, 3), 16);
    let g = parseInt(hex.slice(3, 5), 16);
    let b = parseInt(hex.slice(5, 7), 16);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma > 220) {
      const k = 215 / luma;
      r = Math.round(r * k);
      g = Math.round(g * k);
      b = Math.round(b * k);
    }
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  const UPGRADES = [
    { id: 'dmg',  key: '1', icon: '', name: 'Калибр',    short: '+13% урон',        mastery: '5/5: каждый 4-й выстрел крит!', max: 5 },
    { id: 'rate', key: '2', icon: '[x2]', name: 'Темп',      short: '+13% скоростр.',   mastery: '5/5: КД [E] и [Q] быстрее на 25%!', max: 5 },
    { id: 'spd',  key: '3', icon: '', name: 'Движок',    short: '+9% бег и магнит', mastery: '5/5: двойной Рывок [Пробел]!', max: 5 },
    { id: 'hp',   key: '4', icon: '+HP', name: 'Живучесть', short: '+24 HP + хил',     mastery: '5/5: реген +4 HP/с вне боя!', max: 5 }
  ];

  const OBSTACLES = [
    { id: 'eraser_tl', kind: 'eraser', shape: 'rect', x: 245, y: 185, w: 96, h: 48, r: 12, label: 'ЛАСТИК' },
    { id: 'eraser_br', kind: 'eraser', shape: 'rect', x: 779, y: 447, w: 96, h: 48, r: 12, label: 'ЛАСТИК' },
    { id: 'ink_tr',    kind: 'sharpener', shape: 'circle', cx: 830, cy: 205, radius: 34, label: 'ТОЧИЛКА' },
    { id: 'ink_bl',    kind: 'sharpener', shape: 'circle', cx: 290, cy: 475, radius: 34, label: 'ТОЧИЛКА' }
  ];

  const JUMP_PADS = [
    { id: 'pad_tr', x: 1005, y: 115, r: 24, targetX: 620, targetY: 310 },
    { id: 'pad_bl', x: 115,  y: 565, r: 24, targetX: 500, targetY: 370 }
  ];

  const BARREL_SPOTS = [
    { id: 'barrel_l', x: 175, y: 340, r: 20 },
    { id: 'barrel_r', x: 945, y: 340, r: 20 }
  ];

  const SPAWN_POINTS = [
    { x: 110,  y: 110 },
    { x: 1010, y: 570 },
    { x: 930,  y: 115 },
    { x: 190,  y: 565 },
    { x: 560,  y: 95  },
    { x: 560,  y: 585 },
    { x: 110,  y: 250 },
    { x: 1010, y: 430 },
    { x: 380,  y: 95  },
    { x: 740,  y: 585 },
    { x: 740,  y: 95  },
    { x: 380,  y: 585 }
  ];

  const ORDER_SUGGESTIONS = [
    '[Заказ] Большую пиццу на всех',
    ' Сочных бургеров и картошку',
    ' Сет роллов с лососем',
    ' Кофе и свежие круассаны',
    ' Шаурму в сырном лаваше',
    ' Рамен и напитки на компанию'
  ];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function xpNeededForLevel(level) {
    return Math.round(32 + Math.max(0, level - 1) * 16);
  }

  function dashCooldownForUpgrades(spdRank) {
    return 2.4 * Math.pow(0.89, spdRank || 0);
  }

  function maxDashCharges(spdRank) {
    return (spdRank || 0) >= 5 ? 2 : 1;
  }

  return {
    ARENA,
    PLAYER_COLORS,
    normalizeHexColor,
    UPGRADES,
    OBSTACLES,
    JUMP_PADS,
    BARREL_SPOTS,
    SPAWN_POINTS,
    ORDER_SUGGESTIONS,
    clamp,
    xpNeededForLevel,
    dashCooldownForUpgrades,
    maxDashCharges
  };
});
