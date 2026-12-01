// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps only when a day is being played (the garden itself moves in whole days), and
// the renderer paints what is there. The game moves between four screens: title, play,
// paused and the Harvest Festival. Clicks are resolved against the garden and the side
// panel: plots take the tool in hand, seed rows arm a seed or buy one, the Sell button
// sells the basket, and End Day moves the garden one morning forward.
//
// ?seed=N fixes the weather, weeds and market. ?shot=spring|summer|autumn|festival|title
// (with &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_FESTIVAL, EVENT_HARVEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createSound } from './sound.js';
import {
  SCREEN_FESTIVAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer, endDayRect, harvestRowRect, plotAtPoint, plotRect, pointIn,
  seedRowRect, sellRect, toolRect,
} from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

const TOOLS = ['trowel', 'can', 'hand'];

/** The interface state: which tool is in hand, which seed is armed, the day summary. */
const ui = {
  tool: 'can',
  seedId: null,
  summary: '',
  summaryUntil: 0,
  muted: false,
  time: 0,
  pointer: null,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best purse then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  gameState.screen = scene.screen;
  ui.tool = scene.tool;
  ui.seedId = scene.seedId;
  ui.pointer = { x: -100, y: -100, inside: false };
  let painted = 0;
  function paint() {
    ui.time += 1 / 60;
    renderer.draw(world, scene.screen, scene.best, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toField(x, y));
  ui.pointer = input.pointer;
  const screen = gameState;
  let best = readBest();

  // The title shows a young garden behind its panel; starting clears it for real play.
  stageShot('title', world);

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    ui.tool = 'can';
    ui.seedId = null;
    ui.summary = '';
    screen.screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant a seed, water it and sell the harvest.');
  }

  function endDay() {
    const result = world.endDay();
    ui.summary = `Day ${world.state.day - 1} done. ${result.summary}`;
    ui.summaryUntil = ui.time + 6;
    sound.day();
    if (result.events & EVENT_FESTIVAL) {
      screen.screen = SCREEN_FESTIVAL;
      if (world.state.coins > best) {
        best = world.state.coins;
        saveBest(best);
      }
      announce(`Harvest Festival. Grade ${world.festivalGrade()}, ${world.state.coins} coins.`);
    } else {
      announce(`Day ${world.state.day}. ${result.summary}`);
    }
  }

  function keepGardening() {
    world.state.endless = true;
    screen.screen = SCREEN_PLAY;
    announce('Keep gardening. The seasons turn again.');
  }

  /** Apply the tool in hand (or the armed seed) to one plot. */
  function useOnPlot(plot) {
    if (ui.seedId !== null) {
      const crop = CROPS.find((c) => c.id === ui.seedId);
      if (world.plant(plot, ui.seedId)) {
        sound.plant();
        announce(`Planted ${crop.name}.`);
      } else if (!plot.tilled) {
        sound.error();
        announce('Till the soil first — press 1 for the trowel.');
      } else if (plot.crop !== null) {
        sound.error();
        announce('Something already grows here.');
      } else {
        sound.error();
        announce(`No ${crop.name} seeds left — buy more in the seed pouch.`);
      }
      return;
    }
    if (ui.tool === 'trowel') {
      if (plot.weed) {
        world.clearWeed(plot);
        sound.till();
        announce('Weed cleared.');
      } else if (world.till(plot)) {
        sound.till();
        announce('Soil tilled.');
      } else {
        sound.error();
        announce('Already tilled. Plant a seed or water it.');
      }
    } else if (ui.tool === 'can') {
      if (world.water(plot)) {
        sound.water();
        announce('Watered.');
      } else {
        sound.error();
        announce('Till the soil first — press 1 for the trowel.');
      }
    } else if (world.harvestPlot(plot) > 0) {
      sound.harvest();
      announce('Harvested into the basket. Sell it when the price is right.');
    } else if (plot.crop === null) {
      sound.error();
      announce('Nothing to harvest here.');
    } else {
      sound.error();
      announce('Not ripe yet — water it and wait for morning.');
    }
  }

  function handleClick(x, y) {
    sound.unlock();
    if (screen.screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen.screen === SCREEN_FESTIVAL) {
      keepGardening();
      return;
    }
    if (screen.screen !== SCREEN_PLAY) return;
    // Side panel first: seed rows, the Sell button, the tool buttons.
    for (let i = 0; i < CROPS.length; i += 1) {
      const rect = seedRowRect(i);
      if (pointIn(rect, x, y)) {
        const crop = CROPS[i];
        if (x > rect.x + rect.width - 92) {
          if (world.buySeed(crop.id)) {
            sound.coin();
            announce(`Bought one ${crop.name} seed.`);
          } else {
            sound.error();
            announce(`Not enough coins for a ${crop.name} seed.`);
          }
        } else {
          ui.seedId = ui.seedId === crop.id ? null : crop.id;
          if (ui.seedId !== null) announce(`${crop.name} seeds in hand — click a tilled plot to plant.`);
        }
        return;
      }
    }
    if (pointIn(sellRect(), x, y)) {
      const value = world.sellAll();
      if (value > 0) {
        sound.coin();
        announce(`Sold the basket for ${value} coins.`);
      } else {
        sound.error();
        announce('The basket is empty.');
      }
      return;
    }
    for (let i = 0; i < TOOLS.length; i += 1) {
      if (pointIn(toolRect(i), x, y)) {
        ui.tool = TOOLS[i];
        ui.seedId = null;
        announce(`${TOOLS[i] === 'can' ? 'Watering can' : TOOLS[i] === 'trowel' ? 'Trowel' : 'Harvest hand'} in hand.`);
        return;
      }
    }
    if (pointIn(endDayRect(), x, y)) {
      endDay();
      return;
    }
    const hit = plotAtPoint(x, y);
    if (hit !== null) useOnPlot(world.plotAt(hit.bed, hit.slot));
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      ui.muted = sound.toggleMute();
      announce(ui.muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen.screen === SCREEN_TITLE || screen.screen === SCREEN_FESTIVAL)) {
      if (screen.screen === SCREEN_TITLE) startGame();
      else keepGardening();
    } else if (actions & ACTION_PAUSE && screen.screen === SCREEN_PLAY) {
      screen.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen.screen === SCREEN_PAUSED) {
      screen.screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & (ACTION_END_DAY | ACTION_CONFIRM) && screen.screen === SCREEN_PLAY) {
      endDay();
    }
    const toolKey = input.takeToolKey();
    if (toolKey !== null && screen.screen === SCREEN_PLAY) {
      ui.tool = toolKey;
      ui.seedId = null;
    }
    const seedKey = input.takeSeedKey();
    if (seedKey !== null && screen.screen === SCREEN_PLAY) {
      const crop = CROPS[seedKey];
      ui.seedId = ui.seedId === crop.id ? null : crop.id;
    }
    for (const click of input.takeClicks()) handleClick(click.x, click.y);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    ui.time = now / 1000;
    if (ui.summary !== '' && ui.time > ui.summaryUntil) ui.summary = '';
    handleActions();
    renderer.draw(world, screen.screen, best, ui);
  }

  // Leaving the tab pauses a running game rather than letting the day end unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen.screen === SCREEN_PLAY) {
      screen.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sprout and Season. Press Space or click to start.');
  requestAnimationFrame(frame);
}

// What the play-test reads back: the screen, the world and the best purse.
const gameState = { screen: SCREEN_TITLE };
window.__game = {
  get screen() {
    return gameState.screen;
  },
  world,
  ui,
  get best() {
    return readBest();
  },
};

if (shot) runShot(shot);
else runGame();
