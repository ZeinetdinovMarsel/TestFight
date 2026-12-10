(() => {
  'use strict';

  const App = window.PencilApp;
  const SPARK_COLS = ['', '#38bdf8', '#f97316', '#d946ef'];

  function resolveBodyStyle(kartId) {
    const list = App.Shared && App.Shared.RACE_KARTS;
    const found = list && list.find(k => k.id === kartId);
    if (found && found.body) return found.body;
    const fallback = { pencil_f1: 'f1', eraser_drift: 'eraser', pen_rocket: 'rocket', magnet_kart: 'magnet', sharpener_4x4: 'jeep', tesla_scooter: 'scooter' };
    return fallback[kartId] || 'f1';
  }

  function drawWheelsLayer(g, list, ang, tilt, rad, wid, h) {
    const box = App.drawExtrudedBox;
    list.forEach(w => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const wx = w.lx * ca - w.ly * sa;
      const wy = (w.lx * sa + w.ly * ca) * tilt;
      box(g, wx, wy, ang + (w.steer || 0), rad, wid, h, '#0f172a', '#334155', '#020617', w.z || 0, tilt);
    });
  }

  function drawHelmetAndVisor(g, ang, steer, liftZ, tilt, helmetCol) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const hx = -2 * ca, hy = -2 * sa * tilt - liftZ;
    if (App.looseInk) {
      const pts = [];
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        const r = 6.2 + Math.sin(a * 3) * 0.6;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const sp = App.looseInk(pts, helmetCol, 91, (App.state && App.state.sketchFrame || 0) % 3);
      g.drawImage(sp.image, hx + sp.x, hy + sp.y, sp.width, sp.height);
    } else {
      g.fillStyle = helmetCol; g.strokeStyle = '#3f3848'; g.lineWidth = 1.8;
      g.beginPath(); g.arc(hx, hy, 5.8, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    const va = ang + steer * 0.25;
    g.strokeStyle = '#261e30'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath();
    g.arc(hx, hy, 3.8, va - 0.56, va + 0.56);
    g.stroke();
  }

  function getWheelLayout(body, steer) {
    const s = steer * 0.42;
    if (body === 'scooter') {
      return { rad: 5.2, wid: 3.2, h: 5.2, wheels: [{ lx: 14, ly: 0, z: 0, steer: s }, { lx: -13.5, ly: 0, z: 0, steer: 0 }] };
    }
    if (body === 'truck' || body === 'bus') {
      return {
        rad: 5.6, wid: 3.8, h: 6.2,
        wheels: [
          { lx: 15, ly: -12, z: 0, steer: s }, { lx: 15, ly: 12, z: 0, steer: s },
          { lx: -2, ly: -12.5, z: 0, steer: 0 }, { lx: -2, ly: 12.5, z: 0, steer: 0 },
          { lx: -15, ly: -12.5, z: 0, steer: 0 }, { lx: -15, ly: 12.5, z: 0, steer: 0 }
        ]
      };
    }
    const big = body === 'jeep' || body === 'pickup' || body === 'dumptruck';
    const xF = body === 'hatchback' ? 9.5 : big ? 13 : 12;
    const xR = body === 'hatchback' ? -9.5 : big ? -14 : -13;
    const yW = big ? 13.5 : 11.5;
    return {
      rad: big ? 6.6 : 5.2, wid: big ? 4.4 : 3.2, h: big ? 7.2 : 5.2,
      wheels: [
        { lx: xF, ly: -yW, z: 0, steer: s }, { lx: xF, ly: yW, z: 0, steer: s },
        { lx: xR, ly: -yW, z: 0, steer: 0 }, { lx: xR, ly: yW, z: 0, steer: 0 }
      ]
    };
  }

  App.drawKart25DModel = function drawKart25DModel(g, opts) {
    const tilt = opts.tilt || App.RACE_TILT || 0.58;
    const ang = opts.angle || 0;
    const steer = opts.steer || 0;
    const col = opts.color || '#2563eb';
    const scale = opts.scale || 1;
    const now = opts.now || 0;
    const boostOn = !!opts.boost;
    const liftZ = opts.liftZ || 0;
    const body = resolveBodyStyle(opts.kartId || 'pencil_f1');
    const ca = Math.cos(ang), sa = Math.sin(ang);

    g.save();
    g.translate(opts.x, opts.y);
    if (scale !== 1) g.scale(scale, scale);

    const isHeavy = body === 'truck' || body === 'dumptruck' || body === 'bus';
    g.fillStyle = `rgba(15, 23, 42, ${Math.max(0.08, 0.23 - liftZ * 0.004)})`;
    g.beginPath();
    g.ellipse(4, 3, isHeavy ? 26 : 21, (isHeavy ? 15 : 13) * tilt + 3, ang * 0.25, 0, Math.PI * 2);
    g.fill();

    if (!opts.inLobby && (opts.speed || 0) > 45) {
      const fx = Math.cos(ang), fy = Math.sin(ang), rx = -fy, ry = fx;
      const tipX = fx * 18, tipY = fy * 18 * tilt - 4;
      const farX = fx * 84, farY = fy * 84 * tilt - 2;
      g.fillStyle = 'rgba(254, 240, 138, 0.14)';
      g.beginPath();
      g.moveTo(tipX + rx * 6, tipY + ry * 6 * tilt);
      g.lineTo(farX + rx * 23, farY + ry * 23 * tilt);
      g.lineTo(farX - rx * 23, farY - ry * 23 * tilt);
      g.lineTo(tipX - rx * 6, tipY - ry * 6 * tilt);
      g.closePath(); g.fill();
    }

    g.save();
    g.translate(0, -liftZ);

    const wCfg = getWheelLayout(body, steer);
    const farW = [], nearW = [];
    wCfg.wheels.forEach(w => {
      const wy = (w.lx * sa + w.ly * ca) * tilt;
      (wy < 0 ? farW : nearW).push(w);
    });

    drawWheelsLayer(g, farW, ang, tilt, wCfg.rad, wCfg.wid, wCfg.h);
    const info = App.drawCarChassisByBody
      ? App.drawCarChassisByBody(g, body, ang, col, tilt, boostOn, now)
      : { driverZ: 13, open: true };
    if (info.open) drawHelmetAndVisor(g, ang, steer, info.driverZ, tilt, col);
    drawWheelsLayer(g, nearW, ang, tilt, wCfg.rad, wCfg.wid, wCfg.h);

    if (opts.braking && !opts.inLobby) {
      [-7.5, 7.5].forEach(side => {
        const tx = -18 * ca - side * sa;
        const ty = (-18 * sa + side * ca) * tilt - 7;
        g.fillStyle = 'rgba(239, 68, 68, 0.34)';
        g.beginPath(); g.arc(tx, ty, 6.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ef4444';
        g.beginPath(); g.arc(tx, ty, 2.8, 0, Math.PI * 2); g.fill();
      });
    }

    if (boostOn && !opts.inLobby) {
      const fLen = 15 + Math.sin(now * 44) * 5;
      g.fillStyle = opts.nitroActive ? '#38bdf8' : '#f97316';
      g.beginPath();
      g.ellipse(-19 * ca - ca * fLen * 0.45, -19 * sa * tilt - sa * fLen * 0.45 * tilt - 6, fLen * 0.55, 4.5, ang * 0.3, 0, Math.PI * 2);
      g.fill();
    }
    const dl = opts.driftLevel || 0;
    if (dl > 0 && (opts.driftDir || 0) !== 0 && !opts.inLobby) {
      const side = -opts.driftDir * 12;
      const spx = -14 * ca - side * sa;
      const spy = (-14 * sa + side * ca) * tilt - 5;
      g.fillStyle = SPARK_COLS[dl] || '#38bdf8';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(spx + Math.sin(now * 32 + i * 2) * (5 + dl * 2), spy + Math.cos(now * 28 + i) * 4, 2.2 + dl * 0.6, 0, Math.PI * 2);
        g.fill();
      }
    }

    g.restore();
    g.restore();
  };
})();
