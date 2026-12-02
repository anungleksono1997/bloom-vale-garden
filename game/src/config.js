// BLOOM VALE — shared constants: days, coins, garden geometry, difficulty ramp.
// Crop definitions live in plants.js; money rules live in economy.js.

export const CANVAS_W = 960;
export const CANVAS_H = 720;

export const DAY_SECONDS = 20; // one in-game day lasts 20 real seconds
export const DAYS_PER_SEASON = 5; // a season is 5 days, then the game ends
export const START_COINS = 30;

export const COLS = 5;
export const ROWS = 4;

// Growth: dry soil grows at DRY_RATE of the watered speed, so watering matters.
export const DRY_RATE = 0.3;
export const MOISTURE_DECAY = 0.07; // moisture lost per second after watering (one watering ≈ 14 s wet)
export const WILT_AFTER = DAY_SECONDS; // a mature crop wilts if unharvested for a day

// Difficulty ramp: later days are livelier. Pests arrive sooner and crops grow
// a little faster, so the last days reward bold planting.
export const PEST_MIN = 7; // seconds between aphid visits on day 1
export const PEST_MAX = 13;
export const PEST_RAMP = 0.14; // pest interval shrinks this much per day
export const PEST_MIN_INTERVAL = 3.5; // never faster than this
export const GROWTH_RAMP = 0.12; // growth speeds up this much per day

export const DAY_BANNER_SECONDS = 2.6; // how long "Hari 2 — Matahari terbit" shows
export const SPLASH_SECONDS = 0.9; // how long watering droplets stay visible

// Garden geometry (logical canvas pixels).
export const GARDEN = {
  x: 60,
  y: 96,
  plotW: 150,
  plotH: 104,
  gapX: 15,
  gapY: 12,
};

// Bottom inventory bar geometry: 4 seed cards plus a harvest basket.
export const INVENTORY = {
  y: 580,
  h: 124,
  x0: 24,
  cardW: 185,
  cardH: 96,
  gap: 12,
};

// Top HUD geometry.
export const HUD = {
  h: 78,
  calendarX: 668,
  calendarY: 14,
  dayBoxW: 46,
  dayBoxH: 44,
  dayGap: 6,
};

export const BEST_KEY = 'bloomvale.best';
