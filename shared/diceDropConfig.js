(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilDiceDropConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DICE_DROP_CFG = {
    COLS: 7,
    ROWS: 5,
    START_STARS: 6,
    MATCH_SEC: 55,
    TELEGRAPH_SEC: 1.18,
    LINGER_SEC: 1.08,
    PLAYER_SPEED: 3.15,
    DASH_SPEED: 6.5,
    DASH_DUR: 0.24,
    DASH_CD: 1.75,
    TIE_SEC: 2.5
  };

  const DICE_EVENTS = {
    1: { face: 1, id: 'lightning', name: 'Грань 1: Шторм молний!', color: '#facc15', desc: '9 быстрых разрядов бьют по арене!' },
    2: { face: 2, id: 'pitfall',   name: 'Грань 2: Обвал пола!', color: '#475569', desc: '6 плиток рушатся в бездну!' },
    3: { face: 3, id: 'monsters',  name: 'Грань 3: Стая монстров!', color: '#7c3aed', desc: '4 быстрых охотника выпрыгивают из куба!' },
    4: { face: 4, id: 'ink_wave',  name: 'Грань 4: Мега-клякса!', color: '#2563eb', desc: 'Ударная волна и 8 скользких луж!' },
    5: { face: 5, id: 'mini_dice', name: 'Грань 5: Метеоритный град!', color: '#ef4444', desc: '11 тяжёлых мини-кубиков с неба!' },
    6: { face: 6, id: 'jackpot',   name: 'Грань 6: Бешеный куш!', color: '#f59e0b', desc: 'Звёздный дождь и мгновенный следующий бросок!' }
  };

  function diceGridToScreen(gx, gy, z = 0) {
    const cx = DICE_DROP_CFG.COLS * 0.5;
    const cy = DICE_DROP_CFG.ROWS * 0.5;
    const dx = gx - cx;
    const dy = gy - cy;
    return {
      x: 560 + dx * 102 - dy * 18,
      y: 368 + dy * 72 - z * 54
    };
  }

  return { DICE_DROP_CFG, DICE_EVENTS, diceGridToScreen };
});
