[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/laithzz21/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/laithzz21/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
<sub>Entered on [make.fun](https://make.fun/?ref=5kda0hwb&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>

# Sprout & Season — a gardening game

An entry for the make.fun bounty [Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200): a complete, original gardening game that runs offline in a desktop browser from its own static files.

**Till the beds. Plant the seeds. Water them, pull the weeds, and sell the harvest before the Harvest Festival.** Three beds, eighteen plots, four crops on their own schedules — quick Springpeas, faster Sunpetals, slow Moonmelons and cold-loving Frostberries — across four seasons of seven days. Water stays in the soil between days, rain waters the beds for free, weeds stall whatever they choke, and the market moves every morning. Ripe crops sparkle so you can spot them at a glance, and butterflies drift over the beds on fine days. Plant in season for a bonus fruit; reach 500 coins by Day 28 and the valley eats well.

## Play

- **Trowel (1):** click a plot to till it, or to clear a weed
- **Watering can (2):** click a plot to water it — moisture carries to the next day
- **Harvest hand (3):** click a ripe crop to pick it into the basket
- **Seeds (4–7 or click a row):** arm a seed, then click a tilled plot to plant it; click BUY for more
- **Sell all:** sell the basket at this morning's prices
- **End Day (Space or the button):** the crops grow, the soil dries, the weather rolls
- **Pause:** P or Escape, **mute:** M

## How it works

Plain canvas 2D, no library: a fixed-step loop (`game/src/main.js`), the garden's rules (`game/src/world.js` — plots, water, weeds, weather, the seed pouch, the basket and the market), a canvas renderer (`game/src/render.js` — wooden beds, crops recognisable at every stage from seed to fruit, the gardener holding the tool in hand, the season's calendar strip, the seed and harvest panels), keyboard/mouse input (`game/src/input.js`), synthesized WebAudio sound effects (`game/src/sound.js`, no audio files) and deterministic screenshot scenes (`game/src/shots.js`, `?shot=spring|summer|autumn|festival|title&seed=N`).

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game (`index.html` + `src/` ES modules, no network requests).
- `screenshots/` — 4 real renders of the game's own code: a spring garden with ripe Sunpetals beside sprouts, a full summer garden mid-harvest, an autumn garden heavy with ripe Moonmelons, and the Harvest Festival results.
- `shots.json` — the shot list used to take them.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

## Run it

```sh
# serve game/ and open http://localhost:8080 (any static server works)
node serve.ts

# hand it in (writes out/dossier.json)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
