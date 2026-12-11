(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilMindLuckConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MIND_CFG = {
    TOTAL_ROUNDS: 6,
    START_STARS: 8,
    PICK_SEC: 10.5,
    REVEAL_SEC: 3.4,
    TIE_SEC: 2.4
  };

  const MIND_ROUND_TYPES = {
    beauty: {
      id: 'beauty', name: 'Среднее × 0.8 + Джекпот',
      rule: 'Ум: выбери 0..100 ближе всех к (Среднее × 0.8). Дубли сгорают! Удача: тайное число тоже даёт +8!'
    },
    heist: {
      id: 'heist', name: 'Союз, Грабеж или Слепой Сейф',
      rule: 'Ум: читай блеф стола (Мир vs 1 Вор). Удача: Сейф 100% рандом до +13 зв.!'
    },
    deck: {
      id: 'deck', name: 'Подсчёт Колоды (2–10)',
      rule: 'Ум: посчитай открытые карты [2..10] и угадай <=5 или >=7! Удача: угадай точное число за +13!'
    }
  };

  return { MIND_CFG, MIND_ROUND_TYPES };
});
