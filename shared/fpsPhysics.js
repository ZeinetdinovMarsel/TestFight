(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fpsConfig'));
  else root.PencilFpsPhysics = factory(root.PencilFpsConfig);
})(typeof self !== 'undefined' ? self : this, function (cfg) {
  'use strict';

  const { FPS_CONST, FPS_WEAPONS, FPS_MAP_LAYOUT } = cfg;

  function parseFpsMap(defOrLayout) {
    const def = (defOrLayout && !Array.isArray(defOrLayout)) ? defOrLayout : null;
    const rowsArr = (def && def.layout) || (Array.isArray(defOrLayout) ? defOrLayout : FPS_MAP_LAYOUT);
    const rows = rowsArr.length;
    const cols = rowsArr[0].length;
    const T = FPS_CONST.TILE;
    const grid = [], tSpawns = [], ctSpawns = [], dmSpawns = [], lootSpawns = [], siteA = [], siteB = [];

    for (let gy = 0; gy < rows; gy++) {
      const row = rowsArr[gy];
      const cells = [];
      for (let gx = 0; gx < cols; gx++) {
        const ch = row[gx] || '#';
        cells.push(ch);
        const cx = (gx + 0.5) * T, cy = (gy + 0.5) * T;
        if (ch === 'T') { tSpawns.push({ x: cx, y: cy, yaw: 0 }); dmSpawns.push({ x: cx, y: cy, yaw: 0 }); }
        else if (ch === 'K') { ctSpawns.push({ x: cx, y: cy, yaw: Math.PI }); dmSpawns.push({ x: cx, y: cy, yaw: Math.PI }); }
        else if (ch === '1') { siteA.push({ x: cx, y: cy }); dmSpawns.push({ x: cx, y: cy, yaw: Math.PI * 0.5 }); lootSpawns.push({ x: cx, y: cy }); }
        else if (ch === '2') { siteB.push({ x: cx, y: cy }); dmSpawns.push({ x: cx, y: cy, yaw: -Math.PI * 0.5 }); lootSpawns.push({ x: cx, y: cy }); }
        else if (ch === '.' && gx % 4 === 2 && gy % 4 === 2) dmSpawns.push({ x: cx, y: cy, yaw: 0 });
        if (ch === '.' && ((gx + gy * 2) % 7 === 0) && gx >= 3 && gx <= cols - 4) lootSpawns.push({ x: cx, y: cy });
      }
      grid.push(cells);
    }

    const avg = (pts) => {
      const n = Math.max(1, pts.length);
      return {
        x: Math.round(pts.reduce((s, p) => s + p.x, 0) / n),
        y: Math.round(pts.reduce((s, p) => s + p.y, 0) / n),
        r: FPS_CONST.C4_SITE_RADIUS
      };
    };

    return {
      id: (def && def.id) || 'dust2', name: (def && def.name) || 'Даст 2',
      palette: (def && def.palette) || null, routes: (def && def.routes) || null,
      cols, rows, tile: T, width: cols * T, height: rows * T, grid,
      tSpawns, ctSpawns, dmSpawns, lootSpawns,
      sites: { A: avg(siteA), B: avg(siteB) }
    };
  }

  function tileAt(map, gx, gy) {
    if (gx < 0 || gy < 0 || gy >= map.rows || gx >= map.cols) return '#';
    return map.grid[gy][gx];
  }

  function tileHeight(ch) {
    if (ch === '^') return FPS_CONST.TOWER_H || 120;
    if (ch === '#' || ch === 'C' || ch === 'D') return FPS_CONST.WALL_H;
    if (ch === 'B') return FPS_CONST.TALL_BOX_H || 48;
    if (ch === 'W') return FPS_CONST.LOW_WALL_H || 30;
    if (ch === 'X' || ch === 'H') return FPS_CONST.PLAT_H || FPS_CONST.CRATE_H;
    if (ch === '=') return FPS_CONST.RAMP_H || 14;
    return 0;
  }

  function isTileBlocking(ch, z) {
    if (ch === '#' || ch === '^' || ch === 'C' || ch === 'D') return true;
    if (ch === 'B') return (z || 0) < (FPS_CONST.TALL_BOX_H || 48) - 4;
    if (ch === 'W') return (z || 0) < (FPS_CONST.LOW_WALL_H || 30) - 4;
    if (ch === 'X') return (z || 0) < FPS_CONST.CRATE_H - 4;
    if (ch === 'H') return (z || 0) < (FPS_CONST.RAMP_H || 14) - 2;
    return false;
  }

  function resolveCircleMap(map, x, y, z, r) {
    const T = map.tile;
    const minX = Math.floor((x - r) / T) - 1;
    const maxX = Math.floor((x + r) / T) + 1;
    const minY = Math.floor((y - r) / T) - 1;
    const maxY = Math.floor((y + r) / T) + 1;
    let nx = x;
    let ny = y;

    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        if (!isTileBlocking(tileAt(map, gx, gy), z)) continue;
        const left = gx * T;
        const top = gy * T;
        const cx = Math.max(left, Math.min(nx, left + T));
        const cy = Math.max(top, Math.min(ny, top + T));
        const dx = nx - cx;
        const dy = ny - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2);
          if (d > 1e-5) {
            const push = r - d;
            nx += (dx / d) * push;
            ny += (dy / d) * push;
          } else {
            nx += r * 0.5;
          }
        }
      }
    }
    nx = Math.max(r, Math.min(map.width - r, nx));
    ny = Math.max(r, Math.min(map.height - r, ny));
    return { x: nx, y: ny };
  }

  function getFloorZ(map, x, y, r, z) {
    const T = map.tile;
    const minX = Math.floor((x - r * 0.6) / T), maxX = Math.floor((x + r * 0.6) / T);
    const minY = Math.floor((y - r * 0.6) / T), maxY = Math.floor((y + r * 0.6) / T);
    let floorZ = 0;
    const rampH = FPS_CONST.RAMP_H || 14, platH = FPS_CONST.PLAT_H || FPS_CONST.CRATE_H;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const ch = tileAt(map, gx, gy);
        if (ch === '=') {
          let slope = rampH;
          const u = (x - gx * T) / T, v = (y - gy * T) / T;
          if (tileAt(map, gx + 1, gy) === 'H') slope = Math.max(slope, 6 + (platH - 6) * Math.max(0, Math.min(1, u)));
          else if (tileAt(map, gx - 1, gy) === 'H') slope = Math.max(slope, 6 + (platH - 6) * Math.max(0, Math.min(1, 1 - u)));
          else if (tileAt(map, gx, gy + 1) === 'H') slope = Math.max(slope, 6 + (platH - 6) * Math.max(0, Math.min(1, v)));
          else if (tileAt(map, gx, gy - 1) === 'H') slope = Math.max(slope, 6 + (platH - 6) * Math.max(0, Math.min(1, 1 - v)));
          floorZ = Math.max(floorZ, slope);
        } else if (ch === 'H' && z >= rampH - 2) floorZ = Math.max(floorZ, platH);
        else if (ch === 'X' || ch === 'W' || ch === 'B') {
          const th = tileHeight(ch);
          if (z >= th - 4) floorZ = Math.max(floorZ, th);
        }
      }
    }
    return floorZ;
  }

  function quantizeAngle(a) {
    return Math.round(a * 1000) / 1000;
  }

  function stepFpsPlayer(state, input, map, dt) {
    const yaw = quantizeAngle(Number.isFinite(input.yaw) ? input.yaw : state.yaw || 0);
    const maxP = FPS_CONST.PITCH_LIMIT || 1.05;
    const pitch = quantizeAngle(Math.max(-maxP, Math.min(maxP, Number.isFinite(input.pitch) ? input.pitch : (state.pitch || 0))));
    const fwd = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const str = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const crouch = Boolean(input.crouch);
    const jump = Boolean(input.jump);

    let wx = Math.cos(yaw) * fwd - Math.sin(yaw) * str;
    let wy = Math.sin(yaw) * fwd + Math.cos(yaw) * str;
    const wl = Math.hypot(wx, wy);
    if (wl > 1e-5) { wx /= wl; wy /= wl; }

    let speed = crouch ? FPS_CONST.CROUCH_SPEED : FPS_CONST.SPEED;
    const wSpec = Number.isInteger(input.wIdx) && FPS_WEAPONS && FPS_WEAPONS[input.wIdx];
    if (!crouch && wSpec && wSpec.speedMult) speed *= wSpec.speedMult;
    if (state.speedMult) speed *= state.speedMult;
    if (input.scoped) speed *= 0.76;

    const r = FPS_CONST.PLAYER_R;
    let vz = state.vz || 0, z = state.z || 0;
    let onGround = z <= getFloorZ(map, state.x, state.y, r, z) + 0.25 && vz <= 0;
    const accel = onGround ? 22 : 7;
    const tvx = wx * speed, tvy = wy * speed;
    let vx = (state.vx || 0) + (tvx - (state.vx || 0)) * Math.min(1, accel * dt);
    let vy = (state.vy || 0) + (tvy - (state.vy || 0)) * Math.min(1, accel * dt);
    if (wl < 1e-5 && onGround && Math.hypot(vx, vy) < 4) { vx = 0; vy = 0; }

    let res = resolveCircleMap(map, state.x + vx * dt, state.y, z, r);
    res = resolveCircleMap(map, res.x, res.y + vy * dt, z, r);

    if (jump && onGround && !crouch) { vz = FPS_CONST.JUMP_VEL; onGround = false; }
    vz -= FPS_CONST.GRAVITY * dt;
    z += vz * dt;
    const nextFloor = getFloorZ(map, res.x, res.y, r, Math.max(0, z));
    if (z <= nextFloor) { z = nextFloor; vz = 0; onGround = true; }

    state.x = res.x; state.y = res.y; state.z = z;
    state.vx = vx; state.vy = vy; state.vz = vz;
    state.yaw = yaw; state.pitch = pitch; state.crouch = crouch; state.onGround = onGround;
    return state;
  }

  function castGridRay(map, ox, oy, oz, ux, uy, uz, maxDist) {
    const T = map.tile;
    const horiz = Math.hypot(ux, uy);
    let limit = maxDist || 2400;
    const maxWallH = FPS_CONST.TOWER_H || 120;
    if (uz < -1e-4 && oz > 0) limit = Math.min(limit, -oz / uz);
    if (uz > 1e-4 && oz < maxWallH) limit = Math.min(limit, (maxWallH - oz) / uz);
    if (horiz < 1e-5) return { dist: limit, hitType: null, hitX: ox, hitY: oy, hitZ: oz + uz * limit };

    const dx = ux / horiz;
    const dy = uy / horiz;
    const maxHoriz = limit * horiz;
    let gx = Math.floor(ox / T);
    let gy = Math.floor(oy / T);

    // Check start-cell horizontal face (standing above platform/crate/stairs or under arch A)
    const ch0 = tileAt(map, gx, gy);
    const t0Max = ch0 === 'A' ? (FPS_CONST.ARCH_TOP || 92) : tileHeight(ch0);
    if (t0Max > 0) {
      const t0Min = ch0 === 'A' ? (FPS_CONST.ARCH_BOT || 48) : 0;
      const pZ0 = (uz < -1e-4 && oz >= t0Max) ? t0Max : ((ch0 === 'A' && uz > 1e-4 && oz <= t0Min) ? t0Min : -1);
      if (pZ0 >= 0) {
        const tTop0 = (pZ0 - oz) / uz, hx0 = ox + ux * tTop0, hy0 = oy + uy * tTop0;
        if (tTop0 >= 0 && tTop0 <= limit && Math.floor(hx0 / T) === gx && Math.floor(hy0 / T) === gy) {
          return { dist: tTop0, hitType: ch0, side: 2, gx, gy, hitX: hx0, hitY: hy0, hitZ: pZ0 };
        }
      }
    }

    const stepX = dx >= 0 ? 1 : -1;
    const stepY = dy >= 0 ? 1 : -1;
    const tDeltaX = Math.abs(dx) > 1e-6 ? T / Math.abs(dx) : 1e9;
    const tDeltaY = Math.abs(dy) > 1e-6 ? T / Math.abs(dy) : 1e9;
    let tMaxX = Math.abs(dx) > 1e-6 ? ((stepX > 0 ? (gx + 1) * T - ox : ox - gx * T) / Math.abs(dx)) : 1e9;
    let tMaxY = Math.abs(dy) > 1e-6 ? ((stepY > 0 ? (gy + 1) * T - oy : oy - gy * T) / Math.abs(dy)) : 1e9;
    let hDist = 0;
    let side = 0;

    for (let i = 0; i < 64 && hDist < maxHoriz; i++) {
      if (tMaxX < tMaxY) { hDist = tMaxX; tMaxX += tDeltaX; gx += stepX; side = 0; }
      else { hDist = tMaxY; tMaxY += tDeltaY; gy += stepY; side = 1; }
      if (hDist >= maxHoriz) break;
      const ch = tileAt(map, gx, gy);
      const dist3d = hDist / horiz;
      const zAt = oz + uz * dist3d;
      const isArch = ch === 'A';
      const topZ = isArch ? (FPS_CONST.ARCH_TOP || 92) : tileHeight(ch);
      const botZ = isArch ? (FPS_CONST.ARCH_BOT || 48) : 0;
      if (topZ > 0) {
        if (zAt >= botZ && zAt <= topZ) {
          return { dist: dist3d, hitType: ch, side, gx, gy, hitX: ox + ux * dist3d, hitY: oy + uy * dist3d, hitZ: zAt };
        }
        const planeZ = (uz < -1e-4 && zAt > topZ) ? topZ : ((isArch && uz > 1e-4 && zAt < botZ) ? botZ : -1);
        if (planeZ >= 0) {
          const tTop = (planeZ - oz) / uz, hxTop = ox + ux * tTop, hyTop = oy + uy * tTop;
          if (tTop >= dist3d && tTop <= limit && Math.floor(hxTop / T) === gx && Math.floor(hyTop / T) === gy) {
            return { dist: tTop, hitType: ch, side: 2, gx, gy, hitX: hxTop, hitY: hyTop, hitZ: planeZ };
          }
        }
      }
    }
    return { dist: limit, hitType: null, hitX: ox + ux * limit, hitY: oy + uy * limit, hitZ: oz + uz * limit };
  }

  function intersectRayHitbox(ox, oy, oz, ux, uy, uz, target, maxDist) {
    const h = target.crouch ? FPS_CONST.CROUCH_H : FPS_CONST.STAND_H;
    const tz = target.z || 0;
    const headZ = tz + h - FPS_CONST.HEAD_R;
    let best = null;

    // 1. Head sphere test (supports point-blank origin inside sphere)
    const hx = ox - target.x;
    const hy = oy - target.y;
    const hz = oz - headZ;
    const b = hx * ux + hy * uy + hz * uz;
    const c = hx * hx + hy * hy + hz * hz - FPS_CONST.HEAD_R * FPS_CONST.HEAD_R;
    const disc = b * b - c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      const t = (-b - s) >= 0 ? (-b - s) : ((-b + s) >= 0 ? 0 : -1);
      if (t >= 0 && t <= maxDist) best = { hit: true, dist: t, headshot: true };
    }

    // 2. Body cylinder (torso/legs below head zone)
    const a2 = ux * ux + uy * uy;
    if (a2 > 1e-6) {
      const b2 = hx * ux + hy * uy;
      const c2 = hx * hx + hy * hy - FPS_CONST.PLAYER_R * FPS_CONST.PLAYER_R;
      const d2 = b2 * b2 - a2 * c2;
      if (d2 >= 0) {
        const s2 = Math.sqrt(d2);
        const t1 = (-b2 - s2) / a2;
        const t2 = (-b2 + s2) / a2;
        const tBody = t1 >= 0 ? t1 : (t2 >= 0 ? 0 : -1);
        if (tBody >= 0 && tBody <= maxDist) {
          const hitZ = oz + uz * tBody;
          const bodyTop = tz + h - FPS_CONST.HEAD_R * 1.85;
          if (hitZ >= tz && hitZ <= bodyTop && (!best || tBody < best.dist)) {
            best = { hit: true, dist: tBody, headshot: false };
          }
        }
      }
    }
    return best;
  }

  return {
    parseFpsMap, tileAt, tileHeight, isTileBlocking, stepFpsPlayer,
    castGridRay, intersectRayHitbox, quantizeAngle
  };
});
