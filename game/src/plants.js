// BLOOM VALE — plants: every crop, its price, its payoff and its 4 growth stages.
// Progression is the point: cheap fast carrots fund steady tomatoes and pumpkins,
// and only a rich gardener can afford the rare Golden Sunflower.

export const STAGE_COUNT = 4;
export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Mature'];

export const CROPS = {
  carrot: {
    id: 'carrot',
    name: 'Carrot',
    cost: 3,
    sell: 8,
    growTime: 12,
    leaf: '#3f9e4d',
    leafDark: '#2c7a38',
    fruit: '#ff7f2a',
    seedColor: '#c98a4b',
    blurb: 'Fast & cheap',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    cost: 6,
    sell: 15,
    growTime: 20,
    leaf: '#2e8b57',
    leafDark: '#1f6b41',
    fruit: '#e63946',
    seedColor: '#b5533c',
    blurb: 'Steady earner',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin',
    cost: 10,
    sell: 28,
    growTime: 30,
    leaf: '#4c9a2a',
    leafDark: '#35701d',
    fruit: '#ff8c00',
    seedColor: '#d9a441',
    blurb: 'Slow but rich',
  },
  sunflower: {
    id: 'sunflower',
    name: 'Golden Sunflower',
    short: 'Sunflower',
    cost: 20,
    sell: 60,
    growTime: 38,
    leaf: '#2f9e44',
    leafDark: '#20702f',
    fruit: '#ffd60a',
    seedColor: '#8a6d1d',
    blurb: 'Rare & golden',
  },
};

// Planting order in the seed shop, cheapest first.
export const CROP_ORDER = ['carrot', 'tomato', 'pumpkin', 'sunflower'];

/** Growth stage 0..3 from progress 0..1. */
export function stageOf(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.66) return 2;
  if (progress >= 0.33) return 1;
  return 0;
}

export function stageName(progress) {
  return STAGE_NAMES[stageOf(progress)];
}

/** Seconds of watered growth a crop needs on a given day (later days grow faster). */
export function growthTimeFor(crop, day) {
  const boost = 1 + 0.12 * (day - 1);
  return crop.growTime / boost;
}

/** Seconds between aphid visits on a given day (later days are busier). */
export function pestIntervalFor(day) {
  const interval = 10 - 1.4 * (day - 1);
  return Math.max(3.5, interval);
}
