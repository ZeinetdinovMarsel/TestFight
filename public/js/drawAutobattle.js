(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, autoObjLine, autoObjShape, autoObjOval } = App;

  function drawAutoWeapon(kind, color, targetCtx = ctx) {
    targetCtx.save();
    const line = (p, c = '#514d56', w = 1.25) => autoObjLine(p, c, w, targetCtx);
    const shape = (p, c = color) => autoObjShape(p, c, targetCtx);
    const oval = (x, y, rx, ry, c) => autoObjOval(x, y, rx, ry, c, targetCtx);
    switch (kind) {
      case 'sword':
        shape([[-8, -7], [16, -8], [23, -2], [20, 8], [-7, 7]], '#eb9db1');
        shape([[10, -7], [16, -8], [23, -2], [20, 8], [9, 7]], '#a1b6d0');
        line([[-3, -4], [7, -4]], '#fff4ee', 1.6);
        break;
      case 'dagger':
        shape([[-12, -4], [18, -4], [18, 4], [-12, 4]], '#e7b65e');
        shape([[18, -4], [27, 0], [18, 4]], '#e9d7b6');
        break;
      case 'axe':
        shape([[0, -14], [19, -14], [19, -6], [7, -6], [7, 6], [19, 6], [19, 14], [0, 14], [-5, 7], [-5, -7]], '#db7473');
        break;
      case 'hammer':
        line([[-12, 0], [-7, -5], [-2, 5], [3, -5], [8, 5], [13, 0]], '#746c7d', 1.8);
        shape([[10, -8], [20, -8], [20, 0], [29, 2], [30, 9], [10, 9]], '#7ea9d7');
        break;
      case 'trident':
        line([[-14, 1], [-3, 9], [18, 0]], '#8d8070', 1);
        oval(18, 0, 11, 10, '#e89b61'); oval(19, 0, 6, 7, '#f5c885');
        break;
      case 'gun':
        shape([[-3, 3], [5, 3], [3, 13], [-3, 12]], '#ac8f6d');
        shape([[-8, -6], [20, -6], [23, -2], [20, 5], [-8, 5]], '#92b47d');
        break;
      case 'bow':
        oval(6, -1, 13, 12, '#e4bc66');
        line([[-4, -8], [16, -8]], '#a17a42'); line([[-7, -2], [18, -2]], '#a17a42');
        break;
      case 'bomb':
        shape([[-6, -6], [17, -6], [14, 13], [-2, 13]], '#faf0d7');
        shape([[-3, -5], [1, -5], [3, 12], [-1, 12]], '#d87970');
        break;
      case 'dynamite':
        oval(5, 0, 15, 10, '#ac8dc9'); oval(5, 0, 9, 6, '#685275');
        break;
      case 'boomerang':
        shape([[-8, -13], [21, 0], [-8, 13], [-4, 0]], '#f3cd76');
        break;
      case 'magic':
        line([[-10, 12], [1, 1]], '#8cb0a9', 3); oval(9, 0, 12, 12, '#b5e1dc');
        break;
      case 'shield':
        shape([[-11, 0], [-6, -11], [4, -16], [14, -9], [20, 0], [10, -3], [5, 0], [-3, -3]], '#85b99e');
        break;
      case 'fist':
        line([[-15, 0], [-10, -4], [-5, 4], [0, -4], [5, 4], [10, 0]], '#8b7988', 1.6);
        shape([[10, -7], [17, -11], [24, -8], [27, 0], [23, 8], [12, 8], [8, 3]], '#df827d');
        break;
      case 'saw':
        shape([[0, 13], [-1, -11], [5, -16], [10, -11], [10, 2], [16, 2], [16, -7], [21, -7], [22, 7], [10, 9], [10, 14]], '#92b47a');
        break;
      case 'lightning':
        shape([[-10, -2], [-13, -9], [-9, -15], [-2, -15], [3, -20], [10, -17], [13, -11], [20, -10], [22, -3], [18, 1], [-9, 1]], '#c1cfe4');
        shape([[4, 2], [0, 10], [6, 9], [2, 18], [14, 6], [8, 7], [10, 2]], '#efce68');
        break;
    }
    targetCtx.restore();
  }

  function drawAutoHat(f, targetCtx = ctx) {
    targetCtx.save();
    const line = (p, c = '#514d56', w = 1.25) => autoObjLine(p, c, w, targetCtx);
    const shape = (p, c = f.color) => autoObjShape(p, c, targetCtx);
    const oval = (x, y, rx, ry, c) => autoObjOval(x, y, rx, ry, c, targetCtx);
    switch (f.weaponKind) {
      case 'sword': shape([[-18, -13], [-16, -23], [-8, -28], [9, -26], [17, -18], [17, -12]], '#b8b9cf'); break;
      case 'axe': line([[-12, -18], [-15, -29]], '#67616b', 2); line([[12, -18], [16, -29]], '#67616b', 2); oval(-15, -29, 4, 3, '#d88b8b'); oval(16, -29, 4, 3, '#829fd2'); break;
      case 'gun': shape([[-17, -13], [-12, -23], [6, -26], [17, -17], [23, -13]], '#a3bb85'); break;
      case 'bomb': shape([[-14, -16], [-17, -29], [15, -29], [13, -16]], '#f5dfab'); break;
      case 'bow': targetCtx.globalAlpha = 0.65; oval(-23, 0, 6, 12, '#d5e7e7'); oval(23, 0, 6, 12, '#d5e7e7'); break;
      case 'hammer': shape([[-10, 30], [10, 30], [12, 34], [-10, 35]], '#91b3d9'); break;
      case 'dagger': shape([[-20, -13], [17, -15], [18, -9], [-20, -7]], '#77709e'); break;
      case 'trident': shape([[-17, -16], [-13, -25], [8, -27], [17, -17], [22, -15]], '#e0a16f'); break;
      case 'boomerang': shape([[-16, -17], [-12, -31], [0, -23], [10, -33], [17, -17]], '#eac66f'); break;
      case 'magic': oval(-10, -22, 5, 5, '#d9edeb'); oval(0, -29, 6, 6, '#d2e9e6'); oval(11, -21, 4, 4, '#c5e4e1'); break;
      case 'shield': line([[-12, -16], [-16, -25]], '#658c77'); line([[12, -16], [16, -25]], '#658c77'); break;
      case 'fist': shape([[-19, -14], [18, -15], [18, -9], [-19, -8]], '#e8d4b6'); break;
      case 'saw': for (let i = 0; i < 9; i++) { const a = (i * Math.PI * 2) / 9; line([[Math.cos(a) * 21, Math.sin(a) * 19], [Math.cos(a) * 27, Math.sin(a) * 25]], '#68894f'); } break;
      case 'dynamite': shape([[-18, -17], [-3, -34], [5, -29], [12, -34], [16, -17]], '#ad90c5'); break;
      case 'lightning': shape([[-19, -16], [-21, -23], [-14, -28], [-7, -26], [-1, -33], [8, -31], [11, -25], [18, -24], [22, -18]], '#c6d2e5'); break;
    }
    targetCtx.restore();
  }

  function drawAutoRolePreview(cnv, r, color) {
    if (!cnv) return;
    const c = cnv.getContext('2d');
    c.clearRect(0, 0, cnv.width, cnv.height);
    c.save();
    c.translate(cnv.width / 2, cnv.height / 2 + 2);
    c.scale(0.82, 0.82);
    autoObjOval(0, 0, 17, 15, color || r.color, c);
    drawAutoHat({ weaponKind: r.kind, color: color || r.color }, c);
    c.save(); c.translate(16, 4); drawAutoWeapon(r.kind, color || r.color, c); c.restore();
    c.restore();
  }

  function drawAutoFighter(f, now) {
    const jump = f.leap ? Math.sin(Math.PI * (1 - f.leap.t / f.leap.max)) * 28 : 0;
    const scale = f.scale || 1.0;
    const hitInt = Math.min(1, Math.max(0, (f.flash || 0) / 0.14));
    const isMe = f.socketId === state.myId;

    ctx.save();
    const rx = hitInt > 0 ? Math.sin(now * 55 + f.id) * 3.5 * hitInt : 0;
    const ry = hitInt > 0 ? Math.cos(now * 50 + f.id) * 2.5 * hitInt : 0;
    ctx.translate(f.x + rx, f.y - jump + ry);

    if (isMe) {
      ctx.save();
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 4]); ctx.lineDashOffset = -now * 24;
      ctx.beginPath(); ctx.ellipse(0, 4, 28 * scale, 22 * scale, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(Math.sin((state.sketchFrame + f.id) * 0.45) * 0.06);
    if (hitInt > 0) ctx.scale(scale * (1 + hitInt * 0.18), scale * (1 - hitInt * 0.14));
    else ctx.scale(scale, scale);

    if ((f.ultCharge || 0) >= 100) {
      for (let fl = 0; fl < 8; fl++) {
        const fa = (fl * Math.PI * 2) / 8 + now * 1.5, fr = 26 + Math.sin(now * 10 + fl) * 6;
        autoObjLine([[Math.cos(fa) * 19, Math.sin(fa) * 16], [Math.cos(fa) * (fr + 6), Math.sin(fa) * (fr + 6)]], fl % 2 ? '#f59e0b' : '#fbbf24', 2.2);
      }
    }
    if ((f.guard || 0) > 0) {
      ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.ellipse(0, 0, 32, 28, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }

    const outline = [];
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      const r = 21 + Math.sin(a * 3 + f.roleId * 1.7) * 2.8 + Math.cos(a * 5 - f.roleId) * 1.6;
      outline.push([Math.cos(a) * r, Math.sin(a) * r * 0.88]);
    }
    const drawings = [0, 1, 2];
    const sp = App.looseInk(outline, hitInt > 0.25 ? '#ffffff' : f.color, f.id, drawings[(state.sketchFrame + f.id) % 3]);
    ctx.drawImage(sp.image, sp.x, sp.y, sp.width, sp.height);
    drawAutoHat(f);

    const ex = Math.cos(f.angle) * 3, ey = Math.sin(f.angle) * 2;
    if (hitInt > 0.15) {
      autoObjLine([[-11 + ex, -8 + ey], [-5 + ex, -2 + ey]], '#2b2133', 2.3);
      autoObjLine([[-11 + ex, -2 + ey], [-5 + ex, -8 + ey]], '#2b2133', 2.3);
      autoObjLine([[5 + ex, -8 + ey], [11 + ex, -2 + ey]], '#2b2133', 2.3);
      autoObjLine([[5 + ex, -2 + ey], [11 + ex, -8 + ey]], '#2b2133', 2.3);
    } else {
      autoObjLine([[-8 + ex, -5 + ey], [-7 + ex, -1 + ey]], '#392f42', 1.6);
      autoObjLine([[6 + ex, -6 + ey], [7 + ex, -1 + ey]], '#392f42', 1.6);
      autoObjLine([[-3 + ex, 5 + ey], [1 + ex, 8 + ey], [6 + ex, 4 + ey]], '#392f42', 1.5);
    }

    ctx.save(); ctx.rotate(f.angle); ctx.translate(28, 5); drawAutoWeapon(f.weaponKind, f.color); ctx.restore();
    ctx.restore();

    const tagY = f.y - 45 * scale;
    const label = `${isMe ? ' зв. ' : ''}${f.name} ${f.raceIcon || ''}`;
    ctx.save();
    ctx.textAlign = 'center'; ctx.font = 'bold 12px "Comic Sans MS", cursive';
    ctx.lineWidth = 3; ctx.strokeStyle = '#fffef8'; ctx.strokeText(label, f.x, tagY);
    ctx.fillStyle = isMe ? '#1d4ed8' : '#3f3449'; ctx.fillText(label, f.x, tagY);

    ctx.translate(f.x - 22, tagY + 6);
    ctx.fillStyle = '#fffef8'; ctx.fillRect(-1, -1, 46, 8);
    ctx.fillStyle = '#d6d6cc'; ctx.fillRect(0, 0, 44, 5);
    const hpR = Math.max(0, Math.min(1, f.hp / (f.maxHp || 130)));
    ctx.fillStyle = hpR > 0.35 ? '#398456' : '#c84750'; ctx.fillRect(0, 0, 44 * hpR, 5);
    ctx.fillStyle = '#e6b943'; ctx.fillRect(0, 6, 44 * ((f.ultCharge || 0) / 100), 2);
    ctx.restore();
  }

  function drawAutobattleScene(dt, now) {
    const snap = state.latestSnap;
    const { w: mapW } = App.getMapDims();
    if (!snap || snap.mode !== 'autobattle') return;
    App.drawAutoZones(snap.zones, now);
    App.drawAutoAmmo(snap.shots, drawAutoWeapon);
    (snap.fighters || []).forEach(f => { if (f.alive) drawAutoFighter(f, now); });
    App.drawAutoEffects(snap.effects, dt, mapW, now);
  }

  Object.assign(App, { drawAutoRolePreview, drawAutobattleScene });
})();
