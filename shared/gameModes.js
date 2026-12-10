(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilGameModes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GAME_MODES = [
    {
      id: 'arena',
      icon: '⚔️',
      name: 'Перестрелка на Арене',
      tag: 'Скилл',
      desc: 'Быстрая схватка на 15 пушках и прокачкой! Кто последний — заказывает.',
      subTitleHtml: 'Быстрая катка ~90 сек · Кто последний по очкам — <b>тот заказывает!</b>',
      controlsHint: [
        '<b>WASD</b> — Бег · <b>ЛКМ</b> — Прицел и огонь',
        '<b>Пробел / ПКМ</b> — Рывок (уворот)',
        '<b>[E]</b> — Спецприём пушки · <b>[Q]</b> — Отразить пули',
        '<b>[1–4]</b> — Живая прокачка (+бонус на 5/5)'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: [1, 3],
      roundsLabel: 'Раунды:',
      lobbySelector: 'weapons',
      selectorTitle: 'Выберите персонажа (24)',
      randomBtnText: '🎲 Случайный герой',
      defaultMap: { w: 1320, h: 780 },
      paperStyle: 'grid',
      hud: { bottomBar: 'hudBottom', showMiniBoard: true, showLeaderBar: true, allowTouchLayer: true },
      countdown: { emoji: '✏️ ⚔️ ✏️', goText: 'БОЙ!', tipHtml: 'Используйте <b>[E]</b> спецприём, <b>[Q]</b> отражение пуль и <b>[Пробел]</b> рывок!' }
    },
    {
      id: 'autobattle',
      icon: '🤖',
      name: 'Автобой на Выживание',
      tag: 'Роли 15',
      desc: 'Раунд за раундом: кто остался без очков — идёт дальше. В финале 1×1 проигравший платит!',
      subTitleHtml: 'Оригинальный автобой · Проигравший в Финале — <b>тот заказывает!</b>',
      controlsHint: [],
      defaultDuration: 45,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'autoRoles',
      selectorTitle: 'Выберите роль (Автобой · 15)',
      randomBtnText: '🎲 Случайная роль',
      defaultMap: { w: 1000, h: 645 },
      paperStyle: 'lined',
      hud: { bottomBar: null, showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '✏️ ⚔️ ✏️', goText: 'БОЙ!', tipHtml: 'Шарики дерутся сами — болейте за своего бойца!' }
    },
    {
      id: 'race',
      icon: '🏎️',
      name: 'Тетрадный Карт',
      tag: '2.5D Гонка',
      desc: 'Трасса с дрифтом, нитро, коробками ❓ и 10 картами. Последний заказывает!',
      subTitleHtml: '2.5D Гонка с дрифтом, нитро и коробками · Кто приехал последним — <b>тот заказывает!</b>',
      controlsHint: [
        '<b>W/A/S/D</b> — Газ, тормоз и руль',
        '<b>Пробел</b> (в повороте) — Дрифт → Мини-Турбо!',
        '<b>Shift</b> — Нитро (запас из слипстрима и дрифта)',
        '<b>[E / ЛКМ]</b> — Предмет ❓ · <b>[Q]</b> — Скилл болида'
      ],
      defaultDuration: 120,
      defaultRounds: 2,
      roundsRange: [2, 3],
      roundsLabel: 'Круги:',
      lobbySelector: 'raceKarts',
      selectorTitle: 'Выберите болид (17) и трассу (10)',
      randomBtnText: '🎲 Случайный болид',
      defaultMap: { w: 1120, h: 680 },
      paperStyle: 'custom',
      hud: { bottomBar: 'raceHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '🏁 🏎️ 🏁', goText: 'СТАРТ!', tipHtml: '<b>WASD</b> руль/газ · <b>Пробел</b> дрифт · <b>Shift</b> нитро · <b>[E]</b> коробка · <b>[Q]</b> скилл!' }
    },
    {
      id: 'fallguys',
      icon: '🏃',
      name: 'Забег на Выбывание',
      tag: 'Fall Guys',
      desc: 'Молоты, двери и хрупкий мост! Проходит половина; в финале 2→1 и последний заказывает!',
      subTitleHtml: '2.5D Fall Guys · Быстрая половина спасается сразу, медленные бегут до Финала — <b>последний заказывает!</b>',
      controlsHint: [
        '<b>WASD / Стрелки</b> — Бег через ловушки и препятствия',
        '<b>Пробел / ПКМ</b> — Прыжок-нырок через пропасти и балки',
        '<b>[E / ЛКМ]</b> — Толчок соперника в пропасть или дверь!',
        '<b>2–3 раунда</b> на отсев N/2 · Финал 2→1: отстающий заказывает'
      ],
      defaultDuration: 75,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'weapons',
      selectorTitle: 'Выберите облик бегуна (24)',
      randomBtnText: '🎲 Случайный герой',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: null, showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '🏃💨 🧱 👑', goText: 'БЕГИ!', tipHtml: 'Первая половина спасается от заказа!' }
    },
    {
      id: 'roulette',
      icon: '🎲',
      name: 'Рулетка Хаоса',
      tag: '100% Рандом',
      desc: 'Колесо Судьбы, кубик d6, мимики, мины и карты! Скилл не решает — последний заказывает!',
      subTitleHtml: '🎲 2.5D Рулетка Хаоса · Чистый рандом без скилла: плитки, колесо, d6, мимики — <b>последний заказывает!</b>',
      controlsHint: [
        '<b>Клик по плитке / WASD</b> — Выбор плитки из 16',
        '<b>[Пробел / E]</b> — Применить случайную карту (🛡️ 🔀 🧲 🎲)',
        '<b>7 раундов хаоса</b> (Финал x2!) · В конце дуэль без ничьих',
        '<b>Чистый рандом:</b> равные шансы для всех — последний заказывает!'
      ],
      defaultDuration: 70,
      defaultRounds: 7,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный режим — без прокачки пушек!',
      randomBtnText: '🎨 Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '🎲 🎡 🍕', goText: 'УДАЧИ!', tipHtml: '<b>Кликай по плитке</b> или бегай на <b>WASD</b> · <b>[Пробел]</b> карта хаоса!' }
    },
    {
      id: 'board',
      icon: '🗺️',
      name: 'Тропа Сюрпризов',
      tag: 'Настолка',
      desc: 'Тетрадная спираль: Тихий кубик vs Псих-кубик, лестницы, змеи и свап с #1!',
      subTitleHtml: '🗺️ 2.5D Настолка-гонка · Кто отстанет к концу 6 раунда — <b>тот заказывает!</b>',
      controlsHint: [
        '<b>[Тихий 1–4]</b> — Надёжный шаг (но налог если все трусят!)',
        '<b>[Хаос -2..7 / ?]</b> — Безумный разброс + секретные бонусы!',
        '<b>🪜 +4 · 🐍 -4 · 💣 -3 · 🔀 Свап с #1</b> — Всё решает кубик!',
        '<b>Раунд 6:</b> ходы x2! Отстающий внизу таблицы заказывает!'
      ],
      defaultDuration: 60,
      defaultRounds: 6,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный режим — без прокачки пушек!',
      randomBtnText: '🎨 Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '🗺️ 🪜 🐍', goText: 'БРОСОК!', tipHtml: 'Выбирай <b>Тихий</b> или <b>Псих-кубик</b> · Включай <b>Предметы</b> в нужный миг!' }
    },
    {
      id: 'slots',
      icon: '🎰',
      name: 'Слот-Замес',
      tag: 'Вегас',
      desc: 'Однорукий бандит + общий барабан, жадный ре-ролл, ограбление сейфа и долги!',
      subTitleHtml: '🎰 Слот-Замес · Общий барабан, жадные ре-роллы и камикадзе — <b>банкрот заказывает!</b>',
      controlsHint: [
        '<b>2 личных + 1 общий барабан</b> — Одинаковая удача для всех!',
        '<b>Ре-ролл или Сейф:</b> если половина прячется в Сейфе — их грабят!',
        '<b>💎 🪙 🛡️ 💥 🧛 💣 7️⃣</b> — Долги ниже 0★ тоже считаются!',
        '<b>5 раундов (Финал x2):</b> кто на дне — тот оплачивает заказ!'
      ],
      defaultDuration: 60,
      defaultRounds: 5,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный режим — без прокачки пушек!',
      randomBtnText: '🎨 Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '🎰 💎 7️⃣', goText: 'КРУТИМ!', tipHtml: 'Не будь трусом в Сейфе — <b>перекручивай</b> или попадёшь на ограбление!' }
    },
    {
      id: 'derby',
      icon: '🪳',
      name: 'Тетрадные Скачки',
      tag: 'Ставки',
      desc: 'Улитка, Таракан, Утка, Ёж и Черепаха бегут по RNG, а вы кидаете им бананы и скейты!',
      subTitleHtml: '🪳 Тетрадные Скачки · Слепые ставки и скрытые `?`-подставы — <b>последний заказывает!</b>',
      controlsHint: [
        '<b>Ставка 5 сек:</b> выбери 1 из 5 зверей (ставки скрыты от соперников!)',
        '<b>Свой `?`-токен:</b> кинь скейт своему или банан/сон в фаворита!',
        '<b>Равные шансы:</b> перегруженная дорожка ловит штраф «Тяжёлый жокей»!',
        '<b>4 забега (Финал x2):</b> минимум звёзд = заказ еды!'
      ],
      defaultDuration: 60,
      defaultRounds: 4,
      roundsRange: null,
      roundsLabel: 'Забеги:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный режим — без прокачки пушек!',
      randomBtnText: '🎨 Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '🐌 🪳 🦆 🦔 🐢', goText: 'НА СТАРТ!', tipHtml: 'Ставь на зверя и кидай тайный <b>❓-токен</b> в любую дорожку!' }
    },
    {
      id: 'fps',
      icon: '🎯',
      name: 'Контра-Тетрадь 3D',
      tag: 'КС 1-е лицо',
      desc: 'Тактический шутер 1-го лица в 2.5D штриховке: лобби делится на CT vs T, бомба A/B и BO3!',
      subTitleHtml: '🎯 КС 1-го лица · Лобби / 2 на <b>Синих (CT)</b> и <b>Красных (T)</b> · Проигравшая команда заказывает!',
      controlsHint: [
        '<b>Клик по экрану + Мышь</b> — Прицел (или зажатие / ← → без захвата) · <b>WASD</b> — Шаг',
        '<b>ЛКМ / Space / [1–3] / [R]</b> — Огонь, прыжок, АК / AWP (ПКМ зум) / Степлер, перезарядка',
        '<b>[E] / [F]</b> у точки A/B или бомбы — Поставить / Обезвредить C4 · <b>[Shift/C]</b> — Присед',
        '<b>Лобби / 2:</b> При нечётном составе меньшинство получает <b>+25 Брони</b>! Худший из проигравших платит!'
      ],
      defaultDuration: 90,
      defaultRounds: 2,
      roundsRange: [2, 3],
      roundsLabel: 'До побед:',
      lobbySelector: 'none',
      selectorTitle: 'Автоделение лобби пополам (CT vs T)',
      randomBtnText: '🎨 Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '🎯 💣 🛡️', goText: 'В БОЙ!', tipHtml: 'Захвати мышь кликом! <b>T</b> ставят C4 на A/B ([E]), <b>CT</b> обезвреживают!' }
    }
  ];

  const GAME_MODES_BY_ID = Object.fromEntries(GAME_MODES.map(m => [m.id, m]));

  return { GAME_MODES, GAME_MODES_BY_ID };
});
