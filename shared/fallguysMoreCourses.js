(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFallMoreCourses = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 'slime_climb', name: 'Слизневый Подъём', icon: '🌋',
      desc: 'Абсолютный хаос: серпантин, толкатели, двери, плоты, катки и ядра!',
      w: 3700, h: 660, finishX: 3500, checkpoints: [1150, 2280, 3000],
      walls: [{ x: 420, y: 230, w: 34, h: 398 }, { x: 840, y: 32, w: 34, h: 398 }, { x: 1860, y: 230, w: 34, h: 398 }, { x: 2920, y: 32, w: 34, h: 360 }],
      pits: [{ x: 1320, y: 32, w: 320, h: 596 }],
      platforms: [{ x: 1350, baseY: 165, w: 125, h: 115, dx: 145, dy: 0, speed: 1.95, phase: 0 }, { x: 1350, baseY: 420, w: 125, h: 115, dx: 145, dy: 0, speed: 1.95, phase: 3.14 }],
      lilies: [{ x: 1480, y: 310, r: 36 }],
      punchers: [{ x: 640, y: 590, dirX: 0, dirY: -1, reach: 175, period: 2.0, phase: 0 }, { x: 2040, y: 60, dirX: 0, dirY: 1, reach: 170, period: 1.9, phase: 0.6 }, { x: 3120, y: 580, dirX: 0, dirY: -1, reach: 185, period: 1.85, phase: 1.2 }],
      fans: [{ x: 2240, y: 50, w: 200, h: 48, vx: 0, vy: 215 }],
      conveyors: [{ x: 2340, y: 120, w: 260, h: 420, vx: -115, vy: 0 }],
      spinners: [{ x: 620, y: 150, arm: 105, speed: 2.7 }, { x: 1040, y: 470, arm: 120, speed: -2.8 }, { x: 2740, y: 330, arm: 140, speed: 3.1 }],
      rollers: [{ x: 1760, minX: 1680, maxX: 1835, speed: 2.4, y1: 60, y2: 600 }, { x: 3260, minX: 3190, maxX: 3360, speed: 2.6, y1: 60, y2: 600 }],
      bumpers: [{ x: 1220, y: 200, r: 32 }, { x: 1220, y: 460, r: 32 }, { x: 2660, y: 150, r: 32 }],
      pads: [{ x: 340, y: 160, r: 26, boostVx: 400 }, { x: 2980, y: 480, r: 28, boostVx: 430 }],
      hoops: [{ x: 1480, y: 310, r: 36 }, { x: 3100, y: 130, r: 34 }],
      doorRows: [{ x: 2120, lanes: 4, realCount: 2 }],
      cannons: [{ x: 3440, y: 330, vx: -330, vy: 0, cd: 2.0, r: 24 }],
      geysers: [{ x: 1080, y: 170, r: 44, period: 2.4, phase: 0, fx: 350, fy: 0 }],
      crushers: [{ x: 2540, gapY: 330, minGap: 20, period: 2.4, phase: 0, w: 46 }],
      iceZones: [{ x: 2620, y: 60, w: 280, h: 540 }]
    },
    {
      id: 'seesaw_chaos', name: 'Бешеные Качели', icon: '⚖️',
      desc: 'Качающиеся мосты-весы наклоняются от веса игроков, маятники и липкая слизь!',
      w: 3650, h: 660, finishX: 3440, checkpoints: [1100, 2240, 2940],
      walls: [{ x: 420, y: 32, w: 32, h: 220 }, { x: 420, y: 410, w: 32, h: 218 }, { x: 2460, y: 240, w: 34, h: 388 }],
      pits: [{ x: 540, y: 32, w: 500, h: 596 }, { x: 1300, y: 32, w: 560, h: 596 }, { x: 2560, y: 32, w: 380, h: 596 }],
      seesaws: [
        { x: 580, y: 80, w: 420, h: 170 }, { x: 580, y: 410, w: 420, h: 170 },
        { x: 1340, y: 120, w: 480, h: 165 }, { x: 1340, y: 375, w: 480, h: 165 },
        { x: 2600, y: 210, w: 310, h: 240 }
      ],
      pendulums: [
        { px: 1180, py: 32, len: 310, speed: 2.2, amp: 0.72, r: 28 },
        { px: 2050, py: 628, len: 310, speed: 2.4, amp: 0.78, r: 28 },
        { px: 3180, py: 32, len: 320, speed: 2.6, amp: 0.75, r: 28 }
      ],
      stickyZones: [{ x: 1940, y: 120, w: 320, h: 190 }, { x: 1940, y: 360, w: 320, h: 190 }],
      flippers: [{ x: 2500, y: 140, r: 34, fx: 380, fy: 150 }],
      spinners: [{ x: 3300, y: 330, arm: 135, speed: 2.9 }],
      bumpers: [{ x: 1090, y: 330, r: 32 }, { x: 2380, y: 140, r: 30 }]
    },
    {
      id: 'tiptoe_secret', name: 'Угадай Тропу (Tip-Toe)', icon: '🔍',
      desc: 'Найди скрытую зелёную тропу среди ложных плиток, провались или обгони по маятникам!',
      w: 3550, h: 660, finishX: 3350, checkpoints: [1180, 2320],
      walls: [{ x: 400, y: 230, w: 32, h: 398 }, { x: 2400, y: 32, w: 34, h: 360 }],
      pits: [{ x: 520, y: 32, w: 580, h: 596 }, { x: 1320, y: 32, w: 670, h: 596 }],
      tiles: [
        { x: 520, cols: 6, rows: 5, tileW: 96, tileH: 115, startY: 42, tiptoe: true },
        { x: 1320, cols: 7, rows: 5, tileW: 95, tileH: 115, startY: 42, tiptoe: true }
      ],
      pendulums: [
        { px: 2180, py: 32, len: 330, speed: 2.5, amp: 0.78, r: 28 },
        { px: 2740, py: 628, len: 330, speed: 2.7, amp: 0.80, r: 28 },
        { px: 3060, py: 32, len: 330, speed: 2.8, amp: 0.78, r: 28 }
      ],
      flippers: [{ x: 2440, y: 490, r: 34, fx: 390, fy: -180 }],
      spinners: [{ x: 2900, y: 330, arm: 120, speed: -2.9 }],
      punchers: [{ x: 3200, y: 580, dirX: 0, dirY: -1, reach: 190, period: 1.9, phase: 0 }],
      hoops: [{ x: 1220, y: 330, r: 34 }, { x: 2900, y: 140, r: 34 }]
    },
    {
      id: 'space_lowgrav', name: 'Космос и Лазеры', icon: '🪐',
      desc: 'Антигравитационные зоны с огромными прыжками через лазерные лучи и бездну!',
      w: 3650, h: 660, finishX: 3450, checkpoints: [1140, 2240, 2940],
      walls: [{ x: 440, y: 32, w: 32, h: 360 }, { x: 1620, y: 260, w: 34, h: 368 }, { x: 2640, y: 32, w: 34, h: 340 }],
      pits: [{ x: 860, y: 32, w: 220, h: 596 }, { x: 1960, y: 32, w: 230, h: 596 }],
      lowGravZones: [
        { x: 540, y: 60, w: 580, h: 540 },
        { x: 1700, y: 60, w: 600, h: 540 },
        { x: 2740, y: 60, w: 620, h: 540 }
      ],
      lasers: [
        { x: 660, y1: 50, y2: 610, period: 2.5, phase: 0 },
        { x: 1380, y1: 50, y2: 610, period: 2.2, phase: 1.0 },
        { x: 2440, y1: 50, y2: 610, period: 2.3, phase: 0.4 },
        { x: 3040, y1: 50, y2: 610, period: 2.1, phase: 1.3 },
        { x: 3280, y1: 50, y2: 610, period: 2.1, phase: 0.2 }
      ],
      flippers: [{ x: 810, y: 180, r: 34, fx: 440, fy: 0 }, { x: 810, y: 480, r: 34, fx: 440, fy: 0 }, { x: 1910, y: 330, r: 36, fx: 450, fy: 0 }],
      tubes: [{ x1: 1460, y1: 120, x2: 1910, y2: 330, r: 30, boostVx: 290, boostVy: 0 }],
      shockwaves: [{ x: 2560, y: 330, maxR: 210, period: 2.2, phase: 0 }],
      platforms: [{ x: 1975, baseY: 200, w: 110, h: 110, dx: 95, dy: 0, speed: 2.0, phase: 0 }, { x: 1975, baseY: 460, w: 110, h: 110, dx: 95, dy: 0, speed: 2.0, phase: 3.1 }],
      hoops: [{ x: 960, y: 330, r: 38 }, { x: 2080, y: 330, r: 38 }, { x: 3160, y: 330, r: 38 }],
      spinners: [{ x: 1260, y: 330, arm: 135, speed: 2.7 }],
      bumpers: [{ x: 2880, y: 200, r: 32 }, { x: 2880, y: 460, r: 32 }]
    },
    {
      id: 'treetop_party', name: 'Парк Аттракционов', icon: '🎪',
      desc: 'Трамплины-флипперы, лазеры, липкая грязь, катки, кольца и гигантские маятники!',
      w: 3700, h: 660, finishX: 3500, checkpoints: [1150, 2280, 3000],
      walls: [{ x: 460, y: 230, w: 34, h: 398 }, { x: 1460, y: 32, w: 34, h: 398 }, { x: 2560, y: 220, w: 34, h: 408 }],
      pits: [{ x: 920, y: 32, w: 230, h: 596 }],
      lilies: [{ x: 990, y: 170, r: 36 }, { x: 1080, y: 340, r: 36 }, { x: 990, y: 500, r: 36 }],
      flippers: [{ x: 540, y: 130, r: 34, fx: 390, fy: 80 }, { x: 1520, y: 520, r: 34, fx: 390, fy: -90 }, { x: 2620, y: 130, r: 34, fx: 410, fy: 110 }],
      stickyZones: [{ x: 640, y: 110, w: 220, h: 440 }, { x: 2060, y: 90, w: 260, h: 480 }],
      pendulums: [{ px: 760, py: 32, len: 310, speed: 2.4, amp: 0.72, r: 28 }, { px: 1900, py: 628, len: 320, speed: 2.6, amp: 0.76, r: 28 }, { px: 3140, py: 32, len: 320, speed: 2.8, amp: 0.80, r: 28 }],
      lasers: [{ x: 1700, y1: 50, y2: 610, period: 2.3, phase: 0 }, { x: 2880, y1: 50, y2: 610, period: 2.1, phase: 0.9 }],
      rollers: [{ x: 1340, minX: 1260, maxX: 1420, speed: 2.3, y1: 60, y2: 600 }, { x: 3320, minX: 3250, maxX: 3410, speed: 2.7, y1: 60, y2: 600 }],
      lowGravZones: [{ x: 2660, y: 60, w: 460, h: 540 }],
      fans: [{ x: 1960, y: 580, w: 180, h: 48, vx: 0, vy: -200 }],
      hoops: [{ x: 1080, y: 340, r: 36 }, { x: 2880, y: 330, r: 36 }],
      spinners: [{ x: 2380, y: 330, arm: 135, speed: 3.0 }],
      bumpers: [{ x: 1200, y: 200, r: 32 }, { x: 1200, y: 460, r: 32 }]
    }
  ];
});
