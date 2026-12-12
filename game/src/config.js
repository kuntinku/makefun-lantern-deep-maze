// config.js — every tuning knob and palette for Lantern Deep in one place,
// so difficulty, pacing and look can be balanced without hunting through
// the simulation code.

export const TILE = 44;               // world pixels per maze cell
export const PLAYER_SPEED = 4.6;      // cells per second
export const DASH_MULTIPLIER = 1.85;
export const SENTINEL_SPEED = 2.35;   // patrol cells per second
export const SENTINEL_CHASE = 3.55;   // chase cells per second (slower than a dash)
export const LANTERN_RADIUS = 5.4;    // cells of bright light at full oil
export const OIL_MAX = 100;
export const OIL_DRAIN = 0.52;        // oil per second while exploring
export const OIL_DASH_DRAIN = 2.4;    // extra oil per second while dashing
export const EMBER_OIL = 5;           // oil an ember gives back
export const FLASK_OIL = 34;          // oil a flask gives back
export const HIT_OIL_COST = 16;       // oil a sentinel touch burns away
export const FINAL_DEPTH = 8;         // reach the portal here to win the run

/** Per-depth maze shape: size grows, loops open up, sentinels multiply. */
export function depthSpec(depth) {
  const d = Math.min(depth, 14);
  return {
    cols: 15 + d * 2,                          // 17 .. 43 cells wide
    rows: 11 + Math.floor(d * 1.5),            // 12 .. 32 cells tall
    braid: Math.min(0.06 + d * 0.022, 0.34),   // fraction of dead ends looped
    sentinels: Math.min(1 + Math.floor(d * 0.9), 9),
    embers: 10 + d * 3,
    flasks: depth % 3 === 0 ? 2 : 1,
    needsKey: depth >= 2,
    oil: OIL_MAX,
    drain: OIL_DRAIN * (1 + (d - 1) * 0.05),   // deeper = hungrier lantern
  };
}

/** Depth themes: the stone, floor and glow shift as you descend. */
export const THEMES = [
  { name: 'The Wickworks', wall: '#4f6572', wallTop: '#5a7a89', floor: '#46545d', floorAlt: '#495a65', accent: '#ffb347', fog: '#04101a' },
  { name: 'Soot Galleries', wall: '#595d72', wallTop: '#686d8f', floor: '#4b4e5e', floorAlt: '#50536a', accent: '#ffd166', fog: '#070a1c' },
  { name: 'The Moth Vault', wall: '#4a6962', wallTop: '#538378', floor: '#445954', floorAlt: '#48625c', accent: '#7bf1c8', fog: '#03140f' },
  { name: 'Cinder Stairs', wall: '#6f5953', wallTop: '#896a5d', floor: '#5a4c48', floorAlt: '#62524c', accent: '#ff9e5e', fog: '#170a06' },
  { name: 'Brass Hollow', wall: '#68614b', wallTop: '#807654', floor: '#565144', floorAlt: '#5d5748', accent: '#ffe08a', fog: '#120e03' },
  { name: 'The Drowned Cut', wall: '#486476', wallTop: '#507b96', floor: '#415462', floorAlt: '#455c6d', accent: '#6fd3ff', fog: '#03101e' },
  { name: 'Ember Chapel', wall: '#6a5165', wallTop: '#815d7a', floor: '#574856', floorAlt: '#604d5e', accent: '#ff8fd0', fog: '#140614' },
  { name: 'The Last Lantern', wall: '#56565c', wallTop: '#676772', floor: '#4a4a50', floorAlt: '#505057', accent: '#fff3b0', fog: '#050508' },
];

export function themeFor(depth) {
  return THEMES[Math.min(depth - 1, THEMES.length - 1)];
}

export const SCORE = {
  ember: 25,
  flask: 10,
  key: 150,
  chalkBonus: 0,
  depthClear: 400,
  oilBonusPerPoint: 4,     // leftover oil converts to score at the portal
  timeBonusBase: 600,      // minus seconds spent on the depth, floored at 0
  winBonus: 2000,
};
