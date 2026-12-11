(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilPartyGameModes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 'mk_fight',
      icon: '',
      name: 'Турнир Файтинг 2D',
      tag: 'Верх + Нижн. сетка',
      desc: 'Мортал Комбат в карандашной штриховке! Выбор бойца, суперприёмы, парирование и турнирная сетка с нижней!',
      subTitleHtml: '2D Турнир Файтинг · Выбирай героя со скиллами и дерись до 2 побед — <b>первый вылетевший из нижней сетки заказывает!</b>',
      controlsHint: [
        '<b>A/D + W/S</b> — Ходить, прыгать и приседать · <b>[Пробел]</b> — Блок (первые 0.18с — Парирование!)',
        '<b>[J / ЛКМ]</b> — Комбо-удар · <b>[K / ПКМ]</b> — Тяжёлый апперкот',
        '<b>[E] и [Q]</b> — 2 уникальных спецатака бойца (Гарпун, Лёд, Молния, Сотряс, Веер, Вампир)',
        '<b>Турнир Double Elimination:</b> верхняя + нижняя сетка + Гранд-Финал (свободные смотрят лайв!)'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Турнир:',
      lobbySelector: 'mkFighters',
      selectorTitle: 'Выбери бойца и его скиллы (6)',
      randomBtnText: 'Случайный боец',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'ТУРНИР МК 2D', goText: 'БОЙ!', tipHtml: 'Бей <b>[J/K]</b>, ставь блок <b>[Пробел]</b> и жги спецатаки <b>[E/Q]</b>!' }
    },
    {
      id: 'football',
      icon: '',
      name: 'Аниме-Футбол',
      tag: 'Скиллы + Стволы',
      desc: 'Rematch + Blue Lock + хаос! Ножи-перехваты, стан-револьверы, вратари и эго-удары!',
      subTitleHtml: '2.5D Аниме-Футбол · Забивай кручёными, отбирай ножом и сбивай снайперски — <b>проигравшие заказывают!</b>',
      controlsHint: [
        '<b>WASD / Стрелки</b> — Бег и магнитный дриблинг · <b>Мышь + ЛКМ</b> — Пас / Удар',
        '<b>[E] Нож-Отбор</b> — Рывок с клинком выбивает мяч у соперника',
        '<b>[Q / ПКМ] Револьвер</b> — Стан пулей по врагу в разбеге',
        '<b>[Пробел] Эго-Скилл</b> — Метеор-удар x1.65 / Призрачный рывок / Магнит мяча!'
      ],
      defaultDuration: 75,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Матч:',
      lobbySelector: 'none',
      selectorTitle: 'Эго-скилл выдаётся на поле — 2 команды + вратари!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'АНИМЕ-ФУТБОЛ', goText: 'НА ПОЛЕ!', tipHtml: 'Бей <b>ЛКМ</b>, руби <b>[E]</b>, стреляй <b>[Q]</b>, жги эго <b>[Пробел]</b>!' }
    },
    {
      id: 'mind_luck',
      icon: '',
      name: 'Разум и Удача',
      tag: 'Логика + Лак',
      desc: 'Без реакции и кликера! Побеждай просчётом (Кейнс 0.8x, карты, грабёж) — или сорви джекпот слепой удачей!',
      subTitleHtml: 'Разум и Удача · Читай людей и считай карты — или тычь Слепой Сейф на удачу — <b>крайний заказывает!</b>',
      controlsHint: [
        '<b>0 механического скилла:</b> 6 раундов чистой теории игр и шансов (Финал x2!)',
        '<b>Умный путь:</b> Среднее × 0.8 без дублей, Союз vs 1 Вор, Подсчёт колоды [2..10]',
        '<b>Везучий путь:</b> Тайный джекпот +8, Слепой Сейф +13, Точная карта +13!',
        '<b>Анти-чит:</b> все ставки скрыты до секунды вскрытия карт!'
      ],
      defaultDuration: 75,
      defaultRounds: 6,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Одинаковые шансы — решает мозг или дикая удача!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'РАЗУМ И УДАЧА', goText: 'ДУМАЙ!', tipHtml: 'Просчитай стол — или поставь на слепой джекпот!' }
    }
  ];
});
