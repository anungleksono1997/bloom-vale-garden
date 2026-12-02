// BLOOM VALE — main: the game loop, input, the menu/playing/paused/game-over
// state machine, the ?shot= screenshot scenes and the window.BLOOMVALE hooks.

import { CANVAS_W, CANVAS_H, DAY_SECONDS, DAYS_PER_SEASON, DAY_BANNER_SECONDS, INVENTORY, BEST_KEY } from './config.js';
import { CROPS, CROP_ORDER, stageOf } from './plants.js';
import { createEconomy, scoreOf } from './economy.js';
import { createGarden, plotAt, plantSeed, waterPlot, harvestPlot, shooPest, tickGarden, advanceDay, bestDay } from './garden.js';
import { drawScene, plotRect } from './render.js';
import { playPlant, playWater, playCoin, playPest, playDay, playWilt, playClick, playSplash, playHarvest, playShoo, playFanfare, setMuted, isMuted } from './audio.js';

const hasDom = typeof window !== 'undefined' && typeof document !== 'undefined';
const canvas = hasDom ? document.getElementById('game') : null;
const ctx = canvas ? canvas.getContext('2d') : null;

let screen = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
let garden = createGarden();
let econ = createEconomy();
let particles = [];
let banner = null;
let mouse = { x: CANVAS_W / 2, y: 300 };
let time = 0;
let finalScore = 0;
let newBest = false;
let best = 0;
let frozen = false; // ?shot= scenes freeze game time so screenshots are deterministic

// ------------------------------------------------------------ best score

function loadBest() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BEST_KEY, String(value));
  } catch (err) {
    // Best score is a nicety; a blocked store must never break the game.
  }
}

best = loadBest();

// ------------------------------------------------------------ particles

function spawnWater(x, y) {
  for (let i = 0; i < 10; i += 1) {
    particles.push({
      kind: 'drop', x: x - 24 + Math.random() * 48, y: y - 30,
      vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 60,
      life: 0.5, max: 0.5, size: 2.5 + Math.random() * 2, color: '#4aa8e8',
    });
  }
}

function spawnHarvest(x, y, cropId) {
  const crop = CROPS[cropId];
  for (let i = 0; i < 8; i += 1) {
    particles.push({
      kind: 'leaf', x, y: y - 20,
      vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 70,
      life: 0.8, max: 0.8, size: 4 + Math.random() * 3, color: crop.leaf, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
    });
  }
  for (let i = 0; i < 5; i += 1) {
    particles.push({
      kind: 'coin', x, y: y - 24,
      vx: (Math.random() - 0.5) * 70, vy: -90 - Math.random() * 60,
      life: 0.9, max: 0.9, size: 7, color: '#ffd60a',
    });
  }
}

function spawnPuff(x, y) {
  for (let i = 0; i < 6; i += 1) {
    particles.push({
      kind: 'puff', x, y,
      vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30,
      life: 0.5, max: 0.5, size: 5 + Math.random() * 4, color: 'rgba(120,120,120,0.7)',
    });
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'coin' || p.kind === 'leaf') p.vy += 220 * dt;
    if (p.kind === 'leaf') p.rot = (p.rot || 0) + (p.vr || 0) * dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
}

// ------------------------------------------------------------ game flow

function showDayBanner(day) {
  banner = { text: 'Hari ' + day + ' — Matahari terbit', until: time + DAY_BANNER_SECONDS, duration: DAY_BANNER_SECONDS };
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'day') {
      showDayBanner(ev.day);
      playDay();
    } else if (ev.type === 'pest') {
      playPest();
    } else if (ev.type === 'wilt') {
      playWilt();
    } else if (ev.type === 'gameover') {
      finishGame();
    }
  }
}

export function startGame() {
  garden = createGarden();
  econ = createEconomy();
  particles = [];
  finalScore = 0;
  newBest = false;
  screen = 'playing';
  showDayBanner(1);
  playClick();
}

function finishGame() {
  finalScore = scoreOf(econ);
  newBest = finalScore > best && finalScore > 0;
  if (newBest) {
    best = finalScore;
    saveBest(best);
  }
  screen = 'gameover';
  playFanfare();
}

function togglePause() {
  if (screen === 'playing') screen = 'paused';
  else if (screen === 'paused') screen = 'playing';
}

// ------------------------------------------------------------ input

function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (CANVAS_W / rect.width),
    y: (clientY - rect.top) * (CANVAS_H / rect.height),
  };
}

function seedCardAt(x, y) {
  const barY = INVENTORY.y;
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const cx = INVENTORY.x0 + i * (INVENTORY.cardW + INVENTORY.gap);
    const cy = barY + 24;
    if (x >= cx && x <= cx + INVENTORY.cardW && y >= cy && y <= cy + INVENTORY.cardH) return CROP_ORDER[i];
  }
  return null;
}

function toolChipAt(x, y) {
  const barY = INVENTORY.y;
  const rx = INVENTORY.x0 + 4 * (INVENTORY.cardW + INVENTORY.gap) + 4;
  const rw = CANVAS_W - 10 - rx;
  if (x >= rx && x <= rx + rw && y >= barY + 24 && y <= barY + 68) return 'water';
  if (x >= rx && x <= rx + rw && y >= barY + 76 && y <= barY + 120) return 'harvest';
  return null;
}

function plotAtPoint(x, y) {
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { col, row, rect: r };
    }
  }
  return null;
}

function clickPlot(col, row) {
  const plot = plotAt(garden, col, row);
  if (!plot) return;
  const r = plotRect(col, row);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;

  // Aphids first: any click on a buggy plot shoos them.
  if (plot.pest) {
    if (shooPest(garden, col, row)) {
      spawnPuff(cx, cy - 20);
      playShoo();
    }
    return;
  }
  // A mature (or wilted) crop is always harvested.
  if (plot.crop && (stageOf(plot.progress) === 3 || plot.wilted)) {
    const result = harvestPlot(garden, econ, col, row);
    if (result && result.cropId) {
      spawnHarvest(cx, cy, result.cropId);
      playHarvest();
    } else if (result && result.cleared) {
      spawnPuff(cx, cy - 10);
      playClick();
    }
    return;
  }
  // An empty bed takes a seed (or a drink from the can).
  if (!plot.crop) {
    if (garden.tool === 'seed') {
      if (plantSeed(garden, econ, col, row, garden.selectedSeed)) {
        spawnPuff(cx, cy);
        playPlant();
      }
    } else if (garden.tool === 'water') {
      waterPlot(garden, col, row);
      spawnWater(cx, cy);
      playSplash();
    }
    return;
  }
  // A growing crop gets watered, whatever the tool in hand.
  if (garden.tool !== 'harvest') {
    waterPlot(garden, col, row);
    spawnWater(cx, cy);
    playWater();
  }
}

function handleClick(clientX, clientY) {
  if (!canvas) return;
  const p = toLogical(clientX, clientY);
  mouse = p;
  if (screen === 'menu') {
    startGame();
    return;
  }
  if (screen === 'gameover') {
    startGame();
    return;
  }
  if (screen === 'paused') {
    togglePause();
    return;
  }
  const seed = seedCardAt(p.x, p.y);
  if (seed) {
    garden.tool = 'seed';
    garden.selectedSeed = seed;
    playClick();
    return;
  }
  const chip = toolChipAt(p.x, p.y);
  if (chip) {
    garden.tool = chip;
    playClick();
    return;
  }
  const plot = plotAtPoint(p.x, p.y);
  if (plot) clickPlot(plot.col, plot.row);
}

function handleKey(key) {
  const k = key.toLowerCase();
  if (k === 'enter') {
    if (screen === 'menu' || screen === 'gameover') startGame();
    else if (screen === 'paused') togglePause();
    return;
  }
  if (screen !== 'playing' && screen !== 'paused') return;
  if (k === 'p') {
    togglePause();
    return;
  }
  if (k === 'm') {
    setMuted(!isMuted());
    return;
  }
  if (screen !== 'playing') return;
  if (k >= '1' && k <= '4') {
    garden.tool = 'seed';
    garden.selectedSeed = CROP_ORDER[Number(k) - 1];
    playClick();
  } else if (k === 'w') {
    garden.tool = 'water';
    playClick();
  } else if (k === 'h') {
    garden.tool = 'harvest';
    playClick();
  }
}

// ------------------------------------------------------------ loop

function update(dt) {
  time += dt;
  if (screen === 'playing' && !frozen) {
    handleEvents(tickGarden(garden, dt));
  }
  updateParticles(dt);
}

function render() {
  if (!ctx) return;
  drawScene(ctx, {
    screen, garden, econ, time,
    particles, banner, mouse, best,
    finalScore, newBest,
  });
}

let lastNow = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000 || 0);
  lastNow = now;
  update(dt);
  render();
  if (hasDom) requestAnimationFrame(frame);
}

// Step one frame by hand (tests and the harness use this, not rAF).
export function stepFrame(dt) {
  update(dt || 1 / 60);
  render();
}

// ------------------------------------------------------------ ?shot= scenes

function setPlot(col, row, patch) {
  const plot = plotAt(garden, col, row);
  if (plot) Object.assign(plot, patch);
}

/** A rich mid-season frame: every stage on show, one crop ready, one bed
 *  being watered, one aphid, the can in hand, shop and calendar visible. */
function stagePlayShot() {
  garden = createGarden();
  econ = createEconomy();
  econ.coins = 47;
  econ.earned = 90;
  econ.harvests = 3;
  econ.harvestsByCrop = { carrot: 2, tomato: 1, pumpkin: 0, sunflower: 0 };
  garden.day = 3;
  garden.dayTime = 8;
  garden.tool = 'water';
  garden.selectedSeed = 'tomato';

  const layout = [
    // row 0: seed, sprout, growing (being watered), growing, mature carrot
    ['carrot', 0.10, 0], ['tomato', 0.45, 0], ['pumpkin', 0.80, 1], ['sunflower', 0.75, 0], ['carrot', 1, 1],
    // row 1: seed, sprout, mature pumpkin, growing + aphid, sprout
    ['tomato', 0.08, 0], ['carrot', 0.40, 1], ['pumpkin', 1, 0], ['tomato', 0.78, 0], ['sunflower', 0.45, 0],
    // row 2: seed, mature sunflower, growing, mature tomato, sprout
    ['pumpkin', 0.12, 0], ['sunflower', 1, 1], ['carrot', 0.70, 0], ['tomato', 1, 0], ['carrot', 0.38, 0],
    // row 3: sprout, seed, growing, seed, growing
    ['tomato', 0.42, 1], ['carrot', 0.06, 0], ['pumpkin', 0.72, 1], ['sunflower', 0.10, 0], ['tomato', 0.68, 0],
  ];
  layout.forEach(function (cell, i) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    setPlot(col, row, { crop: cell[0], progress: cell[1], moisture: cell[2], pest: false, matureTime: cell[1] >= 1 ? 2 : 0, wilted: false, splash: 0 });
  });
  // One aphid on the row-1 tomato, one bed mid-watering on row 0.
  setPlot(3, 1, { pest: true });
  setPlot(2, 0, { splash: 0.9, moisture: 1 });
  // The can hovers over the bed being watered.
  mouse = { x: 465, y: 118 };
  time = 1.2;
  frozen = true;
  banner = null;
  screen = 'playing';
}

/** The end-of-season honours board with a big final score. */
function stageEndShot() {
  garden = createGarden();
  econ = createEconomy();
  econ.coins = 85;
  econ.earned = 150;
  econ.harvests = 8;
  econ.harvestsByCrop = { carrot: 3, tomato: 3, pumpkin: 1, sunflower: 1 };
  garden.day = 5;
  garden.dayTime = DAY_SECONDS;
  garden.harvestsPerDay = [0, 2, 1, 2, 2, 1];
  garden.over = true;
  setPlot(0, 0, { crop: 'sunflower', progress: 1, moisture: 0.4 });
  setPlot(2, 1, { crop: 'tomato', progress: 1, moisture: 0.2 });
  setPlot(4, 2, { crop: 'pumpkin', progress: 0.8, moisture: 0.6 });
  finalScore = scoreOf(econ);
  newBest = true;
  time = 2.0;
  frozen = true;
  banner = null;
  screen = 'gameover';
}

function stageShot(name) {
  if (name === 'play') stagePlayShot();
  else if (name === 'end') stageEndShot();
  else {
    screen = 'menu';
    time = 1.0;
    frozen = true;
  }
}

// ------------------------------------------------------------ debug hooks

const BLOOMVALE = {
  get state() { return screen; },
  get score() { return scoreOf(econ); },
  get coins() { return econ.coins; },
  get day() { return garden.day; },
  get harvests() { return econ.harvests; },
  get plots() { return garden.plots; },
  get econ() { return econ; },
  get garden() { return garden; },
  start: startGame,
  plant(col, row, seed) { return plantSeed(garden, econ, col, row, seed); },
  water(col, row) { return waterPlot(garden, col, row); },
  harvest(col, row) { return harvestPlot(garden, econ, col, row); },
  shoo(col, row) { return shooPest(garden, col, row); },
  advanceDay() {
    const events = advanceDay(garden);
    handleEvents(events);
    return events;
  },
  endGame() {
    if (!garden.over) {
      garden.over = true;
      finishGame();
    }
  },
  _set(partial) {
    if (!partial) return;
    if (partial.coins !== undefined) econ.coins = partial.coins;
    if (partial.earned !== undefined) econ.earned = partial.earned;
    if (partial.harvests !== undefined) econ.harvests = partial.harvests;
    if (partial.day !== undefined) garden.day = partial.day;
    if (partial.dayTime !== undefined) garden.dayTime = partial.dayTime;
    if (partial.tool !== undefined) garden.tool = partial.tool;
    if (partial.selectedSeed !== undefined) garden.selectedSeed = partial.selectedSeed;
    if (partial.plots) {
      partial.plots.forEach(function (patch, i) {
        if (patch && garden.plots[i]) Object.assign(garden.plots[i], patch);
      });
    }
    if (partial.screen !== undefined) screen = partial.screen;
  },
  _click(x, y) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    handleClick(rect.left + (x / CANVAS_W) * rect.width, rect.top + (y / CANVAS_H) * rect.height);
  },
  _key(key) { handleKey(key); },
  _step(dt) { stepFrame(dt); },
  _time() { return time; },
};

if (hasDom) {
  window.BLOOMVALE = BLOOMVALE;

  canvas.addEventListener('click', function (ev) { handleClick(ev.clientX, ev.clientY); });
  canvas.addEventListener('mousemove', function (ev) { mouse = toLogical(ev.clientX, ev.clientY); });
  window.addEventListener('keydown', function (ev) {
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(ev.key)) ev.preventDefault();
    handleKey(ev.key);
  });
  window.addEventListener('blur', function () {
    if (screen === 'playing') screen = 'paused';
  });

  const params = new URLSearchParams(window.location.search || '');
  const shot = params.get('shot');
  if (shot) stageShot(shot);
  render();
  requestAnimationFrame(function (now) {
    lastNow = now;
    requestAnimationFrame(frame);
  });
}

export { BLOOMVALE };
