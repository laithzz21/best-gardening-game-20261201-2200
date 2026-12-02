// The screenshot scenes behind ?shot=spring|summer|autumn|festival|title. Each one plays
// the real rules forward from a fresh world — tilling, planting, watering, harvesting and
// ending days with a simple greedy gardener — so the frame is what a real game looks
// like at that point, and the same seed always gives the same frame. The scenes are
// staged so every required sight is on screen: beds with crops at several stages of
// growth, the watering can in the gardener's hand, the seed pouch and harvest basket,
// and the season's calendar strip across the top.
import { CROPS, PLOTS_PER_BED, SEASON_COUNT } from './config.js';
import { SCREEN_FESTIVAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * A greedy gardener: till every bed, plant the best in-season seed it can afford on
 * every empty plot, water anything thirsty, harvest anything ripe, sell the basket
 * when it is worth selling. One day of tending, run through the real world methods.
 * With `doHarvest` false it tends without picking, so ripe crops stay on show.
 * It keeps a 10-coin reserve when buying seeds, so the purse never reads empty.
 * A scene may pass a `plan` — a different planting order, a smaller reserve, or
 * `spread`, planting down the columns so all three beds fill together instead of
 * the top bed first — the way a different gardener might play the same rules.
 */
function tendDay(world, doHarvest = true, plan = null) {
  const state = world.state;
  for (const plot of state.plots) {
    if (!plot.tilled) world.till(plot);
    if (plot.weed) world.clearWeed(plot);
    if (doHarvest && plot.crop !== null && plot.crop.growth >= 1) world.harvestPlot(plot);
  }
  const season = world.season();
  const bySeason = plan?.order
    ? plan.order.map((id) => CROPS.find((crop) => crop.id === id))
    : [...CROPS].sort((a, b) => {
      const aScore = (a.season === season ? 100 : 0) - a.days * 10 + a.sell;
      const bScore = (b.season === season ? 100 : 0) - b.days * 10 + b.sell;
      return bScore - aScore;
    });
  const reserve = plan?.reserve ?? 10;
  const plantOrder = plan?.spread
    ? [...state.plots].sort((a, b) => a.slot - b.slot || a.bed - b.bed)
    : state.plots;
  for (const plot of plantOrder) {
    if (plot.crop !== null) continue;
    for (const crop of bySeason) {
      if (state.seeds[crop.id] > 0) {
        world.plant(plot, crop.id);
        break;
      }
    }
    if (plot.crop === null) {
      for (const crop of bySeason) {
        if (state.coins - crop.cost >= reserve && world.buySeed(crop.id)) {
          world.plant(plot, crop.id);
          break;
        }
      }
    }
  }
  for (const plot of state.plots) {
    if (plot.tilled && plot.moisture < 60) world.water(plot);
  }
  if (world.basketValue() >= 40) world.sellAll();
}

/** Run the greedy gardener for `days` mornings, then leave the garden as it stands. */
function playDays(world, days, plan = null) {
  for (let day = 0; day < days; day += 1) {
    tendDay(world, true, plan);
    world.endDay();
  }
  tendDay(world, true, plan);
}

/**
 * The morning of the screenshot itself, after the beds have ripened: pick a few of
 * the ripe crops into the basket (never more than half of them, so ripe crops stay
 * on show), buy a small stock of seeds for tomorrow, and replant half the picked
 * plots with the in-season crop. A frame caught mid-morning like this shows the
 * seed pouch and the harvest basket actually holding something, the Sell button
 * live, and fresh seed dots beside the growing and ripe crops — instead of every
 * inventory reading zero because the greedy gardener had just sold and planted
 * everything it owned.
 */
function morningChores(world, picks, stock) {
  const state = world.state;
  const ripe = state.plots.filter((plot) => plot.crop !== null && plot.crop.growth >= 1);
  const count = Math.min(picks, Math.floor(ripe.length / 2));
  const chosen = [];
  for (let i = 0; i < count; i += 1) {
    chosen.push(ripe[Math.floor((i * ripe.length) / count)]);
  }
  for (const plot of chosen) world.harvestPlot(plot);
  // Stock up on this season's and next season's seeds; a rich purse also keeps
  // one of each other crop in the pouch, a poor one does not pretend to.
  const season = world.season();
  for (const crop of CROPS) {
    const wanted = crop.season === season || crop.season === (season + 1) % SEASON_COUNT
      ? stock
      : state.coins > 150 ? 1 : 0;
    for (let n = 0; n < wanted && state.coins - crop.cost >= 6; n += 1) {
      world.buySeed(crop.id);
    }
  }
  const inSeason = CROPS.find((crop) => crop.season === season);
  for (const plot of chosen.slice(0, Math.ceil(chosen.length / 2))) {
    if (world.plant(plot, inSeason.id)) world.water(plot);
  }
}

/**
 * The last morning before a screenshot: tend without harvesting or replanting, let
 * the day pass so crops ripen, water once more, then do the morning chores — so
 * the frame shows beds with crops at several stages, ripe ones included, and
 * inventories with something in them, instead of fresh seeds everywhere.
 */
function finishShot(world, picks, stock, plan = null) {
  tendDay(world, false, plan);
  world.endDay();
  for (const plot of world.state.plots) {
    if (plot.tilled && plot.moisture < 60) world.water(plot);
  }
  morningChores(world, picks, stock);
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the tool the
 * gardener holds, the armed seed (or null) and the best purse to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    // A young garden behind the title: a few sprouts, a few buds, beds tilled.
    for (const plot of world.state.plots) world.till(plot);
    const order = ['pea', 'sun', 'pea', 'sun', 'pea', 'sun'];
    world.state.plots.forEach((plot, i) => {
      if (i % 3 === 0) world.plant(plot, order[(i / 3) % order.length | 0]);
    });
    for (const plot of world.state.plots) world.water(plot);
    world.endDay();
    world.endDay();
    return { screen: SCREEN_TITLE, tool: 'can', seedId: null, best: 0 };
  }
  if (name === 'spring') {
    // Spring, day 5: a gardener who plants Sunpetals first for early colour and
    // spreads the planting across all three beds — ripe flowers beside sprouts
    // and growing plants, a couple just picked into the basket.
    const plan = { reserve: 3, order: ['sun', 'pea', 'frost', 'moon'], spread: true };
    playDays(world, 3, plan);
    finishShot(world, 2, 2, plan);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  if (name === 'summer') {
    // Summer, day 12: full beds of ripe Sunpetals and Moonmelons, a few just
    // picked, fresh seeds in the pouch and in the soil.
    playDays(world, 10);
    finishShot(world, 3, 3);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  if (name === 'autumn') {
    // Autumn, day 20: beds heavy with ripe Moonmelons, a basketful picked,
    // the next planting already dotted into the soil.
    playDays(world, 18);
    finishShot(world, 3, 3);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  // Festival: play the whole year out, then show the results.
  playDays(world, 27);
  world.endDay();
  return { screen: SCREEN_FESTIVAL, tool: 'can', seedId: null, best: world.state.coins };
}
