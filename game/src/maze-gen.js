// Procedural hedge maze: recursive-backtracker carve, braided loops,
// far-dead-end key, golden exit, pickups, portals and sentry posts.
'use strict';
const TILE = { WALL: 1, FLOOR: 0 };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function generateMaze(levelIdx, seedStr) {
  const cfg = LEVELS[levelIdx];
  const rng = makeRng(seedStr + ':level:' + levelIdx);
  const cw = cfg.cells[0], ch = cfg.cells[1];
  const W = cw * 2 + 1, H = ch * 2 + 1;
  const grid = [];
  for (let y = 0; y < H; y++) grid.push(new Array(W).fill(TILE.WALL));
  // Carve a perfect maze over the cell lattice.
  const seen = new Set(['0,0']); const stack = [[0, 0]];
  grid[1][1] = TILE.FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = DIRS.map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen.has(nx + ',' + ny));
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny] = next[(rng() * next.length) | 0];
    grid[cy * 2 + 1 + (ny - cy)][cx * 2 + 1 + (nx - cx)] = TILE.FLOOR;
    grid[ny * 2 + 1][nx * 2 + 1] = TILE.FLOOR;
    seen.add(nx + ',' + ny); stack.push([nx, ny]);
  }
  // Braid: knock extra hedge gaps so wrong turns loop instead of dead-ending.
  let braided = 0, guard = 0;
  while (braided < cfg.loops && guard++ < 400) {
    const x = 1 + ((rng() * (W - 2)) | 0), y = 1 + ((rng() * (H - 2)) | 0);
    if (grid[y][x] !== TILE.WALL) continue;
    const horiz = grid[y][x - 1] === TILE.FLOOR && grid[y][x + 1] === TILE.FLOOR;
    const vert = grid[y - 1][x] === TILE.FLOOR && grid[y + 1][x] === TILE.FLOOR;
    if (horiz !== vert) { grid[y][x] = TILE.FLOOR; braided++; }
  }
  const start = { x: 1, y: H - 2 };
  const dist = bfsDistances(grid, W, H, start.x, start.y);
  const floors = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++)
    if (grid[y][x] === TILE.FLOOR) floors.push({ x, y, d: dist[y][x] });
  const byFar = floors.slice().sort((a, b) => b.d - a.d);
  const exit = { x: byFar[0].x, y: byFar[0].y };
  // Key: far from start AND far from exit, prefer a dead end.
  const fromExit = bfsDistances(grid, W, H, exit.x, exit.y);
  const deadEnds = floors.filter(f => DIRS.filter(([dx, dy]) => grid[f.y + dy][f.x + dx] === TILE.FLOOR).length === 1);
  const keyPool = (deadEnds.length ? deadEnds : floors)
    .filter(f => !(f.x === exit.x && f.y === exit.y) && !(f.x === start.x && f.y === start.y))
    .sort((a, b) => (b.d + fromExit[b.y][b.x]) - (a.d + fromExit[a.y][a.x]));
  const key = { x: keyPool[0].x, y: keyPool[0].y };
  const taken = new Set([start.x + ',' + start.y, exit.x + ',' + exit.y, key.x + ',' + key.y]);
  const spread = shuffle(rng, floors.filter(f => f.d > 6 && !taken.has(f.x + ',' + f.y)));
  const take = (n, minGap) => {
    const out = [];
    for (const f of spread) {
      if (out.length >= n) break;
      if (taken.has(f.x + ',' + f.y)) continue;
      if (out.some(o => Math.abs(o.x - f.x) + Math.abs(o.y - f.y) < minGap)) continue;
      out.push({ x: f.x, y: f.y }); taken.add(f.x + ',' + f.y);
    }
    return out;
  };
  const seeds = take(cfg.seeds, 3).map(p => ({ ...p, got: false }));
  const oils = take(cfg.oil, 6).map(p => ({ ...p, got: false }));
  const shearPickups = take(1, 8).map(p => ({ ...p, got: false }));
  const portalPairs = [];
  for (let i = 0; i < cfg.portals; i++) {
    const pair = take(2, 10);
    if (pair.length === 2) portalPairs.push(pair);
  }
  const sentryPosts = take(cfg.sentries, 7);
  return { cfg, W, H, grid, start, exit, key, seeds, oils, shearPickups, portalPairs, sentryPosts, dist };
}

function bfsDistances(grid, W, H, sx, sy) {
  const dist = [];
  for (let y = 0; y < H; y++) dist.push(new Array(W).fill(-1));
  const q = [[sx, sy]]; dist[sy][sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (grid[ny][nx] !== TILE.FLOOR || dist[ny][nx] >= 0) continue;
      dist[ny][nx] = dist[y][x] + 1; q.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest tile path (for click-to-walk and hornet chases); [] when unreachable.
function findPath(grid, W, H, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map(); const q = [[sx, sy]]; prev.set(sx + ',' + sy, null);
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (grid[ny][nx] !== TILE.FLOOR || prev.has(k)) continue;
      prev.set(k, x + ',' + y); q.push([nx, ny]);
    }
  }
  if (!prev.has(tx + ',' + ty)) return null;
  const path = []; let k = tx + ',' + ty;
  while (k && k !== sx + ',' + sy) { const [x, y] = k.split(',').map(Number); path.push({ x, y }); k = prev.get(k); }
  return path.reverse();
}
