(() => {
  'use strict';

  const App = window.PencilApp;
  const cache = {};

  function buildTex(type) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (!g) return null;

    if (type === '#') {
      g.fillStyle = '#f8f5ee';
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = 'rgba(59,130,246,0.16)';
      g.lineWidth = 1;
      for (let y = 8; y < 64; y += 8) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke();
      }
      g.strokeStyle = 'rgba(30,41,59,0.22)';
      for (let i = -32; i < 96; i += 9) {
        g.beginPath(); g.moveTo(i, 6); g.lineTo(i + 26, 62); g.stroke();
      }
      g.strokeStyle = '#1e293b';
      g.lineWidth = 2;
      g.strokeRect(1, 1, 62, 62);
    } else if (type === 'C') {
      g.fillStyle = '#334155';
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = 'rgba(248,250,252,0.22)';
      g.lineWidth = 1.4;
      for (let i = -32; i < 96; i += 7) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 64); g.stroke();
        g.beginPath(); g.moveTo(i + 32, 0); g.lineTo(i, 64); g.stroke();
      }
      g.strokeStyle = '#0f172a';
      g.lineWidth = 3;
      g.strokeRect(1, 1, 62, 62);
    } else if (type === 'X') {
      g.fillStyle = '#e7cfa6';
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = '#78350f';
      g.lineWidth = 2.5;
      g.strokeRect(2, 2, 60, 60);
      g.beginPath();
      g.moveTo(4, 4); g.lineTo(60, 60);
      g.moveTo(60, 4); g.lineTo(4, 60);
      g.stroke();
      g.strokeStyle = 'rgba(120,53,15,0.28)';
      g.lineWidth = 1;
      for (let y = 10; y < 60; y += 7) {
        g.beginPath(); g.moveTo(4, y); g.lineTo(60, y); g.stroke();
      }
    }
    return c;
  }

  function getFpsTexture(type) {
    if (!cache[type]) cache[type] = buildTex(type);
    return cache[type];
  }

  App.getFpsTexture = getFpsTexture;
})();
