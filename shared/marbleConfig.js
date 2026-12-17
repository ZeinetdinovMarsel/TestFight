(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilMarbleConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MARBLE_CFG = {
    TRACK_W: 880,
    TRACK_H: 20250,
    VIEW_W: 1120,
    VIEW_H: 660,
    FINISH_Y: 19940,
    BALL_R: 13,
    GRAVITY: 540,
    TERM_VY: 295,
    ROLL_SEC: 3.6,
    PROFIT_SEC: 3.8,
    MAX_RACE_SEC: 150,
    ENERGY_MAX: 100,
    ENERGY_REGEN: 8.8
  };

  const MARBLE_PROFIT_RULES = [
    { id: 'max', name: 'Максимум', short: 'Больше — круче!', desc: 'Чем ближе твоё число к 100, тем сильнее бонус и скиллы!' },
    { id: 'min', name: 'Минимум', short: 'Меньше — круче!', desc: 'Чем ближе твоё число к 0, тем выше твой Профит!' },
    { id: 'near50', name: 'Сердцевина 50', short: 'Ближе к 50!', desc: 'Ровно 50 — джекпот! Чем ближе к центру, тем мощнее скиллы!' },
    { id: 'far50', name: 'Края Бездны', short: 'Дальше от 50!', desc: 'Края 0 и 100 рулят — середина 50 получает меньше всего!' },
    { id: 'digit_sum', name: 'Сумма цифр', short: 'Сумма цифр числа!', desc: 'Сложи обе цифры (89 -> 17 круче 91 -> 10)!' },
    { id: 'near_avg', name: 'Голос Толпы', short: 'Ближе к среднему!', desc: 'Побеждает тот, чьё число ближе к среднему всех участников!' },
    { id: 'far_avg', name: 'Белая Ворона', short: 'Дальше от среднего!', desc: 'Будь дальше всех от среднего числа игроков и забери корону!' },
    { id: 'near_target', name: 'Тайная Цель', short: 'Ближе к цели T!', desc: 'Выпадает цель от 14 до 86 — кто ближе, того и Профит!' }
  ];

  const MARBLE_RULES_BY_ID = Object.fromEntries(MARBLE_PROFIT_RULES.map(r => [r.id, r]));

  const MARBLE_SKILLS = {
    impulse: { id: 'impulse', key: 'Пробел / Q', name: 'Рывок', cost: 24, cd: 3.4, desc: 'Импульс в сторону курсора / ветки развилки' },
    blast: { id: 'blast', key: 'ЛКМ / 1', name: 'Чернила', cost: 30, cd: 4.5, desc: 'Взрыв в точке клика (толкает врагов или себя)' },
    shield: { id: 'shield', key: 'E / 2', name: 'Щит-Броня', cost: 28, cd: 6.8, desc: 'Щит от слизи/ловушек + ускорение падения' },
    sabotage: { id: 'sabotage', key: 'ПКМ / R', name: 'Заслонка', cost: 32, cd: 6.0, desc: 'Переключить ближайшую развилку или вентилятор!' }
  };

  function digitSum(v) {
    const n = Math.max(0, Math.min(100, Math.round(v)));
    if (n === 100) return 1;
    return Math.floor(n / 10) + (n % 10);
  }

  function computeBadness(val, ruleId, target, avg) {
    if (ruleId === 'max') return 100 - val;
    if (ruleId === 'min') return val;
    if (ruleId === 'near50') return Math.abs(val - 50);
    if (ruleId === 'far50') return 50 - Math.abs(val - 50);
    if (ruleId === 'digit_sum') return 18 - digitSum(val);
    if (ruleId === 'near_avg') return Math.abs(val - avg);
    if (ruleId === 'far_avg') return -Math.abs(val - avg);
    return Math.abs(val - target);
  }

  function evaluateProfitScores(players, ruleId, target) {
    if (!players || !players.length) return [];
    const avg = players.reduce((s, p) => s + p.roll, 0) / players.length;
    const raw = players.map(p => ({ p, bad: computeBadness(p.roll, ruleId, target, avg) }));
    const minBad = Math.min(...raw.map(x => x.bad));
    const shifted = raw.map(x => ({ ...x, d: x.bad - minBad }));
    const spanFixed = { max: 100, min: 100, near50: 50, far50: 50, digit_sum: 18 }[ruleId]
      || Math.max(12, ...shifted.map(x => x.d));
    const maxActual = Math.max(1, ...shifted.map(x => x.d));

    const sorted = [...shifted].sort((a, b) => a.d - b.d || b.p.roll - a.p.roll);
    const n = sorted.length;
    const rankById = new Map();
    sorted.forEach((item, idx) => rankById.set(item.p.id, idx));

    return players.map(p => {
      const entry = shifted.find(x => x.p.id === p.id);
      const rankIdx = rankById.get(p.id) || 0;
      const denom = Math.max(spanFixed * 0.65, maxActual);
      const absClose = Math.max(0, Math.min(1, 1 - (entry.d / Math.max(1, denom))));
      const rankScore = n > 1 ? 1 - (rankIdx / (n - 1)) : 1;
      const norm = Number(Math.max(0, Math.min(1, 0.65 * absClose + 0.35 * rankScore)).toFixed(3));
      return {
        id: p.id,
        profitRank: rankIdx + 1,
        profitNorm: norm,
        skillMult: Number((0.55 + 0.95 * norm).toFixed(2)),
        speedBonus: Number((1.02 + 0.09 * norm).toFixed(3)),
        kbResist: Number((0.06 + 0.24 * norm).toFixed(2)),
        startEnergy: Math.round(35 + 65 * norm),
        startShields: norm >= 0.72 ? 3 : (norm >= 0.35 ? 2 : 1)
      };
    });
  }

  return {
    MARBLE_CFG,
    MARBLE_PROFIT_RULES,
    MARBLE_RULES_BY_ID,
    MARBLE_SKILLS,
    computeBadness,
    evaluateProfitScores
  };
});
