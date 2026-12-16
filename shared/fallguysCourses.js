(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fallguysMoreCourses'), require('./fallguysExtraCourses'), require('./fallguysGenerator'));
  else root.PencilFallCourses = factory(root.PencilFallMoreCourses, root.PencilFallExtraCourses, root.PencilFallGenerator);
})(typeof self !== 'undefined' ? self : this, function (MORE_COURSES, EXTRA_COURSES, GEN) {
  'use strict';

  const BASE_COURSES = [
    {
      id: 'whirly_yeet', name: 'Вертушка и Перчатки', icon: '',
      desc: 'Зигзаг через стены, боксёрские перчатки и переправа по платформам!',
      w: 3650, h: 660, finishX: 3440, checkpoints: [1080, 2180, 2940],
      walls: [{ x: 420, y: 240, w: 34, h: 388 }, { x: 820, y: 32, w: 34, h: 388 }, { x: 1620, y: 32, w: 34, h: 210 }, { x: 1620, y: 418, w: 34, h: 210 }, { x: 2660, y: 210, w: 34, h: 418 }],
      pits: [{ x: 1180, y: 32, w: 280, h: 596 }, { x: 2240, y: 32, w: 250, h: 596 }],
      platforms: [{ x: 1200, baseY: 160, w: 120, h: 110, dx: 120, dy: 0, speed: 1.9, phase: 0 }, { x: 1200, baseY: 390, w: 120, h: 110, dx: 120, dy: 0, speed: 1.9, phase: 3.1 }, { x: 2255, baseY: 330, w: 110, h: 140, dx: 0, dy: 190, speed: 1.8, phase: 0 }],
      lilies: [{ x: 2395, y: 150, r: 34 }, { x: 2395, y: 330, r: 34 }, { x: 2395, y: 510, r: 34 }],
      punchers: [{ x: 640, y: 480, dirX: 0, dirY: -1, reach: 150, period: 2.3, phase: 0 }, { x: 1860, y: 120, dirX: 0, dirY: 1, reach: 170, period: 2.0, phase: 0.8 }, { x: 1860, y: 540, dirX: 0, dirY: -1, reach: 170, period: 2.0, phase: 1.8 }],
      fans: [{ x: 2850, y: 580, w: 160, h: 48, vx: 0, vy: -195 }],
      conveyors: [{ x: 2960, y: 120, w: 310, h: 420, vx: -105, vy: 0 }],
      spinners: [{ x: 560, y: 150, arm: 105, speed: 2.5 }, { x: 970, y: 470, arm: 120, speed: -2.6 }, { x: 2040, y: 330, arm: 140, speed: 2.9 }, { x: 3120, y: 330, arm: 145, speed: -3.1 }],
      rollers: [{ x: 1540, minX: 1490, maxX: 1600, speed: 1.8, y1: 110, y2: 550 }],
      bumpers: [{ x: 1750, y: 330, r: 34 }, { x: 3300, y: 200, r: 32 }, { x: 3300, y: 460, r: 32 }],
      pads: [{ x: 1140, y: 330, r: 26, boostVx: 430 }, { x: 3330, y: 330, r: 28, boostVx: 390 }],
      hoops: [{ x: 1635, y: 330, r: 34 }, { x: 2920, y: 120, r: 34 }],
      yeetuses: [{ x: 2800, y: 130, arm: 82, speed: 4.9 }]
    },
    {
      id: 'door_hoops', name: 'Двери и Кольца', icon: '',
      desc: 'Пробивай верные двери, хватай золотые кольца и берегись вентиляторов!',
      w: 3550, h: 660, finishX: 3350, checkpoints: [1120, 2240],
      walls: [{ x: 1320, y: 260, w: 34, h: 368 }, { x: 2440, y: 32, w: 34, h: 358 }],
      punchers: [{ x: 840, y: 60, dirX: 0, dirY: 1, reach: 165, period: 2.1, phase: 0.4 }, { x: 840, y: 600, dirX: 0, dirY: -1, reach: 165, period: 2.1, phase: 1.4 }, { x: 2860, y: 250, dirX: -1, dirY: 0, reach: 130, period: 2.0, phase: 0 }],
      fans: [{ x: 1420, y: 50, w: 190, h: 48, vx: 0, vy: 210 }, { x: 2550, y: 570, w: 190, h: 48, vx: 0, vy: -210 }],
      conveyors: [{ x: 1390, y: 120, w: 200, h: 420, vx: 0, vy: 135 }, { x: 2960, y: 100, w: 230, h: 460, vx: -110, vy: 0 }],
      spinners: [{ x: 1920, y: 170, arm: 115, speed: 2.6 }, { x: 1920, y: 490, arm: 115, speed: -2.6 }, { x: 3120, y: 330, arm: 145, speed: 2.9 }],
      rollers: [{ x: 1200, minX: 1120, maxX: 1280, speed: 2.2, y1: 60, y2: 600 }],
      bumpers: [{ x: 1040, y: 330, r: 34 }, { x: 2280, y: 210, r: 32 }, { x: 2280, y: 450, r: 32 }],
      pads: [{ x: 380, y: 160, r: 26, boostVx: 390 }, { x: 380, y: 500, r: 26, boostVx: 390 }],
      hoops: [{ x: 1500, y: 130, r: 34 }, { x: 1920, y: 330, r: 34 }, { x: 2620, y: 520, r: 34 }],
      turnstiles: [{ x: 2455, y: 500, arm: 115, speed: 1.9 }],
      doorRows: [{ x: 640, lanes: 5, realCount: 2 }, { x: 990, lanes: 5, realCount: 2 }, { x: 1680, lanes: 5, realCount: 2 }, { x: 2180, lanes: 5, realCount: 2 }, { x: 2740, lanes: 5, realCount: 2 }]
    },
    {
      id: 'lily_leapers', name: 'Лили-Прыг', icon: '',
      desc: 'Огромное озеро слизи! Прыгай по барабанам-лилиям под ветром вентиляторов!',
      w: 3550, h: 660, finishX: 3340, checkpoints: [1100, 2240],
      walls: [{ x: 340, y: 32, w: 32, h: 320 }, { x: 1160, y: 290, w: 32, h: 338 }, { x: 2340, y: 32, w: 32, h: 320 }],
      pits: [{ x: 460, y: 32, w: 580, h: 596 }, { x: 1460, y: 32, w: 720, h: 596 }, { x: 2560, y: 32, w: 540, h: 596 }],
      platforms: [{ x: 1800, baseY: 330, w: 125, h: 135, dx: 0, dy: 195, speed: 1.7, phase: 0 }],
      lilies: [{ x: 540, y: 170, r: 38 }, { x: 540, y: 490, r: 38 }, { x: 700, y: 330, r: 40 }, { x: 870, y: 160, r: 38 }, { x: 870, y: 500, r: 38 }, { x: 1000, y: 330, r: 38 }, { x: 1550, y: 190, r: 38 }, { x: 1550, y: 470, r: 38 }, { x: 1700, y: 330, r: 38 }, { x: 1980, y: 180, r: 38 }, { x: 1980, y: 480, r: 38 }, { x: 2130, y: 330, r: 40 }, { x: 2640, y: 170, r: 38 }, { x: 2640, y: 490, r: 38 }, { x: 2820, y: 330, r: 40 }, { x: 3000, y: 190, r: 38 }, { x: 3000, y: 470, r: 38 }],
      punchers: [{ x: 1310, y: 200, dirX: -1, dirY: 0, reach: 115, period: 2.2, phase: 0 }, { x: 2450, y: 540, dirX: 0, dirY: -1, reach: 170, period: 2.0, phase: 0.7 }],
      fans: [{ x: 640, y: 40, w: 220, h: 44, vx: 0, vy: 185 }, { x: 1680, y: 580, w: 240, h: 44, vx: 0, vy: -190 }, { x: 2740, y: 40, w: 200, h: 44, vx: 0, vy: 185 }],
      spinners: [{ x: 1320, y: 150, arm: 100, speed: 2.5 }, { x: 3200, y: 330, arm: 145, speed: 2.8 }],
      rollers: [{ x: 2440, minX: 2380, maxX: 2520, speed: 2.1, y1: 350, y2: 610 }],
      bumpers: [{ x: 1130, y: 150, r: 30 }, { x: 2310, y: 500, r: 32 }],
      pads: [{ x: 410, y: 490, r: 28, boostVx: 400 }, { x: 1420, y: 170, r: 28, boostVx: 400 }],
      hoops: [{ x: 700, y: 330, r: 36 }, { x: 2820, y: 330, r: 36 }],
      geysers: [{ x: 1290, y: 410, r: 42, period: 2.4, phase: 0, fx: 340, fy: 0 }]
    },
    {
      id: 'hex_tile_mania', name: 'Хрупкий Мост и Катки', icon: '',
      desc: 'Ломающиеся плитки, катки для прыжков и стены-ловушки!',
      w: 3550, h: 660, finishX: 3340, checkpoints: [1080, 2120, 2860],
      walls: [{ x: 380, y: 240, w: 32, h: 388 }, { x: 1120, y: 32, w: 32, h: 200 }, { x: 1120, y: 428, w: 32, h: 200 }, { x: 2040, y: 32, w: 32, h: 360 }],
      pits: [{ x: 500, y: 50, w: 540, h: 560 }, { x: 1260, y: 50, w: 630, h: 560 }, { x: 2220, y: 50, w: 540, h: 560 }],
      punchers: [{ x: 2140, y: 60, dirX: 0, dirY: 1, reach: 170, period: 2.1, phase: 0 }, { x: 3020, y: 580, dirX: 0, dirY: -1, reach: 185, period: 1.9, phase: 0.9 }],
      conveyors: [{ x: 2880, y: 70, w: 280, h: 230, vx: -115, vy: 0 }],
      spinners: [{ x: 3120, y: 200, arm: 110, speed: 2.7 }, { x: 3120, y: 460, arm: 110, speed: -2.7 }],
      rollers: [{ x: 1190, minX: 1155, maxX: 1245, speed: 2.3, y1: 60, y2: 600 }, { x: 2820, minX: 2770, maxX: 2870, speed: 2.5, y1: 60, y2: 600 }],
      bumpers: [{ x: 1120, y: 330, r: 30 }, { x: 2130, y: 510, r: 32 }],
      pads: [{ x: 1090, y: 330, r: 26, boostVx: 390 }, { x: 2170, y: 460, r: 28, boostVx: 390 }],
      hoops: [{ x: 1580, y: 330, r: 34 }],
      sliders: [{ x: 2940, baseY: 330, w: 34, h: 145, amp: 175, speed: 2.4, phase: 0 }],
      tiles: [{ x: 500, cols: 6, rows: 5, tileW: 90, tileH: 108, startY: 60 }, { x: 1260, cols: 7, rows: 5, tileW: 90, tileH: 108, startY: 60 }, { x: 2220, cols: 6, rows: 5, tileW: 90, tileH: 108, startY: 60 }]
    },
    {
      id: 'fruit_chute', name: 'Пушечный Штурм', icon: '',
      desc: 'Залпы ядрами по всем полосам, обратные ленты и ледяной финиш!',
      w: 3650, h: 660, finishX: 3450, checkpoints: [1100, 2200, 2940],
      walls: [{ x: 760, y: 32, w: 34, h: 210 }, { x: 760, y: 418, w: 34, h: 210 }, { x: 1580, y: 230, w: 34, h: 398 }, { x: 2560, y: 32, w: 34, h: 398 }],
      punchers: [{ x: 640, y: 60, dirX: 0, dirY: 1, reach: 165, period: 2.0, phase: 0 }, { x: 640, y: 600, dirX: 0, dirY: -1, reach: 165, period: 2.0, phase: 1.0 }, { x: 2740, y: 580, dirX: 0, dirY: -1, reach: 175, period: 1.9, phase: 0.4 }],
      fans: [{ x: 1740, y: 50, w: 200, h: 48, vx: 0, vy: 200 }],
      conveyors: [{ x: 420, y: 120, w: 280, h: 420, vx: -105, vy: 0 }, { x: 1200, y: 90, w: 320, h: 480, vx: -115, vy: 0 }],
      spinners: [{ x: 1020, y: 330, arm: 135, speed: 2.6 }, { x: 2380, y: 180, arm: 110, speed: -2.7 }, { x: 2380, y: 480, arm: 110, speed: 2.7 }],
      rollers: [{ x: 1680, minX: 1625, maxX: 1735, speed: 2.4, y1: 60, y2: 380 }],
      bumpers: [{ x: 890, y: 200, r: 32 }, { x: 890, y: 460, r: 32 }, { x: 1950, y: 330, r: 36 }],
      pads: [{ x: 710, y: 330, r: 26, boostVx: 410 }, { x: 2220, y: 330, r: 28, boostVx: 410 }],
      hoops: [{ x: 1640, y: 120, r: 34 }, { x: 3140, y: 330, r: 36 }],
      sliders: [{ x: 2860, baseY: 330, w: 34, h: 150, amp: 175, speed: 2.6, phase: 0 }],
      cannons: [{ x: 2140, y: 110, vx: -300, vy: 28, cd: 2.2, r: 24 }, { x: 2140, y: 330, vx: -320, vy: 0, cd: 1.85, r: 25 }, { x: 2140, y: 550, vx: -300, vy: -28, cd: 2.3, r: 24 }, { x: 3380, y: 140, vx: -330, vy: 22, cd: 1.9, r: 24 }, { x: 3380, y: 520, vx: -330, vy: -22, cd: 1.9, r: 24 }],
      rollBoulders: [{ minX: 1650, maxX: 2520, x: 2460, y: 180, vx: -250, vy: 140, r: 29, kind: 'melon' }],
      iceZones: [{ x: 2940, y: 60, w: 460, h: 540 }]
    }
  ];

  const FALL_COURSES = [...BASE_COURSES, ...(MORE_COURSES || []), ...(EXTRA_COURSES || [])];

  function buildTipToePathSet(cols, rows, rnd) {
    const safe = new Set();
    let r = Math.floor(rnd() * rows);
    safe.add(`0,${r}`);
    for (let c = 0; c < cols; c++) {
      safe.add(`${c},${r}`);
      if (c < cols - 1) {
        const nextR = Math.max(0, Math.min(rows - 1, r + (rnd() < 0.38 ? -1 : rnd() < 0.76 ? 1 : 0)));
        const lo = Math.min(r, nextR), hi = Math.max(r, nextR);
        for (let k = lo; k <= hi; k++) safe.add(`${c},${k}`);
        r = nextR;
        safe.add(`${c + 1},${r}`);
      }
    }
    return safe;
  }

  function buildFallCourse(courseId, seed = 1) {
    const isProc = typeof courseId === 'string' && (courseId.startsWith('proc') || courseId === 'random');
    const def = isProc && GEN ? GEN.generateProceduralCourse(seed) : (FALL_COURSES.find(c => c.id === courseId) || FALL_COURSES[0]);
    let s = (seed >>> 0) || 1337;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

    const doors = [], tiles = [];
    (def.doorRows || []).forEach((row, rIdx) => {
      const dh = Math.floor((def.h - 100) / row.lanes);
      const idxs = Array.from({ length: row.lanes }, (_, k) => k);
      for (let i = idxs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idxs[i], idxs[j]] = [idxs[j], idxs[i]]; }
      const realSet = new Set(idxs.slice(0, row.realCount));
      for (let l = 0; l < row.lanes; l++) doors.push({ id: `d_${rIdx}_${l}`, x: row.x, y: 50 + l * dh + 4, w: 24, h: dh - 8, real: realSet.has(l), broken: false, revealFake: false });
    });

    (def.tiles || []).forEach((grid, gIdx) => {
      const pathSet = grid.tiptoe ? buildTipToePathSet(grid.cols, grid.rows, rnd) : null;
      for (let c = 0; c < grid.cols; c++) for (let r = 0; r < grid.rows; r++) {
        tiles.push({
          id: `t_${gIdx}_${c}_${r}`, x: grid.x + c * grid.tileW + 3, y: grid.startY + r * grid.tileH + 3,
          w: grid.tileW - 6, h: grid.tileH - 6, tiptoe: Boolean(grid.tiptoe),
          fake: pathSet ? !pathSet.has(`${c},${r}`) : false, state: 'solid', timer: 0
        });
      }
    });

    const cp = k => (def[k] || []).map(x => ({ ...x }));
    return {
      id: def.id, name: def.name, icon: def.icon, desc: def.desc, palette: def.palette || null,
      w: def.w, h: def.h, finishX: def.finishX, checkpoints: [...def.checkpoints],
      walls: cp('walls'), pits: cp('pits'), pads: cp('pads'), fans: cp('fans'), conveyors: cp('conveyors'),
      bumpers: cp('bumpers'), iceZones: cp('iceZones'), lowGravZones: cp('lowGravZones'), stickyZones: cp('stickyZones'),
      elevations: cp('elevations'), ramps: cp('ramps'),
      trampolines: (def.trampolines || []).map((tr, i) => ({ id: i + 1, ...tr, bounceT: 0 })),
      thiccBonkus: (def.thiccBonkus || []).map((tb, i) => ({ id: i + 1, ...tb, angle: i * 1.1 })),
      rhinos: (def.rhinos || []).map((rh, i) => ({ id: i + 1, ...rh, vx: 0, vy: 0, state: 'patrol', timer: 1.1 + i * 0.6, aimAngle: Math.PI })),
      sawblades: (def.sawblades || []).map((sb, i) => ({ id: i + 1, ...sb, x: sb.x1, y: sb.y1, angle: 0 })),
      sweeperBars: (def.sweeperBars || []).map((sw, i) => ({ id: i + 1, ...sw, lowA: i * 0.7, highA: i * 1.3 })),
      slidingBlocks: (def.slidingBlocks || []).map((sb, i) => ({ id: i + 1, ...sb, curY: sb.baseY })),
      platforms: (def.platforms || []).map((pl, i) => ({ id: i + 1, ...pl, x: pl.x, y: pl.baseY, vx: 0, vy: 0 })),
      lilies: (def.lilies || []).map((l, i) => ({ id: i + 1, ...l, bounceT: 0 })),
      punchers: (def.punchers || []).map((pn, i) => ({ id: i + 1, ...pn, ext: 0 })),
      spinners: (def.spinners || []).map((sp, i) => ({ id: i + 1, ...sp, angle: i * 1.1 })),
      rollers: (def.rollers || []).map((rl, i) => ({ id: i + 1, ...rl, x: rl.minX, prevX: rl.minX })),
      sliders: (def.sliders || []).map((sl, i) => ({ id: i + 1, ...sl, curY: sl.baseY })),
      hoops: (def.hoops || []).map((hp, i) => ({ id: i + 1, ...hp })),
      seesaws: (def.seesaws || []).map((sw, i) => ({ id: i + 1, ...sw, tilt: 0 })),
      pendulums: (def.pendulums || []).map((pd, i) => { const px = pd.px ?? pd.x; return { id: i + 1, ...pd, px, angle: 0, bx: px, by: pd.py }; }),
      lasers: (def.lasers || []).map((ls, i) => ({ id: i + 1, ...ls, active: false, warn: false })),
      flippers: (def.flippers || []).map((fl, i) => ({ id: i + 1, ...fl, snapT: 0 })),
      yeetuses: (def.yeetuses || []).map((yt, i) => ({ id: i + 1, ...yt, angle: i * 0.9 })),
      turnstiles: (def.turnstiles || []).map((ts, i) => ({ id: i + 1, ...ts, angle: i * 0.7 })),
      crushers: (def.crushers || []).map((cr, i, arr) => {
        const grp = arr.filter(o => Math.abs(o.x - cr.x) < 40).sort((a, b) => a.gapY - b.gapY);
        const gi = grp.indexOf(cr);
        const minY = cr.minY ?? (gi > 0 ? Math.round((grp[gi - 1].gapY + cr.gapY) * 0.5) : 32);
        const maxY = cr.maxY ?? (gi >= 0 && gi < grp.length - 1 ? Math.round((cr.gapY + grp[gi + 1].gapY) * 0.5) : (def.h - 32));
        const maxGap = Math.min(240, Math.max(48, Math.round((maxY - minY) * 0.44)));
        return { id: i + 1, ...cr, minY, maxY, maxGap, curGap: maxGap, warn: false, closed: false };
      }),
      turntables: (def.turntables || []).map((tb, i) => ({ id: i + 1, ...tb, angle: i * 1.3 })),
      geysers: (def.geysers || []).map((gs, i) => ({ id: i + 1, ...gs, warn: false, active: false })),
      rollBoulders: (def.rollBoulders || []).map((rb, i) => ({ id: i + 1, ...rb, spawnX: rb.x, spawnY: rb.y, angle: 0 })),
      shockwaves: (def.shockwaves || []).map((sw, i) => ({ id: i + 1, ...sw, ringR: 0, active: false })),
      popSpikes: (def.popSpikes || []).map((pk, i) => ({ id: i + 1, ...pk, warn: false, active: false })),
      tubes: (def.tubes || []).map((tb, i) => ({ id: i + 1, ...tb })),
      cannons: (def.cannons || []).map((cn, i) => ({ id: i + 1, ...cn, timer: 0.7 + i * 0.45 })),
      doors, tiles
    };
  }

  return { FALL_COURSES, buildFallCourse, generateProceduralCourse: GEN && GEN.generateProceduralCourse };
});
