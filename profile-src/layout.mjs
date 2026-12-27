// Where things stand on the page, in pixels of its natural width. The renders in pictures/ were taken for the same places (render/shots.ts).

export const desktop = {
  name: 'desktop',
  suffix: '',
  width: 840,
  bottom: 3190,
  /** The picture begins here; only the crowns of the palms reach higher. */
  brim: 60,
  corner: 4,
  /** The next picture of the water comes in over the one above it between these rows. */
  blend: { open: [1340, 1490], deep: [1900, 2050] },
  /** Darker water behind words: middle, half axes, strength. */
  shades: [
    [160, 806, 300, 90, 0.62], [190, 1800, 340, 170, 0.35], [190, 2100, 330, 100, 0.5],
  ],
  /** How many blocks of ground hang under the sand, column by column; the columns are 40 px wide and the first one is cut in half. */
  ground: { from: -20, block: 40, floor: 2990, depth: [2, 2, 3, 3, 4, 3, 4, 4, 5, 5, 4, 5, 5, 4, 4, 5, 4, 3, 4, 3, 3, 2] },
  hero: {
    top: 24, height: 596,
    sign: { x: 200, y: 150, width: 300, height: 82, chains: [80, 320], logo: 52, size: 36, gap: 14 },
    shade: [180, 452, 330, 166, 0.62],
    title: { x: 40, rows: [380, 433, 486], size: 45 },
    text: { x: 41, y: 525, size: 17, leading: 25, room: 330 },
    palms: { tall: [656, 262], low: [800, 262] },
  },
  turtle: { in: 'hero', seconds: 8 },
  buttons: {
    top: 620, height: 100, scale: 2,
    docs: { left: 0, width: 280, x: 40, y: 640 },
    discord: { left: 280, width: 280, x: 280, y: 640 },
  },
  reef: { left: 560, width: 280, top: 620, height: 100, fish: [['clownfish', 650, 654, 17, 0.9], ['clownfish', 616, 670, 17.6, 0.8], ['yellowTang', 790, 682, 23, -0.9]] },
  plugins: {
    top: 720, height: 160, title: { x: 40, y: 806, size: 36 }, text: { x: 41, y: 840, size: 17 },
    fish: [
      ['cod', 520, 760, 31, -0.8], ['cod', 562, 778, 32, -0.7], ['cod', 588, 752, 30.4, -0.75],
      ['angelfish', 672, 828, 26, 1], ['angelfish', 630, 844, 26.8, 0.9], ['parrotfish', 780, 812, 21, -1.1],
    ],
    bubbles: [[462, 9, 7, 0.3], [740, 11, 8, 0.65]],
    tiles: [
      { left: 0, width: 280, top: 880, height: 130, pane: { x: 28, y: 890, width: 248, height: 110 } },
      { left: 280, width: 280, top: 880, height: 130, pane: { x: 296, y: 890, width: 248, height: 110 } },
      { left: 560, width: 280, top: 880, height: 130, pane: { x: 564, y: 890, width: 248, height: 110 } },
      { left: 0, width: 420, top: 1010, height: 130, pane: { x: 28, y: 1020, width: 382, height: 110 } },
      { left: 420, width: 420, top: 1010, height: 130, pane: { x: 430, y: 1020, width: 382, height: 110 } },
    ],
    icon: 64, name: 18, size: 16, leading: 21,
  },
  waves: { top: 1140, height: 170, pane: { x: 28, y: 1150, width: 784, height: 146 }, icon: 96, inset: 24, name: 27, title: 17, size: 16, leading: 22 },
  whale: { top: 1310, height: 380, seconds: 9 },
  people: {
    top: 1690, height: 320, title: { x: 40, y: 1758, size: 36 }, text: { x: 41, y: 1792, size: 17 },
    creators: { x: 40, y: 1822, step: 54, picture: 42, size: 17 },
    servers: { x: 430, y: 1716, width: 181, height: 121, gap: 20, inset: 14, picture: 60, size: 16, leading: 19 },
  },
  source: {
    top: 2010, height: 190, title: { x: 40, y: 2096, size: 36 }, text: { x: 41, y: 2130, size: 17 }, squid: { at: [483, 2106], size: 0.8, seconds: 4.4 }, bubbles: [[420, 9, 8, 0.4], [798, 8, 9, 0.7]],
    tiles: [
      { left: 0, width: 280, top: 2200, height: 126, pane: { x: 28, y: 2208, width: 248, height: 110 } },
      { left: 280, width: 280, top: 2200, height: 126, pane: { x: 296, y: 2208, width: 248, height: 110 } },
      { left: 560, width: 280, top: 2200, height: 126, pane: { x: 564, y: 2208, width: 248, height: 110 } },
    ],
    name: 18, size: 16, leading: 21,
  },
  community: { top: 2326, height: 864, button: { x: 246, y: 2430, scale: 3 }, chest: [610, 2925] },
};

/** What a phone gets, and every window in which GitHub leaves the page less than some 550 px. */
const row = (top, i) => ({ left: 0, width: 320, top: top + i * 96, height: 96, pane: { x: 16, y: top + i * 96 + 6, width: 288, height: 84 } });

export const mobile = {
  name: 'mobile',
  suffix: '-m',
  width: 320,
  bottom: 3635,
  brim: 20,
  corner: 3,
  blend: { reef: [500, 600], open: [1560, 1740], deep: [2220, 2400] },
  shades: [[120, 916, 220, 70, 0.6], [120, 2000, 220, 70, 0.4], [110, 2546, 220, 70, 0.4]],
  ground: { from: -8, block: 24, floor: 3495, depth: [2, 3, 3, 4, 4, 5, 4, 5, 5, 4, 4, 3, 3, 2] },
  hero: {
    top: -6, height: 450,
    sign: { x: 112, y: 78, width: 196, height: 53.5, chains: [36, 188], logo: 32, size: 27, gap: 8 },
    shade: [130, 330, 230, 130, 0.62],
    title: { x: 16, rows: [274, 316, 358], size: 36 },
    text: { x: 16, y: 388, size: 16, leading: 23, room: 290 },
    palms: { tall: [262, 190], low: [313, 190] },
  },
  turtle: { in: 'reef', seconds: 8 },
  buttons: {
    top: 444, height: 72, scale: 2,
    docs: { left: 0, width: 320, x: 16, y: 450 },
    discord: { left: 0, width: 320, top: 516, height: 74, x: 16, y: 522 },
  },
  reef: { left: 0, width: 320, top: 590, height: 280, fish: [['clownfish', 262, 640, 17, 0.9], ['clownfish', 286, 658, 17.6, 0.8], ['yellowTang', 60, 836, 23, -0.9]] },
  plugins: {
    top: 870, height: 90, title: { x: 16, y: 916, size: 27 }, text: { x: 16, y: 942, size: 16 },
    fish: [['cod', 214, 886, 21, -0.65], ['cod', 236, 898, 21.8, -0.55], ['angelfish', 284, 906, 26, 0.7]],
    bubbles: [[304, 9, 8, 0.65]],
    tiles: [0, 1, 2, 3, 4].map((i) => row(960, i)),
    icon: 56, name: 18, size: 16, leading: 21,
  },
  waves: { top: 1440, height: 254, pane: { x: 16, y: 1446, width: 288, height: 238 }, icon: 64, inset: 16, name: 27, title: 16, size: 16, leading: 22, stacked: true },
  whale: { top: 1694, height: 256, seconds: 9 },
  people: {
    top: 1950, height: 540, title: { x: 16, y: 1998, size: 27 }, text: { x: 16, y: 2024, size: 16 },
    creators: { x: 16, y: 2044, step: 52, picture: 42, size: 16 },
    servers: { x: 16, y: 2210, width: 136, height: 124, gap: 16, inset: 12, picture: 48, size: 16, leading: 19 },
  },
  source: {
    top: 2490, height: 100, title: { x: 16, y: 2540, size: 27 }, text: { x: 16, y: 2566, size: 16 }, squid: { at: [276, 2542], size: 0.4, seconds: 4.4 }, bubbles: [[304, 8, 9, 0.7]],
    tiles: [0, 1, 2].map((i) => row(2590, i)),
    name: 18, size: 16, leading: 21,
  },
  community: { top: 2878, height: 757, button: { x: 44, y: 3064, scale: 2 }, chest: [204, 3420] },
};

export const layouts = [desktop, mobile];
