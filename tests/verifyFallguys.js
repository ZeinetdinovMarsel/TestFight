'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { FallGuysEngine } = require('../server/fallguysEngine');
const { computeQualifyLimit, computeFallTotalRounds, handleFallCompletion } = require('../server/fallguysSeries');

function runFallGuysTests() {
  console.log('2h. Checking Fall Guys 14-course obstacle gauntlet, elimination math & finish mechanics...');
  assert(Array.isArray(Shared.FALL_COURSES) && Shared.FALL_COURSES.length >= 14, 'Must define 14 obstacle courses');

  // Verify save-fastest N/2 elimination math & 2-player Final (1 saves, last orders!)
  assert.strictEqual(computeQualifyLimit(2), 1, '2 players remaining must save 1 winner (other orders)');
  assert.strictEqual(computeQualifyLimit(3), 1, '3 players -> 1 saves, 2 go to Final');
  assert.strictEqual(computeQualifyLimit(4), 2, '4 players -> 2 fastest save');
  assert.strictEqual(computeQualifyLimit(6), 3, '6 players -> 3 fastest save');
  assert.strictEqual(computeQualifyLimit(8), 4, '8 players -> 4 fastest save');
  assert.strictEqual(computeFallTotalRounds(2), 1);
  assert.strictEqual(computeFallTotalRounds(3), 2);
  assert.strictEqual(computeFallTotalRounds(4), 2);
  assert.strictEqual(computeFallTotalRounds(5), 2);
  assert.strictEqual(computeFallTotalRounds(6), 3);
  assert.strictEqual(computeFallTotalRounds(8), 3);

  // Verify handleFallCompletion puts SLOWER half into next round & removes FASTEST half (saved)
  const simRoom = { currentRound: 1, fallTotalRounds: 2, fallBracket: [], fallActiveIds: ['p1', 'p2', 'p3', 'p4'], fallEngine: new FallGuysEngine({ courseId: 'door_hoops', qualifyLimit: 2, duration: 60 }) };
  simRoom.fallEngine.initRound([{ id: 'p1', name: 'Fast1', color: '#111' }, { id: 'p2', name: 'Fast2', color: '#222' }, { id: 'p3', name: 'Slow3', color: '#333' }, { id: 'p4', name: 'Slow4', color: '#444' }]);
  simRoom.fallEngine.runners[0].progress = 1e6; simRoom.fallEngine.runners[1].progress = 9e5;
  simRoom.fallEngine.runners[2].progress = 500; simRoom.fallEngine.runners[3].progress = 200;
  let interMsg = null;
  handleFallCompletion({ room: simRoom, broadcast: m => { interMsg = m; }, startFallRound: () => {} });
  clearInterval(simRoom.intermissionTimer);
  assert.deepStrictEqual(simRoom.fallActiveIds, ['p3', 'p4'], 'Slower half must advance to danger round while fastest save');
  assert.deepStrictEqual(interMsg.saved.map(s => s.name), ['Fast1', 'Fast2'], 'Intermission saved must list fastest finishers');

  for (const cDef of Shared.FALL_COURSES) {
    const course = Shared.buildFallCourse(cDef.id, 42);
    assert(course.w >= 3400 && course.finishX > 3000, `Course ${cDef.id} must be a full obstacle run`);
    const eng = new FallGuysEngine({ courseId: cDef.id, qualifyLimit: 2, duration: 75 });
    eng.initRound([
      { id: 'f1', name: 'Бегун1', color: '#e11d48', isBot: false },
      { id: 'f2', name: 'Бегун2', color: '#2563eb', isBot: true },
      { id: 'f3', name: 'Бегун3', color: '#16a34a', isBot: true },
      { id: 'f4', name: 'Бегун4', color: '#f59e0b', isBot: true }
    ]);
    eng.setInput('f1', { moveX: 1, moveY: 0, jump: true, shove: true });
    for (let s = 0; s < 15; s++) eng.step(0.033);
    const snap = eng.getSnapshot();
    assert.strictEqual(snap.mode, 'fallguys');
    assert.strictEqual(snap.runners.length, 4);
    assert(eng.runners[0].x > 105, 'Runner must sprint forward along course');
  }

  // Test door smashing on door_hoops and qualification finishing round
  const doorEng = new FallGuysEngine({ courseId: 'door_hoops', qualifyLimit: 1, duration: 60 });
  doorEng.initRound([
    { id: 'a1', name: 'P1', color: '#2563eb', isBot: false },
    { id: 'a2', name: 'P2', color: '#ef4444', isBot: false }
  ]);
  const a1 = doorEng.runners[0];
  const realDoor = doorEng.course.doors.find(d => d.real);
  assert(realDoor, 'Door dash course must contain breakable doors');
  a1.x = realDoor.x - 10; a1.y = realDoor.y + realDoor.h * 0.5;
  doorEng.setInput('a1', { moveX: 1, moveY: 0 });
  doorEng.step(0.033);
  assert(realDoor.broken, 'Hitting real door must smash it open');

  a1.x = doorEng.course.finishX + 5;
  doorEng.step(0.033);
  assert(a1.finished && doorEng.phase === 'FINISHED', 'Reaching finish with 1st slot must finish Final round cleanly');

  // Test seesaws tilt under runner weight
  const swEng = new FallGuysEngine({ courseId: 'seesaw_chaos', qualifyLimit: 1, duration: 60 });
  swEng.initRound([{ id: 's1', name: 'S1', color: '#2563eb', isBot: false }, { id: 's2', name: 'S2', color: '#ef4444', isBot: false }]);
  const sw = swEng.course.seesaws[0];
  assert(sw, 'seesaw_chaos must have seesaws');
  swEng.runners[0].x = sw.x + sw.w * 0.5; swEng.runners[0].y = sw.y + sw.h * 0.8;
  for (let i = 0; i < 6; i++) swEng.step(0.033);
  assert(sw.tilt > 0, 'Weight on lower half of seesaw must increase tilt');

  // Test Tip-Toe real reveal vs fake drop
  const ttEng = new FallGuysEngine({ courseId: 'tiptoe_secret', qualifyLimit: 1, duration: 60 });
  ttEng.initRound([{ id: 't1', name: 'T1', color: '#2563eb', isBot: false }, { id: 't2', name: 'T2', color: '#ef4444', isBot: false }]);
  const realTile = ttEng.course.tiles.find(t => !t.fake), fakeTile = ttEng.course.tiles.find(t => t.fake);
  assert(realTile && fakeTile, 'tiptoe_secret must have both real and fake tiles');
  ttEng.runners[0].x = realTile.x + realTile.w * 0.5; ttEng.runners[0].y = realTile.y + realTile.h * 0.5;
  ttEng.step(0.033);
  assert(realTile.state === 'revealed', 'Real Tip-Toe tile must stay solid and turn revealed');
  ttEng.runners[0].x = fakeTile.x + fakeTile.w * 0.5; ttEng.runners[0].y = fakeTile.y + fakeTile.h * 0.5;
  ttEng.step(0.033);
  assert(fakeTile.state === 'warn', 'Fake Tip-Toe tile must warn before dropping');
  for (let i = 0; i < 12; i++) ttEng.step(0.033);
  assert(fakeTile.state === 'gone', 'Fake Tip-Toe tile must fall after delay');

  // Test low-grav jump, laser activation, pendulums, flippers & sticky slime
  const spEng = new FallGuysEngine({ courseId: 'space_lowgrav', qualifyLimit: 1, duration: 60 });
  spEng.initRound([{ id: 'z1', name: 'Z1', color: '#2563eb', isBot: false }, { id: 'z2', name: 'Z2', color: '#ef4444', isBot: false }]);
  const gz = spEng.course.lowGravZones[0];
  assert(gz && spEng.course.lasers.length > 0 && spEng.course.flippers.length > 0, 'space_lowgrav must define Zero-G, lasers, and flippers');
  spEng.runners[0].x = gz.x + gz.w * 0.5; spEng.runners[0].y = gz.y + gz.h * 0.5;
  spEng.setInput('z1', { moveX: 0, moveY: 0, jump: true });
  spEng.step(0.033);
  assert(spEng.runners[0].jumpTimer > 0.85, 'Zero-G zone must extend airborne jumpTimer');
  let laserLit = false;
  for (let i = 0; i < 140; i++) { spEng.step(0.033); if (spEng.course.lasers.some(l => l.active)) laserLit = true; }
  assert(laserLit, 'Laser barrier must cycle into active beam state');

  const trEng = new FallGuysEngine({ courseId: 'treetop_party', qualifyLimit: 1, duration: 60 });
  trEng.initRound([{ id: 'f1', name: 'F1', color: '#2563eb', isBot: false }, { id: 'f2', name: 'F2', color: '#ef4444', isBot: false }]);
  assert(trEng.course.flippers.length > 0 && trEng.course.stickyZones.length > 0 && trEng.course.pendulums.length > 0, 'treetop_party must include flippers, pendulums & sticky slime');
  const fl = trEng.course.flippers[0];
  trEng.runners[0].x = fl.x; trEng.runners[0].y = fl.y;
  trEng.step(0.033);
  assert(fl.snapT > 0 || Math.hypot(trEng.runners[0].vx, trEng.runners[0].vy) > 50, 'Stepping on flipper pad must trigger launch impulse');

  // Test pneumatic tubes teleportation & turntable pit support
  const yEng = new FallGuysEngine({ courseId: 'yeetus_carnival', qualifyLimit: 1, duration: 60 });
  yEng.initRound([{ id: 'y1', name: 'Y1', color: '#2563eb', isBot: false }, { id: 'y2', name: 'Y2', color: '#ef4444', isBot: false }]);
  const tb = yEng.course.tubes[0], disc = yEng.course.turntables[0];
  assert(tb && disc && yEng.course.yeetuses.length > 0 && yEng.course.turnstiles.length > 0, 'yeetus_carnival must define tubes, turntables, yeetuses & turnstiles');
  yEng.runners[0].x = tb.x1; yEng.runners[0].y = tb.y1;
  yEng.step(0.033);
  assert(Math.hypot(yEng.runners[0].x - tb.x2, yEng.runners[0].y - tb.y2) < 35, 'Pneumatic tube must zip runner to exit mouth');
  yEng.runners[0].x = disc.x + 25; yEng.runners[0].y = disc.y;
  for (let i = 0; i < 8; i++) yEng.step(0.033);
  assert.strictEqual(yEng.runners[0].airRespawn, 0, 'Turntable disc over pit must support runners');

  // Test crushers, shockwaves, rolling boulders & slime geysers
  const kEng = new FallGuysEngine({ courseId: 'knight_gauntlet', qualifyLimit: 1, duration: 60 });
  kEng.initRound([{ id: 'k1', name: 'K1', color: '#2563eb', isBot: false }, { id: 'k2', name: 'K2', color: '#ef4444', isBot: false }]);
  let sawCrusherClosed = false, sawShockRing = false;
  for (let i = 0; i < 120; i++) {
    kEng.step(0.033);
    if (kEng.course.crushers.some(c => c.closed)) sawCrusherClosed = true;
    if (kEng.course.shockwaves.some(s => s.active && s.ringR > 30)) sawShockRing = true;
  }
  assert(sawCrusherClosed && sawShockRing && kEng.course.rollBoulders.length > 0, 'knight_gauntlet must run crushers, shockwaves & rolling boulders');

  const pEng = new FallGuysEngine({ courseId: 'pipe_dream', qualifyLimit: 1, duration: 60 });
  pEng.initRound([{ id: 'p1', name: 'P1', color: '#2563eb', isBot: false }, { id: 'p2', name: 'P2', color: '#ef4444', isBot: false }]);
  let launchedByGeyser = false;
  for (let i = 0; i < 95; i++) {
    pEng.step(0.033);
    const gs = pEng.course.geysers.find(g => g.active);
    if (gs && !launchedByGeyser) {
      pEng.runners[0].jumpTimer = 0; pEng.runners[0].x = gs.x; pEng.runners[0].y = gs.y;
      pEng.step(0.033);
      if (pEng.runners[0].jumpTimer > 0.5) launchedByGeyser = true;
      break;
    }
  }
  assert(launchedByGeyser, 'Active slime geyser must launch runner');

  // Test procedural course generator uniqueness
  const procA = Shared.buildFallCourse('procedural_1', 11111);
  const procB = Shared.buildFallCourse('procedural_1', 99999);
  assert(procA.finishX >= 3200 && procB.finishX >= 3200 && procA.id !== procB.id, 'Procedural generator must build fresh courses per seed');

  // Test 2.5D ramp climbing, elevated bridge deck vs underpass, trampolines, rhinos & sawblades
  const bEng = new FallGuysEngine({ courseId: 'block_party_dash', qualifyLimit: 1, duration: 60 });
  bEng.initRound([{ id: 'b1', name: 'B1', color: '#2563eb', isBot: false }, { id: 'b2', name: 'B2', color: '#ef4444', isBot: false }]);
  const ramp = bEng.course.ramps[0], el = bEng.course.elevations[0], trmp = bEng.course.trampolines[0];
  assert(ramp && el && trmp && bEng.course.rhinos.length > 0 && bEng.course.sawblades.length > 0, 'block_party_dash must define ramps, elevations, trampolines, rhinos & sawblades');
  bEng.runners[0].x = ramp.x + ramp.w * 0.9; bEng.runners[0].y = ramp.y + ramp.h * 0.5;
  bEng.runners[0].z = ramp.z1; bEng.step(0.033);
  assert(bEng.runners[0].groundZ >= 35, 'Climbing ramp near top must raise groundZ');
  bEng.runners[0].x = el.x + 20; bEng.runners[0].y = el.y + el.h * 0.5; bEng.runners[0].z = el.z;
  bEng.step(0.033);
  assert.strictEqual(Math.round(bEng.runners[0].groundZ), el.z, 'Standing on top of elevated bridge must keep groundZ at deck height');
  bEng.runners[0].z = 0; bEng.step(0.033);
  assert.strictEqual(bEng.runners[0].groundZ, 0, 'Underpass runner below high bridge must remain at ground level z=0');
  bEng.runners[0].x = trmp.x; bEng.runners[0].y = trmp.y; bEng.runners[0].z = 0;
  bEng.step(0.033);
  assert(bEng.runners[0].vz > 300, 'Trampoline must launch runner vertically in 2.5D');
  const rh = bEng.course.rhinos[0];
  bEng.runners[0].x = rh.minX + 60; bEng.runners[0].y = rh.y; bEng.runners[0].z = 0;
  let sawRhinoAimOrCharge = false;
  for (let i = 0; i < 65; i++) {
    bEng.step(0.033);
    if (bEng.course.rhinos.some(r => r.state === 'aim' || r.state === 'charge')) sawRhinoAimOrCharge = true;
  }
  assert(sawRhinoAimOrCharge, 'Mechanical rhino must lock on and charge runners');

  // Test Fall Guys v2 procedural biomes, new chunks (hex_bridge/laser_piston/wind_zigzag), archetypes variety & sideways axis:'y' ramps
  const { BIOMES, ARCHETYPES } = require('../shared/fallguysGenerator');
  const CHUNKS = require('../shared/fallguysGenChunks');
  assert(BIOMES.length >= 5 && ARCHETYPES.length >= 6, 'Generator must expose 5 biomes and 6 archetypes');
  const testOut = { pits: [], walls: [], bumpers: [], spinners: [], tiles: [], lasers: [], punchers: [], sawblades: [], trampolines: [], sweeperBars: [], elevations: [], ramps: [], conveyors: [], fans: [], flippers: [], rollBoulders: [], cannons: [], popSpikes: [], lilies: [], platforms: [] };
  CHUNKS.addChunk('hex_bridge', testOut, 500, 500, () => 0.4, a => a[0]);
  CHUNKS.addChunk('laser_piston', testOut, 1100, 500, () => 0.4, a => a[0]);
  CHUNKS.addChunk('wind_zigzag', testOut, 1700, 500, () => 0.4, a => a[0]);
  CHUNKS.addChunk('hex_island_hops', testOut, 2300, 500, () => 0.4, a => a[0]);
  CHUNKS.addChunk('slime_ramp_gauntlet', testOut, 2900, 500, () => 0.4, a => a[0]);
  CHUNKS.addChunk('fan_bridge_sweepers', testOut, 3500, 500, () => 0.4, a => a[0]);
  assert(testOut.tiles.length >= 2 && testOut.sweeperBars.length >= 2 && testOut.lasers.length >= 2 && testOut.punchers.length >= 3 && testOut.popSpikes.length >= 1, 'Procedural chunks must populate valid obstacles');
  assert(testOut.punchers.every(pn => Number.isFinite(pn.reach) && Number.isFinite(pn.dirX) && Number.isFinite(pn.dirY)), 'All punchers must define valid dirX/dirY/reach');
  assert(testOut.flippers.every(fl => Number.isFinite(fl.fx) && Number.isFinite(fl.fy)), 'All flippers must define valid fx/fy impulses');

  // Test jump spam prevention (cooldown > 1s, cannot double-jump mid-air)
  const jEng = new FallGuysEngine({ courseId: 'door_hoops', qualifyLimit: 1, duration: 60 });
  jEng.initRound([{ id: 'j1', name: 'J1', color: '#2563eb', isBot: false }, { id: 'j2', name: 'J2', color: '#ef4444', isBot: false }]);
  jEng.setInput('j1', { moveX: 1, jump: true });
  jEng.step(0.033);
  const cdAfterJump = jEng.runners[0].jumpCd;
  assert(cdAfterJump >= 1.0, 'Jump cooldown must prevent instant bunny-hop spam');
  const vzMidAir = jEng.runners[0].vz;
  jEng.setInput('j1', { moveX: 1, jump: true });
  jEng.step(0.033);
  assert(jEng.runners[0].vz < vzMidAir, 'Second mid-air jump input must be ignored cleanly');
  const seenNames = new Set(), seenPalettes = new Set();
  for (let sd = 1; sd <= 12; sd++) {
    const gc = Shared.buildFallCourse('procedural_1', sd * 4999);
    seenNames.add(gc.name);
    if (gc.palette) seenPalettes.add(gc.palette.floorBg);
  }
  assert(seenNames.size >= 4 && seenPalettes.size >= 3, 'Procedural courses must vary across multiple biomes and archetypes');

  const yRampCourse = Shared.buildFallCourse('door_hoops', 7);
  yRampCourse.ramps.push({ x: 200, y: 200, w: 120, h: 60, z0: 0, z1: 44, axis: 'y', dir: -1 });
  const yrEng = new FallGuysEngine({ courseId: 'door_hoops', qualifyLimit: 1, duration: 60 });
  yrEng.course = yRampCourse;
  yrEng.initRound([{ id: 'y1', name: 'Y1', color: '#2563eb', isBot: false }, { id: 'y2', name: 'Y2', color: '#ef4444', isBot: false }]);
  yrEng.runners[0].x = 260; yrEng.runners[0].y = 205; yrEng.runners[0].z = 40;
  yrEng.step(0.033);
  assert(yrEng.runners[0].groundZ >= 35, 'Sideways axis:"y" ramp with dir:-1 must elevate top edge toward z1');

  // Test Fall Guys spectator cycling + free-fly camera across the obstacle map
  const vm = require('vm'), fs = require('fs'), path = require('path');
  const noop = () => {};
  const ctxStub = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop) });
  const fSbx = {
    window: {
      PencilApp: {
        $: () => null, ctx: ctxStub, Shared, escapeHtml: s => s, particles: [], remoteInterp: new Map(),
        state: { myId: 'y1', isSpectator: true, roomStatus: 'PLAYING', gameMode: 'fallguys', fallCourse: yRampCourse, fallCamera: { x: 0, y: 0 }, latestSnap: yrEng.getSnapshot(), modeState: {}, currentRound: 1, currentRoundsTotal: 1, sketchFrame: 0 },
        keys: new Set(['KeyD', 'ShiftLeft']), mouse: { x: 560, y: 300, down: false }, touchState: { moveVec: {}, aimVec: {} },
        getMapDims: () => ({ w: 1120, h: 680 }), fallProj: (x, y, z, cx) => [x - cx, 128 + y * 0.6 - (z || 0)],
        registerMode: (id, d) => { fSbx.window.PencilApp._fallDrv = d; },
        renderVerdictShell: () => '', buildStandingsTable: () => '', send: noop
      }
    }, Math, performance: { now: () => 500 }
  };
  fSbx.window.window = fSbx.window;
  vm.createContext(fSbx);
  const root = path.resolve(__dirname, '..');
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/fallUi.js'), 'utf8'), fSbx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/js/drawFallActors.js'), 'utf8'), fSbx);
  fSbx.window.PencilApp.drawFallScene(0.25, 0.5);
  assert(fSbx.window.PencilApp.state.modeState.fallCamMode === 'free' && fSbx.window.PencilApp.state.fallCamera.x > 200, 'WASD spectator must activate free-fly camera');
  fSbx.window.PencilApp.keys.clear();
  fSbx.window.PencilApp._fallDrv.onSpectatorClick(560, 300);
  fSbx.window.PencilApp._fallDrv.onMouseBtn(0, false);
  assert.strictEqual(fSbx.window.PencilApp.state.modeState.fallCamMode, 'follow', 'Click release must switch to follow runner');
  const firstId = fSbx.window.PencilApp.state.modeState.fallSpecId;
  fSbx.window.PencilApp._fallDrv.onSpectatorKey({ code: 'KeyE', preventDefault: noop });
  assert.notStrictEqual(fSbx.window.PencilApp.state.modeState.fallSpecId, firstId, 'KeyE must cycle to next runner');
}

module.exports = { runFallGuysTests };
