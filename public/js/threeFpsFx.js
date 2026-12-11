(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_GRENADES } = Shared;

  let fxGroup = null;
  const tracerPool = [];
  const nadePool = [];
  const smokePool = [];
  const blastPool = [];
  const dmgPool = [];
  const impactPool = [];
  let burstInst = null;
  const MAX_BURSTS = 128;

  const vA = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const vB = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const vDir = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const vUp = typeof THREE !== 'undefined' ? new THREE.Vector3(0, 1, 0) : null;
  const dummyObj = typeof THREE !== 'undefined' ? new THREE.Object3D() : null;
  const tmpCol = typeof THREE !== 'undefined' ? new THREE.Color() : null;

  function ensureGroup(scene) {
    if (fxGroup || typeof THREE === 'undefined') return;
    fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const bGeo = new THREE.BoxGeometry(2.6, 2.6, 2.6);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    burstInst = new THREE.InstancedMesh(bGeo, bMat, MAX_BURSTS);
    burstInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    burstInst.count = 0;
    fxGroup.add(burstInst);
  }

  function makeTracerMesh() {
    const g = new THREE.CylinderGeometry(0.55, 0.55, 1, 5);
    const core = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 }));
    const ink = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.45 }));
    ink.scale.set(1.85, 1, 1.85);
    core.add(ink);
    core.visible = false;
    fxGroup.add(core);
    return core;
  }

  function makeNadeMesh() {
    const sk = App.threeSketch;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 7.5, 8), sk.toonMat(0xef4444));
    sk.addInkOutline(m, 1.16, 0x0f172a);
    m.visible = false;
    fxGroup.add(m);
    return m;
  }

  function makeSmokeMesh() {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const offs = [[0, 32, 0, 1], [-44, 24, 18, 0.78], [46, 28, -16, 0.8], [14, 62, 22, 0.72], [-22, 54, -30, 0.72]];
    const mat = sk.toonMat(0xe2e8f0, { transparent: true, opacity: 0.88 });
    for (const [x, y, z, s] of offs) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(68 * s, 1), mat);
      p.position.set(x, y, z);
      sk.addInkOutline(p, 1.04, 0x334155);
      grp.add(p);
    }
    grp.visible = false;
    fxGroup.add(grp);
    return { grp, mat };
  }

  function makeBlastMesh() {
    const sk = App.threeSketch;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.8 }));
    sk.addInkOutline(m, 1.08, 0x0f172a);
    m.visible = false;
    fxGroup.add(m);
    return m;
  }

  function syncTracers(net, camPose) {
    const trs = (net && net.tracers) || [];
    while (tracerPool.length < trs.length) tracerPool.push(makeTracerMesh());
    for (let i = 0; i < tracerPool.length; i++) {
      const m = tracerPool[i];
      if (i >= trs.length) { m.visible = false; continue; }
      const tr = trs[i];
      if (tr.sIdx === net.myIdx && camPose && !camPose.isSpec && App._vmMuzzleWorld) {
        vA.copy(App._vmMuzzleWorld);
      } else if (App.threeFpsPlayers && App.threeFpsPlayers.getPlayerMuzzleWorld(tr.sIdx, vA)) {
        // vA set to 3D player muzzle
      } else {
        vA.set(tr.sx, tr.sz || 34, tr.sy);
      }
      vB.set(tr.ex, tr.ez, tr.ey);
      vDir.subVectors(vB, vA);
      const len = vDir.length();
      if (len < 1) { m.visible = false; continue; }
      m.visible = true;
      m.position.copy(vA).addScaledVector(vDir, 0.5);
      m.quaternion.setFromUnitVectors(vUp, vDir.normalize());
      const isAwp = tr.maxLife > 0.22;
      const alpha = Math.max(0, Math.min(1, tr.life / Math.max(0.01, tr.maxLife)));
      const rad = isAwp ? 2.1 : 0.95;
      m.scale.set(rad, len, rad);
      m.material.color.setHex(tr.code === 3 ? 0xfacc15 : (tr.code === 2 ? 0xfb7185 : 0xfef9c3));
      m.material.opacity = alpha * 0.92;
      if (m.children[0]) m.children[0].material.opacity = alpha * 0.45;
    }
  }

  function syncGrenadesAndSmokes(net, camPose, nowSec) {
    const nades = (net && net.grenades) || [];
    while (nadePool.length < nades.length) nadePool.push(makeNadeMesh());
    for (let i = 0; i < nadePool.length; i++) {
      const m = nadePool[i];
      if (i >= nades.length) { m.visible = false; continue; }
      const n = nades[i];
      m.visible = true;
      m.position.set(n.x, Math.max(3, n.z || 8), n.y);
      m.rotation.set(nowSec * 6 + i, nowSec * 4, i);
      const gIdx = n.typeIdx !== undefined ? n.typeIdx : (n.kind || 0);
      const def = FPS_GRENADES[gIdx] || FPS_GRENADES[0];
      m.material.color.set(def.color);
    }

    const smokes = (net && net.smokes) || [];
    while (smokePool.length < smokes.length) smokePool.push(makeSmokeMesh());
    let smokeAlpha = 0;
    for (let i = 0; i < smokePool.length; i++) {
      const sRec = smokePool[i];
      if (i >= smokes.length) { sRec.grp.visible = false; continue; }
      const s = smokes[i];
      sRec.grp.visible = true;
      const sc = (s.r || 120) / 120;
      const fade = Math.min(1, (s.life || 2) * 0.7);
      sRec.grp.position.set(s.x, (s.z || 0), s.y);
      sRec.grp.scale.setScalar(sc * (0.85 + fade * 0.18));
      sRec.grp.rotation.y = nowSec * 0.18 + i;
      sRec.mat.opacity = Math.min(0.9, fade * 0.9);
      if (camPose) {
        const d = Math.hypot(camPose.x - s.x, camPose.y - s.y);
        const rad = (s.r || 120) * 0.92;
        if (d < rad) smokeAlpha = Math.max(smokeAlpha, (1 - d / rad) * 0.92 * fade);
      }
    }
    if (net) net.inSmokeAlpha = smokeAlpha;
  }

  function syncBurstsAndBlasts(fx, camPose, nowSec) {
    if (!fx) return;
    const bursts = fx.bursts || [];
    const cnt = Math.min(MAX_BURSTS, bursts.length);
    burstInst.count = cnt;
    for (let i = 0; i < cnt; i++) {
      const b = bursts[i];
      dummyObj.position.set(b.x, Math.max(1, b.z), b.y);
      dummyObj.rotation.set(nowSec * 5 + i, i, nowSec * 3);
      dummyObj.scale.setScalar(Math.max(0.3, Math.min(1.3, b.life * 2.2)));
      dummyObj.updateMatrix();
      burstInst.setMatrixAt(i, dummyObj.matrix);
      burstInst.setColorAt(i, tmpCol.set(b.col || '#334155'));
    }
    burstInst.instanceMatrix.needsUpdate = true;
    if (burstInst.instanceColor) burstInst.instanceColor.needsUpdate = true;

    const blasts = fx.blasts || [];
    while (blastPool.length < blasts.length) blastPool.push(makeBlastMesh());
    for (let i = 0; i < blastPool.length; i++) {
      const m = blastPool[i];
      if (i >= blasts.length) { m.visible = false; continue; }
      const bl = blasts[i];
      const pr = 1 - bl.life / Math.max(0.01, bl.maxLife);
      m.visible = true;
      m.position.set(bl.x, Math.max(12, bl.z + 18), bl.y);
      m.scale.setScalar(24 + pr * 150);
      m.material.color.setHex(bl.kind === 4 ? 0xf97316 : 0xfef08a);
      m.material.opacity = Math.max(0, (1 - pr) * 0.72);
    }

    const imps = fx.impacts || [];
    while (impactPool.length < Math.min(36, imps.length)) {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(2.6, 8),
        new THREE.MeshBasicMaterial({ color: 0x261e30, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      m.visible = false; fxGroup.add(m); impactPool.push(m);
    }
    for (let i = 0; i < impactPool.length; i++) {
      const m = impactPool[i], im = imps[imps.length - 1 - i];
      if (!im) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(im.x, Math.max(2, im.z), im.y);
      if (camPose) m.lookAt(camPose.x, 42, camPose.y);
      m.material.color.setHex(im.code === 3 ? 0xfacc15 : (im.code === 2 ? 0xdc2626 : 0x261e30));
      m.material.opacity = Math.min(0.85, im.life * 1.4);
    }

    const nums = fx.hitNumbers || [];
    while (dmgPool.length < nums.length) {
      const sp = App.threeSketch.makeLabelSprite('-25', 'rgba(255,252,240,0.9)', '#dc2626');
      sp.scale.set(22, 6, 1); sp.visible = false; fxGroup.add(sp);
      dmgPool.push({ sp, sig: '' });
    }
    for (let i = 0; i < dmgPool.length; i++) {
      const rec = dmgPool[i];
      if (i >= nums.length) { rec.sp.visible = false; continue; }
      const n = nums[i];
      const txt = n.hs ? `HS -${n.dmg}` : `-${n.dmg}`;
      if (txt !== rec.sig) {
        const oldMap = rec.sp.material.map;
        const fresh = App.threeSketch.makeLabelSprite(txt, n.hs ? '#fef08a' : '#fffdf7', n.hs ? '#b91c1c' : '#1e293b');
        rec.sp.material.map = fresh.material.map;
        rec.sp.material.needsUpdate = true;
        if (oldMap) oldMap.dispose();
        fresh.material.dispose();
        rec.sig = txt;
      }
      rec.sp.visible = true;
      rec.sp.position.set(n.x, n.z + 16, n.y);
      rec.sp.material.opacity = Math.min(1, n.life * 2);
    }
  }

  function syncFx(scene, net, camPose, nowSec) {
    ensureGroup(scene);
    if (!fxGroup) return;
    syncTracers(net, camPose);
    syncGrenadesAndSmokes(net, camPose, nowSec);
    syncBurstsAndBlasts(App.fpsFx, camPose, nowSec);
  }

  function clearFx(scene) {
    tracerPool.length = 0; nadePool.length = 0; smokePool.length = 0; blastPool.length = 0; dmgPool.length = 0; impactPool.length = 0;
    burstInst = null;
    if (fxGroup) { scene.remove(fxGroup); App.threeSketch.disposeTree(fxGroup); fxGroup = null; }
  }

  App.threeFpsFx = { syncFx, clearFx };
})();
