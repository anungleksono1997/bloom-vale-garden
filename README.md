[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/anungleksono1997/bloom-vale-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/anungleksono1997/bloom-vale-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# BLOOM VALE

A complete, original gardening game built for the make.fun bounty
[Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200).

Plant seeds in a 5×4 garden, water your crops, shoo away aphids, and harvest
before they wilt. One season lasts 5 days — earn as many coins as you can
before the season ends.

## How to play

- **Click a seed card** (or press 1 / 2 / 3) to pick a seed, then **click a plot** to plant it.
- **Click a crop** (or press W, then click) to water it — watered crops grow much faster.
- **Click a mature crop** to harvest it for coins.
- **Click aphids** to shoo them away before they stall your crops.
- **P** pauses, **M** mutes, **Enter** starts and restarts.

Crops: Carrot (fast, cheap), Tomato (medium), Pumpkin (slow, valuable).
A mature crop wilts if it is not harvested within a day.

## Play it

Open `game/index.html` in a desktop browser — the game runs fully offline
from its own files, no network requests, no libraries. Sounds are WebAudio
oscillator effects only.

## Files

- `game/` — the playable game (index.html, style.css, src/config.js, src/audio.js, src/garden.js, src/render.js, src/main.js)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game

## License

MIT — see `LICENSE`.
