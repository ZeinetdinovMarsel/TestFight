(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fpsMaps'));
  else root.PencilFpsConfig = factory(root.PencilFpsMaps);
})(typeof self !== 'undefined' ? self : this, function (fpsMaps) {
  'use strict';

  const FPS_CONST = {
    STEP_DT: 1 / 64,
    TICK_RATE: 30,
    ROUND_PREP_SEC: 1.5,
    ROUND_SEC: 30,
    DM_DURATION_SEC: 90,
    DM_RESPAWN_SEC: 2.2,
    DM_SPAWN_SHIELD_SEC: 1.5,
    C4_TIMER_SEC: 18,
    ROUND_END_SEC: 2.5,
    TILE: 64,
    MAP_COLS: 24,
    MAP_ROWS: 18,
    EYE_H: 42,
    CROUCH_EYE_H: 25,
    STAND_H: 52,
    CROUCH_H: 34,
    PLAYER_R: 14,
    HEAD_R: 9,
    CRATE_H: 26,
    WALL_H: 64,
    GRAVITY: 720,
    JUMP_VEL: 265,
    SPEED: 205,
    CROUCH_SPEED: 112,
    BASE_HP: 100,
    UNDERDOG_ARMOR: 25,
    DRAW_COOLDOWN_SEC: 0.45,
    PLANT_SEC: 2.0,
    DEFUSE_SEC: 3.0,
    C4_SITE_RADIUS: 118,
    C4_DEFUSE_RADIUS: 88,
    C4_PICKUP_RADIUS: 44,
    NADE_THROW_SPEED: 490,
    NADE_GRAVITY: 540,
    NADE_HE_FUSE: 1.35,
    NADE_SMOKE_FUSE: 1.05,
    NADE_SMOKE_LIFE: 5.5,
    NADE_SMOKE_R: 118,
    NADE_FLASH_FUSE: 0.9,
    NADE_FLASH_DUR: 2.0,
    INTERP_DELAY_MS: 80,
    MAX_LAG_COMP_MS: 200,
    MAX_EXTRAP_MS: 50,
    MAX_CMD_QUEUE: 16,
    PING_INTERVAL_MS: 500,
    RENDER_W: 960,
    RENDER_H: 540,
    FOV: Math.PI / 3
  };

  const FPS_WEAPONS = [
    {
      id: 'ak', idx: 0, name: 'АК-Карандаш', short: 'АК',
      dmg: 27, headMult: 2.5, fireInterval: 0.11, mag: 30, reloadSec: 1.45,
      spread: 0.015, moveSpread: 0.044, pellets: 1, range: 1500, zoom: 1,
      auto: true, color: '#1e293b'
    },
    {
      id: 'awp', idx: 1, name: 'AWP-Рейсшина', short: 'AWP',
      dmg: 86, headMult: 2.2, fireInterval: 1.15, mag: 5, reloadSec: 2.05,
      spread: 0.002, unscopedSpread: 0.095, moveSpread: 0.105, pellets: 1, range: 2200, zoom: 1.75,
      auto: false, color: '#15803d'
    },
    {
      id: 'shotgun', idx: 2, name: 'Степлер-Дробовик', short: 'Степлер',
      dmg: 14, headMult: 1.8, fireInterval: 0.65, mag: 8, reloadSec: 1.55,
      spread: 0.086, moveSpread: 0.024, pellets: 7, range: 540, zoom: 1,
      auto: false, color: '#b45309'
    }
  ];

  const FPS_GRENADES = [
    { id: 'he', idx: 0, name: 'HE-Граната', icon: '💣', fuse: FPS_CONST.NADE_HE_FUSE, radius: 195, maxDmg: 78, color: '#dc2626' },
    { id: 'smoke', idx: 1, name: 'Дымовая', icon: '💨', fuse: FPS_CONST.NADE_SMOKE_FUSE, radius: FPS_CONST.NADE_SMOKE_R, life: FPS_CONST.NADE_SMOKE_LIFE, color: '#64748b' },
    { id: 'flash', idx: 2, name: 'Флешка', icon: '⚡', fuse: FPS_CONST.NADE_FLASH_FUSE, radius: 360, dur: FPS_CONST.NADE_FLASH_DUR, color: '#facc15' }
  ];

  const FPS_MAP_LAYOUT = fpsMaps.FPS_MAPS[0].layout;

  function splitFpsTeams(participants) {
    const list = (participants || []).slice();
    const humans = list.filter(p => !p.isBot);
    const bots = list.filter(p => p.isBot);
    const ctIds = new Set();
    const tIds = new Set();
    const seedVal = list.reduce((s, p) => s + String(p.id || '').length * 7 + (String(p.id || '').charCodeAt(0) || 1), 0);
    let firstSide = (seedVal % 2 === 0) ? 'CT' : 'T';

    humans.forEach((h, i) => {
      const side = (i % 2 === 0) ? firstSide : (firstSide === 'CT' ? 'T' : 'CT');
      if (side === 'CT') ctIds.add(h.id);
      else tIds.add(h.id);
    });

    bots.forEach((b) => {
      const assignCt = ctIds.size < tIds.size || (ctIds.size === tIds.size && firstSide === 'T');
      if (assignCt) ctIds.add(b.id);
      else tIds.add(b.id);
    });

    const teamsById = {};
    list.forEach((p) => {
      teamsById[p.id] = ctIds.has(p.id) ? 'CT' : 'T';
    });
    const ctCount = ctIds.size;
    const tCount = tIds.size;
    const underdogTeam = ctCount < tCount ? 'CT' : (tCount < ctCount ? 'T' : null);

    return { teamsById, ctCount, tCount, underdogTeam };
  }

  return { FPS_CONST, FPS_WEAPONS, FPS_GRENADES, FPS_MAP_LAYOUT, ...fpsMaps, splitFpsTeams };
});
