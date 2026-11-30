(() => {
  'use strict';

  const App = window.PencilApp;

  App.drawCarChassisByBody = function drawCarChassisByBody(g, body, ang, col, tilt, boostOn, now) {
    const { drawExtrudedBox: box, shadeHex, isoPoly } = App;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const p = (lx, ly, z) => [lx * ca - ly * sa, (lx * sa + ly * ca) * tilt - z];
    const part = (lx, ly, z, hw, hh, h, sc, tc, rot = 0) => {
      const [px, py] = p(lx, ly, 0);
      box(g, px, py, ang + rot, hw, hh, h, sc, tc, '#1e293b', z, tilt);
    };
    const sideC = shadeHex(col, -0.15);
    const roofC = shadeHex(col, 0.16);
    const addGlass = (lx, z, hw, hh, h, gc = '#93c5fd') => part(lx, 0, z, hw, hh, h, '#38bdf8', gc);

    if (body === 'f1') {
      part(-6, 0, 2, 10, 7.5, 7, sideC, col);
      part(8, 0, 2.2, 8, 4.5, 6.5, '#ca8a04', '#facc15');
      isoPoly(g, [p(15, -4.5, 2.2), p(25, 0, 4.5), p(15, 4.5, 2.2)], '#fde68a', '#78350f', 1.4);
      isoPoly(g, [p(20, -2, 3.5), p(26, 0, 4.5), p(20, 2, 3.5)], '#1e293b', '#0f172a', 1);
      part(16, 0, 2.5, 2.8, 12.5, 3, '#cbd5e1', '#f8fafc');
      part(-15, 0, 11.5, 3.2, 12.5, 3.2, '#334155', '#facc15');
      return { driverZ: 12.5, open: true };
    }
    if (body === 'eraser') {
      part(-7, 0, 2.5, 9, 9.5, 10, '#db2777', '#f9a8d4');
      part(7.5, 0, 2.5, 9.5, 9.5, 10.2, sideC, col);
      part(0, 0, 12.5, 1.5, 9.2, 1.2, '#e2e8f0', '#ffffff');
      part(-14, -7.5, 12.5, 3, 2, 3.5, '#be185d', '#fbcfe8');
      part(-14, 7.5, 12.5, 3, 2, 3.5, '#be185d', '#fbcfe8');
      return { driverZ: 15, open: true };
    }
    if (body === 'rocket') {
      part(-1, 0, 2.5, 14.5, 6.4, 8.5, sideC, col);
      part(-16, -4.2, 4, 3.2, 2.6, 5, '#475569', '#94a3b8');
      part(-16, 4.2, 4, 3.2, 2.6, 5, '#475569', '#94a3b8');
      isoPoly(g, [p(13, -6, 3), p(26, 0, 6.5), p(13, 6, 3)], '#cbd5e1', '#1e293b', 1.6);
      part(-1, 0, 11, 10, 1.8, 3, '#94a3b8', '#f8fafc');
      return { driverZ: 13.5, open: true };
    }
    if (body === 'magnet') {
      part(-5, 0, 2.5, 10, 9.5, 8.5, sideC, col);
      part(8.5, -6.5, 2.5, 8.5, 3, 8, '#b91c1c', '#ef4444');
      part(8.5, 6.5, 2.5, 8.5, 3, 8, '#b91c1c', '#ef4444');
      part(16.5, -6.5, 2.5, 2.6, 3.1, 8.2, '#94a3b8', '#f1f5f9');
      part(16.5, 6.5, 2.5, 2.6, 3.1, 8.2, '#94a3b8', '#f1f5f9');
      if (boostOn || Math.sin(now * 9) > 0.7) {
        const [aX, aY] = p(17, -6.5, 9), [bX, bY] = p(17, 6.5, 9);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(aX, aY); g.lineTo((aX + bX) * 0.5 + 3, (aY + bY) * 0.5 - 3); g.lineTo(bX, bY); g.stroke();
      }
      return { driverZ: 13, open: true };
    }
    if (body === 'jeep') {
      part(0, 0, 4.5, 15, 10.5, 11.5, '#475569', '#94a3b8');
      part(3.5, 0, 16, 6.2, 6, 1.8, '#cbd5e1', '#f8fafc', 0.25);
      part(15.5, 0, 4.5, 2.4, 11, 5.5, sideC, col);
      return { driverZ: 18, open: true };
    }
    if (body === 'scooter') {
      part(0, 0, 3.5, 13.5, 4.8, 7.5, sideC, col);
      part(9.5, 0, 9, 3, 7, 7.5, '#0284c7', '#bae6fd');
      part(-11.5, 0, 11, 3.4, 3.4, 11.5, '#b45309', '#f59e0b');
      const [tx, ty] = p(-11.5, 0, 23);
      g.strokeStyle = '#38bdf8'; g.lineWidth = 2.4;
      g.beginPath(); g.ellipse(tx, ty, 5.2, 3.4, 0, 0, Math.PI * 2); g.stroke();
      return { driverZ: 13.5, open: true };
    }
    if (body === 'roadster') {
      part(0, 0, 2.2, 18.5, 9.2, 6.5, sideC, col);
      addGlass(4.5, 8.7, 5, 6.5, 3.2, '#38bdf8');
      part(-16, 0, 8.5, 2.4, 9.5, 2.5, '#1e293b', '#334155');
      return { driverZ: 12.5, open: true };
    }
    if (body === 'sport_sedan') {
      part(0, 0, 2.5, 19, 9.6, 7.2, sideC, col);
      addGlass(1, 9.7, 8.2, 7.8, 4.8, '#67e8f9');
      part(-2, 0, 14.5, 4.8, 7.2, 1.5, sideC, roofC);
      part(-16.5, 0, 9.8, 2.5, 9.2, 2.6, '#0f172a', '#22d3ee');
      return { driverZ: 16, open: false };
    }
    if (body === 'liftback') {
      part(0, 0, 2.5, 19, 9.8, 7.5, sideC, col);
      addGlass(-1, 10, 9.2, 7.8, 5, '#bae6fd');
      part(-2, 0, 15, 5.5, 7.4, 1.5, sideC, roofC);
      part(-16.5, 0, 10, 2.2, 9.5, 2.4, '#166534', '#22c55e');
      return { driverZ: 16.5, open: false };
    }
    if (body === 'hatchback') {
      part(0, 0, 2.5, 13.5, 9.2, 7.5, sideC, col);
      addGlass(-1, 10, 7.5, 7.4, 5.2, '#fef08a');
      part(-2.5, 0, 15.2, 5.5, 7, 1.5, sideC, roofC);
      return { driverZ: 16.5, open: false };
    }
    if (body === 'rally') {
      part(0, 0, 3, 17, 10, 8, sideC, col);
      addGlass(-0.5, 11, 8, 7.6, 5, '#bae6fd');
      part(-1.5, 0, 16, 4.5, 7, 1.8, '#334155', '#f8fafc');
      part(-15.5, 0, 11, 3, 9.8, 4.5, '#1e293b', col);
      return { driverZ: 17.5, open: false };
    }
    if (body === 'muscle') {
      part(0, 0, 2.5, 20, 10.2, 7.4, sideC, col);
      part(9, 0, 9.9, 5, 3, 3.2, '#475569', '#e2e8f0');
      addGlass(-2, 9.9, 6.5, 7.8, 4.5, '#93c5fd');
      part(-3, 0, 14.4, 4.5, 7.2, 1.4, sideC, roofC);
      return { driverZ: 15.8, open: false };
    }
    if (body === 'coupe') {
      part(0, 0, 2.2, 18.5, 10.2, 6.8, sideC, col);
      addGlass(0, 9, 7, 7.5, 4.6, '#c4b5fd');
      part(-17, 0, 9.5, 3.4, 11.2, 5.5, '#0f172a', '#a855f7');
      return { driverZ: 14.5, open: false };
    }
    if (body === 'pickup') {
      part(0, 0, 4.5, 20, 10.8, 8, sideC, col);
      part(5, 0, 12.5, 6.5, 8.6, 5.5, sideC, roofC);
      addGlass(8, 12.5, 2.5, 8.2, 4.8, '#67e8f9');
      part(-9.5, 0, 12.5, 8.5, 9, 2.2, '#1e293b', '#334155');
      return { driverZ: 18, open: false };
    }
    if (body === 'bus') {
      part(0, 0, 3.5, 23, 11.2, 14, '#ca8a04', '#facc15');
      addGlass(1, 11, 17, 11.6, 4.8, '#bae6fd');
      part(0, 0, 17.5, 20, 10.5, 2, '#eab308', '#fef08a');
      return { driverZ: 19.5, open: false };
    }
    if (body === 'truck') {
      part(10, 0, 4.5, 10, 11.2, 16, sideC, col);
      addGlass(13, 13, 4.5, 11.5, 5.5, '#bae6fd');
      part(-9, 0, 5.5, 13, 11.6, 13.5, '#475569', '#e2e8f0');
      return { driverZ: 21, open: false };
    }
    // dumptruck
    part(0, 0, 5.5, 22, 12.5, 10, '#ca8a04', '#eab308');
    part(12, 0, 15.5, 6.5, 9.5, 7, '#a16207', '#facc15');
    addGlass(14, 15.5, 3, 9, 5, '#bae6fd');
    part(-7, 0, 15.5, 12, 11.5, 7.5, '#475569', '#64748b');
    return { driverZ: 23, open: false };
  };
})();
