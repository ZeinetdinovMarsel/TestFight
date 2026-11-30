(() => {
  'use strict';

  const App = window.PencilApp;
  const SPARK_COLS = ['', '#38bdf8', '#f97316', '#d946ef'];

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
    g.fillStyle = helmetCol; g.strokeStyle = '#0f172a'; g.lineWidth = 1.9;
    g.beginPath(); g.arc(hx, hy, 6.2, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.arc(hx - 1.8, hy - 2.2, 2.2, 0, Math.PI * 2); g.fill();
    const va = ang + steer * 0.25;
    g.strokeStyle = '#0f172a'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath();
    g.arc(hx, hy, 4.2, va - 0.58, va + 0.58);
    g.stroke();
  }

  function drawKartChassis(g, kartId, ang, col, tilt, boostOn, now) {
    const { drawExtrudedBox: box, shadeHex, isoPoly } = App;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const p = (lx, ly, z) => [lx * ca - ly * sa, (lx * sa + ly * ca) * tilt - z];
    const part = (lx, ly, z, hw, hh, h, sc, tc, rot = 0) => {
      const [px, py] = p(lx, ly, 0);
      box(g, px, py, ang + rot, hw, hh, h, sc, tc, '#1e293b', z, tilt);
    };
    const sideC = shadeHex(col, -0.14);

    if (kartId === 'pencil_f1') {
      part(-6, 0, 2, 10, 7.5, 7, sideC, col);
      part(8, 0, 2.2, 8, 4.5, 6.5, '#ca8a04', '#facc15');
      isoPoly(g, [p(15, -4.5, 2.2), p(25, 0, 4.5), p(15, 4.5, 2.2)], '#fde68a', '#78350f', 1.4);
      isoPoly(g, [p(20, -2, 3.5), p(26, 0, 4.5), p(20, 2, 3.5)], '#1e293b', '#0f172a', 1);
      part(16, 0, 2.5, 2.8, 12.5, 3, '#cbd5e1', '#f8fafc');
      part(-15, 0, 11.5, 3.2, 12.5, 3.2, '#334155', '#facc15');
      return 12.5;
    }
    if (kartId === 'eraser_drift') {
      part(-7, 0, 2.5, 9, 9.5, 10, '#db2777', '#f9a8d4');
      part(7.5, 0, 2.5, 9.5, 9.5, 10.2, sideC, col);
      part(0, 0, 12.5, 1.5, 9.2, 1.2, '#e2e8f0', '#ffffff');
      part(-14, -7.5, 12.5, 3, 2, 3.5, '#be185d', '#fbcfe8');
      part(-14, 7.5, 12.5, 3, 2, 3.5, '#be185d', '#fbcfe8');
      return 15;
    }
    if (kartId === 'pen_rocket') {
      part(-1, 0, 2.5, 14.5, 6.4, 8.5, sideC, col);
      part(-16, -4.2, 4, 3.2, 2.6, 5, '#475569', '#94a3b8');
      part(-16, 4.2, 4, 3.2, 2.6, 5, '#475569', '#94a3b8');
      isoPoly(g, [p(13, -6, 3), p(26, 0, 6.5), p(13, 6, 3)], '#cbd5e1', '#1e293b', 1.6);
      part(-1, 0, 11, 10, 1.8, 3, '#94a3b8', '#f8fafc');
      return 13.5;
    }
    if (kartId === 'magnet_kart') {
      part(-5, 0, 2.5, 10, 9.5, 8.5, sideC, col);
      part(8.5, -6.5, 2.5, 8.5, 3, 8, '#b91c1c', '#ef4444');
      part(8.5, 6.5, 2.5, 8.5, 3, 8, '#b91c1c', '#ef4444');
      part(16.5, -6.5, 2.5, 2.6, 3.1, 8.2, '#94a3b8', '#f1f5f9');
      part(16.5, 6.5, 2.5, 2.6, 3.1, 8.2, '#94a3b8', '#f1f5f9');
      if (boostOn || Math.sin(now * 9) > 0.7) {
        const [aX, aY] = p(17, -6.5, 9);
        const [bX, bY] = p(17, 6.5, 9);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(aX, aY); g.lineTo((aX + bX) * 0.5 + 3, (aY + bY) * 0.5 - 3); g.lineTo(bX, bY); g.stroke();
      }
      return 13;
    }
    if (kartId === 'sharpener_4x4') {
      part(0, 0, 4.5, 14.5, 10.2, 11.5, '#475569', '#94a3b8');
      part(3.5, 0, 16, 6.2, 6, 1.8, '#cbd5e1', '#f8fafc', 0.25);
      part(15.5, 0, 4.5, 2.4, 11, 5.5, sideC, col);
      const [sx, sy] = p(5, 0, 18.2);
      g.fillStyle = '#334155'; g.beginPath(); g.arc(sx, sy, 2.2, 0, Math.PI * 2); g.fill();
      return 18;
    }
    // tesla_scooter
    part(0, 0, 3.5, 13.5, 4.8, 7.5, sideC, col);
    part(9.5, 0, 9, 3, 7, 7.5, '#0284c7', '#bae6fd');
    part(-11.5, 0, 11, 3.4, 3.4, 11.5, '#b45309', '#f59e0b');
    const [tx, ty] = p(-11.5, 0, 23);
    g.strokeStyle = '#38bdf8'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(tx, ty, 5.2, 3.4, 0, 0, Math.PI * 2); g.stroke();
    return 13.5;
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
    const ca = Math.cos(ang), sa = Math.sin(ang);

    g.save();
    g.translate(opts.x, opts.y);
    if (scale !== 1) g.scale(scale, scale);

    // Grounded elliptical shadow
    g.fillStyle = `rgba(15, 23, 42, ${Math.max(0.08, 0.23 - liftZ * 0.004)})`;
    g.beginPath();
    g.ellipse(4, 3, 21, 13 * tilt + 3, ang * 0.25, 0, Math.PI * 2);
    g.fill();

    // Forward headlight cone when racing at speed
    if (!opts.inLobby && (opts.speed || 0) > 45) {
      const fx = Math.cos(ang), fy = Math.sin(ang);
      const rx = -fy, ry = fx;
      const tipX = fx * 18, tipY = fy * 18 * tilt - 4;
      const farX = fx * 82, farY = fy * 82 * tilt - 2;
      g.fillStyle = 'rgba(254, 240, 138, 0.14)';
      g.beginPath();
      g.moveTo(tipX + rx * 6, tipY + ry * 6 * tilt);
      g.lineTo(farX + rx * 22, farY + ry * 22 * tilt);
      g.lineTo(farX - rx * 22, farY - ry * 22 * tilt);
      g.lineTo(tipX - rx * 6, tipY - ry * 6 * tilt);
      g.closePath();
      g.fill();
    }

    g.save();
    g.translate(0, -liftZ);

    const kId = opts.kartId || 'pencil_f1';
    const is4x4 = kId === 'sharpener_4x4';
    const isScooter = kId === 'tesla_scooter';
    const wRad = is4x4 ? 6.4 : 5.2;
    const wWid = is4x4 ? 4.4 : 3.2;
    const wH = is4x4 ? 7 : 5.2;
    const wheels = isScooter
      ? [{ lx: 14, ly: 0, z: 0, steer: steer * 0.45 }, { lx: -13.5, ly: 0, z: 0, steer: 0 }]
      : [
          { lx: 11, ly: -11.5, z: 0, steer: steer * 0.42 },
          { lx: 11, ly: 11.5, z: 0, steer: steer * 0.42 },
          { lx: -12, ly: -12, z: 0, steer: 0 },
          { lx: -12, ly: 12, z: 0, steer: 0 }
        ];
    const farW = [], nearW = [];
    wheels.forEach(w => {
      const wy = (w.lx * sa + w.ly * ca) * tilt;
      (wy < 0 ? farW : nearW).push(w);
    });

    drawWheelsLayer(g, farW, ang, tilt, wRad, wWid, wH);
    const driverZ = drawKartChassis(g, kId, ang, col, tilt, boostOn, now);
    drawHelmetAndVisor(g, ang, steer, driverZ, tilt, col);
    drawWheelsLayer(g, nearW, ang, tilt, wRad, wWid, wH);

    // Braking red taillights
    if (opts.braking && !opts.inLobby) {
      [-7, 7].forEach(side => {
        const tx = -17 * ca - side * sa;
        const ty = (-17 * sa + side * ca) * tilt - 7;
        g.fillStyle = '#ef4444'; g.shadowColor = '#ef4444'; g.shadowBlur = 7;
        g.beginPath(); g.arc(tx, ty, 3, 0, Math.PI * 2); g.fill();
        g.shadowBlur = 0;
      });
    }

    // Nitro / Boost jet flame + drift sparks
    if (boostOn && !opts.inLobby) {
      const fLen = 15 + Math.sin(now * 44) * 5;
      g.fillStyle = opts.nitroActive ? '#38bdf8' : '#f97316';
      g.beginPath();
      g.ellipse(-18 * ca - ca * fLen * 0.45, -18 * sa * tilt - sa * fLen * 0.45 * tilt - 6, fLen * 0.55, 4.5, ang * 0.3, 0, Math.PI * 2);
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
