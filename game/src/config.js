// Sprout & Season — every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full year: 4 seasons of 7 days. The festival comes after day 28. */
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASON_COUNT;
export const FESTIVAL_GOAL = 500;

export const SEASONS = [
  { name: 'Spring', color: '#7bc043', dark: '#4d8a2a', sky: '#bfe3a8' },
  { name: 'Summer', color: '#f2c94c', dark: '#c79a1d', sky: '#ffe9a8' },
  { name: 'Autumn', color: '#e8862e', dark: '#b25a12', sky: '#f7c98f' },
  { name: 'Winter', color: '#7fb3e8', dark: '#4a7fb5', sky: '#cfe4f7' },
];

/**
 * The four crops, each with its own schedule and home season. A crop planted in its
 * home season grows at full speed and yields a bonus fruit; out of season it grows
 * at half speed and yields one. No crop is a copy of anything commercial: these are
 * our own plants, colours and names.
 */
export const CROPS = [
  {
    id: 'pea', name: 'Springpea', days: 3, cost: 4, sell: 10, season: 0,
    leaf: '#5da83c', fruit: '#8ed081', blush: '#c9f2b0',
    note: 'Quick and kind: three days from seed to pod.',
  },
  {
    id: 'sun', name: 'Sunpetal', days: 2, cost: 3, sell: 8, season: 1,
    leaf: '#4d8a2a', fruit: '#f2c94c', blush: '#fff3b0',
    note: 'The fastest flower in the valley. Loves the sun.',
  },
  {
    id: 'moon', name: 'Moonmelon', days: 5, cost: 8, sell: 24, season: 2,
    leaf: '#3f7a44', fruit: '#9b7ede', blush: '#d9ccff',
    note: 'Slow, heavy and worth it: five days to a fat melon.',
  },
  {
    id: 'frost', name: 'Frostberry', days: 4, cost: 6, sell: 18, season: 3,
    leaf: '#2e6b4f', fruit: '#5b8def', blush: '#cfe4ff',
    note: 'Blue berries that only sweeten in the cold.',
  },
];

/** Three beds, six plots each: the whole garden the player tends. */
export const BEDS = 3;
export const PLOTS_PER_BED = 6;

/** Water: a watering raises moisture by this much; a day dries it by this much. */
export const WATER_ADD = 60;
export const WATER_DRY_PER_DAY = 35;
export const MOISTURE_MAX = 100;

/** Each day a tilled plot has this chance to sprout a weed, which stalls its crop. */
export const WEED_CHANCE = 0.12;

/** Weather rolled each morning: rain waters every bed for free. */
export const WEATHER = {
  sunny: { chance: 0.6, label: 'Sunny' },
  rain: { chance: 0.25, label: 'Rain' },
  cloudy: { chance: 0.15, label: 'Cloudy' },
};

/** The market moves a little every morning: each crop's price times this. */
export const PRICE_JITTER = 0.2;

/** Starting purse and seed pouch. */
export const START_COINS = 20;
export const START_SEEDS = 2;

export const PALETTE = {
  backdrop: '#20291d',
  sky: '#bfe3a8',
  grass: '#6da34a',
  grassDark: '#5a8c3d',
  path: '#c9a86a',
  pathDark: '#b08d55',
  bedWood: '#8a5a2b',
  bedWoodDark: '#6e451f',
  soil: '#5b3a22',
  soilTilled: '#6d4527',
  soilWet: '#4a2f1a',
  soilDry: '#7a5233',
  panel: '#f7f0dc',
  panelDark: '#e8dcc0',
  ink: '#2e2418',
  muted: '#7a6a52',
  gold: '#f2c94c',
  red: '#d9534f',
  green: '#4d8a2a',
  white: '#fffdf5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best festival purse is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-and-season.best';
