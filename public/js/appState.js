(() => {
  'use strict';

  const App = window.PencilApp = {};
  const Shared = window.PencilShared;
  const { ARENA, PLAYER_COLORS, WEAPONS, OBSTACLES, JUMP_PADS, BARREL_SPOTS, normalizeHexColor } = Shared;

  let storedWeapon = localStorage.getItem('pencil_weapon') || WEAPONS[0].id;
  if (!WEAPONS.some(w => w.id === storedWeapon)) storedWeapon = WEAPONS[0].id;
  const storedColor = normalizeHexColor(localStorage.getItem('pencil_color')) || PLAYER_COLORS[0];
  let storedSkin = localStorage.getItem('pencil_fps_skin') || 'asiimov';
  if (Shared.FPS_WEAPON_SKINS && !Shared.FPS_WEAPON_SKINS.some(s => s.id === storedSkin)) storedSkin = Shared.FPS_WEAPON_SKINS[0].id;

  const defaultMap = {
    w: ARENA.W, h: ARENA.H, obstacles: OBSTACLES, jumpPads: JUMP_PADS,
    barrelSpots: BARREL_SPOTS, boostPads: [], portals: []
  };

  Object.assign(App, {
    $: id => document.getElementById(id),
    Shared,
    state: {
      ws: null, myId: null, roomStatus: 'LOBBY',
      isAdmin: false, isReady: false, isSpectator: false, isKicked: false,
      myName: localStorage.getItem('pencil_name') || '',
      myColor: storedColor,
      myWeaponId: storedWeapon,
      myKartId: localStorage.getItem('pencil_kart') || 'pencil_f1',
      myMkFighterId: localStorage.getItem('pencil_mk_fighter') || 'scorpion',
      myFpsSkinId: storedSkin,
      myAutoRoleId: null,
      myAutoStats: { str: 4, agi: 4, int: 4 },
      gameMode: 'arena',
      raceTrackId: 'random',
      fpsMapId: 'random',
      fpsSubMode: 'fps',
      marbleSkills: true,
      liarsClassic: false,
      raceTrack: null,
      raceCamera: { x: 0, y: 0 },
      fallCourse: null,
      fallCamera: { x: 0, y: 0 },
      pendingItem: false,
      pendingKartSkill: false,
      lobbyPlayers: [],
      currentDuration: ARENA.DEFAULT_DURATION,
      currentRoundsTotal: 1, currentRound: 1, currentBotCount: 0,
      currentMap: defaultMap,
      latestSnap: null, localPred: null,
      shakeAmt: 0, sketchFrame: 0, lastResult: null, lastIntermissionData: null,
      pendingDash: false, pendingSpecial: false, pendingReflect: false,
      rouletteHoverTile: -1, rouletteClickTile: null, rouletteUseCard: false,
      modeState: {},
      lastInputSentAt: 0, prevInputSig: ''
    },
    remoteInterp: new Map(),
    particles: [],
    keys: new Set(),
    mouse: { x: ARENA.W / 2, y: ARENA.H / 2, inside: false, down: false },
    touchState: {
      enabled: false,
      moveVec: { x: 0, y: 0, active: false, tid: null },
      aimVec: { x: 0, y: 0, active: false, tid: null, angle: 0, dist: 200 }
    },
    getMapDims() {
      const m = App.state.currentMap;
      return { w: (m && m.w) || ARENA.W, h: (m && m.h) || ARENA.H };
    },
    applyArenaMap(map) {
      if (!map || !map.w || !map.h) return;
      App.state.currentMap = map;
      const canvas = App.$('canvas');
      const wrap = App.$('canvasWrap');
      if (canvas && (canvas.width !== map.w || canvas.height !== map.h)) {
        canvas.width = map.w;
        canvas.height = map.h;
        if (App.resetPaperCache) App.resetPaperCache();
      }
      const tc = App.$('threeCanvas');
      if (tc && (tc.width !== map.w || tc.height !== map.h)) { tc.width = map.w; tc.height = map.h; }
      if (App.threeSketch && App.threeSketch.syncSize) App.threeSketch.syncSize(map.w, map.h);
      if (wrap) {
        wrap.style.aspectRatio = `${map.w} / ${map.h}`;
        wrap.style.width = '';
        wrap.style.maxWidth = `calc((100dvh - var(--arena-chrome, 140px)) * ${map.w} / ${map.h})`;
      }
    },
    escapeHtml(s) {
      return String(s || '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[ch]));
    },
    safeColor(c, fb = '#64748b') {
      return (Shared.normalizeHexColor && Shared.normalizeHexColor(c)) || fb;
    },
    formatTime(sec) {
      const s = Math.max(0, Math.ceil(sec));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
  });
})();
