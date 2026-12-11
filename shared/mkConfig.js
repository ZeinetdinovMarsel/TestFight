(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilMkConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MK_CONST = {
    W: 1120,
    H: 660,
    LEFT_X: 90,
    RIGHT_X: 1030,
    FLOOR_Y: 505,
    GRAVITY: 1750,
    JUMP_VEL: -660,
    ROUND_SEC: 24,
    ROUNDS_TO_WIN: 2,
    INTERMISSION_SEC: 4
  };

  const MK_FIGHTERS = [
    {
      id: 'scorpion', name: 'Скорпион-Штрих', tag: 'Гарпун + Огонь', color: '#f59e0b', hat: 'ninja_hood',
      hp: 110, speed: 295, dmgMult: 1.0,
      sp1: { name: 'Цепь-Гарпун [E]', cd: 3.4, kind: 'pull' },
      sp2: { name: 'Дыхание Огня [Q]', cd: 4.5, kind: 'flame' }
    },
    {
      id: 'subzero', name: 'Мороз-Эскиз', tag: 'Лёд + Подкат', color: '#0284c7', hat: 'ninja_mask',
      hp: 118, speed: 275, dmgMult: 0.96,
      sp1: { name: 'Ледяной Шар [E]', cd: 4.2, kind: 'freeze' },
      sp2: { name: 'Ледяной Подкат [Q]', cd: 3.6, kind: 'slide' }
    },
    {
      id: 'raiden', name: 'Рэйден-Молния', tag: 'Гром + Телепорт', color: '#6366f1', hat: 'straw_hat',
      hp: 105, speed: 305, dmgMult: 1.02,
      sp1: { name: 'Разряд с Неба [E]', cd: 3.8, kind: 'sky_bolt' },
      sp2: { name: 'Телепорт-Удар [Q]', cd: 4.4, kind: 'teleport' }
    },
    {
      id: 'jax', name: 'Титан-Джакс', tag: '130 HP + Сотряс', color: '#dc2626', hat: 'gauntlets',
      hp: 132, speed: 255, dmgMult: 1.12,
      sp1: { name: 'Сейсмик-Волна [E]', cd: 4.0, kind: 'quake' },
      sp2: { name: 'Стальной Бросок [Q]', cd: 4.2, kind: 'rush' }
    },
    {
      id: 'kitana', name: 'Китана-Тень', tag: 'Вееры + Рывок', color: '#ec4899', hat: 'headband',
      hp: 104, speed: 315, dmgMult: 0.98,
      sp1: { name: 'Веер-Бумеранг [E]', cd: 3.2, kind: 'fan' },
      sp2: { name: 'Вихрь-Кик [Q]', cd: 3.6, kind: 'air_kick' }
    },
    {
      id: 'shang', name: 'Шан-Чернила', tag: 'Вампир + Взрыв', color: '#7c3aed', hat: 'crown_ink',
      hp: 112, speed: 285, dmgMult: 1.0,
      sp1: { name: 'Сфера Вампира [E]', cd: 3.9, kind: 'lifesteal' },
      sp2: { name: 'Клякса-Взрыв [Q]', cd: 4.3, kind: 'burst' }
    }
  ];

  const MK_FIGHTERS_BY_ID = Object.fromEntries(MK_FIGHTERS.map(f => [f.id, f]));

  return { MK_CONST, MK_FIGHTERS, MK_FIGHTERS_BY_ID };
});
