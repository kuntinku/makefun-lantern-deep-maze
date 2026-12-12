# makefun-lantern-deep-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Deep — eight mazes by lantern light.** Descend eight procedurally
generated mazes with a lantern that is always burning down. From depth 2 the
stairs sit behind a locked brass gate, so every floor is a small expedition:
find the key, gather embers, sip oil flasks, chalk your route on the stone,
and stay ahead of the hooded sentinels who patrol the dark and hunt when you
come close.

## What's inside

- **8 themed depths** — Sunken Steps to the Lantern Heart, each larger, darker
  and more crowded with sentinels than the last.
- **Fog of war + explored minimap** — the sidebar map only shows what your
  lantern has actually lit; the pool of light shrinks as your oil dies.
- **Brass key and gate** on every depth from 2 down, with the key placed deep
  in the maze rather than beside the stairs.
- **Sentinel AI** — patrols wander the explored halls, then switch to
  pathfinding pursuit with a burning eye when you stray too close.
- **Embers, oil flasks, chalk marks, dashing, click-to-move** and touch-drag
  movement, plus a daily seed so everyone descends the same maze today.
- **Synthesised sound** — pickups, gates, heartbeats of danger and fanfares,
  all from a tiny WebAudio kit. No assets, no network, one module.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift / Space | Dash |
| Click lit floor | Walk there automatically |
| C | Chalk an X on the floor |
| P / Esc | Pause |
| H | Help |
| M | Mute |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` out and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
