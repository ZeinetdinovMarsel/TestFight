(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fpsMaps'));
  else root.PencilFpsConfig = factory(root.PencilFpsMaps);
})(typeof self !== 'undefined' ? self : this, function (fpsMaps) {
  'use strict';

  const FPS_CONST = {
    STEP_DT: 1 / 64,
    TICK_RATE: 30,
    ROUND_PREP_SEC: 4.0,
    BUY_WINDOW_SEC: 12,
    ROUND_SEC: 30,
    DM_DURATION_SEC: 90,
    GG_DURATION_SEC: 120,
    DM_RESPAWN_SEC: 2.0,
    DM_SPAWN_SHIELD_SEC: 1.4,
    C4_TIMER_SEC: 18,
    ROUND_END_SEC: 2.5,
    START_MONEY: 800,
    MAX_MONEY: 4500,
    TILE: 64,
    MAP_COLS: 28,
    MAP_ROWS: 22,
    EYE_H: 42,
    CROUCH_EYE_H: 25,
    STAND_H: 52,
    CROUCH_H: 34,
    PLAYER_R: 14,
    HEAD_R: 9,
    RAMP_H: 14,
    CRATE_H: 26,
    PLAT_H: 26,
    LOW_WALL_H: 30,
    TALL_BOX_H: 48,
    WALL_H: 72,
    TOWER_H: 120,
    ARCH_BOT: 48,
    ARCH_TOP: 92,
    GRAVITY: 720,
    JUMP_VEL: 285,
    PITCH_LIMIT: 1.05,
    SPEED: 205,
    CROUCH_SPEED: 112,
    BASE_HP: 100,
    UNDERDOG_ARMOR: 25,
    DRAW_COOLDOWN_SEC: 0.4,
    PLANT_SEC: 2.0,
    DEFUSE_SEC: 3.0,
    C4_SITE_RADIUS: 118,
    C4_DEFUSE_RADIUS: 88,
    C4_PICKUP_RADIUS: 44,
    DROP_PICKUP_R: 42,
    DROP_LOCK_SEC: 0.55,
    LOOT_RESTOCK_SEC: 18,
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
    { id: 'knife', idx: 0, slot: 'melee', name: 'Карандаш-Нож', short: 'Нож', price: 0, dmg: 54, backDmg: 110, headMult: 1.4, fireInterval: 0.42, mag: 0, reloadSec: 0, spread: 0.01, moveSpread: 0.01, kick: 0.008, pellets: 1, range: 64, zoom: 1, speedMult: 1.12, auto: true, melee: true, color: '#475569' },
    { id: 'pistol', idx: 1, slot: 'secondary', name: 'Ручка-Пистолет', short: 'Пистол', price: 0, dmg: 22, headMult: 2.2, fireInterval: 0.19, mag: 12, reloadSec: 1.15, spread: 0.018, moveSpread: 0.03, kick: 0.018, pellets: 1, range: 1100, zoom: 1, speedMult: 1.04, auto: false, color: '#2563eb' },
    { id: 'deagle', idx: 2, slot: 'secondary', name: 'Дигл-Маркер', short: 'Дигл', price: 550, dmg: 46, headMult: 2.35, fireInterval: 0.36, mag: 7, reloadSec: 1.35, spread: 0.014, moveSpread: 0.068, kick: 0.038, pellets: 1, range: 1400, zoom: 1, speedMult: 1.02, auto: false, color: '#64748b' },
    { id: 'smg', idx: 3, slot: 'primary', name: 'ПП-Скрепка', short: 'ПП', price: 750, dmg: 18, headMult: 1.9, fireInterval: 0.075, mag: 32, reloadSec: 1.3, spread: 0.026, moveSpread: 0.028, kick: 0.011, pellets: 1, range: 960, zoom: 1, speedMult: 1.06, auto: true, color: '#0284c7' },
    { id: 'shotgun', idx: 4, slot: 'primary', name: 'Степлер-Дробовик', short: 'Степлер', price: 900, dmg: 14, headMult: 1.8, fireInterval: 0.65, mag: 8, reloadSec: 1.55, spread: 0.086, moveSpread: 0.024, kick: 0.048, pellets: 7, range: 540, zoom: 1, speedMult: 0.98, auto: false, color: '#b45309' },
    { id: 'ak', idx: 5, slot: 'primary', name: 'АК-Карандаш', short: 'АК', price: 1200, dmg: 27, headMult: 2.5, fireInterval: 0.11, mag: 30, reloadSec: 1.45, spread: 0.015, moveSpread: 0.044, kick: 0.022, pellets: 1, range: 1500, zoom: 1, speedMult: 0.96, auto: true, color: '#1e293b' },
    { id: 'm4', idx: 6, slot: 'primary', name: 'М4-Транспортир', short: 'М4', price: 1350, dmg: 24, headMult: 2.3, fireInterval: 0.095, mag: 30, reloadSec: 1.35, spread: 0.01, moveSpread: 0.03, kick: 0.016, pellets: 1, range: 1550, zoom: 1, speedMult: 0.97, auto: true, color: '#0f766e' },
    { id: 'awp', idx: 7, slot: 'primary', name: 'AWP-Рейсшина', short: 'AWP', price: 1900, dmg: 88, headMult: 2.2, fireInterval: 1.15, mag: 5, reloadSec: 2.05, spread: 0.002, unscopedSpread: 0.095, moveSpread: 0.105, kick: 0.064, pellets: 1, range: 2200, zoom: 1.75, speedMult: 0.9, auto: false, color: '#15803d' }
  ];

  const FPS_WEAPONS_BY_ID = Object.fromEntries(FPS_WEAPONS.map(w => [w.id, w]));
  const FPS_GG_LADDER = [5, 6, 3, 4, 7, 2, 1, 0]; // AK -> M4 -> SMG -> Shotgun -> AWP -> Deagle -> Pistol -> Knife

  const FPS_SHOP_ITEMS = [
    { id: 'smg', kind: 'weapon', wIdx: 3, price: 750, name: 'ПП-Скрепка', icon: '', desc: 'Скорострельный' },
    { id: 'shotgun', kind: 'weapon', wIdx: 4, price: 900, name: 'Степлер', icon: '', desc: '7 дробин вблизи' },
    { id: 'ak', kind: 'weapon', wIdx: 5, price: 1200, name: 'АК-Карандаш', icon: '', desc: 'Мощный ваншот в голову' },
    { id: 'm4', kind: 'weapon', wIdx: 6, price: 1350, name: 'М4-Транспортир', icon: '', desc: 'Высокая точность' },
    { id: 'awp', kind: 'weapon', wIdx: 7, price: 1900, name: 'AWP-Рейсшина', icon: '', desc: 'Снайперка 1.75x зум' },
    { id: 'deagle', kind: 'weapon', wIdx: 2, price: 550, name: 'Дигл-Маркер', icon: '', desc: 'Тяжёлый пистолет' },
    { id: 'pistol', kind: 'weapon', wIdx: 1, price: 200, name: 'Ручка-Пистолет', icon: '', desc: 'Быстрая пистолетка' },
    { id: 'armor', kind: 'armor', amt: 50, price: 450, name: 'Тетрадь-Броня +50', icon: '[Щит]', desc: 'Поглощает 35% урона' },
    { id: 'armor_heavy', kind: 'armor', amt: 100, price: 750, name: 'Кевлар-Обложка +100', icon: '', desc: 'Полная броня 100[Щит]' },
    { id: 'he', kind: 'nade', nIdx: 0, price: 300, name: 'HE-Граната', icon: '', desc: 'Осколочная до 78 урона' },
    { id: 'smoke', kind: 'nade', nIdx: 1, price: 250, name: 'Дымовая', icon: '', desc: 'Скрывает позицию 5.5с' },
    { id: 'flash', kind: 'nade', nIdx: 2, price: 200, name: 'Флешка', icon: '[!]', desc: 'Ослепляет врагов' }
  ];

  const FPS_GRENADES = [
    { id: 'he', idx: 0, name: 'HE-Граната', icon: '', fuse: FPS_CONST.NADE_HE_FUSE, radius: 195, maxDmg: 78, color: '#dc2626' },
    { id: 'smoke', idx: 1, name: 'Дымовая', icon: '', fuse: FPS_CONST.NADE_SMOKE_FUSE, radius: FPS_CONST.NADE_SMOKE_R, life: FPS_CONST.NADE_SMOKE_LIFE, color: '#64748b' },
    { id: 'flash', idx: 2, name: 'Флешка', icon: '[!]', fuse: FPS_CONST.NADE_FLASH_FUSE, radius: 360, dur: FPS_CONST.NADE_FLASH_DUR, color: '#facc15' }
  ];

  const FPS_WEAPON_SKINS = [
    { id: 'classic', idx: 0, name: 'Заводской', tag: 'Классика', base: '#334155', sec: '#92400e', accent: '#cbd5e1', ink: '#0f172a', pattern: 'classic' },
    { id: 'asiimov', idx: 1, name: 'Азимов', tag: 'Sci-Fi', base: '#f8fafc', sec: '#f97316', accent: '#0f172a', ink: '#0f172a', pattern: 'asiimov' },
    { id: 'dragon', idx: 2, name: 'Драгон Лор', tag: 'Легенда', base: '#ca8a04', sec: '#991b1b', accent: '#fef08a', ink: '#1e1b4b', pattern: 'dragon' },
    { id: 'hyper', idx: 3, name: 'Гиперзверь', tag: 'Арт', base: '#1e1b4b', sec: '#ec4899', accent: '#22d3ee', ink: '#facc15', pattern: 'hyper' },
    { id: 'printstream', idx: 4, name: 'Поток инфы', tag: 'Перламутр', base: '#f8fafc', sec: '#1e293b', accent: '#38bdf8', ink: '#f472b6', pattern: 'print' },
    { id: 'neon', idx: 5, name: 'Неон-Рейдер', tag: 'Кибер', base: '#0f172a', sec: '#db2777', accent: '#22d3ee', ink: '#e2e8f0', pattern: 'neon' },
    { id: 'fade', idx: 6, name: 'Градиент', tag: 'Fade', base: '#facc15', sec: '#f43f5e', accent: '#7e22ce', ink: '#0f172a', pattern: 'fade' },
    { id: 'gold', idx: 7, name: 'Хохлома VIP', tag: 'Золото', base: '#eab308', sec: '#78350f', accent: '#fef08a', ink: '#b91c1c', pattern: 'gold' }
  ];
  const FPS_SKINS_BY_ID = Object.fromEntries(FPS_WEAPON_SKINS.map(s => [s.id, s]));

  // CS recoil spray patterns: [pitchLiftRad, yawShiftRad] per shot step
  const FPS_SPRAY_PATTERNS = {
    1: [[0.018, 0], [0.034, -0.004], [0.048, 0.005], [0.060, -0.008], [0.070, 0.008]],
    2: [[0.036, 0], [0.072, 0.009], [0.105, -0.012], [0.130, 0.016], [0.145, -0.020]],
    3: [
      [0.010, 0], [0.022, 0.003], [0.036, 0.008], [0.052, 0.014], [0.068, 0.010],
      [0.082, -0.004], [0.094, -0.018], [0.104, -0.028], [0.112, -0.020], [0.118, -0.004],
      [0.122, 0.016], [0.125, 0.032], [0.127, 0.024], [0.128, 0.006], [0.129, -0.018],
      [0.130, -0.034], [0.130, -0.026], [0.130, 0.008], [0.130, 0.028], [0.130, 0.012]
    ],
    4: [[0.055, 0], [0.095, 0.010], [0.125, -0.015]],
    5: [
      [0.016, 0.001], [0.034, 0.003], [0.056, 0.006], [0.082, 0.012], [0.108, 0.020],
      [0.132, 0.024], [0.150, 0.018], [0.164, 0.004], [0.172, -0.016], [0.176, -0.038],
      [0.178, -0.056], [0.179, -0.062], [0.179, -0.048], [0.178, -0.020], [0.176, 0.014],
      [0.175, 0.044], [0.175, 0.064], [0.176, 0.056], [0.178, 0.032], [0.180, -0.006],
      [0.181, -0.036], [0.181, -0.054], [0.180, -0.040], [0.179, 0.004], [0.179, 0.038]
    ],
    6: [
      [0.012, 0.001], [0.026, 0.002], [0.042, 0.005], [0.060, 0.009], [0.078, 0.014],
      [0.096, 0.016], [0.112, 0.010], [0.124, -0.006], [0.132, -0.024], [0.136, -0.038],
      [0.138, -0.044], [0.139, -0.032], [0.138, -0.012], [0.137, 0.014], [0.136, 0.034],
      [0.136, 0.042], [0.137, 0.028], [0.138, 0.004], [0.139, -0.022], [0.139, -0.036]
    ],
    7: [[0.075, 0]]
  };

  function getSprayOffset(wIdx, step) {
    const pat = FPS_SPRAY_PATTERNS[wIdx];
    if (!pat || !pat.length || step <= 0) return [0, 0];
    return pat[Math.min(pat.length - 1, Math.max(0, Math.floor(step) - 1))];
  }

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
    list.forEach((p) => { teamsById[p.id] = ctIds.has(p.id) ? 'CT' : 'T'; });
    const ctCount = ctIds.size, tCount = tIds.size;
    return { teamsById, ctCount, tCount, underdogTeam: ctCount < tCount ? 'CT' : (tCount < ctCount ? 'T' : null) };
  }

  return { FPS_CONST, FPS_WEAPONS, FPS_WEAPONS_BY_ID, FPS_GG_LADDER, FPS_SHOP_ITEMS, FPS_GRENADES, FPS_WEAPON_SKINS, FPS_SKINS_BY_ID, FPS_SPRAY_PATTERNS, getSprayOffset, FPS_MAP_LAYOUT, ...fpsMaps, splitFpsTeams };
});
