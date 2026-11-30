(() => {
  'use strict';

  const App = window.PencilApp;

  function drawWeaponSprite(targetCtx, weaponId, color, recoil = 0) {
    targetCtx.save();
    targetCtx.translate(-recoil * 5, 0);
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    targetCtx.strokeStyle = '#3f3848';
    targetCtx.lineWidth = 1.6;

    if (weaponId === 'rifle') {
      targetCtx.fillStyle = '#f4cf6e'; targetCtx.fillRect(8, -4, 24, 8); targetCtx.strokeRect(8, -4, 24, 8);
      targetCtx.fillStyle = '#f3a6b8'; targetCtx.fillRect(3, -4, 6, 8); targetCtx.strokeRect(3, -4, 6, 8);
      targetCtx.fillStyle = '#475569';
      targetCtx.beginPath(); targetCtx.moveTo(32, -4); targetCtx.lineTo(39, 0); targetCtx.lineTo(32, 4); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'shotgun') {
      targetCtx.fillStyle = '#e07a5f';
      targetCtx.beginPath(); targetCtx.moveTo(6, -5); targetCtx.lineTo(32, -8); targetCtx.lineTo(32, 8); targetCtx.lineTo(6, 5); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#facc15'; targetCtx.fillRect(28, -8, 4, 16); targetCtx.strokeRect(28, -8, 4, 16);
    } else if (weaponId === 'sniper') {
      targetCtx.fillStyle = '#94a3b8'; targetCtx.fillRect(6, -3, 36, 6); targetCtx.strokeRect(6, -3, 36, 6);
      targetCtx.fillStyle = '#38bdf8'; targetCtx.fillRect(14, -5, 10, 3); targetCtx.strokeRect(14, -5, 10, 3);
    } else if (weaponId === 'boomerang') {
      targetCtx.fillStyle = '#fcd34d';
      targetCtx.beginPath(); targetCtx.moveTo(10, -8); targetCtx.lineTo(32, 0); targetCtx.lineTo(10, 8); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#ef4444';
      targetCtx.beginPath(); targetCtx.arc(17, -1, 2.5, 0, Math.PI * 2); targetCtx.arc(23, 2, 2.2, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'bomber') {
      targetCtx.fillStyle = '#fef3c7';
      targetCtx.beginPath(); targetCtx.roundRect(6, -7, 25, 14, 4); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#ef4444'; targetCtx.fillRect(14, -7, 5, 14);
    } else if (weaponId === 'tesla') {
      targetCtx.fillStyle = '#bae6fd'; targetCtx.fillRect(8, -3, 18, 6); targetCtx.strokeRect(8, -3, 18, 6);
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 7, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'vampire') {
      targetCtx.fillStyle = '#be123c';
      targetCtx.beginPath();
      targetCtx.arc(20, 0, 12, -1.2, 1.2);
      targetCtx.arc(15, 0, 9, 1.2, -1.2, true);
      targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'freezer') {
      targetCtx.fillStyle = '#e0f2fe'; targetCtx.fillRect(7, -3, 20, 6); targetCtx.strokeRect(7, -3, 20, 6);
      targetCtx.fillStyle = '#7dd3fc';
      targetCtx.beginPath();
      targetCtx.moveTo(27, -8); targetCtx.lineTo(35, 0); targetCtx.lineTo(27, 8); targetCtx.lineTo(22, 0); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'builder') {
      targetCtx.fillStyle = '#9ca3af'; targetCtx.fillRect(7, -3.5, 22, 7); targetCtx.strokeRect(7, -3.5, 22, 7);
      targetCtx.beginPath(); targetCtx.arc(31, 0, 7, 0.7, Math.PI * 2 - 0.7); targetCtx.stroke();
    } else if (weaponId === 'cactus') {
      targetCtx.fillStyle = '#4ade80';
      targetCtx.beginPath(); targetCtx.roundRect(10, -5, 22, 10, 5); targetCtx.fill(); targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(28, -5); targetCtx.lineTo(33, -10);
      targetCtx.moveTo(31, 0); targetCtx.lineTo(37, 0);
      targetCtx.moveTo(28, 5); targetCtx.lineTo(33, 10);
      targetCtx.stroke();
    } else if (weaponId === 'log') {
      targetCtx.fillStyle = '#92400e';
      targetCtx.beginPath(); targetCtx.roundRect(7, -6, 26, 12, 3); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#64748b'; targetCtx.fillRect(14, -6, 4, 12); targetCtx.strokeRect(14, -6, 4, 12);
      targetCtx.fillStyle = '#475569';
      targetCtx.beginPath(); targetCtx.moveTo(25, -6); targetCtx.lineTo(29, -10); targetCtx.lineTo(31, -6); targetCtx.fill();
    } else if (weaponId === 'gravity') {
      targetCtx.fillStyle = '#4c1d95'; targetCtx.fillRect(7, -2.5, 19, 5); targetCtx.strokeRect(7, -2.5, 19, 5);
      targetCtx.fillStyle = '#a855f7';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 7, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#0f172a';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 3.3, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'orb') {
      targetCtx.fillStyle = '#0f766e'; targetCtx.fillRect(7, -2.5, 19, 5); targetCtx.strokeRect(7, -2.5, 19, 5);
      targetCtx.fillStyle = '#2dd4bf';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 6.5, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#f472b6';
      targetCtx.beginPath(); targetCtx.arc(29, 0, 2.8, 0, Math.PI * 2); targetCtx.fill();
    } else if (weaponId === 'hive') {
      targetCtx.fillStyle = '#f59e0b';
      targetCtx.beginPath(); targetCtx.roundRect(8, -6.5, 22, 13, 4); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#78350f';
      targetCtx.fillRect(14, -6.5, 3, 13); targetCtx.fillRect(21, -6.5, 3, 13);
    } else if (weaponId === 'flame') {
      targetCtx.fillStyle = '#dc2626'; targetCtx.fillRect(7, -4.5, 22, 9); targetCtx.strokeRect(7, -4.5, 22, 9);
      targetCtx.fillStyle = '#fb923c';
      targetCtx.beginPath(); targetCtx.moveTo(29, -4); targetCtx.lineTo(38, 0); targetCtx.lineTo(29, 4); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'mirror') {
      targetCtx.fillStyle = '#cbd5e1'; targetCtx.fillRect(7, -3, 18, 6); targetCtx.strokeRect(7, -3, 18, 6);
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath(); targetCtx.moveTo(24, -7); targetCtx.lineTo(35, -3); targetCtx.lineTo(25, -1); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
      targetCtx.beginPath(); targetCtx.moveTo(24, 7); targetCtx.lineTo(35, 3); targetCtx.lineTo(25, 1); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'boulder') {
      targetCtx.fillStyle = '#334155'; targetCtx.fillRect(6, -3.5, 18, 7); targetCtx.strokeRect(6, -3.5, 18, 7);
      targetCtx.fillStyle = '#64748b';
      targetCtx.beginPath(); targetCtx.arc(28, 0, 8, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'wind') {
      targetCtx.strokeStyle = '#15803d'; targetCtx.lineWidth = 3;
      targetCtx.beginPath(); targetCtx.arc(17, 0, 14, -1.15, 1.15); targetCtx.stroke();
      targetCtx.strokeStyle = '#94a3b8'; targetCtx.lineWidth = 1.2;
      targetCtx.beginPath(); targetCtx.moveTo(22, -13); targetCtx.lineTo(14, 0); targetCtx.lineTo(22, 13); targetCtx.stroke();
      targetCtx.strokeStyle = '#06b6d4'; targetCtx.lineWidth = 2;
      targetCtx.beginPath(); targetCtx.moveTo(14, 0); targetCtx.lineTo(36, 0); targetCtx.stroke();
    } else if (weaponId === 'magnet') {
      targetCtx.strokeStyle = '#dc2626'; targetCtx.lineWidth = 5;
      targetCtx.beginPath(); targetCtx.arc(20, 0, 9, Math.PI * 0.5, Math.PI * 1.5, true); targetCtx.stroke();
      targetCtx.strokeStyle = '#cbd5e1'; targetCtx.lineWidth = 5;
      targetCtx.beginPath(); targetCtx.moveTo(20, -9); targetCtx.lineTo(28, -9); targetCtx.moveTo(20, 9); targetCtx.lineTo(28, 9); targetCtx.stroke();
    } else if (weaponId === 'ink') {
      targetCtx.fillStyle = '#4f46e5'; targetCtx.fillRect(7, -3, 18, 6); targetCtx.strokeRect(7, -3, 18, 6);
      targetCtx.fillStyle = '#1e1b4b';
      targetCtx.beginPath(); targetCtx.moveTo(25, -5); targetCtx.lineTo(37, 0); targetCtx.lineTo(25, 5); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'blades') {
      targetCtx.fillStyle = '#64748b'; targetCtx.fillRect(6, -3, 19, 6); targetCtx.strokeRect(6, -3, 19, 6);
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath(); targetCtx.moveTo(28, -8); targetCtx.lineTo(36, 0); targetCtx.lineTo(28, 8); targetCtx.lineTo(20, 0); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'chrono') {
      targetCtx.fillStyle = '#eab308';
      targetCtx.beginPath(); targetCtx.moveTo(14, -7); targetCtx.lineTo(26, -7); targetCtx.lineTo(20, 0); targetCtx.lineTo(26, 7); targetCtx.lineTo(14, 7); targetCtx.lineTo(20, 0); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#22d3ee'; targetCtx.beginPath(); targetCtx.arc(31, 0, 4.5, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
    } else if (weaponId === 'brawler') {
      targetCtx.fillStyle = '#dc2626';
      targetCtx.beginPath(); targetCtx.roundRect(14, -9, 20, 18, 7); targetCtx.fill(); targetCtx.stroke();
      targetCtx.fillStyle = '#fef08a'; targetCtx.fillRect(9, -6, 6, 12); targetCtx.strokeRect(9, -6, 6, 12);
    } else if (weaponId === 'bard') {
      targetCtx.fillStyle = '#f59e0b';
      targetCtx.beginPath(); targetCtx.moveTo(8, -3); targetCtx.lineTo(28, -3); targetCtx.lineTo(36, -9); targetCtx.lineTo(36, 9); targetCtx.lineTo(28, 3); targetCtx.lineTo(8, 3); targetCtx.closePath();
      targetCtx.fill(); targetCtx.stroke();
    }
    targetCtx.restore();
  }

  function drawWeaponPreview(previewCanvas, weaponId, color) {
    const pctx = previewCanvas.getContext('2d');
    pctx.clearRect(0, 0, 60, 60);
    pctx.fillStyle = '#fffdf6';
    pctx.fillRect(0, 0, 60, 60);

    pctx.strokeStyle = 'rgba(130,165,195,0.22)';
    pctx.beginPath(); pctx.moveTo(0, 20); pctx.lineTo(60, 20); pctx.moveTo(0, 40); pctx.lineTo(60, 40); pctx.stroke();

    pctx.save();
    pctx.translate(22, 33);

    const outline = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const r = 13 + Math.sin(a * 3) * 1.4;
      outline.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const sprite = App.looseInk(outline, color, 1, 0);
    pctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);

    pctx.fillStyle = '#2d2638';
    pctx.beginPath(); pctx.arc(4, -3, 2, 0, Math.PI * 2); pctx.arc(4, 3, 2, 0, Math.PI * 2); pctx.fill();

    pctx.scale(0.8, 0.8);
    drawWeaponSprite(pctx, weaponId, color, 0);
    pctx.restore();
  }

  App.drawWeaponSprite = drawWeaponSprite;
  App.drawWeaponPreview = drawWeaponPreview;
})();
