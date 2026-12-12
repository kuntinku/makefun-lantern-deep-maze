// maze.js — procedural maze generation and placement. A recursive-backtracker
// carves a perfect maze, braiding knocks out some dead ends so chases have
// escape loops, and BFS distance fields place the exit, key, embers and
// sentinels where they make a run interesting rather than merely random.

import { Rng } from './rng.js';
import { depthSpec } from './config.js';

export const WALL = 1;
export const FLOOR = 0;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function key(x, y) { return `${x},${y}`; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function isFloor(maze, x, y) { return inBounds(maze, x, y) && maze.cells[y][x] === FLOOR; }

/** Carve a perfect maze on an odd lattice, then braid in some loops. */
function carve(cols, rows, braid, rng) {
  const cells = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  cells[1][1] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && cells[ny][nx] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(options);
    cells[cy + dy][cx + dx] = FLOOR;
    cells[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braiding: open a wall beside some dead ends so the maze has circuits.
  // A loop is what turns a sentinel chase from a death sentence into a juke.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (cells[y][x] !== FLOOR) continue;
      const open = DIRS.filter(([dx, dy]) => cells[y + dy][x + dx] === FLOOR);
      if (open.length !== 1 || !rng.chance(braid)) continue;
      const walls = DIRS.filter(([dx, dy]) =>
        cells[y + dy][x + dx] === WALL &&
        x + dx * 2 > 0 && y + dy * 2 > 0 && x + dx * 2 < cols - 1 && y + dy * 2 < rows - 1 &&
        cells[y + dy * 2][x + dx * 2] === FLOOR);
      if (walls.length) {
        const [dx, dy] = rng.pick(walls);
        cells[y + dy][x + dx] = FLOOR;
      }
    }
  }
  return cells;
}

/** BFS distance (in cells) from a start cell over floor; -1 = unreachable. */
export function distanceField(maze, sx, sy, blocked = new Set()) {
  const dist = Array.from({ length: maze.rows }, () => new Array(maze.cols).fill(-1));
  if (!isFloor(maze, sx, sy)) return dist;
  dist[sy][sx] = 0;
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(maze, nx, ny) || dist[ny][nx] !== -1) continue;
      if (blocked.has(key(nx, ny))) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest cell path from start to goal (BFS), or null. Used by sentinels
 *  and by click-to-move, so both obey exactly the same corridors. */
export function findPath(maze, sx, sy, gx, gy, blocked = new Set()) {
  if (!isFloor(maze, gx, gy) || blocked.has(key(gx, gy))) return null;
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (!isFloor(maze, nx, ny) || prev.has(k) || blocked.has(k)) continue;
      prev.set(k, [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(key(gx, gy))) return null;
  const path = [];
  let cur = [gx, gy];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

function floorCells(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (maze.cells[y][x] === FLOOR) out.push([x, y]);
  return out;
}

function deadEnds(maze) {
  return floorCells(maze).filter(([x, y]) =>
    DIRS.filter(([dx, dy]) => isFloor(maze, x + dx, y + dy)).length === 1);
}

/**
 * Build one depth: maze plus everything placed in it.
 * The exit is the reachable cell farthest from the start; the brass key
 * hides in a dead end that is far from both, so fetching it is a real detour;
 * the gate sits on the exit's only approach when a key is required.
 */
export function buildDepth(seed, depth) {
  const spec = depthSpec(depth);
  const cols = spec.cols % 2 ? spec.cols : spec.cols + 1;
  const rows = spec.rows % 2 ? spec.rows : spec.rows + 1;
  const rng = new Rng(`${seed}#depth-${depth}`);
  const cells = carve(cols, rows, spec.braid, rng);
  const maze = { cols, rows, cells, spec, depth };
  const start = [1, 1];
  const fromStart = distanceField(maze, start[0], start[1]);

  let exit = start, best = -1;
  for (const [x, y] of floorCells(maze)) {
    if (fromStart[y][x] > best) { best = fromStart[y][x]; exit = [x, y]; }
  }
  maze.start = start;
  maze.exit = exit;
  maze.solutionLength = best;

  const taken = new Set([key(...start), key(...exit)]);
  const claim = (cell) => { taken.add(key(cell[0], cell[1])); return cell; };

  // Brass key: a dead end far from the start and not beside the exit.
  maze.keyCell = null;
  maze.gateCell = null;
  if (spec.needsKey) {
    const fromExit = distanceField(maze, exit[0], exit[1]);
    const candidates = deadEnds(maze)
      .filter(([x, y]) => !taken.has(key(x, y)) && fromStart[y][x] > best * 0.35)
      .sort((a, b) => (fromStart[b[1]][b[0]] + fromExit[b[1]][b[0]]) -
                      (fromStart[a[1]][a[0]] + fromExit[a[1]][a[0]]));
    if (candidates.length) maze.keyCell = claim(candidates[0]);
    // Gate: a neighbour cell of the exit; entering the portal needs the key.
    const gateOptions = DIRS.map(([dx, dy]) => [exit[0] + dx, exit[1] + dy])
      .filter(([x, y]) => isFloor(maze, x, y) && !taken.has(key(x, y)));
    if (gateOptions.length && maze.keyCell) maze.gateCell = claim(gateOptions[0]);
    else { maze.keyCell = null; }
  }

  // Embers reward detours: prefer dead ends and far cells, spread apart.
  const emberPool = rng.shuffle(floorCells(maze).filter(([x, y]) =>
    !taken.has(key(x, y)) && fromStart[y][x] >= 4));
  const dead = new Set(deadEnds(maze).map(([x, y]) => key(x, y)));
  emberPool.sort((a, b) => (dead.has(key(...b)) ? 1 : 0) - (dead.has(key(...a)) ? 1 : 0));
  maze.embers = [];
  for (const cell of emberPool) {
    if (maze.embers.length >= spec.embers) break;
    if (maze.embers.some(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) < 3)) continue;
    maze.embers.push(claim(cell));
  }

  // Oil flasks sit mid-maze: a lifeline you have to route through.
  maze.flasks = [];
  const flaskPool = rng.shuffle(floorCells(maze).filter(([x, y]) =>
    !taken.has(key(x, y)) && fromStart[y][x] > best * 0.3 && fromStart[y][x] < best * 0.85));
  for (const cell of flaskPool) {
    if (maze.flasks.length >= spec.flasks) break;
    if (maze.flasks.some(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) < 8)) continue;
    maze.flasks.push(claim(cell));
  }

  // Sentinels start far from the player, spread across the maze.
  maze.sentinelSpawns = [];
  const spawnPool = rng.shuffle(floorCells(maze).filter(([x, y]) =>
    !taken.has(key(x, y)) && fromStart[y][x] > Math.max(10, best * 0.45)));
  for (const cell of spawnPool) {
    if (maze.sentinelSpawns.length >= spec.sentinels) break;
    if (maze.sentinelSpawns.some(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) < 7)) continue;
    maze.sentinelSpawns.push(claim(cell));
  }
  return maze;
}
