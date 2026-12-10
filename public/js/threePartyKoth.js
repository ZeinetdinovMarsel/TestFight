(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared, state } = App;
  const { KOTH_CONST, KOTH_ORBS } = Shared;

  let root = null;
  let outerRing = null;
  let centerCrown = null;
  const fighters = new Map();
  const orbPool = [];
  const wavePool = [];
  const tmpCamPos = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  function buildArena(scene) {
    if (root || typeof THREE === 'undefined') return;
    const sk = App.threeSketch;
    root = new THREE.Group();
    scene.add(root);
    scene.fog = new THREE.FogExp2('#f6f1e6', 0.00048);
    root.add(sk.buildSkyDome({ skyTop: '#dcebf7', skyBot: '#fdf8ee' }));

    const flrTex = sk.makePaperFloorTexture({ id: 'koth_paper', palette: { flrTop: '#eae2ce', flrBot: '#f7f2e4' } });
    outerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(KOTH_CONST.OUTER_R, KOTH_CONST.OUTER_R - 8, 22, 32),
      sk.toonMat(0xfffdf5, { map: flrTex })
    );
    outerRing.position.y = -11;
    sk.addInkEdges(outerRing, 24);
    root.add(outerRing);

    const midTier = new THREE.Mesh(
      new THREE.CylinderGeometry(KOTH_CONST.MID_R, KOTH_CONST.MID_R - 6, 20, 28),
      sk.toonMat(0xdbeafe)
    );
    midTier.position.y = KOTH_CONST.MID_Z - 10;
    sk.addInkEdges(midTier, 24);
    root.add(midTier);

    const crownTier = new THREE.Mesh(
      new THREE.CylinderGeometry(KOTH_CONST.CROWN_R, KOTH_CONST.CROWN_R - 4, 22, 24),
      sk.toonMat(0xfef08a)
    );
    crownTier.position.y = KOTH_CONST.CROWN_Z - 11;
    sk.addInkEdges(crownTier, 24);
    root.add(crownTier);

    centerCrown = makeCrownMesh();
    centerCrown.position.set(0, KOTH_CONST.CROWN_Z + 18, 0);
    centerCrown.scale.setScalar(1.3);
    root.add(centerCrown);
  }

  function makeCrownMesh() {
    const sk = App.threeSketch;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 8, 6), sk.toonMat(0xfacc15));
    sk.addInkEdges(base, 20);
    g.add(base);
    return g;
  }

  function makeFighterMesh(p) {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 28, 12), sk.toonMat(p.color || '#ef4444'));
    body.position.y = 14;
    sk.addInkOutline(body, 1.09, 0x0f172a);
    const head = new THREE.Mesh(new THREE.SphereGeometry(12, 12, 10), sk.toonMat(p.color || '#ef4444'));
    head.position.y = 28;
    sk.addInkOutline(head, 1.09, 0x0f172a);
    for (const ex of [-4.2, 4.2]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(2.5, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      ew.position.set(ex, 30, -10.5);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(1.3, 6, 6), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      ep.position.set(ex, 30, -12.3);
      grp.add(ew, ep);
    }
    const visorCrown = makeCrownMesh();
    visorCrown.position.y = 46;
    visorCrown.visible = false;

    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(24, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true, transparent: true, opacity: 0.45 })
    );
    shield.position.y = 20; shield.visible = false;

    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(24, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
      sk.toonMat(0x38bdf8, { side: THREE.DoubleSide })
    );
    chute.position.y = 54; sk.addInkEdges(chute, 30); chute.visible = false;

    const label = sk.makeLabelSprite(p.name || 'P', 'rgba(255,253,245,0.9)', '#1e293b');
    label.position.y = 54; label.scale.set(42, 10, 1);

    grp.add(body, head, visorCrown, shield, chute, label);
    root.add(grp);
    return { grp, visorCrown, shield, chute, dashRing: null };
  }

  function renderFrame(renderer, scene, camera, _modeState, nowPerf, dt) {
    buildArena(scene);
    const snap = state.latestSnap;
    const nowSec = nowPerf * 0.001;
    if (centerCrown) centerCrown.rotation.y = nowSec * 1.4;

    if (!snap || snap.mode !== 'koth') {
      renderer.clear();
      renderer.render(scene, camera);
      return;
    }

    if (outerRing) {
      if (snap.outerGone) {
        outerRing.position.y = Math.max(-180, outerRing.position.y - dt * 110);
      } else {
        outerRing.position.y = -11;
        const warn = snap.timeLeft <= KOTH_CONST.COLLAPSE_AT_SEC + 8 && Math.sin(nowSec * 10) > 0;
        outerRing.material.color.setHex(warn ? 0xfecaca : 0xfffdf5);
      }
    }

    const activeIds = new Set();
    let me = null;
    for (const p of (snap.players || [])) {
      if (p.id === state.myId) me = p;
      activeIds.add(p.id);
      let rec = fighters.get(p.id);
      if (!rec) { rec = makeFighterMesh(p); fighters.set(p.id, rec); }
      rec.grp.visible = p.alive;
      if (!p.alive) continue;
      rec.grp.position.set(p.x, Math.max(-90, p.z || 0), p.y);
      rec.grp.rotation.y = -(p.yaw || 0) - Math.PI * 0.5;
      rec.visorCrown.visible = p.id === snap.leaderId;
      rec.visorCrown.rotation.y = nowSec * 2.5;
      rec.shield.visible = Boolean(p.shield);
      rec.chute.visible = Boolean(p.chute);
    }
    fighters.forEach((rec, id) => { if (!activeIds.has(id)) rec.grp.visible = false; });

    const orbs = snap.orbs || [];
    while (orbPool.length < orbs.length) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(11, 0), App.threeSketch.toonMat(0x38bdf8));
      App.threeSketch.addInkEdges(m, 20);
      root.add(m);
      orbPool.push(m);
    }
    for (let i = 0; i < orbPool.length; i++) {
      const m = orbPool[i];
      if (i >= orbs.length) { m.visible = false; continue; }
      const o = orbs[i];
      m.visible = true;
      m.position.set(o.x, o.z + Math.sin(nowSec * 4 + i) * 4, o.y);
      m.rotation.y = nowSec * 2 + i;
      m.material.color.set((KOTH_ORBS[o.kind] && KOTH_ORBS[o.kind].color) || '#38bdf8');
    }

    const waves = snap.waves || [];
    while (wavePool.length < waves.length) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1.0, 24),
        new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      w.rotation.x = -Math.PI / 2;
      root.add(w);
      wavePool.push(w);
    }
    for (let i = 0; i < wavePool.length; i++) {
      const m = wavePool[i];
      if (i >= waves.length) { m.visible = false; continue; }
      const wv = waves[i];
      const pr = 1 - Math.max(0, wv.ttl / 0.4);
      m.visible = true;
      m.position.set(wv.x, wv.z + 2, wv.y);
      m.scale.setScalar(20 + pr * wv.r);
      m.material.color.set(wv.color || '#f97316');
      m.material.opacity = Math.max(0, 0.85 * (1 - pr));
    }

    const camYaw = state.modeState.kothYaw ?? (me ? me.yaw : 0);
    const tx = me && me.alive ? me.x : 0;
    const ty = me && me.alive ? Math.max(0, me.z || 0) : KOTH_CONST.CROWN_Z;
    const tz = me && me.alive ? me.y : 0;
    const camDist = 235, camH = 160;
    const cx = tx - Math.cos(camYaw) * camDist;
    const cz = tz - Math.sin(camYaw) * camDist;
    camera.position.lerp(tmpCamPos.set(cx, ty + camH, cz), Math.min(1, dt * 10));
    camera.lookAt(tx, ty + 24, tz);

    renderer.clear();
    renderer.render(scene, camera);
  }

  function clear(scene) {
    fighters.clear();
    orbPool.length = 0;
    wavePool.length = 0;
    outerRing = null; centerCrown = null;
    if (root && scene) { scene.remove(root); App.threeSketch.disposeTree(root); root = null; }
  }

  App.threeKoth = { renderFrame, clear };
})();
