(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fpsGameModes'), require('./partyGameModes'));
  else root.PencilGameModes = factory(root.PencilFpsGameModes, root.PencilPartyGameModes);
})(typeof self !== 'undefined' ? self : this, function (fpsModes, partyModes) {
  'use strict';

  const GAME_MODES = [
    {
      id: 'arena',
      icon: '',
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
      randomBtnText: ' Случайный герой',
      defaultMap: { w: 1320, h: 780 },
      paperStyle: 'grid',
      hud: { bottomBar: 'hudBottom', showMiniBoard: true, showLeaderBar: true, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'БОЙ!', tipHtml: 'Используйте <b>[E]</b> спецприём, <b>[Q]</b> отражение пуль и <b>[Пробел]</b> рывок!' }
    },
    {
      id: 'autobattle',
      icon: '',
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
      randomBtnText: ' Случайная роль',
      defaultMap: { w: 1000, h: 645 },
      paperStyle: 'lined',
      hud: { bottomBar: null, showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '  ', goText: 'БОЙ!', tipHtml: 'Шарики дерутся сами — болейте за своего бойца!' }
    },
    {
      id: 'race',
      icon: '',
      name: 'Тетрадный Карт',
      tag: '2.5D Гонка',
      desc: 'Трасса с дрифтом, нитро, коробками ? и 10 картами. Последний заказывает!',
      subTitleHtml: '2.5D Гонка с дрифтом, нитро и коробками · Кто приехал последним — <b>тот заказывает!</b>',
      controlsHint: [
        '<b>W/A/S/D</b> — Газ, тормоз и руль',
        '<b>Пробел</b> (в повороте) — Дрифт → Мини-Турбо!',
        '<b>Shift</b> — Нитро (запас из слипстрима и дрифта)',
        '<b>[E / ЛКМ]</b> — Предмет ? · <b>[Q]</b> — Скилл болида'
      ],
      defaultDuration: 120,
      defaultRounds: 2,
      roundsRange: [2, 3],
      roundsLabel: 'Круги:',
      lobbySelector: 'raceKarts',
      selectorTitle: 'Выберите болид (17) и трассу (10)',
      randomBtnText: ' Случайный болид',
      defaultMap: { w: 1120, h: 680 },
      paperStyle: 'custom',
      hud: { bottomBar: 'raceHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'СТАРТ!', tipHtml: '<b>WASD</b> руль/газ · <b>Пробел</b> дрифт · <b>Shift</b> нитро · <b>[E]</b> коробка · <b>[Q]</b> скилл!' }
    },
    {
      id: 'fallguys',
      icon: '',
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
      randomBtnText: ' Случайный герой',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: null, showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'ПОЛОСА ПРЕПЯТСТВИЙ', goText: 'БЕГИ!', tipHtml: 'Первая половина спасается от заказа!' }
    },
    {
      id: 'buckshot',
      icon: '',
      name: 'Блеф-Револьвер',
      tag: 'Рус. Рулетка + Блеф',
      desc: 'Патроны на виду, лупа, чай, наручники, обрез и блеф! Стреляй в себя за х2 или рискуй с другом.',
      subTitleHtml: 'Блеф-Револьвер (Buckshot + Liar\'s Bar) · Секретный подгляд, предметы и блеф за столом — <b>крайний заказывает!</b>',
      controlsHint: [
        '<b>Клик по игроку / [Пробел]</b> — Выстрел в выбранную цель',
        '<b>[S] В себя</b> — Если холостой: +2 звезды и ещё один ход!',
        '<b>[1–3] Предметы</b> — Лупа (подгляд), Чай (+1 HP), Наручники, Обрез (x2), Сброс',
        '<b>[Q / E] Блеф-крик</b> — Соври всему столу: «Боевой!» или «Холостой!»'
      ],
      defaultDuration: 60,
      defaultRounds: 3,
      roundsRange: null,
      roundsLabel: 'Камеры:',
      lobbySelector: 'none',
      selectorTitle: 'Режим блефа — оружие выдаётся за столом!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'БЛЕФ-РЕВОЛЬВЕР', goText: 'К СТОЛУ!', tipHtml: 'Кликай в соперника или жми <b>[S]</b> в себя! Предметы <b>[1–3]</b>!' }
    },
    {
      id: 'dice_drop',
      icon: '',
      name: 'Кубик Судьбы',
      tag: 'Куб-Давилка 1–6',
      desc: 'Огромный 3D-кубик падает на арену и давит игроков! Выпавшая грань 1–6 пускает молнии, дыры или монстров.',
      subTitleHtml: '2.5D Кубик Судьбы · Бегай от падающего куба, собирай звёзды и выживай в ивентах граней 1–6 — <b>кто на дне, тот заказывает!</b>',
      controlsHint: [
        '<b>WASD / Стрелки</b> — Бегать по тетрадной платформе и собирать звёзды',
        '<b>[Пробел / ЛКМ]</b> — Рывок сквозь удар куба (неуязвимость!)',
        '<b>Грани 1–6:</b> 1 Молнии · 2 Провал пола · 3 Монстры · 4 Волна+Кляксы · 5 Град кубов · 6 Куш!',
        '<b>Красный квадрат на полу</b> — Зона падения гигантского 3D-куба!'
      ],
      defaultDuration: 50,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Матч:',
      lobbySelector: 'none',
      selectorTitle: 'Общие условия — чистый рандом грань-ивентов!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'КУБИК СУДЬБЫ', goText: 'УВОРАЧИВАЙСЯ!', tipHtml: 'Убегай из <b>красной зоны</b>, жми <b>[Пробел]</b> для рывка и лови звёзды!' }
    },
    {
      id: 'board',
      icon: '',
      name: 'Тропа Сюрпризов',
      tag: 'Настолка',
      desc: 'Тетрадная спираль: Тихий кубик vs Псих-кубик, лестницы, змеи и свап с #1!',
      subTitleHtml: ' 2.5D Настолка-гонка · Кто отстанет к концу 6 раунда — <b>тот заказывает!</b>',
      controlsHint: [
        '<b>[Тихий 1–4]</b> — Надёжный шаг (но налог если все трусят!)',
        '<b>[Хаос -2..7 / ?]</b> — Безумный разброс + секретные бонусы!',
        '<b> +4 ·  -4 ·  -3 ·  Свап с #1</b> — Всё решает кубик!',
        '<b>Раунд 6:</b> ходы x2! Отстающий внизу таблицы заказывает!'
      ],
      defaultDuration: 60,
      defaultRounds: 6,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Случайный режим — без прокачки пушек!',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '  ', goText: 'БРОСОК!', tipHtml: 'Выбирай <b>Тихий</b> или <b>Псих-кубик</b> · Включай <b>Предметы</b> в нужный миг!' }
    },
    {
      id: 'roulette',
      icon: '',
      name: 'Колесо Хаоса',
      tag: 'Чистый Рандом',
      desc: 'Большое колесо событий, 16 плиток, мимики, молнии, Робин Гуд и карты хаоса — решает чистая удача!',
      subTitleHtml: '2.5D Колесо Хаоса · Выбирай плитку, кидай карты хаоса и молись удаче — <b>крайний заказывает!</b>',
      controlsHint: [
        '<b>Клик по плитке / WASD</b> — Выбор плитки из 16 (ищи золотую x2!)',
        '<b>[Пробел / E]</b> — Использовать карту (Зонтик, Свап, Магнит, +1 и Щит)',
        '<b>10 безумных ивентов колеса:</b> от Робин Гуда и Грозового Креста до Пиццы!',
        '<b>7 раундов (Финал x2):</b> чистый рандом — заказывает последний!'
      ],
      defaultDuration: 70,
      defaultRounds: 7,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Чистый рандом — без прокачки!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'КОЛЕСО ХАОСА', goText: 'КРУТИМ!', tipHtml: 'Жми на плитку (ищи <b>x2 звезду</b>) и активируй карты <b>[Пробел]</b>!' }
    },
    {
      id: 'derby',
      icon: '',
      name: 'Тетрадные Скачки',
      tag: 'Ставки',
      desc: 'Улитка, Таракан, Утка, Ёж и Черепаха бегут по RNG, а вы кидаете им бананы и скейты!',
      subTitleHtml: ' Тетрадные Скачки · Слепые ставки и скрытые `?`-подставы — <b>последний заказывает!</b>',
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
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: '    ', goText: 'НА СТАРТ!', tipHtml: 'Ставь на зверя и кидай тайный <b>?-токен</b> в любую дорожку!' }
    },
    ...(partyModes || []),
    {
      id: 'koth',
      icon: '',
      name: 'Царь Горы 3D',
      tag: '3D Битва',
      desc: 'Трёхъярусный парящий остров: сталкивай соперников тараном [E] и волной [Q]! Кто внизу — заказывает!',
      subTitleHtml: 'Царь Горы 3D · Держи золотую вершину и скидывай врагов в бездну — <b>отстающий заказывает!</b>',
      controlsHint: [
        '<b>WASD + Пробел</b> — Бег и прыжки по 3 уровням острова · <b>Мышь</b> — Поворот камеры',
        '<b>[ЛКМ / F]</b> — Оружие (Бита / Черниломёт / Гарпун / Бомбомёт)',
        '<b>[E]</b> — Таран-рывок вперёд · <b>[ПКМ / Q]</b> — Круговая ударная волна',
        '<b>Сферы и Ящики:</b> Перо (скорость), Утяжелитель (мега-отброс), Мыльный Щит и оружие!'
      ],
      defaultDuration: 75,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Трёхмерная битва на парящем острове (все против всех)',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '', goText: 'НА ГОРУ!', tipHtml: 'Запрыгивай в золотой центр и сбрасывай остальных в пропасть!' }
    },
    fpsModes.FPS_LOBBY_MODE || fpsModes[0]
  ];

  const FPS_SUBMODES = fpsModes.FPS_SUBMODES || [];
  const FPS_SUBMODES_BY_ID = Object.fromEntries(FPS_SUBMODES.map(m => [m.id, m]));
  const GAME_MODES_BY_ID = Object.fromEntries([
    ...GAME_MODES.map(m => [m.id, m]),
    ...FPS_SUBMODES.filter(s => s.id !== 'fps').map(s => [s.id, s])
  ]);

  return { GAME_MODES, GAME_MODES_BY_ID, FPS_SUBMODES, FPS_SUBMODES_BY_ID };
});
