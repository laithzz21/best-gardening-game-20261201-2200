// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The garden is the hero: three wooden beds of soil plots, crops drawn recognisable
// at every stage, a gardener on the path holding the tool in hand, and a side panel with
// the seed pouch, the harvest basket, the tools and the festival goal. The season's
// calendar runs as a strip under the top bar: 28 cells, one per day, coloured by season.
import {
  BEDS, CROPS, DAYS_PER_SEASON, FIELD, FONT, FESTIVAL_GOAL, PALETTE, PLOTS_PER_BED,
  SEASON_COUNT, SEASONS, TOTAL_DAYS,
} from './config.js';
import { cropById, growthStage, seasonOf, STAGE_MATURE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FESTIVAL = 'festival';

// ---- layout (field coordinates) ----
const TOP_BAR = { y: 0, height: 52 };
const CAL = { x: 24, y: 54, height: 24, width: 1232 };
const GARDEN = { x: 24, y: 98, bedWidth: 856, bedHeight: 152, bedGap: 14 };
const PATH = { x: 24, y: 596, width: 856, height: 104 };
const PANEL = { x: 896, y: 98, width: 360 };
const PLOT = { width: 132, height: 132, gap: 8, frame: 10 };
const GARDENER = { x: 82, y: 664 };

const SEED_ROWS = { x: 904, y: 128, width: 344, height: 42, gap: 4 };
const HARVEST_ROWS = { x: 904, y: 352, width: 344, height: 30, gap: 4 };
const SELL = { x: 904, y: 492, width: 344, height: 38 };
const TOOL_BUTTONS = { x: 904, y: 580, width: 108, height: 48, gap: 8 };
const END_DAY = { x: 700, y: 612, width: 172, height: 72 };

export function plotRect(bed, slot) {
  const bedY = GARDEN.y + bed * (GARDEN.bedHeight + GARDEN.bedGap);
  return {
    x: GARDEN.x + PLOT.frame + 2 + slot * (PLOT.width + PLOT.gap),
    y: bedY + PLOT.frame,
    width: PLOT.width,
    height: PLOT.height,
  };
}

export function seedRowRect(index) {
  return {
    x: SEED_ROWS.x,
    y: SEED_ROWS.y + index * (SEED_ROWS.height + SEED_ROWS.gap),
    width: SEED_ROWS.width,
    height: SEED_ROWS.height,
  };
}

export function harvestRowRect(index) {
  return {
    x: HARVEST_ROWS.x,
    y: HARVEST_ROWS.y + index * (HARVEST_ROWS.height + HARVEST_ROWS.gap),
    width: HARVEST_ROWS.width,
    height: HARVEST_ROWS.height,
  };
}

export function sellRect() {
  return { ...SELL };
}

export function toolRect(index) {
  return {
    x: TOOL_BUTTONS.x + index * (TOOL_BUTTONS.width + TOOL_BUTTONS.gap),
    y: TOOL_BUTTONS.y,
    width: TOOL_BUTTONS.width,
    height: TOOL_BUTTONS.height,
  };
}

export function endDayRect() {
  return { ...END_DAY };
}

export function pointIn(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

export function plotAtPoint(x, y) {
  for (let bed = 0; bed < BEDS; bed += 1) {
    for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
      const rect = plotRect(bed, slot);
      if (pointIn(rect, x, y)) return { bed, slot };
    }
  }
  return null;
}

const TOOLS = [
  { id: 'trowel', name: 'Trowel', key: '1' },
  { id: 'can', name: 'Watering Can', key: '2' },
  { id: 'hand', name: 'Harvest Hand', key: '3' },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function ellipse(cx, cy, rx, ry) {
    context.beginPath();
    context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(cx, cy, len, angle, color) {
    context.save();
    context.translate(cx, cy);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(len / 2, 0, len / 2, len / 5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---- small crop icons for the side-panel rows (a full plant is too tall) ----
  function drawCropIcon(cx, cy, crop) {
    leaf(cx - 5, cy + 2, 14, -0.6, crop.leaf);
    leaf(cx + 5, cy + 2, 14, 0.6, crop.leaf);
    context.fillStyle = crop.fruit;
    ellipse(cx, cy - 4, 8, 8);
    context.fillStyle = crop.blush;
    ellipse(cx - 2, cy - 6, 2, 2);
  }

  // ---- crops ----
  function drawCrop(cx, baseY, crop, stage, time) {
    const ground = baseY;
    if (stage === 0) {
      context.fillStyle = crop.fruit;
      ellipse(cx - 10, ground - 4, 3, 3);
      ellipse(cx + 2, ground - 7, 3, 3);
      ellipse(cx + 12, ground - 4, 3, 3);
      return;
    }
    const height = stage === 1 ? 22 : stage === 2 ? 40 : stage === 3 ? 56 : 62;
    const sway = Math.sin(time * 1.4 + cx * 0.05) * (stage >= 2 ? 2 : 0);
    context.strokeStyle = crop.leaf;
    context.lineWidth = stage === 1 ? 3 : 5;
    context.beginPath();
    context.moveTo(cx, ground);
    context.quadraticCurveTo(cx + sway, ground - height / 2, cx + sway * 1.5, ground - height);
    context.stroke();
    if (stage === 1) {
      leaf(cx - 4, ground - 12, 16, -0.5, crop.leaf);
      leaf(cx + 4, ground - 12, 16, 0.5, crop.leaf);
      return;
    }
    leaf(cx - 6, ground - 18, 22, -0.6, crop.leaf);
    leaf(cx + 6, ground - 18, 22, 0.6, crop.leaf);
    if (stage === 2) {
      leaf(cx - 6, ground - 34, 20, -0.9, crop.leaf);
      leaf(cx + 6, ground - 34, 20, 0.9, crop.leaf);
      // A forming tip in the fruit's colour, so growing reads apart from sprout.
      context.fillStyle = crop.fruit;
      ellipse(cx + sway * 1.5, ground - height - 2, 4, 4);
      return;
    }
    if (stage === 3) {
      leaf(cx - 8, ground - 36, 22, -0.9, crop.leaf);
      leaf(cx + 8, ground - 36, 22, 0.9, crop.leaf);
      context.fillStyle = crop.fruit;
      ellipse(cx + sway * 1.5, ground - height - 4, 9, 9);
      context.fillStyle = crop.blush;
      ellipse(cx + sway * 1.5 - 3, ground - height - 7, 3, 3);
      return;
    }
    // Mature: each crop fruits in its own way.
    const topX = cx + sway * 1.5;
    const topY = ground - height;
    if (crop.id === 'pea') {
      context.fillStyle = crop.fruit;
      context.save();
      context.translate(topX - 12, topY + 6);
      context.rotate(0.5);
      roundRect(-5, -16, 10, 32, 5);
      context.fill();
      context.restore();
      context.save();
      context.translate(topX + 10, topY + 2);
      context.rotate(-0.4);
      roundRect(-5, -16, 10, 32, 5);
      context.fill();
      context.restore();
      context.fillStyle = crop.blush;
      ellipse(topX - 12, topY - 2, 2, 2);
      ellipse(topX + 10, topY - 6, 2, 2);
    } else if (crop.id === 'sun') {
      context.fillStyle = crop.fruit;
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        ellipse(topX + Math.cos(a) * 14, topY + Math.sin(a) * 14, 8, 5);
      }
      context.fillStyle = '#7a4a21';
      ellipse(topX, topY, 10, 10);
      context.fillStyle = crop.blush;
      ellipse(topX - 3, topY - 3, 3, 3);
    } else if (crop.id === 'moon') {
      leaf(topX - 10, topY - 6, 24, -0.7, crop.leaf);
      leaf(topX + 10, topY - 6, 24, 0.7, crop.leaf);
      context.fillStyle = crop.fruit;
      ellipse(cx, ground - 14, 26, 20);
      context.fillStyle = crop.blush;
      ellipse(cx - 8, ground - 20, 8, 5);
    } else {
      context.fillStyle = crop.fruit;
      ellipse(topX - 12, topY + 2, 8, 8);
      ellipse(topX + 10, topY - 2, 8, 8);
      ellipse(topX, topY + 10, 8, 8);
      context.fillStyle = crop.blush;
      ellipse(topX - 14, topY, 2, 2);
      ellipse(topX + 8, topY - 4, 2, 2);
      ellipse(topX - 2, topY + 8, 2, 2);
    }
  }

  // A four-point twinkle, drawn around ripe crops so "ready to pick" catches
  // the eye even in a still frame.
  function drawSparkle(cx, cy, size, alpha) {
    context.fillStyle = `rgba(255,236,170,${alpha})`;
    context.beginPath();
    context.moveTo(cx, cy - size);
    context.quadraticCurveTo(cx, cy, cx + size, cy);
    context.quadraticCurveTo(cx, cy, cx, cy + size);
    context.quadraticCurveTo(cx, cy, cx - size, cy);
    context.quadraticCurveTo(cx, cy, cx, cy - size);
    context.fill();
  }

  function drawWeed(rect) {
    context.fillStyle = '#3d6b2f';
    for (const [dx, dy, h] of [[14, 18, 16], [rect.width - 22, 26, 20], [rect.width / 2, 14, 14]]) {
      context.beginPath();
      context.moveTo(rect.x + dx - 6, rect.y + rect.height - dy);
      context.lineTo(rect.x + dx, rect.y + rect.height - dy - h);
      context.lineTo(rect.x + dx + 6, rect.y + rect.height - dy);
      context.closePath();
      context.fill();
    }
  }

  function drawPlot(plot, time) {
    const rect = plotRect(plot.bed, plot.slot);
    const soil = !plot.tilled ? PALETTE.soilDry : plot.moisture > 40 ? PALETTE.soilWet : PALETTE.soilTilled;
    context.fillStyle = soil;
    roundRect(rect.x, rect.y, rect.width, rect.height, 8);
    context.fill();
    if (plot.tilled) {
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        const y = rect.y + (rect.height / 4) * i;
        context.beginPath();
        context.moveTo(rect.x + 10, y);
        context.lineTo(rect.x + rect.width - 10, y);
        context.stroke();
      }
    }
    if (plot.moisture > 40) {
      context.fillStyle = 'rgba(120,180,255,0.5)';
      ellipse(rect.x + 24, rect.y + 22, 4, 3);
      ellipse(rect.x + rect.width - 30, rect.y + 34, 4, 3);
      ellipse(rect.x + rect.width / 2, rect.y + 18, 4, 3);
    }
    if (plot.crop !== null) {
      const crop = cropById(plot.crop.id);
      const stage = growthStage(plot.crop.growth);
      if (stage === STAGE_MATURE) {
        const pulse = 0.5 + 0.3 * Math.sin(time * 3 + plot.slot);
        context.strokeStyle = `rgba(242,201,76,${pulse})`;
        context.lineWidth = 4;
        roundRect(rect.x + 3, rect.y + 3, rect.width - 6, rect.height - 6, 8);
        context.stroke();
      }
      drawCrop(rect.x + rect.width / 2, rect.y + rect.height - 14, crop, stage, time);
      if (stage === STAGE_MATURE) {
        for (let i = 0; i < 3; i += 1) {
          const phase = time * 2.4 + plot.bed * 1.9 + plot.slot * 1.3 + i * 2.1;
          const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(phase));
          drawSparkle(
            rect.x + 26 + i * 40,
            rect.y + 30 + ((plot.slot + i * 2) % 3) * 22,
            5 + 3 * (0.5 + 0.5 * Math.cos(phase)),
            twinkle,
          );
        }
      }
    }
    if (plot.weed) drawWeed(rect);
  }

  // Two butterflies drifting over the beds on fixed sine paths (no state, so a
  // screenshot at a given time always catches them in the same place). They stay
  // home in the rain.
  function drawButterflies(time) {
    const flights = [
      { x: 340, y: 148, driftX: 190, driftY: 46, speed: 0.21, color: '#e8862e' },
      { x: 630, y: 304, driftX: -160, driftY: 58, speed: 0.16, color: '#9b7ede' },
    ];
    for (const flight of flights) {
      const cx = flight.x + Math.sin(time * flight.speed * Math.PI * 2) * flight.driftX;
      const cy = flight.y + Math.sin(time * flight.speed * Math.PI * 5 + 1.2) * flight.driftY * 0.4
        + Math.cos(time * flight.speed * Math.PI * 2) * 12;
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(time * 9 + flight.x));
      context.fillStyle = flight.color;
      ellipse(cx - 7 * flap, cy - 3, 8 * flap, 5);
      ellipse(cx + 7 * flap, cy - 3, 8 * flap, 5);
      ellipse(cx - 5 * flap, cy + 4, 6 * flap, 4);
      ellipse(cx + 5 * flap, cy + 4, 6 * flap, 4);
      context.fillStyle = '#2e2418';
      ellipse(cx, cy, 2, 7);
    }
  }

  // ---- the gardener, holding the tool in hand ----
  function drawToolIcon(cx, cy, tool, scale) {
    context.save();
    context.translate(cx, cy);
    context.scale(scale, scale);
    if (tool === 'can') {
      context.fillStyle = '#3f7fb5';
      context.beginPath();
      context.moveTo(-14, -8);
      context.lineTo(10, -8);
      context.lineTo(14, 10);
      context.lineTo(-10, 10);
      context.closePath();
      context.fill();
      context.strokeStyle = '#2c5a82';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(10, -4);
      context.lineTo(24, -12);
      context.lineTo(28, -6);
      context.lineTo(12, 2);
      context.stroke();
      context.beginPath();
      context.arc(-14, -2, 7, Math.PI * 0.6, Math.PI * 1.5);
      context.stroke();
      context.fillStyle = '#7fb3e8';
      ellipse(26, -4, 3, 3);
    } else if (tool === 'trowel') {
      context.strokeStyle = '#7a4a21';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-12, 10);
      context.lineTo(2, -2);
      context.stroke();
      context.fillStyle = '#c9c9c9';
      context.beginPath();
      context.moveTo(2, -2);
      context.lineTo(16, -14);
      context.lineTo(20, -6);
      context.lineTo(8, 4);
      context.closePath();
      context.fill();
    } else if (tool === 'seed') {
      context.fillStyle = '#e8dcc0';
      context.beginPath();
      context.moveTo(-10, -12);
      context.lineTo(10, -12);
      context.lineTo(12, 12);
      context.lineTo(-12, 12);
      context.closePath();
      context.fill();
      context.strokeStyle = '#b08d55';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = '#4d8a2a';
      ellipse(0, -2, 4, 4);
      ellipse(-4, 4, 3, 3);
      ellipse(4, 4, 3, 3);
    } else {
      context.fillStyle = '#f2c94c';
      ellipse(0, 0, 11, 11);
      context.fillStyle = '#d9a91f';
      ellipse(-4, -4, 3, 3);
    }
    context.restore();
  }

  function drawGardener(ui, time) {
    const { x, y } = GARDENER;
    // Legs and overalls.
    context.fillStyle = '#3f5a8a';
    roundRect(x - 14, y - 34, 12, 34, 4);
    context.fill();
    roundRect(x + 2, y - 34, 12, 34, 4);
    context.fill();
    context.fillStyle = '#5a7fb5';
    roundRect(x - 16, y - 62, 32, 32, 6);
    context.fill();
    // Head and straw hat.
    context.fillStyle = '#f2c48d';
    ellipse(x, y - 72, 11, 11);
    context.fillStyle = '#e8c96a';
    ellipse(x, y - 80, 20, 5);
    context.beginPath();
    context.arc(x, y - 80, 11, Math.PI, 0);
    context.fill();
    // Arm holding the tool out toward the beds.
    const tool = ui.seedId !== null ? 'seed' : ui.tool;
    context.strokeStyle = '#5a7fb5';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 10, y - 54);
    context.lineTo(x + 34, y - 40);
    context.stroke();
    drawToolIcon(x + 42, y - 38, tool, 1);
    // Watering droplets when the can is in hand.
    if (tool === 'can') {
      const drop = (time * 60) % 30;
      context.fillStyle = 'rgba(127,179,232,0.9)';
      ellipse(x + 62, y - 26 + drop, 3, 4);
      ellipse(x + 72, y - 32 + ((drop + 12) % 30), 3, 4);
      ellipse(x + 54, y - 18 + ((drop + 20) % 30), 3, 4);
    }
    // Name tag on the path at the gardener's feet: what is in hand right now.
    // (Above the hat it sat over the bottom bed and hid the hat itself.)
    const label = ui.seedId !== null ? `${cropById(ui.seedId).name} seeds` : TOOLS.find((t) => t.id === ui.tool).name;
    context.fillStyle = 'rgba(32,41,29,0.85)';
    roundRect(x - 48, y + 6, 96, 20, 8);
    context.fill();
    text(label, x, y + 20, 12, PALETTE.white, 'center', 'bold');
  }

  // ---- panels ----
  function drawTopBar(state, ui) {
    context.fillStyle = '#2c3a26';
    context.fillRect(0, TOP_BAR.y, FIELD.width, TOP_BAR.height);
    text('SPROUT & SEASON', 24, 34, 26, PALETTE.white, 'left', 'bold');
    context.fillStyle = PALETTE.gold;
    ellipse(330, 26, 12, 12);
    context.fillStyle = '#b8860b';
    text('c', 330, 30, 14, '#7a5a00', 'center', 'bold');
    text(`${state.coins} coins`, 350, 33, 20, PALETTE.white, 'left', 'bold');
    text(`Earned ${state.earned}`, 350, 50, 11, '#b9c4a8', 'left');
    const weather = state.weather === 'rain' ? 'Rain — beds watered free' : state.weather === 'cloudy' ? 'Cloudy' : 'Sunny';
    // A small weather glyph beside the word: sun, cloud, or cloud with rain.
    if (state.weather === 'sunny') {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(560 + Math.cos(a) * 9, 26 + Math.sin(a) * 9);
        context.lineTo(560 + Math.cos(a) * 13, 26 + Math.sin(a) * 13);
        context.stroke();
      }
      context.fillStyle = PALETTE.gold;
      ellipse(560, 26, 7, 7);
    } else {
      context.fillStyle = '#b9c4a8';
      ellipse(554, 28, 9, 6);
      ellipse(564, 24, 8, 7);
      ellipse(572, 28, 8, 6);
      if (state.weather === 'rain') {
        context.strokeStyle = '#7fb3e8';
        context.lineWidth = 2;
        for (const dx of [-8, 0, 8]) {
          context.beginPath();
          context.moveTo(562 + dx, 36);
          context.lineTo(559 + dx, 43);
          context.stroke();
        }
      }
    }
    text(weather, 586, 33, 16, '#dce8c8', 'left');
    const season = SEASONS[state.day > TOTAL_DAYS ? SEASON_COUNT - 1 : seasonOf(state.day)];
    text(`${season.name} · Day ${Math.min(state.day, TOTAL_DAYS)} / ${TOTAL_DAYS}`, 1256, 33, 18, PALETTE.white, 'right', 'bold');
    text(ui.muted ? 'M — sound off' : 'M — mute', 1256, 50, 11, '#b9c4a8', 'right');
  }

  function drawCalendar(state) {
    const cellW = CAL.width / TOTAL_DAYS;
    for (let day = 1; day <= TOTAL_DAYS; day += 1) {
      const season = SEASONS[seasonOf(day)];
      const x = CAL.x + (day - 1) * cellW;
      context.fillStyle = season.color;
      context.globalAlpha = day < state.day ? 0.45 : 1;
      context.fillRect(x + 1, CAL.y, cellW - 2, CAL.height);
      context.globalAlpha = 1;
      text(String(day), x + cellW / 2, CAL.y + 17, 12, '#2e2418', 'center', 'bold');
      if (day === state.day && !state.festival) {
        context.strokeStyle = PALETTE.white;
        context.lineWidth = 3;
        context.strokeRect(x + 1, CAL.y + 1, cellW - 2, CAL.height - 2);
      }
    }
    // Season names under their seven cells, clear of the beds below (which start
    // at y=98) and pale enough to read against the grass.
    const labels = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
    for (let s = 0; s < SEASON_COUNT; s += 1) {
      const x = CAL.x + s * DAYS_PER_SEASON * cellW;
      text(labels[s], x + (DAYS_PER_SEASON * cellW) / 2, CAL.y + CAL.height + 14, 10, '#eef5da', 'center', 'bold');
    }
  }

  function drawSeedsPanel(state, ui) {
    context.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, PANEL.y, PANEL.width, 210, 10);
    context.fill();
    text('SEED POUCH', PANEL.x + 12, PANEL.y + 24, 15, PALETTE.ink, 'left', 'bold');
    text('click a row to plant it · click BUY for more', PANEL.x + PANEL.width - 12, PANEL.y + 24, 11, PALETTE.muted, 'right');
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const rect = seedRowRect(i);
      const armed = ui.seedId === crop.id;
      context.fillStyle = armed ? '#ffe9a8' : PALETTE.panelDark;
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      if (armed) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(rect.x, rect.y, rect.width, rect.height, 8);
        context.stroke();
      }
      drawCropIcon(rect.x + 22, rect.y + rect.height / 2 + 4, crop);
      text(crop.name, rect.x + 48, rect.y + 18, 15, PALETTE.ink, 'left', 'bold');
      const inSeason = crop.season === seasonOf(Math.min(state.day, TOTAL_DAYS));
      text(inSeason ? 'in season ★ +1 fruit' : `${SEASONS[crop.season].name} crop`, rect.x + 48, rect.y + 34, 11, inSeason ? PALETTE.green : PALETTE.muted, 'left');
      if (state.seeds[crop.id] > 0) {
        context.fillStyle = '#d7e8b8';
        roundRect(rect.x + 212, rect.y + 9, 34, 24, 12);
        context.fill();
      }
      text(`×${state.seeds[crop.id]}`, rect.x + 218, rect.y + 27, 16, PALETTE.ink, 'left', 'bold');
      context.fillStyle = state.coins >= crop.cost ? PALETTE.green : PALETTE.red;
      roundRect(rect.x + 252, rect.y + 7, 84, 28, 7);
      context.fill();
      text(`BUY ${crop.cost}c`, rect.x + 294, rect.y + 26, 13, PALETTE.white, 'center', 'bold');
    }
  }

  function drawHarvestPanel(state) {
    const y0 = 320;
    context.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, y0, PANEL.width, 220, 10);
    context.fill();
    text('HARVEST BASKET', PANEL.x + 12, y0 + 24, 15, PALETTE.ink, 'left', 'bold');
    text(`basket worth ${state.basketValue}c`, PANEL.x + PANEL.width - 12, y0 + 24, 12, PALETTE.muted, 'right');
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const rect = harvestRowRect(i);
      context.fillStyle = PALETTE.panelDark;
      roundRect(rect.x, rect.y, rect.width, rect.height, 6);
      context.fill();
      drawCropIcon(rect.x + 18, rect.y + rect.height / 2 + 3, crop);
      text(crop.name, rect.x + 40, rect.y + 20, 13, PALETTE.ink, 'left', 'bold');
      if (state.harvest[crop.id] > 0) {
        context.fillStyle = '#f7e3a1';
        roundRect(rect.x + 184, rect.y + 4, 34, 22, 11);
        context.fill();
      }
      text(`×${state.harvest[crop.id]}`, rect.x + 190, rect.y + 20, 14, PALETTE.ink, 'left', 'bold');
      text(`${state.harvest[crop.id] * state.priceOf(crop)}c`, rect.x + 250, rect.y + 20, 13, PALETTE.muted, 'left');
      text(`${state.priceOf(crop)}c each`, rect.x + 300, rect.y + 20, 11, PALETTE.muted, 'left');
    }
    const rect = sellRect();
    const canSell = state.basketValue > 0;
    context.fillStyle = canSell ? PALETTE.gold : '#c9bfa5';
    roundRect(rect.x, rect.y, rect.width, rect.height, 8);
    context.fill();
    text(canSell ? `SELL ALL — +${state.basketValue} coins` : 'SELL ALL — basket is empty', rect.x + rect.width / 2, rect.y + 25, 15, canSell ? PALETTE.ink : PALETTE.muted, 'center', 'bold');
  }

  function drawToolsPanel(ui) {
    const y0 = 552;
    context.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, y0, PANEL.width, 92, 10);
    context.fill();
    text('TOOLS — in hand:', PANEL.x + 12, y0 + 24, 15, PALETTE.ink, 'left', 'bold');
    const inHand = ui.seedId !== null ? `${cropById(ui.seedId).name} seeds` : TOOLS.find((t) => t.id === ui.tool).name;
    text(inHand, PANEL.x + PANEL.width - 12, y0 + 24, 13, PALETTE.green, 'right', 'bold');
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const rect = toolRect(i);
      const selected = ui.tool === tool.id && ui.seedId === null;
      context.fillStyle = selected ? '#ffe9a8' : PALETTE.panelDark;
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(rect.x, rect.y, rect.width, rect.height, 8);
        context.stroke();
      }
      drawToolIcon(rect.x + rect.width / 2, rect.y + 18, tool.id, 0.9);
      text(tool.name, rect.x + rect.width / 2, rect.y + 42, 11, PALETTE.ink, 'center', 'bold');
    }
  }

  function drawGoalPanel(state) {
    const y0 = 656;
    context.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, y0, PANEL.width, 44, 10);
    context.fill();
    text('Festival goal', PANEL.x + 12, y0 + 18, 12, PALETTE.muted, 'left', 'bold');
    text(`${Math.min(state.coins, FESTIVAL_GOAL)} / ${FESTIVAL_GOAL} coins`, PANEL.x + PANEL.width - 12, y0 + 18, 12, PALETTE.ink, 'right', 'bold');
    context.fillStyle = '#d8cdb2';
    roundRect(PANEL.x + 12, y0 + 26, PANEL.width - 24, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.green;
    const w = (PANEL.width - 24) * Math.min(1, state.coins / FESTIVAL_GOAL);
    if (w > 0) {
      roundRect(PANEL.x + 12, y0 + 26, w, 10, 5);
      context.fill();
    }
  }

  function drawGarden(state, ui, time) {
    // Grass and the path.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 40; i += 1) {
      const gx = ((i * 173) % FIELD.width) + 8;
      const gy = 100 + ((i * 97) % 480);
      ellipse(gx, gy, 5, 3);
    }
    context.fillStyle = PALETTE.path;
    context.fillRect(PATH.x, PATH.y, PATH.width, PATH.height);
    context.fillStyle = PALETTE.pathDark;
    for (let i = 0; i < 12; i += 1) {
      ellipse(PATH.x + 40 + i * 70, PATH.y + 26 + (i % 2) * 48, 16, 8);
    }
    // Beds.
    for (let bed = 0; bed < BEDS; bed += 1) {
      const bedY = GARDEN.y + bed * (GARDEN.bedHeight + GARDEN.bedGap);
      context.fillStyle = PALETTE.bedWood;
      roundRect(GARDEN.x, bedY, GARDEN.bedWidth, GARDEN.bedHeight, 10);
      context.fill();
      for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
        drawPlot(state.plots[bed * PLOTS_PER_BED + slot], time);
      }
    }
    // Hover highlight on the plot under the mouse.
    if (ui.pointer.inside && ui.screen === SCREEN_PLAY) {
      const hit = plotAtPoint(ui.pointer.x, ui.pointer.y);
      if (hit !== null) {
        const rect = plotRect(hit.bed, hit.slot);
        context.strokeStyle = 'rgba(255,255,255,0.85)';
        context.lineWidth = 3;
        roundRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 9);
        context.stroke();
      }
    }
    if (state.weather !== 'rain') drawButterflies(time);
    // A row of small flowers along the bottom grass, under path and panel alike.
    const flowerColors = ['#f2c94c', '#e88bb0', '#fffdf5', '#9b7ede'];
    for (let i = 0; i < 24; i += 1) {
      const fx = 36 + i * 53 + ((i * 29) % 17);
      context.fillStyle = flowerColors[i % flowerColors.length];
      ellipse(fx, 710, 3, 3);
      ellipse(fx + 5, 713, 2, 2);
    }
    drawGardener(ui, time);
    // Hint lines on the path, right of the gardener.
    text('Click a plot to use the tool · 1 Trowel · 2 Watering Can · 3 Harvest Hand', 170, 640, 14, '#4a3a22', 'left');
    text('Click a seed row to plant it · Space ends the day · P pauses', 170, 664, 14, '#4a3a22', 'left');
    if (ui.summary !== '') {
      context.fillStyle = 'rgba(32,41,29,0.88)';
      roundRect(170, 676, 700, 20, 8);
      context.fill();
      text(ui.summary, 180, 690, 12, PALETTE.white, 'left');
    }
    // End Day button.
    const rect = endDayRect();
    context.fillStyle = '#2c3a26';
    roundRect(rect.x, rect.y, rect.width, rect.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    roundRect(rect.x, rect.y, rect.width, rect.height, 12);
    context.stroke();
    text('END DAY', rect.x + rect.width / 2, rect.y + 30, 20, PALETTE.white, 'center', 'bold');
    text('Space', rect.x + rect.width / 2, rect.y + 54, 13, PALETTE.gold, 'center');
    // Rain streaks.
    if (state.weather === 'rain' && ui.screen === SCREEN_PLAY) {
      context.strokeStyle = 'rgba(180,210,255,0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = ((i * 137 + time * 220) % (FIELD.width + 40)) - 20;
        const ry = (i * 53 + time * 420) % FIELD.height;
        context.beginPath();
        context.moveTo(rx, ry);
        context.lineTo(rx - 8, ry + 22);
        context.stroke();
      }
    }
    // The tool in hand follows the pointer over the garden.
    if (ui.pointer.inside && ui.screen === SCREEN_PLAY) {
      const tool = ui.seedId !== null ? 'seed' : ui.tool;
      drawToolIcon(ui.pointer.x + 18, ui.pointer.y - 14, tool, 0.8);
    }
  }

  function drawPanel(title, lines, prompt, confetti = false) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(32,41,29,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 4;
    roundRect(x, y, width, height, 14);
    context.stroke();
    if (confetti) {
      // Deterministic confetti along the panel's top edge — a festival, after all.
      const colors = ['#e8862e', '#7bc043', '#9b7ede', '#5b8def', '#e88bb0', '#f2c94c'];
      for (let i = 0; i < 36; i += 1) {
        const cx = x + 24 + ((i * 167) % (width - 48));
        const cy = y + 16 + ((i * 41) % 26);
        context.save();
        context.translate(cx, cy);
        context.rotate((i * 0.7) % Math.PI);
        context.fillStyle = colors[i % colors.length];
        context.fillRect(-4, -2, 8, 4);
        context.restore();
      }
    }
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.ink, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 116 + i * 34, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.green, 'center', 'bold');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(world, screen, best, ui) {
    const state = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const viewState = {
      ...state,
      basketValue: world.basketValue(),
      priceOf: (crop) => world.priceOf(crop),
    };
    drawGarden(viewState, { ...ui, screen }, ui.time);
    drawTopBar(viewState, ui);
    drawCalendar(viewState);
    drawSeedsPanel(viewState, ui);
    drawHarvestPanel(viewState);
    drawToolsPanel(ui);
    drawGoalPanel(viewState);
    if (screen === SCREEN_TITLE) {
      drawPanel('Sprout & Season', [
        'Till the beds, plant the seeds, water them and sell the harvest.',
        'Each crop loves its own season — plant in season for a bonus fruit.',
        'Reach 500 coins by the Harvest Festival, Day 28.',
        best > 0 ? `Best festival purse so far: ${best} coins.` : '',
      ].filter((line) => line !== ''), 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_FESTIVAL) {
      const grade = world.festivalGrade();
      drawPanel('Harvest Festival!', [
        `Grade ${grade} — your purse holds ${state.coins} coins.`,
        `${state.harvestedTotal} crops harvested · ${state.plantedTotal} seeds planted · ${state.earned} coins earned.`,
        state.coins >= FESTIVAL_GOAL ? 'You beat the festival goal. The valley eats well!' : 'Short of the goal — the soil will be kinder next year.',
        best > 0 ? `Best festival purse: ${best} coins.` : '',
      ].filter((line) => line !== ''), 'Press Space to keep gardening', true);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField(x, y) {
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  } };
}
