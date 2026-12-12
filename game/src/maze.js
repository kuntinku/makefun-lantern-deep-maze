// Maze generation and pathfinding. Tiles: 1 = wall, 0 = floor.
// The whole maze fits on one screen; the map in the sidebar fills in as
// the lantern explores, and unexplored stone stays dim but readable.
import { Rng } from './rng.js';
import { depthSpec, sentinelSpeed } from './config.js';

export const WALL = 1;
export const FLOOR = 0;
export const key = (x, y) => x + ',' + y;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function isFloor(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === FLOOR;
}

function carveMaze(rng, cols, rows, braid) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx * 2, ny = y + dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push([nx, ny, x + dx, y + dy]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = rng.pick(options);
    grid[wy][wx] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through some walls so routes loop instead of dead-ending.
  let opened = 0, guard = braid * 40;
  while (opened < braid && guard-- > 0) {
    const x = 1 + rng.int(cols - 2), y = 1 + rng.int(rows - 2);
    if (grid[y][x] !== WALL) continue;
    const horiz = isFloor(grid, x - 1, y) && isFloor(grid, x + 1, y);
    const vert = isFloor(grid, x, y - 1) && isFloor(grid, x, y + 1);
    if (horiz !== vert) { grid[y][x] = FLOOR; opened++; }
  }
  return grid;
}

// Breadth-first distances from a tile; -1 where unreachable.
export function distanceField(grid, sx, sy) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(grid, nx, ny) && dist[ny][nx] < 0) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest tile path from (sx,sy) to (tx,ty), inclusive, or null.
export function findPath(grid, sx, sy, tx, ty) {
  if (!isFloor(grid, tx, ty)) return null;
  const rows = grid.length, cols = grid[0].length;
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (isFloor(grid, nx, ny) && !prev.has(k)) {
        prev.set(k, [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

function floorTiles(grid) {
  const out = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === FLOOR) out.push([x, y]);
  return out;
}

function deadEnds(grid) {
  return floorTiles(grid).filter(([x, y]) =>
    DIRS.filter(([dx, dy]) => isFloor(grid, x + dx, y + dy)).length === 1);
}

// Build one depth: maze, stairs behind a brass gate, the key in a far
// dead end, embers and oil flasks scattered, sentinels on patrol.
export function buildDepth(depth, seedText) {
  const spec = depthSpec(depth);
  const rng = new Rng(seedText + ':depth:' + depth);
  const grid = carveMaze(rng, spec.cols, spec.rows, spec.braid);
  const start = [1, 1];
  const dist = distanceField(grid, start[0], start[1]);

  let exit = start, best = -1;
  for (const [x, y] of floorTiles(grid)) {
    if (dist[y][x] > best) { best = dist[y][x]; exit = [x, y]; }
  }

  // Key: a dead end well away from both start and stairs, so the route
  // bends through the maze instead of running straight to the exit.
  const exitDist = distanceField(grid, exit[0], exit[1]);
  const keyCandidates = deadEnds(grid)
    .filter(([x, y]) => !(x === start[0] && y === start[1]) && !(x === exit[0] && y === exit[1]))
    .sort((a, b) =>
      (Math.min(dist[b[1]][b[0]], exitDist[b[1]][b[0]])) -
      (Math.min(dist[a[1]][a[0]], exitDist[a[1]][a[0]])));
  const keyTile = keyCandidates.length
    ? keyCandidates[rng.int(Math.min(3, keyCandidates.length))]
    : start;

  const taken = new Set([key(start[0], start[1]), key(exit[0], exit[1]), key(keyTile[0], keyTile[1])]);
  const spots = rng.shuffle(floorTiles(grid).filter(([x, y]) =>
    !taken.has(key(x, y)) && dist[y][x] >= 4));

  const embers = new Set();
  for (const [x, y] of spots) {
    if (embers.size >= spec.embers) break;
    embers.add(key(x, y)); taken.add(key(x, y));
  }
  const flasks = new Set();
  for (const [x, y] of spots) {
    if (flasks.size >= 2) break;
    if (!taken.has(key(x, y))) { flasks.add(key(x, y)); taken.add(key(x, y)); }
  }

  const sentinels = [];
  const farSpots = spots.filter(([x, y]) => dist[y][x] >= 12 && !taken.has(key(x, y)));
  for (let i = 0; i < spec.sentinels && i < farSpots.length; i++) {
    const [x, y] = farSpots[Math.floor(i * farSpots.length / Math.max(1, spec.sentinels))];
    sentinels.push({
      x: x + 0.5, y: y + 0.5, home: [x, y], path: null, pathIndex: 0,
      mode: 'patrol', repath: rng.range(0, 0.6), phase: rng.range(0, 6.28),
      speed: sentinelSpeed(depth) * rng.range(0.92, 1.08), alert: 0,
    });
  }

  return {
    depth, spec, grid, cols: spec.cols, rows: spec.rows,
    start, exit, keyTile, embers, flasks, sentinels,
    solution: findPath(grid, start[0], start[1], exit[0], exit[1]) || [start, exit],
    keyRoute: findPath(grid, start[0], start[1], keyTile[0], keyTile[1]) || [start],
  };
}
