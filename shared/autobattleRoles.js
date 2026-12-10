(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PencilAutobattleRoles = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const AUTOBATTLE_ARENA = { W: 1000, H: 645, DEFAULT_DURATION: 60 };

  const RACE_ADVANTAGE = {
    titan: 'shadow',
    shadow: 'mystic',
    mystic: 'titan'
  };

  const AUTOBATTLE_FOOTWORK = [
    [0.66, 0.14, 1.2], [0.60, 0.18, 1.4], [0.62, 0.36, 1.4], [0.60, 0.44, 1.1], [0.58, 0.60, 1.0],
    [0.67, 0.12, 1.5], [0.65, 0.65, 2.5], [0.80, 0.35, 1.6], [0.58, 0.44, 1.2], [0.59, 0.48, 1.4],
    [0.65, 0.23, 1.1], [0.74, 0.26, 1.8], [0.60, 0.62, 1.3], [0.56, 0.38, 0.8], [0.65, 0.30, 1.2]
  ];

  const AUTOBATTLE_ROLES = [
    {
      id: 0, race: 'titan', raceName: 'Титан', raceIcon: '[Щит]',
      roleName: 'Вампир-Ластик', weaponName: 'Кровавый ластик', kind: 'sword', color: '#c33c70',
      range: 85, cd: 0.88, damage: 6.2, speed: 95,
      skill1: { name: 'Вампиризм', desc: 'Каждый удар высасывает 10% урона в своё здоровье.' },
      skill2: { name: 'Стирание крови', desc: 'При HP < 35% даёт щит +9 HP и стирает чужие снаряды.' },
      ult: { name: 'Кровавая жатва', desc: 'Вихрь вытягивает здоровье у всех вокруг и лечит вампира.' }
    },
    {
      id: 1, race: 'titan', raceName: 'Титан', raceIcon: '[Щит]',
      roleName: 'Магнитный Мясник', weaponName: 'Мясницкий магнит', kind: 'axe', color: '#d45132',
      range: 110, cd: 0.98, damage: 10.8, speed: 96,
      skill1: { name: 'Железный Хук', desc: 'Выбрасывает трос: притягивает врага в упор и замедляет.' },
      skill2: { name: 'Тяжёлый тесак', desc: 'Удар в упор отбрасывает цель с повышенным уроном.' },
      ult: { name: 'Магнитный шторм', desc: 'Стягивает ВСЕХ врагов с арены к себе и сокрушает топором.' }
    },
    {
      id: 5, race: 'titan', raceName: 'Титан', raceIcon: '[Щит]',
      roleName: 'Пружинный Берсерк', weaponName: 'Сапог ярости', kind: 'hammer', color: '#317bc0',
      range: 98, cd: 1.1, damage: 9.6, speed: 97,
      skill1: { name: 'Бешеный прыжок', desc: 'Прыгает на врага с воздуха, сотрясая арену землетрясением.' },
      skill2: { name: 'Кровь берсерка', desc: 'При низком HP урон возрастает до +55%!' },
      ult: { name: 'Апокалиптический дроп', desc: 'Сейсмический метеор раскидывает всех врагов вокруг.' }
    },
    {
      id: 10, race: 'titan', raceName: 'Титан', raceIcon: '[Щит]',
      roleName: 'Инженер-Строитель', weaponName: 'Зонт-Баррикада', kind: 'shield', color: '#277c60',
      range: 85, cd: 0.88, damage: 8.5, speed: 95,
      skill1: { name: 'Линейка-Баррикада', desc: 'Ставит деревянную стену, блокирующую врагов и снаряды.' },
      skill2: { name: 'Отражающий щит', desc: 'Каждый 3-й входящий удар гасится на 75%.' },
      ult: { name: 'Железный Бастион', desc: 'Купол-баррикада отталкивает врагов и стирает все пули.' }
    },
    {
      id: 11, race: 'titan', raceName: 'Титан', raceIcon: '[Щит]',
      roleName: 'Стальной Панчер', weaponName: 'Перчатки нокаута', kind: 'fist', color: '#d33d46',
      range: 115, cd: 0.88, damage: 8.2, speed: 96,
      skill1: { name: 'Оглушающий апперкот', desc: 'Отбрасывает цель и сбивает скорость на 0.5с.' },
      skill2: { name: 'Мощный хук', desc: 'Каждый 3-й удар бьёт с силой x1.5.' },
      ult: { name: 'Шквал нокаутов', desc: 'Мощнейшая серия ударов, откидывающая врагов.' }
    },
    {
      id: 6, race: 'shadow', raceName: 'Тень', raceIcon: '[!]',
      roleName: 'Теневой Шиноби', weaponName: 'Клинок теней', kind: 'dagger', color: '#7350b8',
      range: 88, cd: 0.38, damage: 7.8, speed: 120,
      skill1: { name: 'Теневой шаг', desc: 'Телепортируется ЗА СПИНУ врага с ударом (+85% урона)!' },
      skill2: { name: 'Прыжок в тень', desc: 'После 3-го удара резко смещается в сторону от атак.' },
      ult: { name: 'Танец тысячи теней', desc: 'Серия из 4 мгновенных блинков по врагам на арене.' }
    },
    {
      id: 7, race: 'shadow', raceName: 'Тень', raceIcon: '[!]',
      roleName: 'Дворовый Трюкач', weaponName: 'Йо-йо мастер', kind: 'trident', color: '#d16c21',
      range: 135, cd: 0.82, damage: 8.2, speed: 104,
      skill1: { name: 'Ниточная петля', desc: 'Подтягивает врага катушкой йо-йо в ближний бой.' },
      skill2: { name: 'Круговой финт', desc: 'Меняет силу притяжения на каждом шаге комбо.' },
      ult: { name: 'Бесконечный слип', desc: 'Вихрь йо-йо режет всех противников в широкой зоне.' }
    },
    {
      id: 8, race: 'shadow', raceName: 'Тень', raceIcon: '[!]',
      roleName: 'Неаполитанский Курьер', weaponName: 'Пицца-бумеранг', kind: 'boomerang', color: '#b57925',
      range: 220, cd: 0.95, damage: 10.2, speed: 107,
      skill1: { name: 'Двойной срез', desc: 'Бумеранг бьёт при броске и возвращается обратно!' },
      skill2: { name: 'Маневренный забег', desc: 'Уверенно держит среднюю дистанцию под углом.' },
      ult: { name: 'Метровая Пепперони', desc: 'Запускает бумеранг-слайс в каждого живого врага.' }
    },
    {
      id: 12, race: 'shadow', raceName: 'Тень', raceIcon: '[!]',
      roleName: 'Острый Кактус', weaponName: 'Шипастая вертушка', kind: 'saw', color: '#4b8b42',
      range: 86, cd: 0.62, damage: 7.2, speed: 108,
      skill1: { name: 'Игольчатый вихрь', desc: 'Круговое вращение режет всех вокруг.' },
      skill2: { name: 'Возвратные шипы', desc: 'Отражает 22% входящего урона обратно нападающему!' },
      ult: { name: 'Игольчатая сверхновая', desc: 'Залп из 10 пробивных шипов на 360° и вихрь.' }
    },
    {
      id: 14, race: 'shadow', raceName: 'Тень', raceIcon: '[!]',
      roleName: 'Грозовой Дуэлянт', weaponName: 'Клинок-Тесла', kind: 'lightning', color: '#5268b0',
      range: 175, cd: 1.05, damage: 7.1, speed: 106,
      skill1: { name: 'Разряд Теслы', desc: 'Наносит урон током и бьёт рикошетом по соседу.' },
      skill2: { name: 'Грозовая зона', desc: 'Вызывает электрический шторм по координатам цели.' },
      ult: { name: 'Шторм Зевса', desc: '4 прицельных удара молнии с неба по врагам.' }
    },
    {
      id: 2, race: 'mystic', raceName: 'Мистик', raceIcon: '',
      roleName: 'Огородный Снайпер', weaponName: 'Горошкомёт', kind: 'gun', color: '#4e9329',
      range: 290, cd: 1.08, damage: 4.4, speed: 90,
      skill1: { name: 'Тетрадный рикошет', desc: 'Горошины отскакивают от границ поля боя.' },
      skill2: { name: 'Веерный залп', desc: 'Стреляет тройным веером горошин.' },
      ult: { name: 'Гороховый пулемёт', desc: 'Шквал из 8 скорострельных залпов по врагам.' }
    },
    {
      id: 3, race: 'mystic', raceName: 'Мистик', raceIcon: '',
      roleName: 'Киношный Подрывник', weaponName: 'Попкорн-мина', kind: 'bomb', color: '#ba850d',
      range: 240, cd: 1.38, damage: 9.8, speed: 91,
      skill1: { name: 'Горячая мина', desc: 'Ставит ловушку, взрывающуюся при подходе врага.' },
      skill2: { name: 'Масляная бомба', desc: 'Взрыв накрывает область вокруг цели.' },
      ult: { name: 'Ядерный попкорн', desc: '3 гигантские мины по позициям врагов.' }
    },
    {
      id: 4, race: 'mystic', raceName: 'Мистик', raceIcon: '',
      roleName: 'Чернильный Призыватель', weaponName: 'Лук пчеловода', kind: 'bow', color: '#9e6909',
      range: 270, cd: 1.15, damage: 4.8, speed: 90,
      skill1: { name: 'Призыв шмеля', desc: 'Призывает автономного летающего шмеля-защитника.' },
      skill2: { name: 'Наводящаяся стрела', desc: 'Выстрел плавно доворачивается к цели.' },
      ult: { name: 'Рой Королевы', desc: 'Призывает сразу 2 свирепых шмелей на 7 секунд.' }
    },
    {
      id: 9, race: 'mystic', raceName: 'Мистик', raceIcon: '',
      roleName: 'Мыльный Иллюзионист', weaponName: 'Посох пузырей', kind: 'magic', color: '#008f9b',
      range: 255, cd: 1.1, damage: 7.2, speed: 92,
      skill1: { name: 'Блуждающий пузырь', desc: 'Запирает и замедляет врага при взрыве пузыря.' },
      skill2: { name: 'Липкая сфера', desc: 'Снаряды-пузыри сбивают скорость при попадании.' },
      ult: { name: 'Мыльный шторм', desc: 'Вихрь пузырей вокруг и веер мыльных сфер.' }
    },
    {
      id: 13, race: 'mystic', raceName: 'Мистик', raceIcon: '',
      roleName: 'Карманная Сингулярность', weaponName: 'Чёрная дыра', kind: 'dynamite', color: '#8b43b1',
      range: 245, cd: 1.35, damage: 10.8, speed: 92,
      skill1: { name: 'Микро-воронка', desc: 'Создаёт гравитационную воронку, стягивающую врагов.' },
      skill2: { name: 'Сфера притяжения', desc: 'Снаряд перед детонацией затягивает противников к себе.' },
      ult: { name: 'Коллапс пространства', desc: 'Гигантская сингулярность в центре поля с финальным взрывом.' }
    }
  ];

  return { AUTOBATTLE_ARENA, RACE_ADVANTAGE, AUTOBATTLE_FOOTWORK, AUTOBATTLE_ROLES };
});
