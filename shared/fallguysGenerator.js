(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFallGenerator = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const THEMES = [
    { name: 'Неоновый Забег', icon: '⚡', desc: 'Процедурная 2.5D полоса: подъёмы, носороги, пилы и бездна!' },
    { name: 'Рыцарский Пик', icon: '🏰', desc: 'Случайные замковые мосты, прессы, катки Thicc Bonkus и маятники!' },
    { name: 'Фабрика Слизи', icon: '🧪', desc: 'Гейзеры, трубы, липкие подъёмы и движущиеся 3D-блоки!' },
    { name: 'Космо-Трамплин', icon: '🪐', desc: 'Низкая гравитация, верхние мосты, батуты и лазеры!' },
    { name: 'Тропический Хаос', icon: '🌴', desc: 'Качалки, батуты, арбузы и гигантские Йитусы!' }
  ];

  function generateProceduralCourse(seed = Date.now()) {
    let s = (seed >>> 0) || 1337;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const theme = THEMES[Math.floor(rnd() * THEMES.length)];

    const out = {
      id: `proc_${s.toString(36)}`, name: theme.name, icon: theme.icon, desc: theme.desc,
      w: 4050, h: 660, finishX: 3860, checkpoints: [],
      walls: [], pits: [], platforms: [], lilies: [], punchers: [], fans: [], conveyors: [],
      spinners: [], rollers: [], bumpers: [], pads: [], hoops: [], doorRows: [], cannons: [],
      iceZones: [], lowGravZones: [], stickyZones: [], seesaws: [], pendulums: [], lasers: [],
      flippers: [], tiles: [], yeetuses: [], turnstiles: [], crushers: [], turntables: [],
      geysers: [], rollBoulders: [], shockwaves: [], tubes: [],
      elevations: [], ramps: [], trampolines: [], thiccBonkus: [], rhinos: [], sawblades: [],
      sweeperBars: [], slidingBlocks: []
    };

    out.walls.push({ x: 310, y: rnd() > 0.5 ? 32 : 240, w: 34, h: 388 });

    const chunkPool = ['elev_ramps', 'abyss_cross', 'tiptoe_zone', 'doors_press', 'rhino_saws', 'yeetus_sweeper', 'tubes_geyser'];
    let curX = 430;
    let prevType = '';

    for (let idx = 0; idx < 6; idx++) {
      let type = pick(chunkPool);
      if (type === prevType) type = pick(chunkPool.filter(t => t !== prevType));
      prevType = type;

      if (idx === 1 || idx === 3 || idx === 5) out.checkpoints.push(curX - 24);

      if (type === 'elev_ramps') {
        const upOnTop = rnd() > 0.5;
        const laneY = upOnTop ? 62 : 415;
        const altY = upOnTop ? 405 : 62;
        const midY = upOnTop ? 255 : 250;
        // Branch A: Smooth climb ramp -> high bridge deck with elevated sweeper -> downhill slide ramp
        out.ramps.push({ x: curX + 10, y: laneY, w: 125, h: 185, z0: 0, z1: 48, axis: 'x' });
        out.elevations.push({ x: curX + 135, y: laneY - 5, w: 250, h: 195, z: 48 });
        out.ramps.push({ x: curX + 385, y: laneY, w: 125, h: 185, z0: 48, z1: 0, axis: 'x' });
        out.sweeperBars.push({ x: curX + 260, y: laneY + 90, arm: 88, lowSpeed: 3.1, highSpeed: -1.7, zBase: 48 });
        // Middle divider barrier prevents skipping both branches down the middle
        out.walls.push({ x: curX + 150, y: midY, w: 34, h: 145 });
        // Branch B: Slime pit crossed by launching cleanly from a trampoline
        out.trampolines.push({ x: curX + 85, y: altY + 95, r: 32, launchZ: 390, boostVx: 270 });
        out.pits.push({ x: curX + 145, y: altY, w: 220, h: 195 });
        out.crushers.push({ x: curX + 435, gapY: altY + 95, minY: altY - 10, maxY: altY + 200, minGap: 18, period: 2.3, phase: 0, w: 44 });
      } else if (type === 'abyss_cross') {
        out.pits.push({ x: curX + 110, y: 32, w: 300, h: 596 });
        if (rnd() > 0.5) {
          out.turntables.push({ x: curX + 180, y: 185, r: 105, speed: 2.1 });
          out.turntables.push({ x: curX + 180, y: 475, r: 105, speed: -2.1 });
          out.lilies.push({ x: curX + 165, y: 330, r: 44 }, { x: curX + 320, y: 175, r: 42 }, { x: curX + 320, y: 330, r: 42 }, { x: curX + 320, y: 485, r: 42 });
        } else {
          out.ramps.push({ x: curX + 5, y: 250, w: 105, h: 160, z0: 0, z1: 46, axis: 'x' });
          out.elevations.push({ x: curX + 110, y: 250, w: 300, h: 160, z: 46, underpass: true });
          out.ramps.push({ x: curX + 410, y: 250, w: 105, h: 160, z0: 46, z1: 0, axis: 'x' });
          out.platforms.push({ x: curX + 135, baseY: 130, w: 115, h: 95, dx: 145, dy: 0, speed: 1.9, phase: 0 });
          out.lilies.push({ x: curX + 175, y: 515, r: 42 }, { x: curX + 320, y: 500, r: 42 });
        }
        out.fans.push({ x: curX + 170, y: 42, w: 170, h: 44, vx: 0, vy: 180 });
      } else if (type === 'tiptoe_zone') {
        out.pits.push({ x: curX + 20, y: 32, w: 465, h: 596 });
        out.tiles.push({ x: curX + 20, cols: 5, rows: 5, tileW: 92, tileH: 115, startY: 42, tiptoe: true });
        out.hoops.push({ x: curX + 255, y: 330, r: 34 });
        out.pendulums.push({ px: curX + 455, py: 32, len: 310, speed: 2.3, amp: 0.74, r: 26 });
      } else if (type === 'doors_press') {
        out.walls.push({ x: curX + 15, y: rnd() > 0.5 ? 32 : 280, w: 34, h: 348 });
        out.doorRows.push({ x: curX + 110, lanes: 5, realCount: 2 });
        out.crushers.push({ x: curX + 265, gapY: 195, minGap: 18, period: 2.3, phase: 0, w: 46 });
        out.crushers.push({ x: curX + 265, gapY: 465, minGap: 18, period: 2.3, phase: 1.15, w: 46 });
        out.turnstiles.push({ x: curX + 430, y: 330, arm: 150, speed: rnd() > 0.5 ? 1.9 : -1.9 });
      } else if (type === 'rhino_saws') {
        out.walls.push({ x: curX + 15, y: 235, w: 34, h: 393 });
        // Trampoline shortcut launches cleanly up onto a skywalk bridge above sawblades & rhino!
        out.trampolines.push({ x: curX + 80, y: 120, r: 32, launchZ: 390, boostVx: 245 });
        out.elevations.push({ x: curX + 135, y: 55, w: 295, h: 125, z: 46, underpass: true });
        out.ramps.push({ x: curX + 430, y: 55, w: 85, h: 125, z0: 46, z1: 0, axis: 'x' });
        out.rhinos.push({ minX: curX + 95, maxX: curX + 485, minY: 200, maxY: 575, x: curX + 410, y: 375, r: 28 });
        out.sawblades.push({ x1: curX + 185, y1: 195, x2: curX + 185, y2: 575, r: 28, speed: 2.4 });
        out.sawblades.push({ x1: curX + 365, y1: 575, x2: curX + 365, y2: 195, r: 28, speed: 2.6 });
        if (rnd() > 0.5) out.iceZones.push({ x: curX + 140, y: 210, w: 280, h: 370 });
        else out.stickyZones.push({ x: curX + 195, y: 240, w: 190, h: 300 });
      } else if (type === 'yeetus_sweeper') {
        out.slidingBlocks.push({ x: curX + 75, baseY: 225, w: 62, h: 165, amp: 145, speed: 2.1, phase: 0, zH: 48 });
        out.yeetuses.push({ x: curX + 235, y: 175, arm: 85, speed: 5.0 });
        out.yeetuses.push({ x: curX + 235, y: 485, arm: 85, speed: -5.0 });
        out.rollBoulders.push({ minX: curX + 290, maxX: curX + 510, x: curX + 495, y: 200, vx: -245, vy: 145, r: 28, kind: pick(['melon', 'log', 'spike']) });
        out.lasers.push({ x: curX + 475, y1: 50, y2: 610, period: 2.2, phase: rnd() * 1.4 });
      } else {
        out.walls.push({ x: curX + 15, y: 32, w: 34, h: 360 });
        out.tubes.push({ x1: curX + 85, y1: 515, x2: curX + 390, y2: 185, r: 30, boostVx: 280, boostVy: 0 });
        out.geysers.push({ x: curX + 215, y: 200, r: 44, period: 2.3, phase: 0, fx: 330, fy: 70 });
        out.geysers.push({ x: curX + 215, y: 460, r: 44, period: 2.3, phase: 1.15, fx: 330, fy: -70 });
        out.shockwaves.push({ x: curX + 410, y: 330, maxR: 185, period: 2.1, phase: 0 });
        out.lowGravZones.push({ x: curX + 150, y: 60, w: 290, h: 540 });
      }

      curX += 560;
    }

    out.walls.push({ x: curX + 10, y: 32, w: 34, h: 210 }, { x: curX + 10, y: 418, w: 34, h: 210 });
    out.thiccBonkus.push({ x: curX + 110, y: 330, arm: 95, speed: 2.6, r: 22 });
    out.finishX = curX + 225;
    out.w = out.finishX + 200;
    return out;
  }

  return { generateProceduralCourse };
});
