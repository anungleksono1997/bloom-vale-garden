// BLOOM VALE — garden: the 5x4 soil plots and everything that happens on them.
// Planting, watering, growth ticks, aphids, harvests and the march of the days.

import {
  COLS, ROWS, DAY_SECONDS, DAYS_PER_SEASON,
  DRY_RATE, MOISTURE_DECAY, WILT_AFTER, PEST_MIN, PEST_MAX, SPLASH_SECONDS,
} from './config.js';
import { CROPS, growthTimeFor, pestIntervalFor } from './plants.js';
import { buySeed, earnHarvest } from './economy.js';

export function plotIndex(col, row) {
  return row * COLS + col;
}

export function inGarden(col, row) {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}

export function plotAt(garden, col, row) {
  if (!inGarden(col, row)) return null;
  return garden.plots[plotIndex(col, row)];
}

function emptyPlot() {
  return { crop: null, progress: 0, moisture: 0, pest: false, matureTime: 0, wilted: false, splash: 0 };
}

export function createGarden() {
  const plots = [];
  for (let i = 0; i < COLS * ROWS; i += 1) plots.push(emptyPlot());
  return {
    day: 1,
    dayTime: 0,
    plots,
    pestTimer: PEST_MIN + Math.random() * (PEST_MAX - PEST_MIN),
    tool: 'water', // 'water' | 'harvest' | 'seed'
    selectedSeed: 'carrot',
    harvestsPerDay: [0, 0, 0, 0, 0, 0], // index by day, day 1..5
    over: false,
  };
}

/** Plant a seed on an empty plot, paying for it. Returns true when planted. */
export function plantSeed(garden, econ, col, row, cropId) {
  const plot = plotAt(garden, col, row);
  const crop = CROPS[cropId];
  if (!plot || !crop || plot.crop || garden.over) return false;
  if (!buySeed(econ, cropId)) return false;
  plot.crop = cropId;
  plot.progress = 0;
  plot.matureTime = 0;
  plot.wilted = false;
  plot.pest = false;
  return true;
}

/** Water a plot: soil soaks up, droplets fly. Returns true when watered. */
export function waterPlot(garden, col, row) {
  const plot = plotAt(garden, col, row);
  if (!plot || garden.over) return false;
  plot.moisture = 1;
  plot.splash = SPLASH_SECONDS;
  return true;
}

/** Chase the aphids off a plot. Returns true when a pest was shooed. */
export function shooPest(garden, col, row) {
  const plot = plotAt(garden, col, row);
  if (!plot || !plot.pest) return false;
  plot.pest = false;
  return true;
}

/**
 * Harvest a plot. A mature crop pays out; a wilted one is cleared for nothing.
 * Returns { coins, cropId } on a harvest, { cleared: true } on a wilted clear,
 * or null when there is nothing to take.
 */
export function harvestPlot(garden, econ, col, row) {
  const plot = plotAt(garden, col, row);
  if (!plot || !plot.crop || garden.over) return null;
  if (plot.wilted) {
    Object.assign(plot, emptyPlot(), { moisture: plot.moisture });
    return { cleared: true, coins: 0, cropId: null };
  }
  if (plot.progress < 1) return null;
  const cropId = plot.crop;
  const coins = earnHarvest(econ, cropId);
  garden.harvestsPerDay[garden.day] = (garden.harvestsPerDay[garden.day] || 0) + 1;
  Object.assign(plot, emptyPlot(), { moisture: plot.moisture });
  return { cleared: false, coins, cropId };
}

/** The day with the most harvests, for the end-of-season honours. */
export function bestDay(garden) {
  let best = 1;
  let count = 0;
  for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
    const c = garden.harvestsPerDay[d] || 0;
    if (c > count) {
      count = c;
      best = d;
    }
  }
  return { day: best, harvests: count };
}

function spawnPest(garden) {
  const planted = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const plot = plotAt(garden, col, row);
      if (plot.crop && !plot.pest && !plot.wilted) planted.push({ col, row });
    }
  }
  if (planted.length === 0) return null;
  const pick = planted[Math.floor(Math.random() * planted.length)];
  plotAt(garden, pick.col, pick.row).pest = true;
  return pick;
}

function rollDay(garden, events) {
  garden.dayTime -= DAY_SECONDS;
  garden.day += 1;
  if (garden.day > DAYS_PER_SEASON) {
    garden.over = true;
    events.push({ type: 'gameover' });
  } else {
    events.push({ type: 'day', day: garden.day });
  }
}

/**
 * Advance the garden by dt seconds: growth, drying soil, wilting, aphids,
 * and the day rolling over. Returns the events that happened this tick.
 */
export function tickGarden(garden, dt) {
  const events = [];
  if (garden.over) return events;
  garden.dayTime += dt;

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const plot = plotAt(garden, col, row);
      if (plot.splash > 0) plot.splash = Math.max(0, plot.splash - dt);
      if (plot.moisture > 0) plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY * dt);
      if (!plot.crop || plot.wilted) continue;
      if (plot.pest) continue; // aphids pause growth until shooed away
      const crop = CROPS[plot.crop];
      const wet = plot.moisture > 0.05 ? 1 : DRY_RATE;
      plot.progress += (dt / growthTimeFor(crop, garden.day)) * wet;
      if (plot.progress >= 1) {
        plot.progress = 1;
        plot.matureTime += dt;
        if (plot.matureTime > WILT_AFTER) {
          plot.wilted = true;
          events.push({ type: 'wilt', col, row });
        }
      }
    }
  }

  garden.pestTimer -= dt;
  if (garden.pestTimer <= 0) {
    garden.pestTimer = pestIntervalFor(garden.day) * (0.8 + Math.random() * 0.4);
    const spot = spawnPest(garden);
    if (spot) events.push({ type: 'pest', col: spot.col, row: spot.row });
  }

  if (garden.dayTime >= DAY_SECONDS) rollDay(garden, events);
  return events;
}

/** Force the day to roll over (debug hook and tests). */
export function advanceDay(garden) {
  const events = [];
  if (garden.over) return events;
  rollDay(garden, events);
  return events;
}
