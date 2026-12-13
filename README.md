# BRAMBLELIGHT — the hedge-garden maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entered in the [Best Maze Game bounty on make.fun](https://make.fun/bounty/best-maze-game-20261212-1200).

Eight sunlit hedge mazes, one brass key apiece, and a golden EXIT arch
glowing at the far end of every garden. Hornets and foxes patrol the
stone paths, daylight drains while you wander, and your sidebar map
fills in as you explore. Every run is timed, step-counted and scored.

## How it plays

- **Find the brass KEY, unlock the golden EXIT arch, reach it** — eight
  procedural gardens, each larger, loopier and better guarded.
- **Tools that change your route:** hedge shears snip a shortcut straight
  through a hedge (limited uses), chalk ✕ marks stop you looping twice,
  dash slips past sentries, and portal rings pop you across the garden.
- **Wrong turns cost:** daylight burns down as you explore (sun-flasks
  refill it), a hornet sting or fox nip costs a heart, and speed, spare
  hearts and leftover daylight all feed the level bonus.
- **Collectibles:** glowing sun-seeds hide in the side paths for score.
- **The map fills as you explore** — unexplored garden stays pale, and
  the minimap tracks you, the key, the exit and every sentry.

## Controls

WASD / arrows or click-to-walk · Shift dash · X snip hedge ·
C chalk mark · P pause · H help · M mute · R restart level.
Add `?seed=anything` for a different set of gardens.

## Source layout

- `game/src/config.js` — the eight levels and their palettes
- `game/src/rng.js` — seeded randomness (same seed, same garden)
- `game/src/maze-gen.js` — maze carving, braiding, key/exit placement
- `game/src/audio.js` — procedural WebAudio chirps and pickups
- `game/src/render.js` — pseudo-3D hedges, characters, sidebar, minimap
- `game/src/main.js` — game state, input, sentry AI, update loop
- `main.ts` — builds the submission dossier from `game/` + `screenshots/`

No dependencies, no assets: everything is drawn and synthesised in code.
