# Lantern Deep — a maze of oil, embers and sentinels

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kuntinku/makefun-lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Eight dark procedural mazes, one lantern, and oil that burns like time. Gather embers to keep the light alive, steal the brass key that opens the portal gate, chalk your dead ends on a map that fills as you explore, and outrun the patrolling sentinels — a touch burns your oil, and an empty lantern ends the run. Every depth is bigger, hungrier and more haunted than the last; clear depth 8 and leftover oil becomes score.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files (canvas + WebAudio synth, zero assets). WASD/arrows walk, Shift dashes, click an explored corridor to walk there, C or right-click drops a chalk mark, P pauses, H helps, M mutes, R restarts. `?seed=anything` fixes the maze; the title screen offers today's daily seed.

## How it plays

- **Oil is the clock** — the lantern drains constantly, faster when you dash or descend; embers and flasks refill it, so detours are decisions, not decoration.
- **Fog of war + a map that fills** — only lantern-lit corridors are bright, explored stone stays on the sidebar map, and a golden compass arrow plus map ring always mark the way out.
- **Key and gate** — from depth 2 the exit portal is barred; the brass key hides in a far dead end, so the route out is a route you plan.
- **Sentinels** — hooded patrols wander the loops; red eyes mean a chase, and braided maze circuits are your escape routes.
- **Eight themed depths** — the Wickworks to the Last Lantern, each larger with more sentinels and a hungrier lantern.
- **Timed and counted** — run clock, depth clock, score, embers, map %, best score, and a seed you can share to race a friend.

## Layout

- `game/src/maze.js` — procedural generation (backtracker + braiding), BFS distance fields, placement of exit/key/embers/sentinels
- `game/src/main.js` — simulation: keeper movement and collision, sentinel AI, fog of war, pickups, input (keyboard/mouse/touch)
- `game/src/render.js` — canvas painting: lantern light, fog, sidebar HUD and explored map, overlay screens
- `game/src/config.js` — difficulty curve, depth themes, scoring
- `game/src/rng.js` — seeded PRNG and daily seed
- `game/src/audio.js` — generated WebAudio sound, no audio files
- `main.ts` — hand-in entrypoint (copies `game/` + `screenshots/`, writes the dossier)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
