// The screenshot scenes behind ?shot=spring|summer|autumn|festival|title. Each one plays
// the real rules forward from a fresh world — tilling, planting, watering, harvesting and
// ending days with a simple greedy gardener — so the frame is what a real game looks
// like at that point, and the same seed always gives the same frame. The scenes are
// staged so every required sight is on screen: beds with crops at several stages of
// growth, the watering can in the gardener's hand, the seed pouch and harvest basket,
// and the season's calendar strip across the top.
import { CROPS, PLOTS_PER_BED } from './config.js';
import { SCREEN_FESTIVAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * A greedy gardener: till every bed, plant the best in-season seed it can afford on
 * every empty plot, water anything thirsty, harvest anything ripe, sell the basket
 * when it is worth selling. One day of tending, run through the real world methods.
 * With `doHarvest` false it tends without picking, so ripe crops stay on show.
 * It keeps a 10-coin reserve when buying seeds, so the purse never reads empty.
 */
function tendDay(world, doHarvest = true) {
  const state = world.state;
  for (const plot of state.plots) {
    if (!plot.tilled) world.till(plot);
    if (plot.weed) world.clearWeed(plot);
    if (doHarvest && plot.crop !== null && plot.crop.growth >= 1) world.harvestPlot(plot);
  }
  const season = world.season();
  const bySeason = [...CROPS].sort((a, b) => {
    const aScore = (a.season === season ? 100 : 0) - a.days * 10 + a.sell;
    const bScore = (b.season === season ? 100 : 0) - b.days * 10 + b.sell;
    return bScore - aScore;
  });
  for (const plot of state.plots) {
    if (plot.crop !== null) continue;
    for (const crop of bySeason) {
      if (state.seeds[crop.id] > 0) {
        world.plant(plot, crop.id);
        break;
      }
    }
    if (plot.crop === null) {
      for (const crop of bySeason) {
        if (state.coins - crop.cost >= 10 && world.buySeed(crop.id)) {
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
function playDays(world, days) {
  for (let day = 0; day < days; day += 1) {
    tendDay(world);
    world.endDay();
  }
  tendDay(world);
}

/**
 * The last morning before a screenshot: tend without harvesting or replanting, let
 * the day pass so crops ripen, then water once more — so the frame shows beds with
 * crops at several stages, ripe ones included, instead of fresh seeds everywhere.
 */
function finishShot(world) {
  tendDay(world, false);
  world.endDay();
  for (const plot of world.state.plots) {
    if (plot.tilled && plot.moisture < 60) world.water(plot);
  }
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
    // Spring, day 4: sprouts, growing plants and the first ripe Springpeas.
    playDays(world, 2);
    finishShot(world);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  if (name === 'summer') {
    // Summer, day 12: full beds, several ripe crops, a weed or two, basket filling.
    playDays(world, 10);
    finishShot(world);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  if (name === 'autumn') {
    // Autumn, day 20: Moonmelons ripening, Frostberries sprouting, basket heavy.
    playDays(world, 18);
    finishShot(world);
    return { screen: SCREEN_PLAY, tool: 'can', seedId: null, best: 0 };
  }
  // Festival: play the whole year out, then show the results.
  playDays(world, 27);
  world.endDay();
  return { screen: SCREEN_FESTIVAL, tool: 'can', seedId: null, best: world.state.coins };
}
