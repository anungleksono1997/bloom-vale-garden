// BLOOM VALE — render: every pixel the player sees, drawn on one canvas.
// Menu, garden beds, crops at 4 growth stages, HUD, seed shop, season calendar,
// day banner, particles and the game-over honours board. No images, no fonts
// from the network: shapes, gradients and system fonts only.

import { CANVAS_W, CANVAS_H, COLS, ROWS, DAYS_PER_SEASON, DAY_SECONDS, GARDEN, INVENTORY, HUD } from './config.js';
import { CROPS, CROP_ORDER, stageOf, STAGE_NAMES } from './plants.js';
import { scoreOf, bestCrop } from './economy.js';
import { bestDay } from './garden.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function coinIcon(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd60a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c9930a';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9930a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ---------------------------------------------------------------- background

export function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#bfe8a8');
  grad.addColorStop(0.55, '#a5dc8d');
  grad.addColorStop(1, '#8fce6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Sun with a slow blink of rays.
  const sunX = 880;
  const sunY = 44;
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 176, 0.7)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * 32, sunY + Math.sin(a) * 32);
    ctx.lineTo(sunX + Math.cos(a) * 42, sunY + Math.sin(a) * 42);
    ctx.stroke();
  }

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((time * 6 + i * 340) % 1100) - 80;
    const cy = 30 + i * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 4, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grass tufts and wildflowers along the bottom edge.
  for (let i = 0; i < 24; i += 1) {
    const gx = 20 + i * 40 + (i % 3) * 7;
    const gy = CANVAS_H - 8;
    ctx.strokeStyle = '#5da244';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 4, gy - 12);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 4, gy - 13);
    ctx.stroke();
  }
  const flowerColors = ['#ff6b9d', '#ffd60a', '#c77dff', '#ffffff'];
  for (let i = 0; i < 8; i += 1) {
    const fx = 60 + i * 118;
    const fy = CANVAS_H - 16;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ------------------------------------------------------------------- plants

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One crop at one growth stage, swaying gently. (x, y) is the soil line. */
export function drawPlant(ctx, crop, stage, x, y, scale, sway, wilted) {
  const s = scale || 1;
  const leaf = wilted ? '#8a7d5a' : crop.leaf;
  const leafDark = wilted ? '#6e6244' : crop.leafDark;
  const fruit = wilted ? '#9a8a6a' : crop.fruit;
  ctx.save();
  ctx.translate(x + sway, y);

  if (stage === 0) {
    // Seeds: three tiny dots in a row on the soil.
    ctx.fillStyle = crop.seedColor;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(i * 9 * s, -3 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (stage === 1) {
    // Sprout: two small leaves.
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -10 * s);
    ctx.stroke();
    drawLeaf(ctx, 0, -10 * s, 12 * s, -0.7, leaf);
    drawLeaf(ctx, 0, -10 * s, 12 * s, 0.7, leaf);
  } else if (stage === 2) {
    // Growing: a bushier plant, no fruit yet.
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -22 * s);
    ctx.stroke();
    drawLeaf(ctx, 0, -14 * s, 20 * s, -0.9, leaf);
    drawLeaf(ctx, 0, -14 * s, 20 * s, 0.9, leaf);
    drawLeaf(ctx, 0, -22 * s, 18 * s, -0.25, leaf);
    drawLeaf(ctx, 0, -22 * s, 18 * s, 0.25, leafDark);
  } else if (crop.id === 'carrot') {
    // Mature carrot: leafy tops with orange shoulders in the soil.
    drawLeaf(ctx, 0, -16 * s, 26 * s, -0.8, leaf);
    drawLeaf(ctx, 0, -16 * s, 26 * s, 0.8, leaf);
    drawLeaf(ctx, 0, -20 * s, 24 * s, 0, leafDark);
    ctx.fillStyle = fruit;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 12 * s - 6 * s, -2 * s);
      ctx.lineTo(i * 12 * s + 6 * s, -2 * s);
      ctx.lineTo(i * 12 * s, 12 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (crop.id === 'tomato') {
    // Mature tomato: bush with red fruit.
    drawLeaf(ctx, 0, -14 * s, 24 * s, -1.0, leaf);
    drawLeaf(ctx, 0, -14 * s, 24 * s, 1.0, leaf);
    drawLeaf(ctx, 0, -24 * s, 22 * s, -0.3, leafDark);
    drawLeaf(ctx, 0, -24 * s, 22 * s, 0.3, leaf);
    ctx.fillStyle = fruit;
    const spots = [[-13, -8], [12, -12], [0, -20]];
    for (const spot of spots) {
      ctx.beginPath();
      ctx.arc(spot[0] * s, spot[1] * s, 7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc((spot[0] - 2) * s, (spot[1] - 2) * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fruit;
    }
  } else if (crop.id === 'pumpkin') {
    // Mature pumpkin: big leaves and one fat orange pumpkin.
    drawLeaf(ctx, -14, -10 * s, 24 * s, -1.1, leaf);
    drawLeaf(ctx, 14, -10 * s, 24 * s, 1.1, leafDark);
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.ellipse(0, -6 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d96f00';
    ctx.lineWidth = 2 * s;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(dx * s, -20 * s);
      ctx.quadraticCurveTo(dx * s + 3 * s, -6 * s, dx * s, 8 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = leafDark;
    ctx.beginPath();
    ctx.moveTo(0, -20 * s);
    ctx.lineTo(2 * s, -27 * s);
    ctx.stroke();
  } else {
    // Mature Golden Sunflower: tall stem, golden petals, dark centre.
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -38 * s);
    ctx.stroke();
    drawLeaf(ctx, 0, -14 * s, 18 * s, -0.9, leaf);
    drawLeaf(ctx, 0, -14 * s, 18 * s, 0.9, leafDark);
    ctx.fillStyle = fruit;
    for (let p = 0; p < 10; p += 1) {
      const a = (p / 10) * Math.PI * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * 12 * s, -38 * s + Math.sin(a) * 12 * s);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(7 * s, 0, 8 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath();
    ctx.arc(0, -38 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3608';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc((Math.cos(i * 2.4) * 5) * s, -38 * s + (Math.sin(i * 2.4) * 5) * s, 1.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// -------------------------------------------------------------------- pests

export function drawPestBug(ctx, x, y, time, seed) {
  const wiggle = Math.sin(time * 6 + seed) * 2;
  ctx.save();
  ctx.translate(x + wiggle, y);
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(5, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 1.2;
  for (let l = -1; l <= 1; l += 1) {
    ctx.beginPath();
    ctx.moveTo(l * 3, -3);
    ctx.lineTo(l * 3 - 2, -7);
    ctx.moveTo(l * 3, 3);
    ctx.lineTo(l * 3 - 2, 7);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------- watering can

export function drawWateringCan(ctx, x, y, scale, tilt) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt || 0);
  ctx.scale(s, s);
  // Body.
  ctx.fillStyle = '#3a86c8';
  roundRect(ctx, -16, -12, 30, 24, 8);
  ctx.fill();
  ctx.strokeStyle = '#1f5c8f';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Spout.
  ctx.strokeStyle = '#1f5c8f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(13, -6);
  ctx.lineTo(26, -14);
  ctx.stroke();
  ctx.fillStyle = '#3a86c8';
  ctx.beginPath();
  ctx.arc(28, -15, 5, 0, Math.PI * 2);
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#1f5c8f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-16, 0, 9, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  // Water drops from the spout.
  ctx.fillStyle = '#7cc4f5';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(32 + i * 3, -8 + i * 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------- garden

export function plotRect(col, row) {
  return {
    x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

export function drawGarden(ctx, garden, time) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const plot = garden.plots[row * COLS + col];
      const r = plotRect(col, row);
      const wet = plot.moisture > 0.05;

      // Bed: warm brown rounded soil with a darker rim.
      ctx.fillStyle = '#7a4a24';
      roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
      ctx.fill();
      ctx.fillStyle = wet ? '#5d3a1e' : '#8a5a33';
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fill();

      // Soil furrows.
      ctx.strokeStyle = wet ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let f = 1; f <= 3; f += 1) {
        const fy = r.y + (f * r.h) / 4;
        ctx.beginPath();
        ctx.moveTo(r.x + 10, fy);
        ctx.lineTo(r.x + r.w - 10, fy);
        ctx.stroke();
      }

      // Wet sheen.
      if (wet) {
        ctx.fillStyle = 'rgba(90, 160, 220, 0.18)';
        roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10);
        ctx.fill();
      }

      const cx = r.x + r.w / 2;
      const soilY = r.y + r.h - 26;
      const sway = Math.sin(time * 1.4 + (col * 7 + row * 3) * 0.9) * 2.2;

      if (plot.crop) {
        const crop = CROPS[plot.crop];
        const stage = stageOf(plot.progress);
        drawPlant(ctx, crop, stage, cx, soilY, 1, sway, plot.wilted);

        // Growth bar under a growing crop.
        if (stage < 3 && !plot.wilted) {
          const bw = 64;
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          roundRect(ctx, cx - bw / 2, r.y + r.h - 12, bw, 6, 3);
          ctx.fill();
          ctx.fillStyle = '#7ed957';
          roundRect(ctx, cx - bw / 2, r.y + r.h - 12, bw * plot.progress, 6, 3);
          ctx.fill();
        }

        // Mature: a golden sparkle so it is obvious it is ready.
        if (stage === 3 && !plot.wilted) {
          const tw = 0.6 + 0.4 * Math.sin(time * 4 + col);
          ctx.fillStyle = 'rgba(255, 214, 10, ' + tw.toFixed(2) + ')';
          ctx.font = '16px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✦', cx + 52, r.y + 16);
        }

        if (plot.wilted) {
          text(ctx, 'WILTED', cx, r.y + 14, 11, '#e8dcc8', '800', 'center');
        }
      } else {
        // Empty plot: a faint dotted hint of where to plant.
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.font = '20px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', cx, r.y + r.h / 2);
      }

      // Aphids on the leaves.
      if (plot.pest) {
        drawPestBug(ctx, cx - 18, soilY - 30, time, col * 3 + row);
        drawPestBug(ctx, cx + 14, soilY - 44, time, col * 5 + row * 2);
        text(ctx, 'PEST!', cx, r.y + 14, 11, '#ff5d5d', '800', 'center');
      }

      // Watering in progress: droplets and a tilted can above the bed.
      if (plot.splash > 0) {
        const alpha = Math.max(0, plot.splash / 0.9);
        ctx.fillStyle = 'rgba(124, 196, 245, ' + alpha.toFixed(2) + ')';
        for (let d = 0; d < 7; d += 1) {
          const dx = cx - 30 + d * 10;
          const dy = r.y + 18 + ((d * 13) % 30) * (1 - alpha * 0.5);
          ctx.beginPath();
          ctx.arc(dx, dy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        drawWateringCan(ctx, cx + 52, r.y - 6, 0.8, -0.35);
      }
    }
  }
}

// ---------------------------------------------------------------------- HUD

export function drawHUD(ctx, garden, econ, time) {
  // Top bar.
  ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
  roundRect(ctx, 10, 8, CANVAS_W - 20, 66, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 120, 60, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Coins, top-left, big and readable.
  coinIcon(ctx, 44, 41, 16);
  text(ctx, String(econ.coins), 68, 42, 32, '#5b3a00', '800');

  // Score, top-centre.
  text(ctx, 'SCORE', 480, 26, 13, '#7a8a5a', '800', 'center');
  text(ctx, String(scoreOf(econ)), 480, 52, 32, '#2e7d32', '800', 'center');

  // Day label + season calendar, top-right.
  const dayLeft = DAY_SECONDS - garden.dayTime;
  text(ctx, 'DAY ' + garden.day + '/' + DAYS_PER_SEASON, HUD.calendarX - 12, 26, 13, '#7a8a5a', '800', 'right');
  text(ctx, Math.ceil(dayLeft) + 's', HUD.calendarX - 12, 50, 16, '#5b7a3a', '800', 'right');
  drawSeasonCalendar(ctx, garden);
}

export function drawSeasonCalendar(ctx, garden) {
  const totalW = DAYS_PER_SEASON * HUD.dayBoxW + (DAYS_PER_SEASON - 1) * HUD.dayGap;
  text(ctx, 'S E A S O N', HUD.calendarX + totalW / 2, 20, 10, '#7a8a5a', '800', 'center');
  for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
    const bx = HUD.calendarX + (d - 1) * (HUD.dayBoxW + HUD.dayGap);
    const by = HUD.calendarY + 16;
    const current = d === garden.day;
    const past = d < garden.day;
    ctx.fillStyle = current ? '#43a047' : past ? '#a5d6a7' : '#e8e2d0';
    roundRect(ctx, bx, by, HUD.dayBoxW, HUD.dayBoxH, 9);
    ctx.fill();
    ctx.lineWidth = current ? 3 : 1.5;
    ctx.strokeStyle = current ? '#1b5e20' : '#b9b39a';
    ctx.stroke();
    text(ctx, String(d), bx + HUD.dayBoxW / 2, by + HUD.dayBoxH / 2 - 4, 20, current ? '#ffffff' : '#5d6b4a', '800', 'center');
    if (past) {
      text(ctx, '✓', bx + HUD.dayBoxW / 2, by + HUD.dayBoxH - 10, 11, '#2e7d32', '800', 'center');
    } else if (current) {
      text(ctx, '☀', bx + HUD.dayBoxW / 2, by + HUD.dayBoxH - 10, 11, '#fff9c4', '800', 'center');
    }
  }
}

// ------------------------------------------------------------ seed shop HUD

export function drawSeedShop(ctx, garden, econ, mouse) {
  const barY = INVENTORY.y;
  ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
  roundRect(ctx, 10, barY - 8, CANVAS_W - 20, INVENTORY.h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 120, 60, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'SEED SHOP — click a seed, then click a plot', INVENTORY.x0, barY + 8, 13, '#7a8a5a', '800');

  CROP_ORDER.forEach(function (cropId, i) {
    const crop = CROPS[cropId];
    const cx = INVENTORY.x0 + i * (INVENTORY.cardW + INVENTORY.gap);
    const cy = barY + 24;
    const selected = garden.tool === 'seed' && garden.selectedSeed === cropId;
    const afford = econ.coins >= crop.cost;
    const hover = mouse && mouse.x >= cx && mouse.x <= cx + INVENTORY.cardW && mouse.y >= cy && mouse.y <= cy + INVENTORY.cardH;

    ctx.fillStyle = selected ? '#e8f5e9' : '#ffffff';
    roundRect(ctx, cx, cy, INVENTORY.cardW, INVENTORY.cardH, 12);
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? '#43a047' : hover ? '#81c784' : '#d8d2bd';
    ctx.stroke();
    if (!afford) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      roundRect(ctx, cx, cy, INVENTORY.cardW, INVENTORY.cardH, 12);
      ctx.fill();
    }

    // Mini mature plant as the card's picture.
    drawPlant(ctx, crop, 3, cx + 34, cy + 74, 0.62, 0, false);
    text(ctx, crop.short || crop.name, cx + 62, cy + 22, 16, '#2e4a22', '800');
    text(ctx, crop.blurb, cx + 62, cy + 42, 11, '#7a8a5a', '600');
    coinIcon(ctx, cx + 70, cy + 66, 8);
    text(ctx, String(crop.cost), cx + 84, cy + 67, 16, afford ? '#5b3a00' : '#c62828', '800');
    text(ctx, 'sells ' + crop.sell, cx + 122, cy + 67, 12, '#5b7a3a', '700');
    if (selected) text(ctx, '✓ IN HAND', cx + INVENTORY.cardW - 10, cy + 16, 11, '#2e7d32', '800', 'right');
  });

  // Right column: tool in hand + harvest basket.
  const rx = INVENTORY.x0 + 4 * (INVENTORY.cardW + INVENTORY.gap) + 4;
  const rw = CANVAS_W - 10 - rx;
  ctx.fillStyle = '#e3f2fd';
  roundRect(ctx, rx, barY + 24, rw, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#90caf9';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (garden.tool === 'water') {
    drawWateringCan(ctx, rx + 20, barY + 46, 0.7, 0);
    text(ctx, 'Watering Can', rx + 38, barY + 47, 12, '#155a8a', '800');
  } else if (garden.tool === 'harvest') {
    text(ctx, '✂ Harvest', rx + 12, barY + 47, 14, '#6d4c00', '800');
  } else {
    const crop = CROPS[garden.selectedSeed];
    text(ctx, '✿ ' + (crop.short || crop.name) + ' seed', rx + 12, barY + 47, 12, '#2e7d32', '800');
  }

  // Harvest basket.
  ctx.fillStyle = '#fff3e0';
  roundRect(ctx, rx, barY + 76, rw, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffcc80';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(rx + 12, barY + 92);
  ctx.lineTo(rx + 32, barY + 92);
  ctx.lineTo(rx + 29, barY + 110);
  ctx.lineTo(rx + 15, barY + 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8c00';
  ctx.beginPath();
  ctx.arc(rx + 18, barY + 90, 4, 0, Math.PI * 2);
  ctx.arc(rx + 26, barY + 88, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'Harvest: ' + econ.harvests, rx + 40, barY + 99, 14, '#6d4c00', '800');
}

// -------------------------------------------------------------- particles

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === 'coin') {
      coinIcon(ctx, p.x, p.y, p.size);
    } else if (p.kind === 'leaf') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'drop') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - a)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// -------------------------------------------------------------- day banner

export function drawDayBanner(ctx, banner, time) {
  if (!banner) return;
  const remain = banner.until - time;
  if (remain <= 0) return;
  const alpha = Math.min(1, remain / 0.6, (banner.duration - remain) / 0.3);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const w = 460;
  const h = 64;
  const x = (CANVAS_W - w) / 2;
  const y = 210;
  ctx.fillStyle = 'rgba(46, 90, 40, 0.92)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '☀  ' + banner.text, CANVAS_W / 2, y + h / 2, 26, '#fffde7', '800', 'center');
  ctx.restore();
}

// ------------------------------------------------------------ tool cursor

export function drawToolCursor(ctx, garden, mouse) {
  if (!mouse) return;
  if (garden.tool === 'water') {
    drawWateringCan(ctx, mouse.x + 18, mouse.y - 14, 0.9, -0.3);
  } else if (garden.tool === 'harvest') {
    ctx.fillStyle = '#6d4c00';
    ctx.font = '22px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('✂', mouse.x + 10, mouse.y - 10);
  }
}

// ------------------------------------------------------------------ screens

export function drawMenuScreen(ctx, best, time) {
  drawBackground(ctx, time);
  // A little demo garden behind the panel.
  ctx.fillStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(255, 251, 235, 0.95)';
  roundRect(ctx, 130, 90, 700, 540, 24);
  ctx.fill();
  ctx.strokeStyle = '#81c784';
  ctx.lineWidth = 3;
  ctx.stroke();

  text(ctx, '🌻  BLOOM VALE  🌻', CANVAS_W / 2, 160, 54, '#2e7d32', '800', 'center');
  text(ctx, 'Grow a golden garden in 5 sunny days', CANVAS_W / 2, 210, 20, '#5b7a3a', '600', 'center');

  const lines = [
    '1.  Pick a seed below, click a soil bed to plant it.',
    '2.  Water with the can — wet soil grows 3× faster.',
    '3.  Click aphids to shoo them, or they stop growth.',
    '4.  Click a sparkling mature crop to harvest it for coins.',
    '5.  Carrots are cheap, the Golden Sunflower pays 60 coins!',
  ];
  lines.forEach(function (line, i) {
    text(ctx, line, CANVAS_W / 2, 268 + i * 34, 18, '#33502a', '600', 'center');
  });

  text(ctx, 'Keys:  1-4 seeds   •   W water   •   H harvest   •   P pause   •   M mute', CANVAS_W / 2, 470, 15, '#7a8a5a', '700', 'center');
  if (best > 0) text(ctx, 'BEST SCORE: ' + best, CANVAS_W / 2, 512, 22, '#b8860b', '800', 'center');

  const pulse = 0.7 + 0.3 * Math.sin(time * 3);
  ctx.fillStyle = 'rgba(67, 160, 71, ' + pulse.toFixed(2) + ')';
  roundRect(ctx, 330, 540, 300, 56, 16);
  ctx.fill();
  text(ctx, 'Click or press Enter to start', CANVAS_W / 2, 569, 20, '#ffffff', '800', 'center');
}

export function drawPausedScreen(ctx) {
  ctx.fillStyle = 'rgba(20, 40, 20, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'PAUSED', CANVAS_W / 2, 330, 54, '#ffffff', '800', 'center');
  text(ctx, 'Press P or click to keep gardening', CANVAS_W / 2, 390, 20, '#e8f5e9', '600', 'center');
}

export function drawGameOverScreen(ctx, garden, econ, finalScore, newBest, time) {
  drawBackground(ctx, time);
  ctx.fillStyle = 'rgba(20, 40, 20, 0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = 'rgba(255, 251, 235, 0.97)';
  roundRect(ctx, 180, 70, 600, 580, 24);
  ctx.fill();
  ctx.strokeStyle = '#ffb300';
  ctx.lineWidth = 4;
  ctx.stroke();

  text(ctx, '🌻  SEASON OVER  🌻', CANVAS_W / 2, 128, 34, '#2e7d32', '800', 'center');
  text(ctx, 'The 5-day season has ended', CANVAS_W / 2, 168, 17, '#7a8a5a', '600', 'center');

  text(ctx, 'FINAL SCORE', CANVAS_W / 2, 222, 18, '#7a8a5a', '800', 'center');
  text(ctx, String(finalScore), CANVAS_W / 2, 282, 72, '#2e7d32', '800', 'center');

  if (newBest) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 4);
    ctx.fillStyle = 'rgba(255, 214, 10, ' + pulse.toFixed(2) + ')';
    roundRect(ctx, 380, 322, 200, 40, 20);
    ctx.fill();
    text(ctx, '★ NEW BEST! ★', CANVAS_W / 2, 343, 20, '#5b3a00', '800', 'center');
  }

  const best = bestCrop(econ);
  const bestD = bestDay(garden);
  const rows = [
    ['Total harvests', String(econ.harvests)],
    ['Coins earned', String(econ.earned)],
    ['Days reached', String(DAYS_PER_SEASON) + ' / ' + DAYS_PER_SEASON],
    ['Best crop', best ? best.crop.name + ' × ' + best.count : '—'],
    ['Best day', 'Day ' + bestD.day + ' (' + bestD.harvests + ' harvests)'],
  ];
  rows.forEach(function (row, i) {
    const y = 398 + i * 36;
    text(ctx, row[0], 300, y, 19, '#5b7a3a', '700');
    text(ctx, row[1], 660, y, 19, '#2e4a22', '800', 'right');
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(90, 120, 60, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(300, y + 18);
      ctx.lineTo(660, y + 18);
      ctx.stroke();
    }
  });

  const pulse = 0.7 + 0.3 * Math.sin(time * 3);
  ctx.fillStyle = 'rgba(67, 160, 71, ' + pulse.toFixed(2) + ')';
  roundRect(ctx, 330, 586, 300, 50, 16);
  ctx.fill();
  text(ctx, 'Press Enter to play again', CANVAS_W / 2, 612, 19, '#ffffff', '800', 'center');
}

// ------------------------------------------------------------------ master

/** Draw one whole frame. `view` carries the screen, the world and the extras. */
export function drawScene(ctx, view) {
  const { screen, garden, econ, time } = view;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  if (screen === 'menu') {
    drawMenuScreen(ctx, view.best, time);
    return;
  }

  drawBackground(ctx, time);
  drawGarden(ctx, garden, time);
  drawHUD(ctx, garden, econ, time);
  drawSeedShop(ctx, garden, econ, view.mouse);
  drawParticles(ctx, view.particles);
  drawDayBanner(ctx, view.banner, time);
  drawToolCursor(ctx, garden, view.mouse);

  if (screen === 'gameover') {
    drawGameOverScreen(ctx, garden, econ, view.finalScore, view.newBest, time);
  } else if (screen === 'paused') {
    drawPausedScreen(ctx);
  }
}
