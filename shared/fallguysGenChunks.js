(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFallGenChunks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function addChunk(type, out, x0, len, rnd, pick) {
    const midX = x0 + len * 0.5;
    const flip = rnd() > 0.5;

    if (type === 'serpentine_narrows') {
      // Carve opposing abyss ledges so the playable deck winds in a dramatic S-bend!
      const pitW = Math.round(len * 0.34);
      const topFirst = flip;
      out.pits.push({ x: x0 + 30, y: topFirst ? 32 : 340, w: pitW, h: 288 });
      out.pits.push({ x: x0 + len - pitW - 30, y: topFirst ? 340 : 32, w: pitW, h: 288 });
      out.spinners.push({ x: midX, y: 330, arm: 112, speed: flip ? 2.8 : -2.8 });
      out.pads.push({ x: x0 + 60, y: topFirst ? 485 : 175, r: 26, boostVx: 390 });
      out.hoops.push({ x: midX, y: 330, r: 34 });
      if (rnd() > 0.45) out.lasers.push({ x: midX + pitW * 0.48, y1: topFirst ? 45 : 290, y2: topFirst ? 340 : 615, period: 2.2, phase: rnd() });
      return;
    }

    if (type === 'split_islands') {
      // Middle abyss chasm divides track into twin islands with 3 distinct routes!
      const cPitW = Math.round(len * 0.72);
      const px = x0 + Math.round((len - cPitW) * 0.5);
      out.pits.push({ x: px, y: 205, w: cPitW, h: 250 });
      // Top island: side Y-ramp (y 135..200) climbs onto elevated balcony (y 40..135)
      out.ramps.push({ x: px + 20, y: 135, w: Math.min(130, cPitW * 0.35), h: 65, z0: 0, z1: 44, axis: 'y', dir: -1 });
      out.elevations.push({ x: px + 20, y: 40, w: Math.max(180, cPitW - 40), h: 95, z: 44 });
      out.sweeperBars.push({ x: midX, y: 88, arm: 68, lowSpeed: 2.9, highSpeed: -1.6, zBase: 44 });
      // Bottom island: ice slide + boxing puncher
      out.iceZones.push({ x: px + 10, y: 465, w: cPitW - 20, h: 150 });
      out.punchers.push({ x: midX, y: 605, dirX: 0, dirY: -1, reach: 125, period: 2.0, phase: rnd() });
      // Center risky lily hops across the middle chasm!
      out.lilies.push(
        { x: px + cPitW * 0.21, y: 330, r: 42 },
        { x: px + cPitW * 0.50, y: 330, r: 42 },
        { x: px + cPitW * 0.79, y: 330, r: 42 }
      );
      return;
    }

    if (type === 'sky_balcony') {
      const topDeck = flip;
      const dY = topDeck ? 52 : 418;
      const lY = topDeck ? 410 : 58;
      out.ramps.push({ x: x0 + 18, y: dY, w: 115, h: 185, z0: 0, z1: 48, axis: 'x' });
      out.elevations.push({ x: x0 + 133, y: dY - 4, w: Math.max(180, len - 266), h: 192, z: 48, underpass: rnd() > 0.45 });
      out.ramps.push({ x: x0 + len - 133, y: dY, w: 115, h: 185, z0: 48, z1: 0, axis: 'x' });
      out.walls.push({ x: x0 + 150, y: 245, w: 34, h: 165 });
      out.trampolines.push({ x: x0 + 80, y: lY + 95, r: 32, launchZ: 390, boostVx: 265 });
      out.pits.push({ x: x0 + 135, y: lY, w: 205, h: 192 });
      out.crushers.push({ x: x0 + len - 75, gapY: lY + 96, minY: lY - 8, maxY: lY + 200, minGap: 18, period: 2.3, phase: rnd(), w: 42 });
      return;
    }

    if (type === 'abyss_playground') {
      const pitW = Math.min(340, len - 220);
      const px = x0 + Math.round((len - pitW) * 0.5);
      out.pits.push({ x: px, y: 32, w: pitW, h: 596 });
      if (flip) {
        out.turntables.push({ x: px + pitW * 0.32, y: 185, r: 98, speed: 2.2 });
        out.turntables.push({ x: px + pitW * 0.32, y: 475, r: 98, speed: -2.2 });
        out.lilies.push(
          { x: px + pitW * 0.22, y: 330, r: 44 }, { x: px + pitW * 0.50, y: 330, r: 42 },
          { x: px + pitW * 0.78, y: 185, r: 44 }, { x: px + pitW * 0.78, y: 330, r: 42 }, { x: px + pitW * 0.78, y: 475, r: 44 }
        );
      } else {
        out.platforms.push({ x: px + 10, baseY: 145, w: 120, h: 95, dx: Math.max(85, pitW - 140), dy: 0, speed: 1.9, phase: 0 });
        out.seesaws.push({ x: px + 8, y: 265, w: pitW - 16, h: 130 });
        out.lilies.push(
          { x: px + pitW * 0.22, y: 505, r: 44 },
          { x: px + pitW * 0.50, y: 505, r: 42 },
          { x: px + pitW * 0.78, y: 505, r: 44 }
        );
      }
      out.fans.push({ x: px + 40, y: flip ? 42 : 574, w: Math.min(180, pitW - 80), h: 44, vx: 0, vy: flip ? 185 : -185 });
      return;
    }

    if (type === 'conveyor_factory') {
      out.walls.push({ x: x0 + 22, y: flip ? 32 : 270, w: 34, h: 358 });
      out.conveyors.push({ x: x0 + 85, y: 80, w: len - 170, h: 220, vx: -120, vy: flip ? 45 : -45 });
      out.conveyors.push({ x: x0 + 85, y: 360, w: len - 170, h: 220, vx: 110, vy: flip ? -55 : 55 });
      out.rollers.push({ x: midX - 60, minX: midX - 110, maxX: midX - 10, speed: 2.3, y1: 65, y2: 595 });
      out.crushers.push({ x: x0 + len - 85, gapY: 190, minGap: 18, period: 2.2, phase: 0, w: 46 });
      out.crushers.push({ x: x0 + len - 85, gapY: 470, minGap: 18, period: 2.2, phase: 1.1, w: 46 });
      out.geysers.push({ x: midX + 55, y: 330, r: 42, period: 2.3, phase: rnd(), fx: 350, fy: 0 });
      out.popSpikes.push({ x: x0 + 125, y: 120, w: 96, h: 145, period: 2.4, phase: 0.2 }, { x: x0 + 125, y: 395, w: 96, h: 145, period: 2.4, phase: 1.4 });
      return;
    }

    if (type === 'rhino_storm') {
      out.walls.push({ x: x0 + 20, y: 235, w: 34, h: 393 });
      out.trampolines.push({ x: x0 + 78, y: 120, r: 30, launchZ: 385, boostVx: 245 });
      out.elevations.push({ x: x0 + 135, y: 55, w: Math.max(190, len - 245), h: 122, z: 46, underpass: true });
      out.ramps.push({ x: x0 + len - 110, y: 55, w: 85, h: 122, z0: 46, z1: 0, axis: 'x' });
      out.rhinos.push({ minX: x0 + 95, maxX: x0 + len - 45, minY: 195, maxY: 575, x: midX + 90, y: 380, r: 28 });
      out.sawblades.push({ x1: midX - 75, y1: 200, x2: midX - 75, y2: 570, r: 28, speed: 2.4 });
      if (flip) out.iceZones.push({ x: x0 + 115, y: 200, w: len - 190, h: 380 });
      else out.stickyZones.push({ x: midX - 95, y: 250, w: 190, h: 270 });
      out.bumpers.push({ x: midX + 95, y: 500, r: 30 });
      return;
    }

    if (type === 'tiptoe_temple') {
      const cols = len >= 510 ? 5 : 4;
      const tileW = 90;
      const pw = cols * tileW;
      const px = x0 + Math.round((len - pw) * 0.5);
      out.pits.push({ x: px, y: 32, w: pw, h: 596 });
      out.tiles.push({ x: px, cols, rows: 5, tileW, tileH: 115, startY: 42, tiptoe: true });
      out.hoops.push({ x: px + pw * 0.5, y: 330, r: 34 });
      out.pendulums.push({ px: px + pw - 25, py: flip ? 32 : 628, len: 300, speed: 2.4, amp: 0.72, r: 26 });
      return;
    }

    if (type === 'door_turnstile') {
      out.walls.push({ x: x0 + 20, y: flip ? 32 : 280, w: 34, h: 348 });
      out.doorRows.push({ x: x0 + 115, lanes: flip ? 5 : 4, realCount: 2 });
      out.turnstiles.push({ x: midX + 45, y: flip ? 215 : 445, arm: 145, speed: flip ? 2.0 : -2.0 });
      out.slidingBlocks.push({ x: x0 + len - 95, baseY: flip ? 420 : 240, w: 58, h: 165, amp: 140, speed: 2.1, phase: rnd(), zH: 48 });
      return;
    }

    if (type === 'yeetus_cannons') {
      out.yeetuses.push({ x: x0 + 125, y: 185, arm: 82, speed: 5.0 }, { x: x0 + 125, y: 475, arm: 82, speed: -5.0 });
      out.rollBoulders.push({ minX: midX - 25, maxX: x0 + len - 30, x: x0 + len - 45, y: flip ? 180 : 480, vx: -255, vy: flip ? 150 : -150, r: 28, kind: pick(['melon', 'log', 'spike']) });
      out.lasers.push({ x: midX + 60, y1: 50, y2: 610, period: 2.2, phase: rnd() });
      out.cannons.push({ x: x0 + len - 25, y: flip ? 150 : 510, vx: -310, vy: flip ? 18 : -18, cd: 2.1, r: 23 });
      return;
    }

    if (type === 'hex_bridge') {
      const cols = 4, tileW = 86;
      const pw = cols * tileW, px = x0 + Math.round((len - pw) * 0.5);
      out.pits.push({ x: px, y: 185, w: pw, h: 425 });
      out.tiles.push({ x: px, cols, rows: 4, tileW, tileH: 102, startY: 192, tiptoe: true });
      // Narrow risky high sky-bridge with sweeping bar on top lane
      out.ramps.push({ x: x0 + 14, y: 58, w: 68, h: 98, z0: 0, z1: 42, axis: 'x' });
      out.elevations.push({ x: x0 + 82, y: 58, w: Math.max(180, len - 170), h: 98, z: 42, underpass: true });
      out.ramps.push({ x: x0 + len - 88, y: 58, w: 68, h: 98, z0: 42, z1: 0, axis: 'x' });
      out.sweeperBars.push({ x: midX, y: 107, arm: 82, lowSpeed: 2.3, highSpeed: -3.2, zBase: 42 });
      out.bumpers.push({ x: midX, y: 395, r: 28 });
      return;
    }

    if (type === 'laser_piston') {
      out.walls.push({ x: x0 + 18, y: flip ? 32 : 255, w: 34, h: 370 });
      out.lasers.push({ x: x0 + 135, y1: 45, y2: 615, period: 2.0, phase: 0 });
      out.lasers.push({ x: midX + 35, y1: 45, y2: 615, period: 2.0, phase: 1.0 });
      out.punchers.push({ x: midX - 55, y: 40, dirX: 0, dirY: 1, reach: 175, period: 1.9, phase: 0 });
      out.punchers.push({ x: x0 + len - 75, y: 620, dirX: 0, dirY: -1, reach: 175, period: 1.9, phase: 0.9 });
      out.sawblades.push({ x1: midX + 55, y1: 110, x2: midX + 55, y2: 550, r: 28, speed: 2.7 });
      out.trampolines.push({ x: x0 + 80, y: flip ? 500 : 160, r: 28, launchZ: 360, boostVx: 245 });
      return;
    }

    if (type === 'wind_zigzag') {
      out.pits.push({ x: x0 + 60, y: 32, w: len - 120, h: 175 }, { x: x0 + 60, y: 455, w: len - 120, h: 175 });
      out.conveyors.push({ x: x0 + 70, y: 225, w: len - 140, h: 210, vx: -95, vy: flip ? 75 : -75 });
      out.fans.push({ x: midX - 70, y: 205, w: 140, h: 34, vx: 0, vy: 285 });
      out.fans.push({ x: midX - 70, y: 420, w: 140, h: 34, vx: 0, vy: -285 });
      out.spinners.push({ x: midX, y: 330, arm: 108, speed: flip ? 2.4 : -2.4 });
      out.flippers.push({ x: x0 + 100, y: 330, r: 30, fx: 390, fy: 0 });
      return;
    }

    if (type === 'hex_island_hops') {
      const pitW = len - 110, px = x0 + 55;
      out.pits.push({ x: px, y: 32, w: pitW, h: 596 });
      out.tiles.push({ x: px + 6, cols: 4, rows: 2, tileW: Math.floor((pitW - 12) / 4), tileH: 104, startY: 50, tiptoe: false });
      out.tiles.push({ x: px + 6, cols: 4, rows: 2, tileW: Math.floor((pitW - 12) / 4), tileH: 104, startY: 400, tiptoe: false });
      out.lilies.push({ x: px + pitW * 0.25, y: 330, r: 38 }, { x: px + pitW * 0.75, y: 330, r: 38 });
      out.trampolines.push({ x: midX, y: 330, r: 30, launchZ: 385, boostVx: 270 });
      out.sawblades.push({ x1: midX, y1: 75, x2: midX, y2: 585, r: 26, speed: 2.3 });
      return;
    }

    if (type === 'slime_ramp_gauntlet') {
      const rw = 105, deckW = Math.max(180, len - rw * 2 - 40);
      out.ramps.push({ x: x0 + 20, y: 205, w: rw, h: 250, z0: 0, z1: 46, axis: 'x' });
      out.elevations.push({ x: x0 + 20 + rw, y: 200, w: deckW, h: 260, z: 46, underpass: true });
      out.ramps.push({ x: x0 + 20 + rw + deckW, y: 205, w: rw, h: 250, z0: 46, z1: 0, axis: 'x' });
      out.rollBoulders.push({ minX: x0 + 18, maxX: x0 + len - 24, x: x0 + len - 45, y: flip ? 255 : 405, vx: -270, vy: flip ? 120 : -120, r: 28, kind: pick(['melon', 'log']) });
      out.popSpikes.push({ x: midX - 55, y: 235, w: 110, h: 190, period: 2.3, phase: rnd() });
      out.pits.push({ x: x0 + 125, y: flip ? 32 : 468, w: Math.max(150, len - 250), h: 160 });
      out.punchers.push({ x: midX, y: flip ? 615 : 45, dirX: 0, dirY: flip ? -1 : 1, reach: 145, period: 1.9, phase: rnd() });
      out.cannons.push({ x: x0 + len - 28, y: flip ? 545 : 115, vx: -315, vy: 0, cd: 2.1, r: 23 });
      return;
    }

    if (type === 'fan_bridge_sweepers') {
      const pitW = len - 130, px = x0 + 65;
      out.pits.push({ x: px, y: 32, w: pitW, h: 596 });
      out.platforms.push({ x: px + 14, baseY: 165, w: 125, h: 105, dx: Math.max(80, pitW - 155), dy: 0, speed: 1.85, phase: 0 });
      out.platforms.push({ x: px + 14, baseY: 495, w: 125, h: 105, dx: Math.max(80, pitW - 155), dy: 0, speed: 1.85, phase: 3.14 });
      out.elevations.push({ x: midX - 65, y: 250, w: 130, h: 160, z: 24, underpass: false });
      out.sweeperBars.push({ x: midX, y: 330, arm: 76, lowSpeed: 2.5, highSpeed: -2.2, zBase: 24 });
      out.fans.push({ x: px + 25, y: 40, w: Math.max(120, pitW - 50), h: 42, vx: 0, vy: 195 });
      out.fans.push({ x: px + 25, y: 578, w: Math.max(120, pitW - 50), h: 42, vx: 0, vy: -195 });
      return;
    }

    // Default: 'tubes_zerog'
    out.walls.push({ x: x0 + 20, y: flip ? 32 : 265, w: 34, h: 363 });
    out.tubes.push({ x1: x0 + 90, y1: flip ? 515 : 145, x2: x0 + len - 95, y2: flip ? 175 : 485, r: 30, boostVx: 290, boostVy: 0 });
    out.lowGravZones.push({ x: x0 + 120, y: 60, w: len - 210, h: 540 });
    out.geysers.push({ x: midX - 20, y: 210, r: 42, period: 2.3, phase: 0, fx: 330, fy: 60 });
    out.geysers.push({ x: midX - 20, y: 450, r: 42, period: 2.3, phase: 1.15, fx: 330, fy: -60 });
    out.shockwaves.push({ x: x0 + len - 105, y: 330, maxR: 185, period: 2.1, phase: rnd() });
  }

  return { addChunk };
});
