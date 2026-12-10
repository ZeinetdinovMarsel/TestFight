(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFpsGameModes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 'fps',
      icon: '',
      name: 'Контра-Тетрадь 3D',
      tag: 'КС + Закуп',
      desc: 'Классика 1-го лица (CT vs T): экономика $, магазин [B], выброс пушки [Q], C4 на A/B и 4 карты!',
      subTitleHtml: ' КС 1-го лица · Закуп на <b>[B]</b> · Деление лобби на <b>Синих (CT)</b> и <b>Красных (T)</b> · Проигравшая сторона заказывает!',
      controlsHint: [
        '<b>[B] Магазин</b> (пистолетка $800 → $ за киллы и раунды) · <b>[Q]</b> Выбросить ствол · <b>[E]</b> C4 / Взять пушку',
        '<b>[1]</b> Основное · <b>[2]</b> Пистолет · <b>[3]</b> Нож · <b>[4–6 / G]</b> Гранаты · <b>[R]</b> Перезарядка',
        '<b>Мышь / [ / ]</b> — Прицел и сенса · <b>ПКМ</b> — Зум AWP · <b>WASD + Space + Shift</b>',
        '<b>Даст 2 · Офис · Мираж · Кеш:</b> 4 карты! Выжившие переносят пушки в следующий раунд!'
      ],
      defaultDuration: 90,
      defaultRounds: 2,
      roundsRange: [2, 3],
      roundsLabel: 'До побед:',
      lobbySelector: 'none',
      selectorTitle: 'Автоделение лобби пополам (CT vs T)',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'ЗАКУП!', tipHtml: 'Жми <b>[B]</b> чтобы купить ствол/броню! <b>[Q]</b> выбросить, <b>[E]</b> C4!' }
    },
    {
      id: 'fps_dm',
      icon: '',
      name: 'Дезматч 3D',
      tag: 'FFA 1-е лицо',
      desc: 'Каждый сам за себя с быстрым респавном, бесплатным выбором оружия [B], гранатами и рандом-картами!',
      subTitleHtml: ' Дезматч 3D (FFA) · Бесплатный выбор пушек <b>[B]</b> · Респавн + гранаты — <b>последний заказывает!</b>',
      controlsHint: [
        '<b>Все против всех:</b> мгновенный респавн + щит 1.5с · <b>[B]</b> Сменить пушку в любой момент',
        '<b>[1]</b> Основное · <b>[2]</b> Пистолет · <b>[3]</b> Нож · <b>[4–6 / G]</b> Гранаты · <b>[Q]</b> Выбросить',
        '<b>Мышь / [ / ]</b> — Прицел и сенса · <b>WASD + Space + Shift</b>',
        '<b>90 секунд мясорубки:</b> кто на дне таблицы — оплачивает еду!'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайная из 4 карт · Каждый сам за себя',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'МОЧИ!', tipHtml: 'Смени пушку на <b>[B]</b> · <b>[G]</b> быстрая граната · <b>[Q]</b> выбросить!' }
    },
    {
      id: 'fps_gg',
      icon: '',
      name: 'Ган Гейм 3D',
      tag: 'Гонка стволов',
      desc: 'Гонка вооружений от АК и AWP до финала на Ноже! Каждый фраг апает пушку, нож откатывает врага!',
      subTitleHtml: ' Ган Гейм 3D · Пройди <b>8 уровней оружия до Ножа</b> быстрее всех — <b>отстающий заказывает!</b>',
      controlsHint: [
        '<b>Лестница 8 стволов:</b> АК → М4 → ПП → Степлер → AWP → Дигл → Пистолет → <b>Финальный Нож!</b>',
        '<b>Режь ножом [3]:</b> удар в спину ваншотит и <b>откатывает врага на 1 уровень назад!</b>',
        '<b>Мгновенный респавн:</b> 1.8с + щит 1.3с · Закупка отключена — решает чистый скилл!',
        '<b>Победа на 8/8:</b> кто последним остался внизу таблицы — заказывает еду!'
      ],
      defaultDuration: 120,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Гонка вооружений (8 уровней на случайной карте)',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'ГОНКА!', tipHtml: 'Убивай чтобы открыть следующий ствол! Финальный фраг — на <b>Ноже [3]</b>!' }
    },
    {
      id: 'fps_loot',
      icon: '',
      name: 'Битва за Стволы 3D',
      tag: 'Лут на карте',
      desc: 'Стартуешь только с Ножом! Пушки, броня, аптечки и гранаты разбросаны по всей карте — найди и выживи!',
      subTitleHtml: ' Битва за Стволы 3D · Ищи пушки на карте · Подбирай <b>[E]</b> и выкидывай <b>[Q]</b> — <b>последний платит!</b>',
      controlsHint: [
        '<b>Старт только с Ножом [3]:</b> беги к разбросанным по карте АК, M4, AWP, Степлерам, броне и аптечкам!',
        '<b>[E]</b> — Взять/поменять ствол (или автоподбор в пустой слот) · <b>[Q]</b> — Выбросить ствол',
        '<b>Обновление сбросов:</b> каждые 18с по всей карте спавнятся новые припасы и пушки!',
        '<b>90 секунд выживания:</b> кто набрал меньше всех очков — заказывает еду!'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный лут по всей карте · Старт с ножом',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'ЛУТАЙ!', tipHtml: 'Беги за стволом на полу! <b>[Q]</b> выбросить пушку · <b>[E]</b> обменять!' }
    },
    {
      id: 'fps_infect',
      icon: '',
      name: 'Чернильный Вирус 3D',
      tag: 'Вирус 3D',
      desc: 'Один нулевой мутант против выживших! Убитый выживший переходит на сторону вируса!',
      subTitleHtml: 'Чернильный Вирус 3D · Выживай до конца таймера или заражай других — <b>меньше всех очков заказывает!</b>',
      controlsHint: [
        '<b>Выжившие (CT):</b> случайный ствол + пистолет + флешка! +4 очка каждую секунду и бонус за победу!',
        '<b>Мутанты (T):</b> быстрый бег (+15%) + когти + 210 HP! Заражение приносит <b>+120 очков и лечение!</b>',
        '<b>Быстрый респавн мутантов (1.6с):</b> вирус давит числом!',
        '<b>Итог через 80с:</b> или когда падёт последний выживший — аутсайдер оплачивает заказ!'
      ],
      defaultDuration: 80,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Выживание на случайной CS-карте (1 мутант vs все)',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '', goText: 'ЗАРАЖЕНИЕ!', tipHtml: 'Берегитесь первого мутанта — его удары превращают в заражённого!' }
    }
  ];
});
