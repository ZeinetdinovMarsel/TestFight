(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFallExtraCourses = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 'yeetus_carnival', name: 'Карнавал Йитусов', icon: '🔨',
      desc: 'Гигантские молоты Йитус, вращающиеся диски-карусели, турникеты и прессы!',
      w: 3750, h: 660, finishX: 3540, checkpoints: [1120, 2260, 2980],
      walls: [{ x: 400, y: 240, w: 34, h: 388 }, { x: 1460, y: 32, w: 34, h: 398 }, { x: 2540, y: 240, w: 34, h: 388 }],
      pits: [{ x: 760, y: 32, w: 480, h: 596 }, { x: 1960, y: 32, w: 320, h: 596 }],
      turntables: [
        { x: 890, y: 200, r: 118, speed: 2.1 },
        { x: 1090, y: 450, r: 122, speed: -2.2 },
        { x: 2120, y: 330, r: 145, speed: 2.4 }
      ],
      yeetuses: [
        { x: 600, y: 330, arm: 92, speed: 4.8 },
        { x: 1680, y: 220, arm: 88, speed: -5.1 },
        { x: 1680, y: 460, arm: 88, speed: 5.1 },
        { x: 2880, y: 330, arm: 96, speed: -5.3 }
      ],
      turnstiles: [{ x: 1340, y: 330, arm: 155, speed: 1.85 }, { x: 3260, y: 330, arm: 165, speed: -2.0 }],
      crushers: [{ x: 520, gapY: 330, minGap: 20, period: 2.5, phase: 0, w: 46 }, { x: 2400, gapY: 330, minGap: 20, period: 2.3, phase: 1.1, w: 46 }],
      tubes: [{ x1: 455, y1: 115, x2: 1270, y2: 330, r: 30, boostVx: 260, boostVy: 0 }],
      shockwaves: [{ x: 3040, y: 170, maxR: 200, period: 2.2, phase: 0 }, { x: 3040, y: 490, maxR: 200, period: 2.2, phase: 1.1 }],
      lilies: [{ x: 890, y: 490, r: 38 }, { x: 1110, y: 180, r: 38 }],
      bumpers: [{ x: 1850, y: 330, r: 34 }]
    },
    {
      id: 'knight_gauntlet', name: 'Рыцарский Штурм', icon: '🛡️',
      desc: 'Сжимающие прессы, катящиеся брёвна, турникеты, ударные волны и маятники!',
      w: 3800, h: 660, finishX: 3580, checkpoints: [1180, 2320, 3040],
      walls: [{ x: 460, y: 32, w: 34, h: 380 }, { x: 1520, y: 240, w: 34, h: 388 }, { x: 2640, y: 32, w: 34, h: 370 }],
      pits: [{ x: 1740, y: 32, w: 280, h: 596 }],
      platforms: [{ x: 1760, baseY: 330, w: 130, h: 135, dx: 130, dy: 0, speed: 2.0, phase: 0 }],
      crushers: [
        { x: 640, gapY: 220, minGap: 18, period: 2.4, phase: 0, w: 48 },
        { x: 640, gapY: 460, minGap: 18, period: 2.4, phase: 1.2, w: 48 },
        { x: 2220, gapY: 330, minGap: 18, period: 2.2, phase: 0.5, w: 50 },
        { x: 3160, gapY: 330, minGap: 18, period: 2.1, phase: 0.9, w: 50 }
      ],
      turnstiles: [
        { x: 940, y: 330, arm: 175, speed: 1.9 },
        { x: 2460, y: 330, arm: 170, speed: -2.1 }
      ],
      rollBoulders: [
        { minX: 980, maxX: 1500, x: 1480, y: 170, vx: -250, vy: 135, r: 30, kind: 'log' },
        { minX: 980, maxX: 1500, x: 1360, y: 490, vx: -260, vy: -140, r: 30, kind: 'spike' },
        { minX: 2860, maxX: 3500, x: 3480, y: 200, vx: -280, vy: 155, r: 31, kind: 'melon' },
        { minX: 2860, maxX: 3500, x: 3360, y: 460, vx: -275, vy: -150, r: 31, kind: 'log' }
      ],
      pendulums: [{ px: 1620, py: 32, len: 310, speed: 2.5, amp: 0.76, r: 28 }, { px: 2840, py: 628, len: 320, speed: 2.7, amp: 0.78, r: 28 }],
      shockwaves: [{ x: 2080, y: 170, maxR: 215, period: 2.1, phase: 0 }, { x: 2080, y: 490, maxR: 215, period: 2.1, phase: 1.05 }],
      yeetuses: [{ x: 3340, y: 330, arm: 94, speed: 5.2 }]
    },
    {
      id: 'pipe_dream', name: 'Трубопровод Хаоса', icon: '🌀',
      desc: 'Вакуумные трубы-телепорты, гейзеры слизи, карусели, липкие лужи и флипперы!',
      w: 3750, h: 660, finishX: 3540, checkpoints: [1180, 2320, 3000],
      walls: [{ x: 480, y: 230, w: 34, h: 398 }, { x: 1380, y: 32, w: 34, h: 380 }, { x: 2560, y: 220, w: 34, h: 408 }],
      pits: [{ x: 960, y: 32, w: 340, h: 596 }, { x: 2120, y: 32, w: 340, h: 596 }],
      tubes: [
        { x1: 420, y1: 120, x2: 910, y2: 180, r: 32, boostVx: 290, boostVy: 0 },
        { x1: 1450, y1: 520, x2: 2060, y2: 330, r: 32, boostVx: 300, boostVy: 0 },
        { x1: 2630, y1: 120, x2: 3120, y2: 260, r: 32, boostVx: 300, boostVy: 40 }
      ],
      turntables: [
        { x: 1130, y: 200, r: 125, speed: -2.2 },
        { x: 1130, y: 460, r: 125, speed: 2.2 },
        { x: 2290, y: 330, r: 145, speed: -2.4 }
      ],
      geysers: [
        { x: 680, y: 180, r: 44, period: 2.5, phase: 0, fx: 340, fy: -160 },
        { x: 680, y: 480, r: 44, period: 2.5, phase: 1.2, fx: 340, fy: 160 },
        { x: 1740, y: 220, r: 46, period: 2.3, phase: 0.4, fx: 360, fy: 140 },
        { x: 1740, y: 440, r: 46, period: 2.3, phase: 1.5, fx: 360, fy: -140 },
        { x: 2940, y: 330, r: 50, period: 2.2, phase: 0.8, fx: 400, fy: 0 }
      ],
      stickyZones: [{ x: 580, y: 240, w: 230, h: 180 }, { x: 1640, y: 110, w: 240, h: 440 }],
      flippers: [{ x: 920, y: 470, r: 34, fx: 420, fy: -90 }, { x: 2080, y: 170, r: 34, fx: 430, fy: 90 }],
      shockwaves: [{ x: 3280, y: 330, maxR: 220, period: 2.0, phase: 0 }],
      yeetuses: [{ x: 3380, y: 180, arm: 85, speed: 5.0 }, { x: 3380, y: 480, arm: 85, speed: -5.0 }]
    },
    {
      id: 'block_party_dash', name: 'Безумный Финал', icon: '🎉',
      desc: 'Все ловушки сразу: фруктовые валуны, Tip-Toe, прессы, лазеры, Йитусы и двери!',
      w: 3850, h: 660, finishX: 3620, checkpoints: [1160, 2320, 3040],
      walls: [{ x: 420, y: 32, w: 34, h: 360 }, { x: 1680, y: 240, w: 34, h: 388 }, { x: 2820, y: 32, w: 34, h: 340 }],
      pits: [{ x: 1120, y: 32, w: 480, h: 596 }],
      tiles: [{ x: 1120, cols: 5, rows: 5, tileW: 95, tileH: 115, startY: 42, tiptoe: true }],
      rollBoulders: [
        { minX: 480, maxX: 1080, x: 1050, y: 150, vx: -255, vy: 145, r: 30, kind: 'melon' },
        { minX: 480, maxX: 1080, x: 960, y: 510, vx: -265, vy: -145, r: 30, kind: 'spike' }
      ],
      crushers: [{ x: 2775, gapY: 330, minGap: 18, period: 2.3, phase: 0, w: 48 }],
      ramps: [{ x: 1700, y: 110, w: 140, h: 170, z0: 0, z1: 46, axis: 'x' }, { x: 2100, y: 110, w: 120, h: 170, z0: 46, z1: 0, axis: 'x' }],
      elevations: [{ x: 1840, y: 105, w: 260, h: 180, z: 46, underpass: true }, { x: 1800, y: 425, w: 260, h: 135, z: 46, underpass: true }],
      trampolines: [{ x: 1740, y: 490, r: 30, launchZ: 385, boostVx: 245 }],
      rhinos: [{ minX: 2150, maxX: 2740, minY: 95, maxY: 565, x: 2680, y: 330, r: 28 }],
      sawblades: [{ x1: 860, y1: 100, x2: 860, y2: 560, r: 28, speed: 2.4 }],
      sweeperBars: [{ x: 2900, y: 200, arm: 100, lowSpeed: 3.1, highSpeed: -1.8 }],
      thiccBonkus: [{ x: 2350, y: 495, arm: 100, speed: 2.8, r: 22 }],
      slidingBlocks: [{ x: 560, baseY: 220, w: 64, h: 160, amp: 145, speed: 2.0, phase: 0, zH: 48 }],
      lasers: [{ x: 2235, y1: 50, y2: 610, period: 2.2, phase: 0.4 }, { x: 3045, y1: 50, y2: 610, period: 2.0, phase: 1.1 }],
      geysers: [{ x: 2295, y: 200, r: 44, period: 2.4, phase: 0, fx: 340, fy: 0 }],
      lowGravZones: [{ x: 2880, y: 60, w: 420, h: 540 }],
      turnstiles: [{ x: 2620, y: 330, arm: 145, speed: 2.0 }],
      yeetuses: [{ x: 3180, y: 330, arm: 96, speed: 5.4 }],
      shockwaves: [{ x: 760, y: 330, maxR: 210, period: 2.2, phase: 0 }],
      doorRows: [{ x: 3420, lanes: 5, realCount: 2 }]
    }
  ];
});
