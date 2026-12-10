(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilDerbyConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DERBY_CFG = {
    TOTAL_ROUNDS: 4,
    BET_SEC: 5.0,
    RACE_SEC: 6.8,
    PAYOUT_SEC: 2.3,
    TIE_SEC: 2.3,
    TRACK_LEN: 1000
  };

  const DERBY_RACERS = [
    { id: 'snail', icon: '', name: 'Улитка-Турбо', color: '#38bdf8', desc: 'Обычный рандом, иногда телепортируется' },
    { id: 'cockroach', icon: '', name: 'Таракан Вася', color: '#f97316', desc: 'Бегает зигзагами на чистой панике' },
    { id: 'duck', icon: '', name: 'Утка-Берсерк', color: '#eab308', desc: 'Может остановиться поесть хлеба' },
    { id: 'hedgehog', icon: '', name: 'Ёж на Скейте', color: '#ec4899', desc: 'Колется, но резко ускоряется' },
    { id: 'turtle', icon: '', name: 'Нитро-Черепаха', color: '#22c55e', desc: 'Любит внезапный реактивный чих' }
  ];

  const DERBY_TOKENS = {
    pepper: { id: 'pepper', icon: '', name: 'Турбо-перец', kind: 'buff', desc: '+130 скорость на 1.0с (+1 зв. за Топ-2)' },
    skate: { id: 'skate', icon: '', name: 'Скейт', kind: 'buff', desc: 'Иммунитет ко сну + рывок (+1 зв. за Топ-2)' },
    banana: { id: 'banana', icon: '', name: 'Банан', kind: 'sabotage', desc: 'Откат бегуна на -85 (+1 зв. за подставу)' },
    sleep: { id: 'sleep', icon: '', name: 'Снотворное', kind: 'sabotage', desc: 'Сон 1.1с прямо на дорожке (+1 зв. за подставу)' },
    swap1: { id: 'swap1', icon: '', name: 'Магнит-свап', kind: 'chaos', desc: 'Меняет бегуна с лидером (+1 зв. за шоу)' },
    kinder: { id: 'kinder', icon: '', name: 'Киндер-сюрприз', kind: 'chaos', desc: '60% мега-чих / 40% паутина (+1 зв.)' }
  };

  const DERBY_ROUND_MODS = [
    { id: 'clean', name: 'Чистая тетрадь', desc: 'Обычный безумный забег 5 зверей!' },
    { id: 'ink_ice', name: 'Клякса-гололёд', desc: 'Усиленные бананы и скейты на дорожках!' },
    { id: 'ufo_party', name: 'НЛО над партой', desc: 'Тарелка чаще меняет местами лидеров и аутсайдеров!' },
    { id: 'golden', name: '[x2] ЗОЛОТОЙ ЗАБЕГ x2!', desc: 'Все награды за места и токены удвоены!' }
  ];

  const DERBY_PLACE_POINTS = [5, 3, 2, 1, 0];

  return { DERBY_CFG, DERBY_RACERS, DERBY_TOKENS, DERBY_ROUND_MODS, DERBY_PLACE_POINTS };
});
