(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFpsConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FPS_CONST = {
    STEP_DT: 1 / 64,
    TICK_RATE: 30,
    ROUND_PREP_SEC: 1.5,
    ROUND_SEC: 30,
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

  // Symmetrical 24x18 CS-style 3-lane map («✏️ Тетрадь-2»)
  // '#' = wall, 'C' = dark slate pillar, 'X' = half-crate (H=26),
  // '1' = Bomb Site A, '2' = Bomb Site B, 'T' = T spawn, 'K' = CT spawn, '.' = floor
  const FPS_MAP_LAYOUT = [
    '########################',
    '#...X...C.....111..X..K#',
    '#T......X..C..111....K.#',
    '#T..X........11.....X..#',
    '#.T..C.###.###..C##....#',
    '#..X...#.....#.........#',
    '#......#..XX.#..X..K...#',
    '#.T..X...........#.....#',
    '#T......C##..X...#..X.K#',
    '#T..X......C.....#....K#',
    '#.T.....XX.......C.....#',
    '#..X...#.....#....K....#',
    '#......#..C..#..X......#',
    '#.T..C.###.###..C##....#',
    '#T..X........22.....X..#',
    '#T......X..C..222....K.#',
    '#...X...C.....222..X..K#',
    '########################'
  ];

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

  return { FPS_CONST, FPS_WEAPONS, FPS_MAP_LAYOUT, splitFpsTeams };
});
