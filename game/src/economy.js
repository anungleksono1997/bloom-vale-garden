// BLOOM VALE — economy: coins, the seed shop, harvest payoffs and the score.
// Score = total coins earned from harvests + 10 per harvest, so every harvest
// counts twice: once in the purse, once on the board.

import { CROPS } from './plants.js';
import { START_COINS } from './config.js';

export function createEconomy() {
  return {
    coins: START_COINS,
    earned: 0, // coins ever earned from harvests (never spent away)
    harvests: 0,
    harvestsByCrop: { carrot: 0, tomato: 0, pumpkin: 0, sunflower: 0 },
  };
}

/** Current score, derived so it can never drift out of sync. */
export function scoreOf(econ) {
  return econ.earned + 10 * econ.harvests;
}

export function canAfford(econ, cropId) {
  const crop = CROPS[cropId];
  return !!crop && econ.coins >= crop.cost;
}

/** Buy one seed of a crop. Returns true when the coins were spent. */
export function buySeed(econ, cropId) {
  const crop = CROPS[cropId];
  if (!crop || econ.coins < crop.cost) return false;
  econ.coins -= crop.cost;
  return true;
}

/** Pay out a harvested crop and record it. Returns the coins gained. */
export function earnHarvest(econ, cropId) {
  const crop = CROPS[cropId];
  if (!crop) return 0;
  econ.coins += crop.sell;
  econ.earned += crop.sell;
  econ.harvests += 1;
  econ.harvestsByCrop[cropId] = (econ.harvestsByCrop[cropId] || 0) + 1;
  return crop.sell;
}

/** The crop the player harvested most, for the end-of-season honours. */
export function bestCrop(econ) {
  let bestId = null;
  let bestCount = 0;
  for (const id of Object.keys(econ.harvestsByCrop)) {
    const count = econ.harvestsByCrop[id];
    if (count > bestCount) {
      bestCount = count;
      bestId = id;
    }
  }
  return bestId ? { crop: CROPS[bestId], count: bestCount } : null;
}
