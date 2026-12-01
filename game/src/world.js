// The game's rules and state, with no drawing and no browser in it: three beds of plots,
// four crops on their own schedules, water that carries between days, weeds, weather,
// a seed pouch, a harvest basket and a market that moves every morning. endDay() moves
// the garden one morning forward and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the small event strings endDay builds.
import {
  BEDS, CROPS, DAYS_PER_SEASON, FESTIVAL_GOAL, MOISTURE_MAX, PLOTS_PER_BED,
  PRICE_JITTER, SEASON_COUNT, START_COINS, START_SEEDS, TOTAL_DAYS,
  WATER_ADD, WATER_DRY_PER_DAY, WEATHER, WEED_CHANCE,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_FESTIVAL = 32;
export const EVENT_WEED = 64;

/** Growth stages a crop passes through: seed, sprout, growing, budding, mature. */
export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_BUDDING = 3;
export const STAGE_MATURE = 4;

export function cropById(id) {
  for (const crop of CROPS) if (crop.id === id) return crop;
  return null;
}

/** 0..1 growth mapped to a stage; 1 and over is mature. */
export function growthStage(growth) {
  if (growth >= 1) return STAGE_MATURE;
  if (growth >= 0.75) return STAGE_BUDDING;
  if (growth >= 0.5) return STAGE_GROWING;
  if (growth >= 0.25) return STAGE_SPROUT;
  return STAGE_SEED;
}

/** Which season a day number (1-based) falls in. */
export function seasonOf(day) {
  return Math.min(SEASON_COUNT - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function createWorld(random) {
  const plots = [];
  for (let bed = 0; bed < BEDS; bed += 1) {
    for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
      plots.push({ bed, slot, tilled: false, crop: null, moisture: 0, weed: false });
    }
  }

  const seeds = {};
  const harvest = {};
  for (const crop of CROPS) {
    seeds[crop.id] = START_SEEDS;
    harvest[crop.id] = 0;
  }

  const state = {
    plots, seeds, harvest,
    coins: START_COINS,
    day: 1,
    weather: 'sunny',
    priceMul: {},
    earned: 0,
    harvestedTotal: 0,
    plantedTotal: 0,
    soldTotal: 0,
    festival: false,
    endless: false,
    rainDrops: 0,
  };
  for (const crop of CROPS) state.priceMul[crop.id] = 1;

  function reset() {
    for (const plot of plots) {
      plot.tilled = false;
      plot.crop = null;
      plot.moisture = 0;
      plot.weed = false;
    }
    for (const crop of CROPS) {
      seeds[crop.id] = START_SEEDS;
      harvest[crop.id] = 0;
      state.priceMul[crop.id] = 1;
    }
    state.coins = START_COINS;
    state.day = 1;
    state.weather = 'sunny';
    state.earned = 0;
    state.harvestedTotal = 0;
    state.plantedTotal = 0;
    state.soldTotal = 0;
    state.festival = false;
    state.endless = false;
    state.rainDrops = 0;
  }

  function plotAt(bed, slot) {
    return plots[bed * PLOTS_PER_BED + slot];
  }

  function season() {
    return seasonOf(state.day);
  }

  function isInSeason(crop) {
    return crop.season === season();
  }

  /** What one fruit of this crop sells for this morning. */
  function priceOf(crop) {
    return Math.max(1, Math.round(crop.sell * state.priceMul[crop.id]));
  }

  /** The basket's value if it were all sold this morning. */
  function basketValue() {
    let value = 0;
    for (const crop of CROPS) value += harvest[crop.id] * priceOf(crop);
    return value;
  }

  function till(plot) {
    if (plot.tilled) return false;
    plot.tilled = true;
    plot.moisture = 20;
    return true;
  }

  function clearWeed(plot) {
    if (!plot.weed) return false;
    plot.weed = false;
    return true;
  }

  function plant(plot, cropId) {
    const crop = cropById(cropId);
    if (crop === null || !plot.tilled || plot.crop !== null) return false;
    if (seeds[cropId] <= 0) return false;
    seeds[cropId] -= 1;
    plot.crop = { id: cropId, growth: 0 };
    state.plantedTotal += 1;
    return true;
  }

  function water(plot) {
    if (!plot.tilled) return false;
    plot.moisture = Math.min(MOISTURE_MAX, plot.moisture + WATER_ADD);
    return true;
  }

  function harvestPlot(plot) {
    if (plot.crop === null || plot.crop.growth < 1) return 0;
    const crop = cropById(plot.crop.id);
    const yieldCount = 1 + (isInSeason(crop) ? 1 : 0);
    harvest[crop.id] += yieldCount;
    state.harvestedTotal += yieldCount;
    plot.crop = null;
    return yieldCount;
  }

  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (crop === null || state.coins < crop.cost) return false;
    state.coins -= crop.cost;
    seeds[cropId] += 1;
    return true;
  }

  function sellAll() {
    const value = basketValue();
    if (value <= 0) return 0;
    for (const crop of CROPS) harvest[crop.id] = 0;
    state.coins += value;
    state.earned += value;
    state.soldTotal += value;
    return value;
  }

  function rollWeather() {
    const roll = random();
    if (roll < WEATHER.rain.chance) return 'rain';
    if (roll < WEATHER.rain.chance + WEATHER.cloudy.chance) return 'cloudy';
    return 'sunny';
  }

  /**
   * One morning forward: the weather rolls, rain waters every bed, watered crops grow
   * (half speed out of season, stalled by weeds or dry soil), the soil dries, and a
   * few tilled plots sprout weeds. Returns flags plus a short summary of the day.
   */
  function endDay() {
    let events = EVENT_DAY;
    const summary = [];
    state.weather = rollWeather();
    if (state.weather === 'rain') {
      for (const plot of plots) if (plot.tilled) plot.moisture = MOISTURE_MAX;
      state.rainDrops = 120;
      summary.push('Rain watered every bed.');
    }
    let grew = 0;
    let matured = 0;
    for (const plot of plots) {
      if (plot.crop !== null) {
        const crop = cropById(plot.crop.id);
        const wasMature = plot.crop.growth >= 1;
        if (!plot.weed && plot.moisture > 0) {
          plot.crop.growth += (isInSeason(crop) ? 1 : 0.5) / crop.days;
          grew += 1;
        }
        if (!wasMature && plot.crop.growth >= 1) matured += 1;
      }
      plot.moisture = Math.max(0, plot.moisture - WATER_DRY_PER_DAY);
      if (plot.tilled && !plot.weed && random() < WEED_CHANCE) {
        plot.weed = true;
        events |= EVENT_WEED;
      }
    }
    if (grew > 0) summary.push(`${grew} crop${grew === 1 ? '' : 's'} grew.`);
    if (matured > 0) summary.push(`${matured} crop${matured === 1 ? '' : 's'} ripened — harvest them!`);
    for (const crop of CROPS) {
      state.priceMul[crop.id] = 1 + (random() * 2 - 1) * PRICE_JITTER;
    }
    state.day += 1;
    if (state.day > TOTAL_DAYS && !state.festival) {
      state.festival = true;
      events |= EVENT_FESTIVAL;
      summary.push('The Harvest Festival is here!');
    }
    return { events, summary: summary.join(' ') };
  }

  function festivalGrade() {
    if (state.coins >= 1000) return 'S';
    if (state.coins >= FESTIVAL_GOAL) return 'A';
    if (state.coins >= 250) return 'B';
    return 'C';
  }

  reset();
  return {
    state, reset, plotAt, season, isInSeason, priceOf, basketValue,
    till, clearWeed, plant, water, harvestPlot, buySeed, sellAll, endDay, festivalGrade,
  };
}
