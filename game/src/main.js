// Lantern Deep — eight procedural mazes explored by lantern light.
// One self-contained module: seeded maze generation, fog of war with an
// explored minimap, sentinel patrols that hunt by pathfinding, a brass
// key and gate on the deeper floors, chalk marks, click-to-move, dashing,
// particles, and a small WebAudio synth. No assets, no network.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const FINAL_DEPTH = 8;
const SIDEBAR = 308;
const WALL = 1;
const FLOOR = 0;

const THEMES = [
  { name: 'The Sunken Steps', wall: '#3d4a63', wallTop: '#5a6d94', floor: '#1b2233', floorAlt: '#202940', accent: '#ffb454' },
  { name: 'Moss Gallery', wall: '#33503e', wallTop: '#4d7a5c', floor: '#15241b', floorAlt: '#1a2e21', accent: '#9fe870' },
  { name: 'Cistern Halls', wall: '#274b5c', wallTop: '#3d748c', floor: '#12222b', floorAlt: '#162b36', accent: '#5fd4e6' },
  { name: 'Ember Vaults', wall: '#5c3627', wallTop: '#8c563d', floor: '#2b1a12', floorAlt: '#362116', accent: '#ff8a4c' },
  { name: 'The Violet Deep', wall: '#453360', wallTop: '#6a4f94', floor: '#1e1830', floorAlt: '#261e3d', accent: '#c39bff' },
  { name: 'Salt Catacombs', wall: '#5c5540', wallTop: '#8c8262', floor: '#29261a', floorAlt: '#332f20', accent: '#ffe9a3' },
  { name: 'Iron Warren', wall: '#424a52', wallTop: '#66727d', floor: '#1d2126', floorAlt: '#242a30', accent: '#ffd166' },
  { name: 'The Lantern Heart', wall: '#63304a', wallTop: '#96486e', floor: '#2e1622', floorAlt: '#3a1c2b', accent: '#ff7eb0' },
];

function depthSpec(depth) {
  return {
    cols: 15 + depth * 2,
    rows: 11 + depth * 2,
    sentinels: Math.min(1 + Math.floor(depth / 2), 5),
    embers: 6 + depth * 2,
    flasks: 3,
    oil: 95 + depth * 14,
    sentinelSpeed: 1.55 + depth * 0.16,
    needsKey: depth >= 2,
  };
}

// ---------- seeded random ----------
function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class Rng {
  constructor(seed) { this.state = (seed >>> 0) || 1; }
  next() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
}

function dailySeed() {
  const now = new Date();
  return hashSeed(`lantern-deep-${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
}

// ---------- maze ----------
const keyOf = (x, y) => x + ',' + y;

function buildDepth(depth, runSeed) {
  const spec = depthSpec(depth);
  const rng = new Rng(hashSeed(runSeed + ':depth:' + depth));
  const { cols, rows } = spec;
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));

  // Recursive-backtracker carve on the odd lattice.
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(options);
    grid[cy + dy / 2][cx + dx / 2] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }

  // Knock out a few walls so the maze has loops to escape through.
  const loops = Math.floor(cols * rows / 26);
  for (let i = 0; i < loops; i++) {
    const x = rng.int(1, cols - 2);
    const y = rng.int(1, rows - 2);
    if (grid[y][x] !== WALL) continue;
    const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horizontal || vertical) grid[y][x] = FLOOR;
  }

  const dist = distanceField(grid, cols, rows, 1, 1);
  const floors = [];
  for (let y = 1; y < rows - 1; y++)
    for (let x = 1; x < cols - 1; x++)
      if (grid[y][x] === FLOOR && dist[y][x] > 0) floors.push({ x, y, d: dist[y][x] });

  const far = [...floors].sort((a, b) => b.d - a.d);
  const exit = far[0];
  const taken = new Set([keyOf(1, 1), keyOf(exit.x, exit.y)]);
  const scatter = (count, minDist) => {
    const pool = rng.shuffle(floors.filter((c) => c.d >= minDist && !taken.has(keyOf(c.x, c.y))));
    const chosen = [];
    for (const cell of pool) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 3)) continue;
      chosen.push(cell);
      taken.add(keyOf(cell.x, cell.y));
    }
    return chosen;
  };

  const brassKey = spec.needsKey ? scatter(1, Math.floor(exit.d * 0.45))[0] : null;
  const embers = scatter(spec.embers, 3).map((c) => ({ ...c, got: false }));
  const flasks = scatter(spec.flasks, 4).map((c) => ({ ...c, got: false }));
  const sentinelSpawns = scatter(spec.sentinels, Math.floor(exit.d * 0.4));

  return {
    depth, spec, cols, rows, grid, exit, brassKey, embers, flasks,
    theme: THEMES[depth - 1],
    sentinels: sentinelSpawns.map((c) => ({
      x: c.x + 0.5, y: c.y + 0.5, home: c, path: [], repath: rng.range(0, 0.5),
      mode: 'patrol', phase: rng.range(0, Math.PI * 2),
    })),
    explored: new Set(),
    chalk: new Set(),
  };
}

function distanceField(grid, cols, rows, sx, sy) {
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === WALL || dist[ny][nx] >= 0) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

function findPath(level, sx, sy, tx, ty) {
  const { grid, cols, rows } = level;
  if (tx < 0 || ty < 0 || tx >= cols || ty >= rows || grid[ty][tx] === WALL) return null;
  const prev = new Map([[keyOf(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === WALL || prev.has(keyOf(nx, ny))) continue;
      prev.set(keyOf(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(keyOf(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(keyOf(cur[0], cur[1])); }
  return path.reverse();
}

// ---------- sound ----------
class SoundKit {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  pickup() { this.tone(880, 0.12, 'sine', 0.06, 440); }
  flask() { this.tone(520, 0.18, 'triangle', 0.07, 260); this.tone(780, 0.22, 'sine', 0.05, 0, 0.07); }
  key() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.07, 0, i * 0.08)); }
  gate() { this.tone(140, 0.5, 'sawtooth', 0.05, -60); this.tone(420, 0.4, 'triangle', 0.06, 200, 0.1); }
  hurt() { this.tone(220, 0.25, 'square', 0.07, -120); }
  chalk() { this.tone(1500, 0.05, 'sine', 0.03, -500); }
  dash() { this.tone(300, 0.16, 'sine', 0.04, 500); }
  stairs() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.07, 0, i * 0.09)); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.08, 0, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, 'sine', 0.08, 0, i * 0.16)); }
  click() { this.tone(700, 0.06, 'triangle', 0.05); }
}

// ---------- game state ----------
const sound = new SoundKit();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const g = {
  screen: 'title', // title | play | paused | help | dead | win
  seed: params.get('seed') ? hashSeed(params.get('seed')) : dailySeed(),
  seedLabel: params.get('seed') ? 'seed ' + params.get('seed') : 'daily seed',
  level: null,
  depth: 1,
  player: { x: 1.5, y: 1.5, vx: 0, vy: 0, face: 1, invuln: 0, dashCd: 0, stepPhase: 0 },
  hearts: 3,
  oil: 100,
  oilMax: 100,
  score: 0,
  embersGot: 0,
  hasKey: false,
  gateOpen: false,
  elapsed: 0,
  depthTime: 0,
  banner: '',
  bannerT: 0,
  message: '',
  messageT: 0,
  particles: [],
  floaters: [],
  clickPath: null,
  shake: 0,
  best: Number(localStorage.getItem('lantern-deep-best') || 0),
  buttons: [],
  mouse: { x: 0, y: 0 },
  keys: new Set(),
  touchDir: null,
  flickerSeed: Math.random() * 100,
};

function announce(text) { statusEl.textContent = text; }
function say(text, seconds = 3.2) { g.message = text; g.messageT = seconds; announce(text); }
function banner(text) { g.banner = text; g.bannerT = 2.6; }

function startRun(seed, label) {
  g.seed = seed;
  g.seedLabel = label;
  g.depth = 1;
  g.hearts = 3;
  g.score = 0;
  g.embersGot = 0;
  g.elapsed = 0;
  enterDepth(1);
  g.screen = 'play';
}

function enterDepth(depth) {
  g.depth = depth;
  g.level = buildDepth(depth, g.seed);
  g.player.x = 1.5;
  g.player.y = 1.5;
  g.player.vx = 0;
  g.player.vy = 0;
  g.player.invuln = 1;
  g.hasKey = false;
  g.gateOpen = !g.level.spec.needsKey;
  g.oilMax = g.level.spec.oil;
  g.oil = Math.min(g.oilMax, Math.max(g.oil, g.oilMax * 0.72));
  if (depth === 1) g.oil = g.oilMax;
  g.depthTime = 0;
  g.clickPath = null;
  g.particles = [];
  g.floaters = [];
  revealAround();
  banner(`Depth ${depth} — ${g.level.theme.name}`);
  say(g.level.spec.needsKey
    ? 'The gate is locked. Find the brass key, then reach the stairs.'
    : 'Reach the glowing stairs before your oil runs out.');
  announce(`Depth ${depth}, ${g.level.theme.name}. ${g.hearts} hearts.`);
}

function revealAround() {
  const { level, player } = g;
  const radius = 4.6;
  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  for (let y = cy - 5; y <= cy + 5; y++) {
    for (let x = cx - 5; x <= cx + 5; x++) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
      if (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) <= radius)
        level.explored.add(keyOf(x, y));
    }
  }
}

function solidAt(x, y) {
  const { level } = g;
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return true;
  if (level.grid[ty][tx] === WALL) return true;
  if (!g.gateOpen && tx === level.exit.x && ty === level.exit.y) return true;
  return false;
}

function moveCircle(entity, dx, dy, radius) {
  const tryAxis = (nx, ny) => {
    const corners = [
      [nx - radius, ny - radius], [nx + radius, ny - radius],
      [nx - radius, ny + radius], [nx + radius, ny + radius],
    ];
    return corners.every(([cx, cy]) => !solidAt(cx, cy));
  };
  if (tryAxis(entity.x + dx, entity.y)) entity.x += dx;
  if (tryAxis(entity.x, entity.y + dy)) entity.y += dy;
}

function burst(x, y, color, count = 14, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    g.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      life: 0.5 + Math.random() * 0.6, maxLife: 1.1, color, size: 0.05 + Math.random() * 0.07,
    });
  }
}

function floater(x, y, text, color = '#ffd166') {
  g.floaters.push({ x, y, text, color, life: 1.4 });
}

function addScore(points, x, y, label) {
  g.score += points;
  if (label) floater(x, y, label);
}

function endRun(won, reason) {
  g.screen = won ? 'win' : 'dead';
  g.endReason = reason;
  if (won) {
    const oilBonus = Math.round(g.oil) * 5;
    const heartBonus = g.hearts * 250;
    const timeBonus = Math.max(0, 900 - Math.floor(g.elapsed)) * 2;
    g.score += oilBonus + heartBonus + timeBonus;
    g.bonuses = { oilBonus, heartBonus, timeBonus };
    sound.win();
    burst(g.player.x, g.player.y, '#ffd166', 60, 3.4);
  } else {
    sound.lose();
  }
  if (g.score > g.best) {
    g.best = g.score;
    localStorage.setItem('lantern-deep-best', String(g.best));
  }
  announce(won ? `You escaped with ${g.score} points.` : `The lantern went out. Score ${g.score}.`);
}

// ---------- update ----------
function update(dt) {
  g.bannerT = Math.max(0, g.bannerT - dt);
  g.messageT = Math.max(0, g.messageT - dt);
  g.shake = Math.max(0, g.shake - dt * 2.4);
  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    p.life -= dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) { f.y -= dt * 0.55; f.life -= dt; }
  g.floaters = g.floaters.filter((f) => f.life > 0);
  if (g.screen !== 'play') return;

  g.elapsed += dt;
  g.depthTime += dt;
  const { player, level } = g;
  player.invuln = Math.max(0, player.invuln - dt);
  player.dashCd = Math.max(0, player.dashCd - dt);

  // Oil burns faster the deeper you go; darkness is the real enemy.
  g.oil -= dt * (0.82 + g.depth * 0.045);
  if (g.oil <= 0) {
    g.oil = 0;
    endRun(false, 'Your lantern drank its last drop of oil on depth ' + g.depth + '.');
    return;
  }

  let mx = 0, my = 0;
  if (g.keys.has('left')) mx -= 1;
  if (g.keys.has('right')) mx += 1;
  if (g.keys.has('up')) my -= 1;
  if (g.keys.has('down')) my += 1;
  if (g.touchDir) { mx += g.touchDir.x; my += g.touchDir.y; }

  if ((mx || my) && g.clickPath) g.clickPath = null;
  if (!mx && !my && g.clickPath && g.clickPath.length) {
    const [tx, ty] = g.clickPath[0];
    const dx = tx + 0.5 - player.x, dy = ty + 0.5 - player.y;
    if (Math.hypot(dx, dy) < 0.12) g.clickPath.shift();
    else { mx = dx; my = dy; }
    if (!g.clickPath.length) g.clickPath = null;
  }

  const len = Math.hypot(mx, my);
  const dashing = (g.keys.has('dash')) && player.dashCd <= 0 && len > 0;
  const speed = dashing ? 7.4 : 4.15;
  if (dashing && !player.wasDashing) {
    player.dashCd = 0.85;
    sound.dash();
    burst(player.x, player.y, '#ffb454', 8, 1.2);
  }
  player.wasDashing = dashing;
  if (len > 0) {
    const vx = (mx / len) * speed, vy = (my / len) * speed;
    moveCircle(player, vx * dt, vy * dt, 0.3);
    if (mx) player.face = Math.sign(mx);
    player.stepPhase += dt * (dashing ? 15 : 10);
    if (Math.random() < dt * 6)
      g.particles.push({ x: player.x, y: player.y + 0.25, vx: 0, vy: -0.4, life: 0.5, maxLife: 0.5, color: '#ffb454', size: 0.045 });
  }
  revealAround();

  const ptx = Math.floor(player.x), pty = Math.floor(player.y);

  for (const ember of level.embers) {
    if (!ember.got && ember.x === ptx && ember.y === pty) {
      ember.got = true;
      g.embersGot++;
      addScore(60, player.x, player.y - 0.5, '+60 ember');
      burst(player.x, player.y, '#ffb454', 12);
      sound.pickup();
    }
  }
  for (const flask of level.flasks) {
    if (!flask.got && flask.x === ptx && flask.y === pty) {
      flask.got = true;
      g.oil = Math.min(g.oilMax, g.oil + 34);
      floater(player.x, player.y - 0.5, '+oil', '#5fd4e6');
      burst(player.x, player.y, '#5fd4e6', 14);
      sound.flask();
      say('Oil flask! The flame steadies.');
    }
  }
  if (level.brassKey && !g.hasKey && level.brassKey.x === ptx && level.brassKey.y === pty) {
    g.hasKey = true;
    addScore(150, player.x, player.y - 0.5, '+150 brass key');
    burst(player.x, player.y, '#ffd166', 22, 2.8);
    sound.key();
    say('Brass key in hand. The gate will open now.');
  }

  // Stairs: locked gate bumps you back with a hint, open gate descends.
  const nearExit = Math.hypot(level.exit.x + 0.5 - player.x, level.exit.y + 0.5 - player.y) < 0.95;
  if (nearExit && !g.gateOpen && g.hasKey) {
    g.gateOpen = true;
    sound.gate();
    burst(level.exit.x + 0.5, level.exit.y + 0.5, '#ffd166', 26, 2.6);
    say('The brass gate grinds open.');
  } else if (nearExit && !g.gateOpen && g.messageT <= 0) {
    say('Locked. Somewhere in the dark hangs a brass key.');
  }
  if (ptx === level.exit.x && pty === level.exit.y && g.gateOpen) {
    const depthBonus = 300 + Math.max(0, 240 - Math.floor(g.depthTime)) * 2;
    addScore(depthBonus, player.x, player.y - 0.6, '+' + depthBonus);
    if (g.depth >= FINAL_DEPTH) {
      endRun(true, 'Eight depths below the world, the Lantern Heart opens — and lets you go.');
    } else {
      sound.stairs();
      g.oil = Math.min(g.oilMax, g.oil + 18);
      enterDepth(g.depth + 1);
    }
    return;
  }

  updateSentinels(dt);
}

function updateSentinels(dt) {
  const { player, level } = g;
  const ptx = Math.floor(player.x), pty = Math.floor(player.y);
  for (const s of level.sentinels) {
    s.phase += dt * 3;
    const distToPlayer = Math.hypot(player.x - s.x, player.y - s.y);
    const seesPlayer = distToPlayer < 4.4 &&
      Math.abs(Math.floor(s.x) - ptx) + Math.abs(Math.floor(s.y) - pty) < 9;
    s.mode = seesPlayer ? 'chase' : 'patrol';
    s.repath -= dt;
    if (s.repath <= 0) {
      s.repath = s.mode === 'chase' ? 0.45 : 1.6;
      let target;
      if (s.mode === 'chase') target = [ptx, pty];
      else {
        const pool = [...level.explored];
        if (pool.length && Math.random() < 0.7) {
          const [x, y] = pool[Math.floor(Math.random() * pool.length)].split(',').map(Number);
          target = level.grid[y][x] === FLOOR ? [x, y] : [s.home.x, s.home.y];
        } else target = [s.home.x, s.home.y];
      }
      const path = findPath(level, Math.floor(s.x), Math.floor(s.y), target[0], target[1]);
      if (path) s.path = path.slice(1);
    }
    if (s.path.length) {
      const [tx, ty] = s.path[0];
      const dx = tx + 0.5 - s.x, dy = ty + 0.5 - s.y;
      const d = Math.hypot(dx, dy);
      const speed = level.spec.sentinelSpeed * (s.mode === 'chase' ? 1.28 : 0.72);
      if (d < 0.1) s.path.shift();
      else {
        // Sentinels drift through their own gate tile but not walls.
        const nx = s.x + (dx / d) * speed * dt;
        const ny = s.y + (dy / d) * speed * dt;
        if (level.grid[Math.floor(ny)][Math.floor(nx)] === FLOOR) { s.x = nx; s.y = ny; }
        else s.path = [];
      }
    }
    if (distToPlayer < 0.62 && player.invuln <= 0) {
      g.hearts--;
      player.invuln = 1.6;
      g.shake = 1;
      g.oil = Math.max(0, g.oil - 8);
      burst(player.x, player.y, '#ff5d73', 20, 2.6);
      sound.hurt();
      const away = Math.atan2(player.y - s.y, player.x - s.x);
      moveCircle(player, Math.cos(away) * 0.9, Math.sin(away) * 0.9, 0.3);
      if (g.hearts <= 0) {
        endRun(false, 'The sentinels snuffed your flame on depth ' + g.depth + '.');
        return;
      }
      say(`A sentinel strikes! ${g.hearts} heart${g.hearts === 1 ? '' : 's'} left.`);
    }
  }
}

// ---------- rendering ----------
let view = { w: 1280, h: 720, dpr: 1 };
function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
}
window.addEventListener('resize', resize);
resize();

function layout() {
  const playW = view.w - SIDEBAR;
  const { level } = g;
  const tile = Math.floor(Math.min(playW / level.cols, view.h / level.rows));
  return {
    tile,
    ox: Math.round((playW - tile * level.cols) / 2),
    oy: Math.round((view.h - tile * level.rows) / 2),
    playW,
  };
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawButton(x, y, w, h, label, action, primary = false) {
  const hover = g.mouse.x >= x && g.mouse.x <= x + w && g.mouse.y >= y && g.mouse.y <= y + h;
  g.buttons.push({ x, y, w, h, action });
  roundRect(x, y, w, h, 10);
  ctx.fillStyle = primary ? (hover ? '#ffc06e' : '#ffb454') : (hover ? '#2b3550' : '#1d2438');
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe1b0' : '#46557a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = primary ? '#2a1a05' : '#e8ecf7';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawMaze() {
  const { level, player } = g;
  const { tile, ox, oy } = layout();
  const theme = level.theme;
  const shakeX = g.shake ? (Math.random() - 0.5) * 10 * g.shake : 0;
  const shakeY = g.shake ? (Math.random() - 0.5) * 10 * g.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  ctx.fillStyle = '#05070c';
  ctx.fillRect(-12, -12, view.w - SIDEBAR + 24, view.h + 24);

  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (!level.explored.has(keyOf(x, y))) continue;
      const px = ox + x * tile, py = oy + y * tile;
      const dist = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      const light = Math.max(0.16, 1 - dist / 6.2);
      if (level.grid[y][x] === WALL) {
        ctx.globalAlpha = light;
        ctx.fillStyle = theme.wall;
        ctx.fillRect(px, py, tile, tile);
        ctx.fillStyle = theme.wallTop;
        ctx.fillRect(px, py, tile, Math.max(3, tile * 0.22));
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(px, py + tile - Math.max(2, tile * 0.12), tile, Math.max(2, tile * 0.12));
        // deterministic stone flecks
        const fleck = hashSeed(x + ':' + y + ':' + g.depth) % 5;
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(px + tile * (0.15 + fleck * 0.15), py + tile * 0.45, tile * 0.12, 2);
      } else {
        ctx.globalAlpha = light;
        ctx.fillStyle = (x + y) % 2 ? theme.floor : theme.floorAlt;
        ctx.fillRect(px, py, tile, tile);
        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  const cx = (tx) => ox + (tx + 0.5) * tile;
  const cy = (ty) => oy + (ty + 0.5) * tile;
  const seen = (tx, ty) => level.explored.has(keyOf(tx, ty));
  const now = performance.now() / 1000;

  // chalk marks
  ctx.strokeStyle = 'rgba(240,244,255,0.85)';
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.lineCap = 'round';
  for (const mark of level.chalk) {
    const [x, y] = mark.split(',').map(Number);
    if (!seen(x, y)) continue;
    const r = tile * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx(x) - r, cy(y) - r); ctx.lineTo(cx(x) + r, cy(y) + r);
    ctx.moveTo(cx(x) + r, cy(y) - r); ctx.lineTo(cx(x) - r, cy(y) + r);
    ctx.stroke();
  }

  // exit stairs / gate
  if (seen(level.exit.x, level.exit.y)) {
    const ex = cx(level.exit.x), ey = cy(level.exit.y);
    const pulse = 0.75 + Math.sin(now * 3) * 0.25;
    const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, tile * 1.5);
    glow.addColorStop(0, g.gateOpen ? 'rgba(255,209,102,0.55)' : 'rgba(255,93,115,0.4)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - tile * 1.5, ey - tile * 1.5, tile * 3, tile * 3);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#8a6a35' : '#c99b4a';
      ctx.globalAlpha = pulse;
      ctx.fillRect(ex - tile * 0.36, ey - tile * 0.34 + i * tile * 0.19, tile * 0.72, tile * 0.15);
    }
    ctx.globalAlpha = 1;
    if (!g.gateOpen) {
      ctx.strokeStyle = '#e8ecf7';
      ctx.lineWidth = Math.max(2, tile * 0.08);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(ex + i * tile * 0.24, ey - tile * 0.42);
        ctx.lineTo(ex + i * tile * 0.24, ey + tile * 0.42);
        ctx.stroke();
      }
      ctx.font = `${Math.round(tile * 0.5)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('🔒', ex, ey - tile * 0.48);
    }
  }

  // brass key
  if (level.brassKey && !g.hasKey && seen(level.brassKey.x, level.brassKey.y)) {
    const kx = cx(level.brassKey.x), ky = cy(level.brassKey.y) + Math.sin(now * 4) * tile * 0.06;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.6);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(2.5, tile * 0.1);
    ctx.beginPath(); ctx.arc(-tile * 0.16, 0, tile * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-tile * 0.02, 0); ctx.lineTo(tile * 0.34, 0);
    ctx.moveTo(tile * 0.22, 0); ctx.lineTo(tile * 0.22, tile * 0.16);
    ctx.moveTo(tile * 0.34, 0); ctx.lineTo(tile * 0.34, tile * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  for (const ember of level.embers) {
    if (ember.got || !seen(ember.x, ember.y)) continue;
    const ex = cx(ember.x), ey = cy(ember.y) + Math.sin(now * 5 + ember.x) * tile * 0.05;
    const r = tile * (0.13 + Math.sin(now * 6 + ember.y * 2) * 0.025);
    const glow = ctx.createRadialGradient(ex, ey, 1, ex, ey, tile * 0.55);
    glow.addColorStop(0, 'rgba(255,180,84,0.75)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - tile * 0.55, ey - tile * 0.55, tile * 1.1, tile * 1.1);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
  }
  for (const flask of level.flasks) {
    if (flask.got || !seen(flask.x, flask.y)) continue;
    const fx = cx(flask.x), fy = cy(flask.y);
    ctx.fillStyle = '#173a45';
    roundRect(fx - tile * 0.16, fy - tile * 0.05, tile * 0.32, tile * 0.4, tile * 0.1);
    ctx.fill();
    ctx.fillStyle = '#5fd4e6';
    roundRect(fx - tile * 0.13, fy + tile * 0.08, tile * 0.26, tile * 0.24, tile * 0.07);
    ctx.fill();
    ctx.fillStyle = '#c9a35c';
    ctx.fillRect(fx - tile * 0.07, fy - tile * 0.22, tile * 0.14, tile * 0.18);
  }

  // click-to-move trail
  if (g.clickPath && g.clickPath.length) {
    ctx.fillStyle = 'rgba(255,209,102,0.8)';
    for (const [x, y] of g.clickPath) {
      ctx.beginPath();
      ctx.arc(cx(x), cy(y), Math.max(2, tile * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // sentinels: hooded wardens with a single burning eye
  for (const s of level.sentinels) {
    const sx = ox + s.x * tile, sy = oy + s.y * tile;
    const dist = Math.hypot(s.x - player.x, s.y - player.y);
    if (dist > 6.4 && !seen(Math.floor(s.x), Math.floor(s.y))) continue;
    ctx.globalAlpha = Math.max(0.25, 1 - dist / 7);
    const bob = Math.sin(s.phase) * tile * 0.05;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx, sy + tile * 0.34, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    const cloak = ctx.createLinearGradient(sx, sy - tile * 0.45, sx, sy + tile * 0.4);
    cloak.addColorStop(0, s.mode === 'chase' ? '#5c2438' : '#333d57');
    cloak.addColorStop(1, '#10141f');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(sx, sy - tile * 0.48 + bob);
    ctx.quadraticCurveTo(sx + tile * 0.36, sy - tile * 0.1, sx + tile * 0.3, sy + tile * 0.38);
    ctx.quadraticCurveTo(sx, sy + tile * 0.26, sx - tile * 0.3, sy + tile * 0.38);
    ctx.quadraticCurveTo(sx - tile * 0.36, sy - tile * 0.1, sx, sy - tile * 0.48 + bob);
    ctx.fill();
    const eyeGlow = ctx.createRadialGradient(sx, sy - tile * 0.2 + bob, 1, sx, sy - tile * 0.2 + bob, tile * 0.4);
    eyeGlow.addColorStop(0, s.mode === 'chase' ? 'rgba(255,70,90,0.9)' : 'rgba(255,170,80,0.7)');
    eyeGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eyeGlow;
    ctx.fillRect(sx - tile * 0.4, sy - tile * 0.6 + bob, tile * 0.8, tile * 0.8);
    ctx.fillStyle = s.mode === 'chase' ? '#ff5d73' : '#ffb454';
    ctx.beginPath(); ctx.arc(sx, sy - tile * 0.2 + bob, tile * 0.09, 0, Math.PI * 2); ctx.fill();
    if (s.mode === 'chase') {
      ctx.fillStyle = '#ff5d73';
      ctx.font = `700 ${Math.round(tile * 0.42)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, sy - tile * 0.62 + bob);
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(ox, oy, tile, now);

  // particles + floaters
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(ox + p.x * tile, oy + p.y * tile, Math.max(1.5, p.size * tile), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `700 ${Math.max(13, tile * 0.42)}px system-ui`;
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, ox + f.x * tile, oy + f.y * tile);
  }
  ctx.globalAlpha = 1;

  // lantern darkness: a warm pool of light that shrinks as oil dies
  const px = ox + player.x * tile, py = oy + player.y * tile;
  const flicker = 1 + Math.sin(now * 11 + g.flickerSeed) * 0.02 + Math.sin(now * 23) * 0.015;
  const oilFrac = g.oil / g.oilMax;
  const lightR = tile * (3.1 + oilFrac * 3.4) * flicker;
  const dark = ctx.createRadialGradient(px, py, lightR * 0.25, px, py, lightR);
  dark.addColorStop(0, 'rgba(4,5,10,0)');
  dark.addColorStop(0.72, 'rgba(4,5,10,0.42)');
  dark.addColorStop(1, 'rgba(3,4,8,0.94)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, view.w - SIDEBAR, view.h);
  const warm = ctx.createRadialGradient(px, py, 4, px, py, lightR * 0.8);
  warm.addColorStop(0, 'rgba(255,180,84,0.20)');
  warm.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(px - lightR, py - lightR, lightR * 2, lightR * 2);

  ctx.restore();
}

function drawPlayer(ox, oy, tile, now) {
  const { player } = g;
  const px = ox + player.x * tile;
  const py = oy + player.y * tile;
  const blink = player.invuln > 0 && Math.floor(now * 10) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(px, py + tile * 0.36, tile * 0.3, tile * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  const bob = Math.abs(Math.sin(player.stepPhase)) * tile * 0.05;
  // cloak
  const cloak = ctx.createLinearGradient(px, py - tile * 0.4, px, py + tile * 0.42);
  cloak.addColorStop(0, '#2e6f6a');
  cloak.addColorStop(1, '#14332f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px, py - tile * 0.42 - bob);
  ctx.quadraticCurveTo(px + tile * 0.34, py - tile * 0.05, px + tile * 0.28, py + tile * 0.4);
  ctx.quadraticCurveTo(px, py + tile * 0.3, px - tile * 0.28, py + tile * 0.4);
  ctx.quadraticCurveTo(px - tile * 0.34, py - tile * 0.05, px, py - tile * 0.42 - bob);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(px, py - tile * 0.24 - bob, tile * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1d4a45';
  ctx.lineWidth = tile * 0.09;
  ctx.beginPath(); ctx.arc(px, py - tile * 0.26 - bob, tile * 0.2, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.arc(px + player.face * tile * 0.06 - tile * 0.055, py - tile * 0.24 - bob, tile * 0.028, 0, Math.PI * 2);
  ctx.arc(px + player.face * tile * 0.06 + tile * 0.055, py - tile * 0.24 - bob, tile * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // lantern in hand
  const lx = px + player.face * tile * 0.36;
  const ly = py + tile * 0.08 + Math.sin(now * 3.2) * tile * 0.03;
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = Math.max(2, tile * 0.05);
  ctx.beginPath(); ctx.moveTo(px + player.face * tile * 0.18, py - tile * 0.02); ctx.lineTo(lx, ly - tile * 0.16); ctx.stroke();
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, tile * 0.5);
  flame.addColorStop(0, 'rgba(255,220,150,0.95)');
  flame.addColorStop(0.4, 'rgba(255,170,70,0.55)');
  flame.addColorStop(1, 'rgba(255,130,40,0)');
  ctx.fillStyle = flame;
  ctx.fillRect(lx - tile * 0.5, ly - tile * 0.5, tile, tile);
  ctx.fillStyle = '#3a2c14';
  roundRect(lx - tile * 0.11, ly - tile * 0.17, tile * 0.22, tile * 0.34, tile * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  roundRect(lx - tile * 0.07, ly - tile * 0.11, tile * 0.14, tile * 0.22, tile * 0.04);
  ctx.fill();
  ctx.restore();
}

function drawSidebar() {
  const x0 = view.w - SIDEBAR;
  const { level } = g;
  const panel = ctx.createLinearGradient(x0, 0, view.w, 0);
  panel.addColorStop(0, '#121826');
  panel.addColorStop(1, '#0b0f1a');
  ctx.fillStyle = panel;
  ctx.fillRect(x0, 0, SIDEBAR, view.h);
  ctx.fillStyle = level.theme.accent;
  ctx.fillRect(x0, 0, 3, view.h);

  const pad = x0 + 22;
  let y = 34;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffb454';
  ctx.font = '700 13px system-ui';
  ctx.fillText('🏮 LANTERN DEEP', pad, y);
  y += 30;
  ctx.fillStyle = '#e8ecf7';
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText(`Depth ${g.depth} of ${FINAL_DEPTH}`, pad, y);
  y += 22;
  ctx.fillStyle = '#9aa7c4';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(level.theme.name, pad, y);

  // hearts
  y += 34;
  ctx.font = '22px system-ui';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < g.hearts ? 1 : 0.22;
    ctx.fillText('❤️', pad + i * 30, y);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e8ecf7';
  ctx.font = '700 20px system-ui';
  ctx.textAlign = 'right';
  ctx.fillText(g.score.toLocaleString('en-US'), view.w - 22, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7c89a8';
  ctx.font = '11px system-ui';
  ctx.fillText('SCORE', view.w - 62, y + 15);

  // oil gauge
  y += 34;
  const oilFrac = Math.max(0, g.oil / g.oilMax);
  ctx.fillStyle = '#9aa7c4';
  ctx.font = '600 12px system-ui';
  ctx.fillText('LANTERN OIL', pad, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = oilFrac < 0.22 ? '#ff5d73' : '#ffd166';
  ctx.fillText(Math.ceil(g.oil) + 's', view.w - 22, y);
  ctx.textAlign = 'left';
  y += 8;
  roundRect(pad, y, SIDEBAR - 44, 14, 7);
  ctx.fillStyle = '#1d2438';
  ctx.fill();
  if (oilFrac > 0) {
    const oilGrad = ctx.createLinearGradient(pad, 0, pad + SIDEBAR - 44, 0);
    oilGrad.addColorStop(0, oilFrac < 0.22 ? '#ff5d73' : '#ff8a4c');
    oilGrad.addColorStop(1, '#ffd166');
    roundRect(pad, y, Math.max(14, (SIDEBAR - 44) * oilFrac), 14, 7);
    ctx.fillStyle = oilGrad;
    ctx.fill();
  }
  if (oilFrac < 0.22 && Math.floor(performance.now() / 400) % 2 === 0) {
    ctx.fillStyle = '#ff5d73';
    ctx.font = '700 12px system-ui';
    ctx.fillText('⚠ the flame is starving — find a flask', pad, y + 32);
  }

  // objective checklist
  y += 52;
  ctx.fillStyle = '#9aa7c4';
  ctx.font = '600 12px system-ui';
  ctx.fillText('OBJECTIVE', pad, y);
  y += 22;
  ctx.font = '15px system-ui';
  const rows = [];
  if (level.spec.needsKey) rows.push([g.hasKey || g.gateOpen, g.gateOpen ? 'Gate opened' : 'Find the brass key 🗝']);
  rows.push([false, g.depth >= FINAL_DEPTH ? 'Reach the Lantern Heart' : 'Reach the stairs ⬇']);
  rows.push([g.embersGot > 0, `Embers gathered: ${g.embersGot}`]);
  for (const [done, label] of rows) {
    ctx.fillStyle = done ? '#9fe870' : '#dbe2f2';
    ctx.fillText((done ? '✓ ' : '• ') + label, pad, y);
    y += 22;
  }

  // minimap: only what the lantern has shown you
  y += 10;
  ctx.fillStyle = '#9aa7c4';
  ctx.font = '600 12px system-ui';
  ctx.fillText('MAP — WHAT YOU HAVE SEEN', pad, y);
  y += 10;
  const mapW = SIDEBAR - 44;
  const cell = Math.min(mapW / level.cols, 190 / level.rows);
  const mapH = cell * level.rows;
  roundRect(pad - 6, y - 6, cell * level.cols + 12, mapH + 12, 8);
  ctx.fillStyle = '#0a0e17';
  ctx.fill();
  ctx.strokeStyle = '#2b3550';
  ctx.stroke();
  for (let my = 0; my < level.rows; my++) {
    for (let mx = 0; mx < level.cols; mx++) {
      if (!level.explored.has(keyOf(mx, my))) continue;
      ctx.fillStyle = level.grid[my][mx] === WALL ? '#39466a' : '#1c2740';
      ctx.fillRect(pad + mx * cell, y + my * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (tx, ty, color, r = 3.4) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pad + (tx + 0.5) * cell, y + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const mark of level.chalk) {
    const [mx, my] = mark.split(',').map(Number);
    dot(mx, my, '#e8ecf7', 2.2);
  }
  if (level.explored.has(keyOf(level.exit.x, level.exit.y)))
    dot(level.exit.x, level.exit.y, g.gateOpen ? '#ffd166' : '#ff5d73', 4);
  if (level.brassKey && !g.hasKey && level.explored.has(keyOf(level.brassKey.x, level.brassKey.y)))
    dot(level.brassKey.x, level.brassKey.y, '#ffe9a3', 3.6);
  for (const s of level.sentinels)
    if (Math.hypot(s.x - g.player.x, s.y - g.player.y) < 5) dot(Math.floor(s.x), Math.floor(s.y), '#ff5d73', 3);
  dot(Math.floor(g.player.x), Math.floor(g.player.y), '#ffb454', 4.2);
  ctx.strokeStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(pad + g.player.x * cell, y + g.player.y * cell, 6, 0, Math.PI * 2);
  ctx.stroke();

  // footer stats + controls
  let fy = Math.max(y + mapH + 34, view.h - 168);
  ctx.fillStyle = '#9aa7c4';
  ctx.font = '13px system-ui';
  ctx.fillText(`⏱ ${fmtTime(g.elapsed)}   ·   ${g.seedLabel}`, pad, fy);
  fy += 20;
  ctx.fillText(`Best score: ${g.best.toLocaleString('en-US')}`, pad, fy);
  fy += 30;
  ctx.fillStyle = '#67748f';
  ctx.font = '12.5px system-ui';
  for (const line of [
    'WASD / arrows — move · Shift — dash',
    'Click — walk there · C — chalk mark',
    'P — pause · H — help · M — mute',
  ]) { ctx.fillText(line, pad, fy); fy += 18; }
}

function drawBannerAndMessage() {
  const playW = view.w - SIDEBAR;
  if (g.bannerT > 0) {
    const alpha = Math.min(1, g.bannerT / 0.6, (2.6 - g.bannerT) / 0.3 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5,7,12,0.55)';
    roundRect(playW / 2 - 300, 26, 600, 64, 14);
    ctx.fill();
    ctx.fillStyle = '#ffe1b0';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText(g.banner, playW / 2, 68);
    ctx.restore();
  }
  if (g.messageT > 0 && g.screen === 'play') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, g.messageT / 0.5);
    ctx.textAlign = 'center';
    ctx.font = '600 16px system-ui';
    const w = ctx.measureText(g.message).width + 44;
    ctx.fillStyle = 'rgba(10,13,22,0.82)';
    roundRect(playW / 2 - w / 2, view.h - 58, w, 38, 19);
    ctx.fill();
    ctx.strokeStyle = '#46557a';
    ctx.stroke();
    ctx.fillStyle = '#e8ecf7';
    ctx.fillText(g.message, playW / 2, view.h - 34);
    ctx.restore();
  }
}

function dimPlayArea(alpha = 0.72) {
  ctx.fillStyle = `rgba(4,6,11,${alpha})`;
  ctx.fillRect(0, 0, view.w - SIDEBAR, view.h);
}

function drawTitle() {
  dimPlayArea(0.45);
  const playW = view.w - SIDEBAR;
  const cx = playW / 2;
  let y = view.h * 0.2;
  ctx.textAlign = 'center';
  ctx.font = '54px system-ui';
  ctx.fillText('🏮', cx, y);
  y += 66;
  ctx.fillStyle = '#ffe1b0';
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText('Lantern Deep', cx, y);
  y += 36;
  ctx.fillStyle = '#c6cfe6';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Eight mazes below the world. One lantern. Mind the oil.', cx, y);
  y += 44;
  ctx.font = '16px system-ui';
  ctx.fillStyle = '#9aa7c4';
  for (const line of [
    'Find the brass key, open the gate, and reach the stairs on every depth.',
    'Gather embers for score, sip oil flasks to keep the flame alive,',
    'and do not let the sentinels catch you in the dark.',
  ]) { ctx.fillText(line, cx, y); y += 24; }
  y += 26;
  drawButton(cx - 150, y, 300, 52, '▶  Descend — daily seed', () => { sound.ensure(); sound.click(); startRun(dailySeed(), 'daily seed'); }, true);
  y += 66;
  drawButton(cx - 150, y, 300, 46, '🎲  Random run', () => {
    sound.ensure(); sound.click();
    const seed = Math.floor(Math.random() * 1e9);
    startRun(seed, 'seed ' + seed);
  });
  y += 60;
  drawButton(cx - 150, y, 300, 46, '📖  How to play', () => { sound.ensure(); g.screen = 'help'; g.helpFrom = 'title'; });
  y += 72;
  ctx.fillStyle = '#67748f';
  ctx.font = '13px system-ui';
  ctx.fillText(g.best ? `Best score so far: ${g.best.toLocaleString('en-US')}` : 'WASD / arrows to move · Shift to dash · click to walk', cx, y);
}

function drawHelp() {
  dimPlayArea(0.85);
  const playW = view.w - SIDEBAR;
  const cx = playW / 2;
  let y = view.h * 0.14;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe1b0';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText('How to play', cx, y);
  y += 48;
  ctx.font = '16.5px system-ui';
  ctx.fillStyle = '#dbe2f2';
  const lines = [
    ['🏮 Goal', 'Descend all 8 depths. Each depth hides a stairway down;'],
    ['', 'from depth 2 the stairs sit behind a locked brass gate.'],
    ['🗝 Key', 'The brass key glints somewhere in the maze — grab it,'],
    ['', 'then walk to the gate to open it.'],
    ['🛢 Oil', 'Your lantern burns down constantly and faster as you'],
    ['', 'descend. Blue flasks refill it. At zero, the dark wins.'],
    ['👁 Sentinels', 'Hooded wardens patrol, then hunt when you come close.'],
    ['', 'A touch costs a heart and spills oil. Dash (Shift) to escape.'],
    ['✨ Embers', 'Worth 60 points each. Speed, spare oil and hearts'],
    ['', 'all convert to score at the bottom.'],
    ['🗺 Map', 'The sidebar map only shows what your lantern has lit.'],
    ['', 'Press C to chalk an X on the floor so you know you have been.'],
    ['🖱 Mouse', 'Click any lit floor and you will walk there yourself.'],
    ['', 'Touch and drag works too. P pauses, M mutes.'],
  ];
  for (const [head, line] of lines) {
    if (head) {
      ctx.fillStyle = '#ffb454';
      ctx.font = '700 16.5px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(head, cx - 16, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#dbe2f2';
      ctx.font = '16.5px system-ui';
    }
    ctx.fillText(line, cx + 2, y);
    y += 26;
  }
  y += 22;
  ctx.textAlign = 'center';
  drawButton(cx - 110, y, 220, 48, 'Back', () => { g.screen = g.helpFrom === 'play' ? 'play' : 'title'; }, true);
}

function drawPaused() {
  dimPlayArea(0.7);
  const playW = view.w - SIDEBAR;
  const cx = playW / 2;
  let y = view.h * 0.34;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe1b0';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Paused', cx, y);
  y += 36;
  ctx.fillStyle = '#9aa7c4';
  ctx.font = '16px system-ui';
  ctx.fillText('The flame waits with you.', cx, y);
  y += 40;
  drawButton(cx - 130, y, 260, 50, '▶  Keep descending', () => { g.screen = 'play'; }, true);
  y += 64;
  drawButton(cx - 130, y, 260, 46, '📖  How to play', () => { g.screen = 'help'; g.helpFrom = 'play'; });
  y += 60;
  drawButton(cx - 130, y, 260, 46, '🏠  Abandon run', () => { g.screen = 'title'; enterDepth(1); });
}

function drawEnd(won) {
  dimPlayArea(0.62);
  const playW = view.w - SIDEBAR;
  const cx = playW / 2;
  let y = view.h * 0.22;
  ctx.textAlign = 'center';
  ctx.font = '58px system-ui';
  ctx.fillText(won ? '🌅' : '🕯', cx, y);
  y += 64;
  ctx.fillStyle = won ? '#ffe1b0' : '#ffb3c0';
  ctx.font = '700 48px Georgia, serif';
  ctx.fillText(won ? 'You reached the dawn' : 'The light went out', cx, y);
  y += 38;
  ctx.fillStyle = '#c6cfe6';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText(g.endReason || '', cx, y);
  y += 52;
  ctx.font = '17px system-ui';
  ctx.fillStyle = '#dbe2f2';
  const rows = [
    ['Depth reached', `${g.depth} of ${FINAL_DEPTH}`],
    ['Embers gathered', String(g.embersGot)],
    ['Time', fmtTime(g.elapsed)],
  ];
  if (won && g.bonuses) {
    rows.push(['Spare oil bonus', '+' + g.bonuses.oilBonus]);
    rows.push(['Hearts bonus', '+' + g.bonuses.heartBonus]);
    rows.push(['Speed bonus', '+' + g.bonuses.timeBonus]);
  }
  for (const [label, value] of rows) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9aa7c4';
    ctx.fillText(label, cx - 14, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8ecf7';
    ctx.fillText(value, cx + 14, y);
    y += 28;
  }
  y += 12;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 34px system-ui';
  ctx.fillText(g.score.toLocaleString('en-US') + ' points', cx, y);
  y += 30;
  ctx.fillStyle = '#67748f';
  ctx.font = '14px system-ui';
  ctx.fillText(g.score >= g.best && g.score > 0 ? '★ New best score ★' : `Best: ${g.best.toLocaleString('en-US')}`, cx, y);
  y += 36;
  drawButton(cx - 150, y, 300, 52, '🏮  Descend again', () => { sound.ensure(); startRun(dailySeed(), 'daily seed'); }, true);
  y += 66;
  drawButton(cx - 150, y, 300, 46, '🎲  Random run', () => {
    const seed = Math.floor(Math.random() * 1e9);
    startRun(seed, 'seed ' + seed);
  });
}

function render() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  g.buttons = [];
  drawMaze();
  drawSidebar();
  if (g.screen === 'title') drawTitle();
  else if (g.screen === 'help') drawHelp();
  else if (g.screen === 'paused') drawPaused();
  else if (g.screen === 'dead') drawEnd(false);
  else if (g.screen === 'win') drawEnd(true);
  else drawBannerAndMessage();
}

// ---------- input ----------
const KEYMAP = {
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  shift: 'dash', ' ': 'dash',
};
window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (KEYMAP[k]) { g.keys.add(KEYMAP[k]); event.preventDefault(); }
  sound.ensure();
  if (k === 'm') { sound.muted = !sound.muted; say(sound.muted ? 'Sound off.' : 'Sound on.'); }
  if (k === 'p' || k === 'escape') {
    if (g.screen === 'play') g.screen = 'paused';
    else if (g.screen === 'paused') g.screen = 'play';
    else if (g.screen === 'help') g.screen = g.helpFrom === 'play' ? 'play' : 'title';
  }
  if (k === 'h') {
    if (g.screen === 'play' || g.screen === 'title') { g.helpFrom = g.screen; g.screen = 'help'; }
    else if (g.screen === 'help') g.screen = g.helpFrom;
  }
  if (k === 'c' && g.screen === 'play') {
    const mark = keyOf(Math.floor(g.player.x), Math.floor(g.player.y));
    if (g.level.chalk.has(mark)) g.level.chalk.delete(mark);
    else { g.level.chalk.add(mark); sound.chalk(); floater(g.player.x, g.player.y - 0.5, '✕ chalk', '#e8ecf7'); }
  }
  if (k === 'enter') {
    if (g.screen === 'title' || g.screen === 'dead' || g.screen === 'win') startRun(dailySeed(), 'daily seed');
    else if (g.screen === 'paused') g.screen = 'play';
  }
  if (k === 'r' && (g.screen === 'dead' || g.screen === 'win' || g.screen === 'paused'))
    startRun(g.seed, g.seedLabel);
});
window.addEventListener('keyup', (event) => {
  const k = event.key.toLowerCase();
  if (KEYMAP[k]) g.keys.delete(KEYMAP[k]);
});

canvas.addEventListener('pointermove', (event) => {
  g.mouse.x = event.clientX;
  g.mouse.y = event.clientY;
  if (g.touchStart && g.screen === 'play') {
    const dx = event.clientX - g.touchStart.x;
    const dy = event.clientY - g.touchStart.y;
    const d = Math.hypot(dx, dy);
    g.touchDir = d > 14 ? { x: dx / d, y: dy / d } : null;
  }
});
canvas.addEventListener('pointerdown', (event) => {
  sound.ensure();
  g.mouse.x = event.clientX;
  g.mouse.y = event.clientY;
  for (const b of g.buttons) {
    if (event.clientX >= b.x && event.clientX <= b.x + b.w &&
        event.clientY >= b.y && event.clientY <= b.y + b.h) {
      b.action();
      return;
    }
  }
  if (g.screen !== 'play') return;
  if (event.pointerType === 'touch') {
    g.touchStart = { x: event.clientX, y: event.clientY };
    return;
  }
  const { tile, ox, oy } = layout();
  const tx = Math.floor((event.clientX - ox) / tile);
  const ty = Math.floor((event.clientY - oy) / tile);
  const { level, player } = g;
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return;
  if (level.grid[ty][tx] === WALL) { say('Solid stone. The lantern cannot pass there.'); return; }
  if (!level.explored.has(keyOf(tx, ty))) { say('Too dark to plan a route there — explore closer first.'); return; }
  const path = findPath(level, Math.floor(player.x), Math.floor(player.y), tx, ty);
  if (path && path.length > 1) {
    g.clickPath = path.slice(1);
    burst(tx + 0.5, ty + 0.5, '#ffd166', 6, 1);
  }
});
window.addEventListener('pointerup', () => { g.touchStart = null; g.touchDir = null; });

// ---------- boot + screenshot staging ----------
enterDepth(1);
if (shotMode) {
  const stage = (depth, revealAll) => {
    g.depth = depth;
    enterDepth(depth);
    g.screen = 'play';
    if (revealAll) {
      for (let y = 0; y < g.level.rows; y++)
        for (let x = 0; x < g.level.cols; x++) g.level.explored.add(keyOf(x, y));
    }
    g.bannerT = 0;
    g.messageT = 0;
    g.player.invuln = 9999; // staged screenshots must not die mid-capture
  };
  if (shotMode === 'title') { stage(1, true); g.screen = 'title'; }
  else if (shotMode === 'play') {
    stage(2, false);
    g.score = 1240; g.embersGot = 7; g.elapsed = 96; g.hasKey = true;
    g.player.x = 7.5; g.player.y = 5.5;
    if (solidAt(g.player.x, g.player.y)) { g.player.x = 1.5; g.player.y = 1.5; }
    revealAround();
    say('Brass key in hand. The gate will open now.', 99);
  } else if (shotMode === 'deep') {
    stage(6, false);
    g.score = 3860; g.embersGot = 23; g.elapsed = 402; g.hearts = 2;
    g.oil = g.oilMax * 0.38;
    g.player.x = 9.5; g.player.y = 7.5;
    if (solidAt(g.player.x, g.player.y)) { g.player.x = 1.5; g.player.y = 1.5; }
    revealAround();
    banner('Depth 6 — Salt Catacombs');
    g.bannerT = 99;
  } else if (shotMode === 'win') {
    stage(8, true);
    g.score = 6210; g.embersGot = 41; g.elapsed = 754; g.hearts = 2;
    g.bonuses = { oilBonus: 310, heartBonus: 500, timeBonus: 292 };
    g.endReason = 'Eight depths below the world, the Lantern Heart opens — and lets you go.';
    g.screen = 'win';
  }
}
window.__lantern = g;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
