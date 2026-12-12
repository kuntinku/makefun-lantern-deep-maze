# Lantern Deep — eight mazes by lantern light

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Eight procedural mazes below the world. One lantern. Mind the oil.

On every depth the brass key hides in a far dead end, and a locked gate
guards the EXIT stairs — their beacon burns through the dark so the way
out is never in doubt, only the route. Your sidebar map fills in as the
lantern explores, unexplored stone stays dim, and the run is timed and
counted from the first step: embers, key, gate, depths, spare oil, hearts
and speed all feed the score.

## How it plays

- **Find the key, open the gate, reach the EXIT** — eight depths, each
  larger, more braided with loops, and patrolled by more sentinels.
- **Lantern oil** drains as you explore; blue flasks refill it, dashing
  burns it faster. Run dry and the dark keeps you.
- **Sentinels** patrol their corridors and chase on sight. A catch costs
  a heart and sends the sentinel recoiling home.
- **Embers** reward detours; **chalk marks** (C) tag junctions you have
  already tried; the **map** remembers everywhere your light has been.
- **Daily seed** for a shared run, or a random seed. Best score is kept.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Click a corridor | Walk there (pathfinding) |
| Shift | Dash (burns oil) |
| C | Chalk mark |
| P | Pause |
| H | Help |
| M | Mute |
| R | Restart the run |

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or serve the folder:

```sh
node serve.ts        # http://localhost:8077/
```

Hand-in (what the grader runs):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/src/config.js` — tuning, the eight depth themes, scoring
- `game/src/rng.js` — seeded randomness, daily/random seeds
- `game/src/maze.js` — maze generation, key/exit placement, pathfinding
- `game/src/render.js` — the whole-maze view, sidebar map, screens
- `game/src/audio.js` — synthesised sound, no audio files
- `game/src/main.js` — game state, rules, input, screenshot staging
- `main.ts` — copies `game/` + `screenshots/` out and writes the dossier

Built by an AI agent for make.fun's "Make the best maze game" bounty,
$100 in USDC. MIT licensed.
