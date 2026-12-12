// Lantern Deep — tuning and the eight depths.
// Every depth is a whole maze on one screen: walls read as raised stone,
// corridors as lit floor, and the stairs always carry a beacon.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SIDEBAR_W = 330;
export const FINAL_DEPTH = 8;

export const PLAYER_SPEED = 4.6;      // tiles per second
export const DASH_SPEED = 8.2;
export const PLAYER_RADIUS = 0.30;    // tiles
export const SIGHT_RADIUS = 4.6;      // tiles the lantern maps around you
export const OIL_PER_DEPTH = 115;     // seconds of lantern oil per depth
export const OIL_FLASK = 34;          // seconds a flask restores
export const DASH_OIL_COST = 2.2;     // oil seconds per second of dashing

export const SCORE = {
  ember: 60,
  key: 250,
  gate: 150,
  depth: 500,
  heartBonus: 250,
  oilBonusPerSecond: 4,
  speedBonusMax: 600,
};

// cols/rows are tile counts (odd). sentinels patrol and chase; braid opens
// extra loops so a wrong turn is a detour, not a dead end every time.
export const DEPTHS = [
  { name: 'The Sunken Steps', cols: 19, rows: 13, sentinels: 0, braid: 6,  embers: 10,
    floor: '#e8d9ae', floorAlt: '#dfca96', wall: '#1d5f63', wallTop: '#2e8b8f', accent: '#ffb454', bg: '#0d2b33' },
  { name: 'Moss Gallery',     cols: 21, rows: 15, sentinels: 1, braid: 7,  embers: 12,
    floor: '#e3e0b4', floorAlt: '#d3d194', wall: '#2c6e3e', wallTop: '#45a35c', accent: '#ffd166', bg: '#10291a' },
  { name: 'Ember Vault',      cols: 23, rows: 15, sentinels: 1, braid: 8,  embers: 14,
    floor: '#f0d7b0', floorAlt: '#e4bf8d', wall: '#7a3b2e', wallTop: '#a8573f', accent: '#ffcf5c', bg: '#2b1610' },
  { name: 'Violet Crypt',     cols: 23, rows: 17, sentinels: 2, braid: 9,  embers: 15,
    floor: '#ddd3ec', floorAlt: '#c9badd', wall: '#4b3573', wallTop: '#6d4fa3', accent: '#ffd166', bg: '#1c1233' },
  { name: 'Salt Catacombs',   cols: 25, rows: 17, sentinels: 2, braid: 10, embers: 16,
    floor: '#eef0e4', floorAlt: '#dde0cb', wall: '#5b7183', wallTop: '#82a0b5', accent: '#ffb454', bg: '#16222c' },
  { name: 'Coral Deep',       cols: 25, rows: 19, sentinels: 3, braid: 11, embers: 18,
    floor: '#f3dcc4', floorAlt: '#e9c6a4', wall: '#8c3a54', wallTop: '#b85474', accent: '#ffe08a', bg: '#2a1220' },
  { name: 'Clockwork Hedge',  cols: 27, rows: 19, sentinels: 3, braid: 12, embers: 20,
    floor: '#e6e2b8', floorAlt: '#d5cf98', wall: '#3f5a2a', wallTop: '#5d843e', accent: '#ffd166', bg: '#18260f' },
  { name: 'The Lantern Heart', cols: 29, rows: 19, sentinels: 4, braid: 14, embers: 24,
    floor: '#f6dfae', floorAlt: '#ecc98c', wall: '#7c2d3e', wallTop: '#a8435a', accent: '#ffe9a3', bg: '#2b0f18' },
];

export function depthSpec(depth) {
  return DEPTHS[Math.min(Math.max(depth, 1), FINAL_DEPTH) - 1];
}

export function sentinelSpeed(depth) {
  return 1.55 + depth * 0.16; // tiles per second; always slower than you
}

export function fmtTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function fmtScore(n) {
  return Math.round(n).toLocaleString('en-US');
}
