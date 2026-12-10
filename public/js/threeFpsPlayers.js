/* Low-poly player models and animation for three.js deathmatch. */
(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const views = new Map();

  function mat(color) { return new THREE.MeshLambertMaterial({ color: new THREE.Color(color) }); }

  function makeLabel() {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const tex = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    sprite.scale.set(84, 21, 1);
    sprite.position.set(0, 86, 0);
    sprite.renderOrder = 20;
    return { canvas, tex, sprite, name: '', hp: -1, color: '' };
  }

  function paintLabel(v, name, hp, color) {
    if (v.name === name && v.hp === hp && v.color === color) return;
    v.name = name; v.hp = hp; v.color = color;
    const g = v.canvas.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(255,253,244,0.90)';
    g.strokeStyle = color || '#475569'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(8, 4, 240, 52, 10); g.fill(); g.stroke();
    g.fillStyle = '#1e293b'; g.font = 'bold 19px "Comic Sans MS", sans-serif'; g.textAlign = 'center';
    g.fillText((name || 'Игрок').slice(0, 20), 128, 27);
    g.fillStyle = '#e2e8f0'; g.fillRect(22, 38, 212, 8);
    g.fillStyle = hp > 35 ? '#22c55e' : '#ef4444';
    g.fillRect(22, 38, 212 * Math.max(0, Math.min(1, hp / 100)), 8);
    v.tex.needsUpdate = true;
  }

  function create(color) {
    const root = new THREE.Group();
    const cloth = mat(color || '#2563eb');
    const dark = mat('#273449');
    const skin = mat('#fde68a');
    const gun = mat('#1e293b');
    const torso = new THREE.Mesh(new THREE.BoxGeometry(22, 30, 13), cloth);
    torso.position.y = 39;
    const hips = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 13), dark);
    hips.position.y = 25;
    const head = new THREE.Mesh(new THREE.SphereGeometry(9.5, 12, 10), skin);
    head.position.y = 62;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(10, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
    helmet.position.y = 62;
    const legL = new THREE.Group(); legL.position.set(-7, 24, 0);
    const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(8, 25, 8), dark); legLMesh.position.y = -12.5; legL.add(legLMesh);
    const legR = new THREE.Group(); legR.position.set(7, 24, 0);
    const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(8, 25, 8), dark); legRMesh.position.y = -12.5; legR.add(legRMesh);
    const armL = new THREE.Group(); armL.position.set(-15, 51, 0);
    const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(7, 24, 7), cloth); armLMesh.position.y = -11; armL.add(armLMesh);
    const armR = new THREE.Group(); armR.position.set(15, 51, 0);
    const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(7, 24, 7), cloth); armRMesh.position.y = -11; armR.add(armRMesh);
    const weapon = new THREE.Mesh(new THREE.BoxGeometry(30, 4, 4), gun);
    weapon.position.set(7, 43, -11);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), gun);
    muzzle.position.set(23, 43, -11);
    const label = makeLabel();
    root.add(torso, hips, head, helmet, legL, legR, armL, armR, weapon, muzzle, label.sprite);
    return { root, torso, head, helmet, cloth, dark, legL, legR, armL, armR, weapon, label, lastX: 0, lastY: 0, phase: 0, speed: 0 };
  }

  function update(group, p, now, cam) {
    if (!p || !p.alive) return false;
    const key = String(p.id ?? p.idx ?? 0);
    let v = views.get(key);
    if (!v) { v = create(p.color || (p.team === 'T' ? '#dc2626' : '#2563eb')); views.set(key, v); group.add(v.root); }
    const color = p.color || (p.team === 'T' ? '#dc2626' : '#2563eb');
    v.cloth.color.set(color);
    v.root.visible = true;
    v.root.position.set(p.x, p.z || 0, p.y);
    v.root.rotation.y = -p.yaw - Math.PI / 2;
    v.root.scale.y = p.crouch ? 0.82 : 1;

    const dx = p.x - v.lastX, dz = p.y - v.lastY;
    const dist = Math.hypot(dx, dz);
    if (dist > 70) { v.lastX = p.x; v.lastY = p.y; }
    v.speed = v.speed * 0.8 + Math.min(1, dist / 5) * 0.2;
    v.phase += 0.05 + v.speed * 0.38;
    v.lastX = p.x; v.lastY = p.y;
    const swing = Math.sin(v.phase) * 0.55 * v.speed;
    v.legL.rotation.x = swing;
    v.legR.rotation.x = -swing;
    v.armL.rotation.x = -swing * 0.65;
    v.armR.rotation.x = swing * 0.65 - 0.12;
    v.torso.position.y = 39 + Math.abs(Math.sin(v.phase)) * 1.4 * v.speed;
    v.head.position.y = 62 + Math.abs(Math.sin(v.phase)) * 1.2 * v.speed;
    v.helmet.position.y = v.head.position.y;
    v.weapon.rotation.x = -0.05 + (cam && cam.pitch ? cam.pitch * 0.25 : 0);
    paintLabel(v.label, p.name || 'Игрок', p.hp == null ? 100 : p.hp, color);
    return true;
  }

  function updateAll(group, remote, cam, now) {
    const seen = new Set();
    (remote || []).forEach((p, i) => {
      if (!p || !p.alive) return;
      seen.add(String(p.id ?? p.idx ?? i));
      update(group, p, now, cam);
    });
    views.forEach((v, id) => { if (!seen.has(id)) v.root.visible = false; });
  }

  App.threeFpsPlayers = { updateAll, create };
})();
