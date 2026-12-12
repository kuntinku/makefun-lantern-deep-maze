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
  { name: 'The Wickworks', wall: '#1d3a4a', wallTop: '#2b5468', floor: '#12242f', floorAlt: '#162c39', accent: '#ffb347', fog: '#04101a' },
  { name: 'Soot Galleries', wall: '#2a2f4a', wallTop: '#3d4470', floor: '#181c30', floorAlt: '#1e2340', accent: '#ffd166', fog: '#070a1c' },
  { name: 'The Moth Vault', wall: '#173f36', wallTop: '#226052', floor: '#0f2a24', floorAlt: '#14362e', accent: '#7bf1c8', fog: '#03140f' },
  { name: 'Cinder Stairs', wall: '#472a22', wallTop: '#68402f', floor: '#2b1a14', floorAlt: '#36211a', accent: '#ff9e5e', fog: '#170a06' },
  { name: 'Brass Hollow', wall: '#3d3418', wallTop: '#5c4f24', floor: '#26200f', floorAlt: '#2f2814', accent: '#ffe08a', fog: '#120e03' },
  { name: 'The Drowned Cut', wall: '#14384f', wallTop: '#1f5678', floor: '#0c2436', floorAlt: '#102e44', accent: '#6fd3ff', fog: '#03101e' },
  { name: 'Ember Chapel', wall: '#40203a', wallTop: '#5e2f54', floor: '#281426', floorAlt: '#331b30', accent: '#ff8fd0', fog: '#140614' },
  { name: 'The Last Lantern', wall: '#26262e', wallTop: '#3c3c4a', floor: '#17171e', floorAlt: '#1e1e28', accent: '#fff3b0', fog: '#050508' },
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
