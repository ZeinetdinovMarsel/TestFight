(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { MK_CONST, clamp } = Shared;
  const INK = '#261e30';

  function inkHatch(pts, col, pat, stroke = INK, lw = 2.0) {
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.stroke();
    }
  }

  function limb(x1, y1, x2, y2, w, col) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = w + 4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  function getPoseAngles(f, walkP, isMoving, nowSec, idx) {
    const k = f.atkKind;
    const p = k ? clamp(1 - (f.atkT || 0) / 0.34, 0, 1) : 0;
    const stride = isMoving ? Math.sin(walkP) * 16 : Math.sin(nowSec * 3.5 + idx) * 2;
    let tilt = isMoving ? 0.08 : 0;
    if (f.grabbed) tilt = -0.75 - Math.sin(nowSec * 14) * 0.15;
    else if (f.hitstunOn || f.knockdown) tilt = f.knockdown ? -1.25 : -0.26;
    else if (k === 'sweep') tilt = -0.35;
    else if (k === 'l_upper' || k === 'heavy') tilt = 0.18 - p * 0.28;
    else if (k === 'l3_spin' || k === 'air_kick') tilt = -0.3 + p * 0.45;
    else if (k === 'grab_throw') tilt = p < 0.45 ? 0.25 : -0.55;
    else if (k) tilt = 0.18;
    return { k, p, stride, tilt };
  }

  function drawWarrior(f, nowSec, idx, dt) {
    const walkP = App.mkFx ? App.mkFx.stepWalkPhase(f.id, f.vx || 0, dt) : nowSec * 5;
    const isMoving = Math.abs(f.vx || 0) > 25, isKo = f.hp <= 0;
    const { k, p, stride, tilt } = getPoseAngles(f, walkP, isMoving, nowSec, idx);
    const bob = isMoving ? -Math.abs(Math.cos(walkP)) * 4 : Math.sin(nowSec * 4 + idx) * 1.5;

    ctx.save();
    const hOff = Math.max(0, MK_CONST.FLOOR_Y - f.y);
    ctx.fillStyle = `rgba(38,30,48,${Math.max(0.08, 0.25 - hOff * 0.001).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(f.x, MK_CONST.FLOOR_Y + 6, isKo || f.knockdown ? 46 : 30, 9, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(f.x, f.y + (isKo ? -14 : (k === 'sweep' ? 12 : bob)));
    ctx.scale(f.dir || 1, f.crouch && !k ? 0.72 : 1);
    ctx.rotate(isKo ? -1.42 : tilt);

    const pat = 610 + idx * 3;
    const legCol = '#334155';
    const highKick = k === 'l3_spin' || k === 'air_kick' || k === 'air_atk';
    const isSweep = k === 'sweep' || k === 'slide';

    // Back Leg
    limb(-7, -36, -12 - stride, -16, 10, legCol);
    limb(-12 - stride, -16, -16 - stride * 1.1, 0, 9, '#1e293b');
    // Front Kicking / Stepping Leg
    if (highKick) {
      const ext = Math.sin(clamp(p * Math.PI, 0, Math.PI)) * 44;
      limb(6, -38, 18 + ext * 0.5, -56, 10, legCol);
      limb(18 + ext * 0.5, -56, 28 + ext, -68, 9, '#facc15');
    } else if (isSweep) {
      const ext = Math.sin(clamp(p * Math.PI, 0, Math.PI)) * 46;
      limb(8, -28, 22 + ext * 0.5, -14, 10, legCol);
      limb(22 + ext * 0.5, -14, 34 + ext, -6, 9, '#1e293b');
    } else {
      limb(8, -36, 10 + stride * 0.7, -17, 10, legCol);
      limb(10 + stride * 0.7, -17, 12 + stride * 1.1, 0, 9, '#1e293b');
    }

    // Torso & Flowing Headband
    inkHatch([[-18, -82], [18, -82], [15, -34], [-15, -34]], f.color || '#f59e0b', pat + 1, INK, 2.2);
    ctx.strokeStyle = f.color || '#ef4444'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, -98); ctx.quadraticCurveTo(-28, -94 + Math.sin(nowSec * 12) * 6, -40, -82); ctx.stroke();

    // Head + Hat / Hood
    inkHatch([[-13, -108], [13, -108], [13, -82], [-13, -82]], '#fffdf4', 625, INK, 2.2);
    if (f.hat === 'straw_hat') inkHatch([[-28, -102], [28, -102], [0, -124]], '#eab308', 626, INK, 2.2);
    else if (f.hat === 'ninja_hood' || f.hat === 'ninja_mask') {
      inkHatch([[-14, -108], [14, -108], [14, -95], [-14, -95]], f.color, 627, INK, 2);
      inkHatch([[-14, -92], [14, -92], [12, -82], [-12, -82]], f.color, 627, INK, 1.8);
    } else if (f.hat === 'crown_ink') inkHatch([[-12, -108], [-6, -122], [0, -110], [6, -122], [12, -108]], '#7c3aed', 628, INK, 2);
    else inkHatch([[-14, -106], [14, -106], [14, -99], [-14, -99]], '#ef4444', 629, INK, 1.8);

    // Face / Eyes
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    if (isKo || f.knockdown) {
      ctx.beginPath(); ctx.moveTo(4, -99); ctx.lineTo(10, -93); ctx.moveTo(10, -99); ctx.lineTo(4, -93); ctx.stroke();
    } else {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(7, -96, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, -101); ctx.lineTo(11, -98); ctx.stroke();
    }

    // Articulated Front & Back Arms (Guard, Uppercut, Jab, Cross, Collar Grab)
    const gloveCol = f.hat === 'gauntlets' ? '#ef4444' : '#facc15';
    if (f.blocking) {
      limb(10, -76, 18, -94, 8, f.color || '#f59e0b');
      limb(18, -94, 18, -60, 10, gloveCol);
      ctx.strokeStyle = f.parryOn ? '#fde047' : '#38bdf8'; ctx.lineWidth = f.parryOn ? 5 : 4;
      ctx.beginPath(); ctx.arc(16, -66, 38, -1.1, 1.1); ctx.stroke();
    } else if (k === 'grab_try' || k === 'grab_throw') {
      const reach = k === 'grab_throw' ? 32 : 28;
      limb(8, -74, reach, -82, 8, gloveCol);
      limb(-4, -70, reach - 6, -66, 8, gloveCol);
    } else if (k === 'heavy' || k === 'l_upper') {
      const up = Math.sin(clamp(p * Math.PI, 0, Math.PI)) * 56;
      limb(10, -68, 22, -74 - up * 0.45, 9, f.color || '#f59e0b');
      limb(22, -74 - up * 0.45, 32, -88 - up, 11, '#f97316');
    } else if (k === 'l1' || k === 'l2' || k === 'rush') {
      const ext = Math.sin(clamp(p * Math.PI, 0, Math.PI)) * 42;
      limb(8, -74, 18 + ext * 0.5, -72 - (k === 'l2' ? 6 : 0), 8, f.color || '#f59e0b');
      limb(18 + ext * 0.5, -72, 26 + ext, -74 - (k === 'l2' ? 8 : 0), 10, gloveCol);
    } else {
      const idleSwing = Math.cos(walkP) * (isMoving ? 9 : 3);
      limb(8, -74, 16 + idleSwing, -58, 8, f.color || '#f59e0b');
      limb(16 + idleSwing, -58, 20 + idleSwing * 1.2, -72, 9, gloveCol);
    }
    if (f.frozen) inkHatch([[-28, -116], [28, -116], [30, 4], [-30, 4]], 'rgba(125,211,252,0.52)', 631, '#0284c7', 2.4);
    ctx.restore();
  }

  App.mkDrawWarrior = { inkHatch, drawWarrior };
})();
