(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilRaceTracks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RACE_TRACKS = [
    {
      id: 'serpentine', name: 'Тетрадный Автодром', icon: '📓',
      eventType: 'crosswind', eventBadge: '💨 Порывы ветра', eventDesc: 'Порывы сдувают и ускоряют попутно',
      palette: { desk: '#e6dec6', page: '#f8f3e3', line: 'rgba(110,155,195,0.24)', margin: 'rgba(220,95,110,0.42)', asphalt: '#3f4959', curbA: '#ef4444', curbB: '#f8fafc', shoulder: '#ede4cb', accent: '#2563eb', dark: false },
      w: 2400, h: 1500, roadHalfWidth: 112,
      controlPoints: [[980,220],[1420,220],[1880,250],[2140,440],[2040,690],[1630,690],[1560,930],[2060,1080],[1980,1310],[1420,1300],[1070,1070],[790,1300],[360,1260],[235,980],[490,725],[240,470],[370,240],[690,220]],
      boxSlices: [0.09,0.34,0.59,0.83], boostSlices: [0.045,0.25,0.49,0.74,0.93], rampSlices: [0.42,0.88], coinArcs: [0.14,0.30,0.54,0.68,0.96],
      bumpers: [{ slice: 0.19, side: -0.35, r: 22 }, { slice: 0.22, side: 0.35, r: 22 }, { slice: 0.65, side: -0.32, r: 22 }],
      spinners: [{ slice: 0.47, side: 0, arm: 68, speed: 2.2 }, { slice: 0.79, side: 0, arm: 68, speed: -2.4 }],
      portalPair: { entrySlice: 0.51, exitSlice: 0.61 },
      inkPatches: [{ slice: 0.16, side: 0.52, r: 34 }, { slice: 0.56, side: -0.5, r: 36 }, { slice: 0.71, side: 0.52, r: 34 }]
    },
    {
      id: 'canyon_loop', name: 'Пыльный Каньон', icon: '🌪️',
      eventType: 'tornado', eventBadge: '🌪️ Торнадо', eventDesc: 'Бродячие смерчи закручивают в воздух',
      palette: { desk: '#dcc3a1', page: '#f6e7cb', line: 'rgba(180,110,60,0.20)', margin: 'rgba(194,65,12,0.38)', asphalt: '#574c46', curbA: '#f97316', curbB: '#fef3c7', shoulder: '#e9cfa4', accent: '#ea580c', dark: false },
      w: 2440, h: 1540, roadHalfWidth: 110,
      controlPoints: [[920,225],[1460,225],[1980,285],[2190,560],[1920,785],[1410,675],[990,745],[1360,1005],[2040,1060],[2110,1320],[1480,1345],[700,1315],[285,1115],[260,735],[515,550],[315,310],[585,225]],
      boxSlices: [0.11,0.37,0.63,0.86], boostSlices: [0.05,0.29,0.56,0.80,0.95], rampSlices: [0.22,0.70], coinArcs: [0.16,0.34,0.51,0.75,0.92],
      bumpers: [{ slice: 0.25, side: 0.35, r: 22 }, { slice: 0.28, side: -0.35, r: 22 }, { slice: 0.76, side: 0.35, r: 22 }],
      spinners: [{ slice: 0.43, side: 0, arm: 68, speed: 2.3 }, { slice: 0.89, side: 0, arm: 66, speed: -2.2 }],
      portalPair: { entrySlice: 0.48, exitSlice: 0.58 },
      inkPatches: [{ slice: 0.18, side: -0.5, r: 35 }, { slice: 0.52, side: 0.5, r: 36 }, { slice: 0.83, side: -0.5, r: 35 }]
    },
    {
      id: 'thunder_ridge', name: 'Грозовой Перевал', icon: '🌩️',
      eventType: 'thunderstorm', eventBadge: '🌩️ Гроза', eventDesc: 'Молнии бьют в отмеченные зоны дороги',
      palette: { desk: '#94a3b8', page: '#cbd5e1', line: 'rgba(51,65,85,0.22)', margin: 'rgba(234,179,8,0.45)', asphalt: '#293548', curbA: '#facc15', curbB: '#1e293b', shoulder: '#b8c7d9', accent: '#eab308', dark: false },
      w: 2460, h: 1560, roadHalfWidth: 108,
      controlPoints: [[860,210],[1400,210],[1950,235],[2220,460],[2140,760],[1680,740],[1320,500],[840,520],[840,940],[1420,1090],[2100,1150],[2040,1380],[1240,1370],[490,1300],[240,1020],[280,600],[480,320]],
      boxSlices: [0.10,0.35,0.62,0.86], boostSlices: [0.06,0.26,0.52,0.74,0.92], rampSlices: [0.30,0.78], coinArcs: [0.15,0.42,0.58,0.82],
      bumpers: [{ slice: 0.21, side: 0.3, r: 22 }, { slice: 0.68, side: -0.3, r: 22 }],
      spinners: [{ slice: 0.46, side: 0, arm: 64, speed: 2.5 }, { slice: 0.84, side: 0, arm: 64, speed: -2.5 }],
      portalPair: { entrySlice: 0.39, exitSlice: 0.50 },
      inkPatches: [{ slice: 0.14, side: 0.48, r: 34 }, { slice: 0.64, side: -0.45, r: 34 }]
    },
    {
      id: 'monsoon_harbor', name: 'Ливневый Порт', icon: '🌧️',
      eventType: 'storm_rain', eventBadge: '🌧️ Шторм', eventDesc: 'Ливень, лужи скольжения и шквал',
      palette: { desk: '#a9cad8', page: '#dff0f6', line: 'rgba(14,116,144,0.22)', margin: 'rgba(2,132,199,0.42)', asphalt: '#2c3d4f', curbA: '#06b6d4', curbB: '#f8fafc', shoulder: '#c7e2ed', accent: '#0284c7', dark: false },
      w: 2420, h: 1520, roadHalfWidth: 112,
      controlPoints: [[880,235],[1520,235],[2060,300],[2170,630],[1940,940],[1520,860],[1240,1040],[1620,1260],[1460,1360],[780,1330],[320,1220],[230,860],[440,650],[250,410],[470,235]],
      boxSlices: [0.12,0.38,0.64,0.88], boostSlices: [0.05,0.28,0.54,0.78], rampSlices: [0.22,0.68], coinArcs: [0.18,0.34,0.60,0.84],
      bumpers: [{ slice: 0.44, side: 0.35, r: 22 }, { slice: 0.72, side: -0.35, r: 22 }],
      spinners: [{ slice: 0.32, side: 0, arm: 66, speed: 2.1 }, { slice: 0.80, side: 0, arm: 66, speed: -2.1 }],
      portalPair: { entrySlice: 0.49, exitSlice: 0.61 },
      inkPatches: [{ slice: 0.24, side: 0.45, r: 38 }, { slice: 0.57, side: -0.45, r: 38 }, { slice: 0.90, side: 0.4, r: 36 }]
    },
    {
      id: 'volcano_ring', name: 'Огненный Кратер', icon: '🌋',
      eventType: 'meteor_eruption', eventBadge: '🌋 Болиды', eventDesc: 'Вулкан обстреливает дорогу магмой',
      palette: { desk: '#4a2c2a', page: '#f3d9c6', line: 'rgba(153,27,27,0.20)', margin: 'rgba(220,38,38,0.45)', asphalt: '#33292a', curbA: '#f97316', curbB: '#1c1917', shoulder: '#dfc0aa', accent: '#dc2626', dark: false },
      w: 2440, h: 1540, roadHalfWidth: 110,
      controlPoints: [[900,240],[1480,230],[1980,320],[2180,680],[1960,1140],[1520,1320],[1190,1040],[980,680],[690,700],[640,1090],[360,1270],[220,960],[270,560],[440,270],[660,240]],
      boxSlices: [0.09,0.33,0.58,0.84], boostSlices: [0.04,0.26,0.50,0.76], rampSlices: [0.19,0.64], coinArcs: [0.14,0.40,0.70,0.92],
      bumpers: [{ slice: 0.30, side: -0.35, r: 23 }, { slice: 0.54, side: 0.35, r: 23 }],
      spinners: [{ slice: 0.44, side: 0, arm: 68, speed: 2.6 }, { slice: 0.88, side: 0, arm: 64, speed: -2.4 }],
      portalPair: { entrySlice: 0.62, exitSlice: 0.74 },
      inkPatches: [{ slice: 0.22, side: 0.5, r: 34 }, { slice: 0.80, side: -0.5, r: 34 }]
    },
    {
      id: 'glacier_spiral', name: 'Ледяной Перевал', icon: '❄️',
      eventType: 'blizzard_ice', eventBadge: '❄️ Метель', eventDesc: 'Снежная буря и быстрый скользкий лёд',
      palette: { desk: '#b6d5eb', page: '#e8f4fc', line: 'rgba(56,189,248,0.28)', margin: 'rgba(37,99,235,0.35)', asphalt: '#49637d', curbA: '#38bdf8', curbB: '#ffffff', shoulder: '#cfe8f7', accent: '#0ea5e9', dark: false },
      w: 2460, h: 1520, roadHalfWidth: 112,
      controlPoints: [[940,220],[1560,220],[2120,300],[2240,660],[1980,1040],[1620,1320],[1020,1340],[740,1120],[1120,860],[1540,640],[1060,520],[560,680],[360,1080],[220,800],[260,420],[500,220]],
      boxSlices: [0.10,0.36,0.61,0.85], boostSlices: [0.05,0.30,0.55,0.80], rampSlices: [0.24,0.72], coinArcs: [0.16,0.44,0.68,0.92],
      bumpers: [{ slice: 0.18, side: 0.36, r: 22 }, { slice: 0.66, side: -0.36, r: 22 }],
      spinners: [{ slice: 0.42, side: 0, arm: 66, speed: 2.0 }, { slice: 0.89, side: 0, arm: 68, speed: -2.2 }],
      portalPair: { entrySlice: 0.50, exitSlice: 0.60 },
      inkPatches: [{ slice: 0.27, side: 0.48, r: 36 }, { slice: 0.76, side: -0.48, r: 36 }]
    },
    {
      id: 'neon_synth', name: 'Ночной Кибер-Трек', icon: '🌃',
      eventType: 'cyber_wave', eventBadge: '⚡ Кибер-импульс', eventDesc: 'Импульсы дают нитро и опасные разряды',
      palette: { desk: '#090d1a', page: '#151e34', line: 'rgba(56,189,248,0.22)', margin: 'rgba(217,70,239,0.48)', asphalt: '#1f293f', curbA: '#d946ef', curbB: '#22d3ee', shoulder: '#253352', accent: '#22d3ee', dark: true },
      w: 2420, h: 1520, roadHalfWidth: 108,
      controlPoints: [[920,230],[1520,230],[2080,260],[2170,560],[1820,660],[1460,660],[1460,950],[2120,980],[2140,1290],[1540,1320],[940,1320],[880,960],[540,960],[480,1300],[240,1240],[240,680],[440,260]],
      boxSlices: [0.09,0.34,0.59,0.84], boostSlices: [0.05,0.27,0.49,0.73,0.92], rampSlices: [0.22,0.68], coinArcs: [0.15,0.38,0.62,0.88],
      bumpers: [{ slice: 0.18, side: -0.34, r: 22 }, { slice: 0.53, side: 0.34, r: 22 }, { slice: 0.78, side: -0.34, r: 22 }],
      spinners: [{ slice: 0.41, side: 0, arm: 64, speed: 2.5 }, { slice: 0.86, side: 0, arm: 64, speed: -2.5 }],
      portalPair: { entrySlice: 0.45, exitSlice: 0.56 },
      inkPatches: [{ slice: 0.25, side: 0.46, r: 34 }, { slice: 0.70, side: -0.46, r: 34 }]
    },
    {
      id: 'candy_clover', name: 'Сахарный Клевер', icon: '🍭',
      eventType: 'sugar_rush', eventBadge: '🍭 Конфетный дождь', eventDesc: 'С неба падают звёздные леденцы-бусты',
      palette: { desk: '#f5d0e6', page: '#fdf2f8', line: 'rgba(236,72,153,0.20)', margin: 'rgba(244,63,94,0.38)', asphalt: '#4c3f54', curbA: '#ec4899', curbB: '#ffffff', shoulder: '#fae1ee', accent: '#db2777', dark: false },
      w: 2400, h: 1540, roadHalfWidth: 114,
      controlPoints: [[940,220],[1460,220],[1940,290],[2120,610],[1820,820],[1540,760],[1620,1040],[2040,1180],[1840,1350],[1240,1290],[940,1030],[640,1290],[280,1240],[240,860],[540,680],[260,440],[460,225]],
      boxSlices: [0.11,0.36,0.61,0.85], boostSlices: [0.04,0.28,0.52,0.77], rampSlices: [0.21,0.70], coinArcs: [0.16,0.40,0.66,0.92],
      bumpers: [{ slice: 0.25, side: 0.34, r: 24 }, { slice: 0.56, side: -0.34, r: 24 }, { slice: 0.80, side: 0.34, r: 24 }],
      spinners: [{ slice: 0.44, side: 0, arm: 66, speed: 2.0 }, { slice: 0.89, side: 0, arm: 66, speed: -2.0 }],
      portalPair: { entrySlice: 0.48, exitSlice: 0.60 },
      inkPatches: [{ slice: 0.19, side: -0.45, r: 34 }, { slice: 0.72, side: 0.45, r: 34 }]
    },
    {
      id: 'pirate_maze', name: 'Пиратская Бухта', icon: '☠️',
      eventType: 'cannon_raid', eventBadge: '💣 Залп пушек', eventDesc: 'Пушки обстреливают берег и сыплют монеты',
      palette: { desk: '#b79b6b', page: '#ecdab2', line: 'rgba(120,53,15,0.18)', margin: 'rgba(180,83,9,0.42)', asphalt: '#48433c', curbA: '#d97706', curbB: '#fef3c7', shoulder: '#dec48e', accent: '#b45309', dark: false },
      w: 2480, h: 1560, roadHalfWidth: 110,
      controlPoints: [[920,225],[1560,225],[2120,295],[2260,640],[2120,1100],[1700,1340],[1180,1300],[940,970],[1460,910],[1720,650],[1160,540],[620,600],[490,1020],[250,1180],[225,760],[260,420],[560,225]],
      boxSlices: [0.10,0.35,0.60,0.86], boostSlices: [0.05,0.27,0.52,0.78], rampSlices: [0.22,0.72], coinArcs: [0.15,0.42,0.66,0.92],
      bumpers: [{ slice: 0.29, side: 0.35, r: 22 }, { slice: 0.64, side: -0.35, r: 22 }],
      spinners: [{ slice: 0.46, side: 0, arm: 68, speed: 2.3 }, { slice: 0.82, side: 0, arm: 66, speed: -2.2 }],
      portalPair: { entrySlice: 0.50, exitSlice: 0.62 },
      inkPatches: [{ slice: 0.18, side: 0.48, r: 35 }, { slice: 0.74, side: -0.48, r: 35 }]
    },
    {
      id: 'cosmic_orbit', name: 'Космическая Орбита', icon: '🛸',
      eventType: 'ufo_beams', eventBadge: '🛸 НЛО-лучи', eventDesc: 'Тарелка посылает прыжковые и шок-лучи',
      palette: { desk: '#060914', page: '#0f172a', line: 'rgba(148,163,184,0.18)', margin: 'rgba(168,85,247,0.45)', asphalt: '#252d44', curbA: '#a855f7', curbB: '#38bdf8', shoulder: '#1a233a', accent: '#c084fc', dark: true },
      w: 2500, h: 1560, roadHalfWidth: 116,
      controlPoints: [[960,225],[1580,225],[2100,280],[2270,600],[2160,1020],[1820,1320],[1360,1320],[1080,1040],[800,1320],[360,1280],[220,960],[240,580],[440,320],[680,230]],
      boxSlices: [0.11,0.36,0.62,0.87], boostSlices: [0.05,0.28,0.52,0.77,0.93], rampSlices: [0.22,0.69], coinArcs: [0.16,0.44,0.69,0.91],
      bumpers: [{ slice: 0.25, side: -0.36, r: 23 }, { slice: 0.58, side: 0.36, r: 23 }, { slice: 0.82, side: -0.36, r: 23 }],
      spinners: [{ slice: 0.40, side: 0, arm: 70, speed: 2.3 }, { slice: 0.74, side: 0, arm: 70, speed: -2.4 }],
      portalPair: { entrySlice: 0.47, exitSlice: 0.59 },
      inkPatches: [{ slice: 0.19, side: 0.48, r: 35 }, { slice: 0.66, side: -0.48, r: 35 }]
    }
  ];

  return RACE_TRACKS;
});
