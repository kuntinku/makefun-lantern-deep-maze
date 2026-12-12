// main.js — Lantern Deep's simulation and input. It owns the run state
// (depth, oil, score), moves the keeper with wall collision, drives the
// sentinel AI (patrol, chase, touch), tracks fog of war, and hands the
// whole state to render.js each frame. Maze shape comes from maze.js,
// tuning from config.js, sound from audio.js.

import { TILE, PLAYER_SPEED, DASH_MULTIPLIER, SENTINEL_SPEED, SENTINEL_CHASE,
  LANTERN_RADIUS, OIL_MAX, EMBER_OIL, FLASK_OIL, HIT_OIL_COST, FINAL_DEPTH,
  SCORE, themeFor } from './config.js';
import { buildDepth, findPath, distanceField, key, isFloor } from './maze.js';
import { dailySeed, randomSeed } from './rng.js';
import { SoundKit } from './audio.js';
import { drawGame, buttonRects, SIDEBAR } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundKit();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

let W = 1280, H = 800;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function loadBest() {
  try { return Number(localStorage.getItem('lantern-deep-best')) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('lantern-deep-best', String(v)); } catch { /* private mode */ }
}

const g = {
  mode: 'title', seed: params.get('seed') || dailySeed(), daily: !params.get('seed'),
  depth: 1, maze: null, theme: themeFor(1),
  player: null, sentinels: [], embers: new Set(), flasks: new Set(),
  embersTaken: 0, embersDepthTaken: 0, embersTotal: 0, hasKey: false, gateOpen: false,
  explored: new Set(), visible: new Set(), exploredFloor: 0, totalFloor: 1,
  chalk: new Set(), path: [], particles: [], floaters: [],
  oil: OIL_MAX, score: 0, best: loadBest(), newBest: false,
  timeRun: 0, timeDepth: 0, message: '', messageT: 0, shake: 0,
  mouse: { x: -99, y: -99 }, view: { camX: 0, camY: 0, viewW: W - SIDEBAR },
  keys: new Set(), touchDir: null, stepAcc: 0, danger: 0,
};

function say(text) { statusEl.textContent = text; }
function message(text, seconds = 2.6) { g.message = text; g.messageT = seconds; }

function burst(x, y, color, n = 16, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      r: 1.6 + Math.random() * 2.6, color,
      life: 0.7 + Math.random() * 0.6, maxLife: 1.3,
    });
  }
}
function floater(x, y, text, color = '#ffe3b3') {
  g.floaters.push({ x, y, text, color, life: 1.25 });
}

function startDepth(depth, keepOil = false) {
  g.depth = depth;
  g.maze = buildDepth(g.seed, depth);
  g.theme = themeFor(depth);
  g.player = {
    x: g.maze.start[0] + 0.5, y: g.maze.start[1] + 0.5,
    faceX: 1, moving: false, walkCycle: 0, invuln: 0,
  };
  g.sentinels = g.maze.sentinelSpawns.map(([x, y], i) => ({
    x: x + 0.5, y: y + 0.5, path: [], repath: Math.random() * 0.5,
    mode: 'patrol', stun: 0, phase: i * 1.7, target: null,
  }));
  g.embers = new Set(g.maze.embers.map(([x, y]) => key(x, y)));
  g.flasks = new Set(g.maze.flasks.map(([x, y]) => key(x, y)));
  g.embersTotal = g.embers.size;
  g.embersDepthTaken = 0;
  g.hasKey = false;
  g.gateOpen = !g.maze.gateCell;
  g.explored = new Set();
  g.visible = new Set();
  g.chalk = new Set();
  g.path = [];
  g.particles = [];
  g.floaters = [];
  if (!keepOil) g.oil = OIL_MAX;
  g.timeDepth = 0;
  g.totalFloor = 0;
  for (let y = 0; y < g.maze.rows; y++)
    for (let x = 0; x < g.maze.cols; x++)
      if (g.maze.cells[y][x] === 0) g.totalFloor++;
  updateVisibility();
  message(depth === 1
    ? 'Depth 1 — follow the golden arrow to the portal'
    : `Depth ${depth} · ${g.theme.name}${g.maze.keyCell ? ' · find the brass key 🗝' : ''}`, 3.4);
  say(`Depth ${depth}, ${g.theme.name}. Oil ${Math.round(g.oil)}.`);
}

function startRun(seed, daily) {
  g.seed = seed;
  g.daily = daily;
  g.score = 0;
  g.embersTaken = 0;
  g.timeRun = 0;
  g.newBest = false;
  g.mode = 'play';
  startDepth(1);
}

function endRun(won) {
  g.mode = won ? 'win' : 'lose';
  sound.setDanger(0);
  if (won) sound.win(); else sound.lose();
  if (g.score > g.best) { g.best = g.score; g.newBest = true; saveBest(g.best); }
  say(won ? `You won with ${g.score} points.` : `The light went out on depth ${g.depth}. Score ${g.score}.`);
}

/** Fog of war: cells inside the lantern radius with a clear line of sight
 *  are visible; everything ever visible stays explored on the map. */
function updateVisibility() {
  const p = g.player, maze = g.maze;
  const radius = LANTERN_RADIUS * (0.45 + 0.55 * Math.max(0.1, g.oil / OIL_MAX));
  g.visible = new Set();
  const x0 = Math.max(0, Math.floor(p.x - radius - 1)), x1 = Math.min(maze.cols - 1, Math.ceil(p.x + radius + 1));
  const y0 = Math.max(0, Math.floor(p.y - radius - 1)), y1 = Math.min(maze.rows - 1, Math.ceil(p.y + radius + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y;
      if (Math.hypot(dx, dy) > radius) continue;
      // Sample the sight line; a wall cell blocks what is behind it.
      let blocked = false;
      const steps = 14;
      for (let i = 2; i < steps - 1; i++) {
        const sx = Math.floor(p.x + dx * i / steps), sy = Math.floor(p.y + dy * i / steps);
        if ((sx !== x || sy !== y) && !isFloor(maze, sx, sy)) { blocked = true; break; }
      }
      if (blocked) continue;
      const k = key(x, y);
      g.visible.add(k);
      g.explored.add(k);
    }
  }
  let floor = 0;
  for (const k of g.explored) {
    const [x, y] = k.split(',').map(Number);
    if (g.maze.cells[y][x] === 0) floor++;
  }
  g.exploredFloor = floor;
}

function collides(x, y, r = 0.32) {
  const maze = g.maze;
  const blockedGate = g.maze.gateCell && !g.gateOpen
    ? key(g.maze.gateCell[0], g.maze.gateCell[1]) : null;
  for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) {
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      const solid = !isFloor(maze, cx, cy) || key(cx, cy) === blockedGate;
      if (!solid) continue;
      const nearX = Math.max(cx, Math.min(x, cx + 1));
      const nearY = Math.max(cy, Math.min(y, cy + 1));
      if (Math.hypot(x - nearX, y - nearY) < r) return true;
    }
  }
  return false;
}

function moveActor(actor, dx, dy) {
  if (!collides(actor.x + dx, actor.y)) actor.x += dx;
  if (!collides(actor.x, actor.y + dy)) actor.y += dy;
}

function blockedSet() {
  const blocked = new Set();
  if (g.maze.gateCell && !g.gateOpen) blocked.add(key(g.maze.gateCell[0], g.maze.gateCell[1]));
  return blocked;
}

function cellOf(actor) { return [Math.floor(actor.x), Math.floor(actor.y)]; }

function updatePlayer(dt) {
  const p = g.player;
  let dx = 0, dy = 0;
  if (g.keys.has('left')) dx -= 1;
  if (g.keys.has('right')) dx += 1;
  if (g.keys.has('up')) dy -= 1;
  if (g.keys.has('down')) dy += 1;
  if (g.touchDir) { dx = g.touchDir[0]; dy = g.touchDir[1]; }
  const manual = dx !== 0 || dy !== 0;
  if (manual) g.path = [];
  if (!manual && g.path.length > 1) {
    const [tx, ty] = g.path[1];
    const vx = tx + 0.5 - p.x, vy = ty + 0.5 - p.y;
    if (Math.hypot(vx, vy) < 0.09) g.path.shift();
    else { dx = vx; dy = vy; }
  }
  const dashing = (g.keys.has('dash')) && manual;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0.01;
  if (p.moving) {
    const speed = PLAYER_SPEED * (dashing ? DASH_MULTIPLIER : 1);
    const mx = dx / len * speed * dt, my = dy / len * speed * dt;
    const beforeX = p.x, beforeY = p.y;
    moveActor(p, mx, my);
    if (Math.abs(dx) > 0.2) p.faceX = dx > 0 ? 1 : -1;
    p.walkCycle += dt * (dashing ? 17 : 11);
    g.stepAcc += Math.hypot(p.x - beforeX, p.y - beforeY);
    if (g.stepAcc > 0.85) { g.stepAcc = 0; sound.step(); }
    if (dashing && Math.random() < 0.55) {
      g.particles.push({ x: p.x, y: p.y + 0.3, vx: -dx / len, vy: 0.4, r: 2.4, color: 'rgba(255,200,120,0.8)', life: 0.4, maxLife: 0.4 });
    }
    g.oil -= (g.maze.spec.drain + (dashing ? 2.4 : 0)) * dt;
  } else {
    g.oil -= g.maze.spec.drain * 0.45 * dt;   // standing still still burns oil
  }
  if (p.invuln > 0) p.invuln -= dt;
}

function sentinelTarget(s) {
  const maze = g.maze;
  const [sx, sy] = cellOf(s);
  const dist = distanceField(maze, sx, sy, blockedSet());
  const options = [];
  for (let y = 1; y < maze.rows - 1; y++)
    for (let x = 1; x < maze.cols - 1; x++)
      if (dist[y][x] >= 7 && dist[y][x] <= 18) options.push([x, y]);
  return options.length ? options[Math.floor(Math.random() * options.length)] : [sx, sy];
}

function updateSentinels(dt) {
  const p = g.player;
  let danger = 0;
  for (const s of g.sentinels) {
    if (s.stun > 0) { s.stun -= dt; continue; }
    const distToPlayer = Math.hypot(p.x - s.x, p.y - s.y);
    const canSee = distToPlayer < 5.6 && g.visible.has(key(Math.floor(s.x), Math.floor(s.y)));
    s.mode = canSee || (s.mode === 'chase' && distToPlayer < 7.5) ? 'chase' : 'patrol';
    if (s.mode === 'chase') danger = Math.max(danger, 1 - distToPlayer / 8);
    s.repath -= dt;
    if (s.repath <= 0 || !s.path || s.path.length < 2) {
      s.repath = s.mode === 'chase' ? 0.35 : 1.2;
      const goal = s.mode === 'chase' ? cellOf(p) : sentinelTarget(s);
      s.path = findPath(g.maze, Math.floor(s.x), Math.floor(s.y), goal[0], goal[1], blockedSet()) || [];
    }
    if (s.path.length > 1) {
      const [tx, ty] = s.path[1];
      const vx = tx + 0.5 - s.x, vy = ty + 0.5 - s.y;
      const len = Math.hypot(vx, vy);
      if (len < 0.08) s.path.shift();
      else {
        const speed = s.mode === 'chase' ? SENTINEL_CHASE : SENTINEL_SPEED;
        // Sentinels drift through corridors; they respect walls via the path
        // but skip the keeper's circle collision so corners never trap them.
        s.x += vx / len * speed * dt;
        s.y += vy / len * speed * dt;
      }
    }
    if (distToPlayer < 0.62 && p.invuln <= 0) {
      p.invuln = 1.7;
      s.stun = 1.1;
      s.mode = 'patrol';
      g.oil -= HIT_OIL_COST;
      g.shake = 1;
      sound.hit();
      burst(p.x, p.y, '#ff5964', 22, 3);
      floater(p.x, p.y - 0.8, `-${HIT_OIL_COST} oil!`, '#ff8b93');
      message('👁 A sentinel burned your oil — dash away (Shift)!');
      const kx = (p.x - s.x) / (distToPlayer || 1), ky = (p.y - s.y) / (distToPlayer || 1);
      moveActor(p, kx * 0.9, ky * 0.9);
      say(`Sentinel hit. Oil ${Math.max(0, Math.round(g.oil))}.`);
    }
  }
  g.danger = danger;
  sound.setDanger(danger);
}

function updatePickups() {
  const p = g.player;
  const here = key(Math.floor(p.x), Math.floor(p.y));
  if (g.embers.has(here)) {
    g.embers.delete(here);
    g.embersTaken++;
    g.embersDepthTaken++;
    g.oil = Math.min(OIL_MAX, g.oil + EMBER_OIL);
    g.score += SCORE.ember;
    sound.ember();
    burst(p.x, p.y, '#ffb347', 14, 1.8);
    floater(p.x, p.y - 0.7, `+${EMBER_OIL} oil · +${SCORE.ember}`);
  }
  if (g.flasks.has(here)) {
    g.flasks.delete(here);
    g.oil = Math.min(OIL_MAX, g.oil + FLASK_OIL);
    g.score += SCORE.flask;
    sound.flask();
    burst(p.x, p.y, '#9be7ff', 20, 2.2);
    floater(p.x, p.y - 0.7, `+${FLASK_OIL} oil!`, '#9be7ff');
    message('🧪 Oil flask — the lantern flares back to life');
  }
  if (g.maze.keyCell && !g.hasKey && here === key(g.maze.keyCell[0], g.maze.keyCell[1])) {
    g.hasKey = true;
    g.score += SCORE.key;
    sound.key();
    burst(p.x, p.y, '#ffd166', 26, 2.6);
    floater(p.x, p.y - 0.8, '🗝 Brass key!', '#ffd166');
    message('🗝 Brass key taken — the portal gate will open');
    say('Brass key taken.');
  }
  if (g.maze.gateCell && !g.gateOpen && g.hasKey) {
    const [gx, gy] = g.maze.gateCell;
    if (Math.hypot(p.x - (gx + 0.5), p.y - (gy + 0.5)) < 1.25) {
      g.gateOpen = true;
      sound.gate();
      burst(gx + 0.5, gy + 0.5, '#ffd166', 24, 2.4);
      message('🔓 The brass gate swings open');
    }
  }
  const [ex, ey] = g.maze.exit;
  if (Math.hypot(p.x - (ex + 0.5), p.y - (ey + 0.5)) < 0.5) {
    if (g.maze.gateCell && !g.gateOpen) {
      if (g.messageT <= 0) { message('🔒 Locked — the brass key opens this gate'); sound.locked(); }
      return;
    }
    const oilBonus = Math.round(Math.max(0, g.oil)) * SCORE.oilBonusPerPoint;
    const timeBonus = Math.max(0, SCORE.timeBonusBase - Math.floor(g.timeDepth) * 4);
    g.score += SCORE.depthClear + oilBonus + timeBonus;
    sound.portal();
    burst(p.x, p.y, '#ffd166', 40, 3.4);
    if (g.depth >= FINAL_DEPTH) {
      g.score += SCORE.winBonus;
      endRun(true);
    } else {
      floater(p.x, p.y - 1, `Depth clear +${SCORE.depthClear + oilBonus + timeBonus}`, '#ffd166');
      const carried = Math.min(OIL_MAX, g.oil + 26);
      startDepth(g.depth + 1, true);
      g.oil = carried;
      message(`✨ Depth ${g.depth} · ${g.theme.name} — oil topped up`, 3.2);
    }
  }
}

function update(dt) {
  if (g.mode !== 'play') return;
  g.timeRun += dt;
  g.timeDepth += dt;
  if (g.messageT > 0) g.messageT -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.6);
  updatePlayer(dt);
  updateSentinels(dt);
  updatePickups();
  updateVisibility();
  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt; p.life -= dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) { f.y -= dt * 0.85; f.life -= dt; }
  g.floaters = g.floaters.filter((f) => f.life > 0);
  if (g.oil <= 0) { g.oil = 0; endRun(false); }
}

// ---- input ---------------------------------------------------------------

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'dash', ShiftRight: 'dash',
};

window.addEventListener('keydown', (e) => {
  sound.unlock();
  if (KEYMAP[e.code]) { g.keys.add(KEYMAP[e.code]); e.preventDefault(); }
  if (e.code === 'KeyM') { sound.muted = !sound.muted; message(sound.muted ? '🔇 Sound off' : '🔊 Sound on', 1.4); }
  if (e.code === 'KeyC' && g.mode === 'play') toggleChalk(Math.floor(g.player.x), Math.floor(g.player.y));
  if ((e.code === 'KeyP' || e.code === 'Escape')) {
    if (g.mode === 'play') g.mode = 'pause';
    else if (g.mode === 'pause' || g.mode === 'help') g.mode = g.helpFrom || 'play';
  }
  if (e.code === 'KeyH') {
    if (g.mode === 'play' || g.mode === 'title') { g.helpFrom = g.mode; g.mode = 'help'; }
    else if (g.mode === 'help') g.mode = g.helpFrom || 'title';
  }
  if (e.code === 'KeyR' && (g.mode === 'play' || g.mode === 'pause' || g.mode === 'lose' || g.mode === 'win')) {
    startRun(g.seed, g.daily);
  }
  if ((e.code === 'Enter' || e.code === 'Space')) {
    if (g.mode === 'title') startRun(g.seed, g.daily);
    else if (g.mode === 'win' || g.mode === 'lose') startRun(randomSeed(), false);
  }
});
window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) g.keys.delete(KEYMAP[e.code]); });

function toggleChalk(cx, cy) {
  const k = key(cx, cy);
  if (g.chalk.has(k)) g.chalk.delete(k); else g.chalk.add(k);
  sound.chalk();
  burst(cx + 0.5, cy + 0.5, '#f0f8ff', 6, 1.1);
}

function pressButton(id) {
  sound.unlock(); sound.click();
  if (id === 'play') startRun(g.seed, g.daily);
  else if (id === 'again') startRun(randomSeed(), false);
  else if (id === 'daily') startRun(dailySeed(), true);
  else if (id === 'help') { g.helpFrom = g.mode; g.mode = 'help'; }
  else if (id === 'resume') g.mode = g.mode === 'help' ? (g.helpFrom || 'title') : 'play';
}

canvas.addEventListener('mousemove', (e) => { g.mouse.x = e.clientX; g.mouse.y = e.clientY; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  sound.unlock();
  g.mouse.x = e.clientX; g.mouse.y = e.clientY;
  for (const b of buttonRects(W, H, g.mode)) {
    if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (g.mode !== 'play') return;
  const cellX = Math.floor((e.clientX + g.view.camX) / TILE);
  const cellY = Math.floor((e.clientY + g.view.camY) / TILE);
  if (e.button === 2) {
    if (isFloor(g.maze, cellX, cellY) && g.explored.has(key(cellX, cellY))) toggleChalk(cellX, cellY);
    return;
  }
  if (e.clientX > W - SIDEBAR) return;
  if (!isFloor(g.maze, cellX, cellY) || !g.explored.has(key(cellX, cellY))) {
    message('🧭 Click an explored corridor to walk there', 1.6);
    return;
  }
  const path = findPath(g.maze, Math.floor(g.player.x), Math.floor(g.player.y), cellX, cellY, blockedSet());
  if (path && path.length > 1) { g.path = path; sound.click(); }
  else message('🚧 No open route there yet', 1.6);
});

// Touch: drag in a direction to walk; a tap presses buttons.
let touchStart = null;
canvas.addEventListener('touchstart', (e) => {
  sound.unlock();
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY, time: performance.now() };
  g.mouse.x = t.clientX; g.mouse.y = t.clientY;
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!touchStart || g.mode !== 'play') return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  if (Math.hypot(dx, dy) > 24) {
    g.touchDir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  }
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  const t = e.changedTouches[0];
  g.touchDir = null;
  if (touchStart && performance.now() - touchStart.time < 260 &&
      Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y) < 14) {
    for (const b of buttonRects(W, H, g.mode)) {
      if (t.clientX >= b.x && t.clientX <= b.x + b.w && t.clientY >= b.y && t.clientY <= b.y + b.h) {
        pressButton(b.id);
        break;
      }
    }
  }
  touchStart = null;
}, { passive: true });

// ---- deterministic screenshot scenes --------------------------------------
// ?shot=title|play|deep|end&seed=... stages a real mid-run state (the keeper
// walked the solution path, the map filled, sentinels placed) and freezes
// the simulation, so screenshots are honest renders of the game's own code.

function stageShot() {
  const seed = params.get('seed') || 'lantern-deep';
  g.seed = seed; g.daily = false;
  g.centerCam = true;
  if (SHOT === 'title') {
    startRun(seed, false);
    g.mode = 'title';
    walkSolution(0.34);
    return;
  }
  if (SHOT === 'play') {
    startRun(seed, false);
    startDepth(2, true);
    g.oil = 71; g.score = 640; g.timeRun = 96; g.timeDepth = 41; g.embersTaken = 6; g.embersDepthTaken = 6;
    walkSolution(0.46);
    placeSentinelNear(4.2);
    message('🗝 Find the brass key — the portal gate is locked', 99);
    return;
  }
  if (SHOT === 'deep') {
    startRun(seed, false);
    startDepth(5, true);
    g.oil = 46; g.score = 2875; g.timeRun = 402; g.timeDepth = 88; g.embersTaken = 23; g.embersDepthTaken = 11;
    g.hasKey = true;
    walkSolution(0.62);
    placeSentinelNear(3.4, true);
    g.chalk.add(key(Math.floor(g.player.x) - 2, Math.floor(g.player.y)));
    message('👁 Sentinel chasing — dash with Shift!', 99);
    return;
  }
  if (SHOT === 'end') {
    startRun(seed, false);
    startDepth(FINAL_DEPTH, true);
    g.oil = 58; g.score = 6910; g.timeRun = 754; g.embersTaken = 61; g.embersDepthTaken = 19; g.hasKey = true; g.newBest = true; g.best = 6910;
    walkSolution(0.97);
    g.mode = 'win';
  }
}

function walkSolution(fraction) {
  const path = findPath(g.maze, g.maze.start[0], g.maze.start[1], g.maze.exit[0], g.maze.exit[1], new Set());
  if (!path) return;
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= stop; i++) {
    g.player.x = path[i][0] + 0.5;
    g.player.y = path[i][1] + 0.5;
    updateVisibility();
    // The staged keeper also poked into side passages on the way, so the
    // explored map shows the wandering a real run would have done.
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const cx = path[i][0] + dx, cy = path[i][1] + dy;
        if (cx >= 0 && cy >= 0 && cx < g.maze.cols && cy < g.maze.rows) g.explored.add(key(cx, cy));
      }
    }
    const here = key(path[i][0], path[i][1]);
    if (g.embers.has(here)) g.embers.delete(here);
  }
  g.player.faceX = 1;
  g.path = path.slice(stop, stop + 7);
  updateVisibility();
}

function placeSentinelNear(distance, chasing = false) {
  if (!g.sentinels.length) return;
  const dist = distanceField(g.maze, Math.floor(g.player.x), Math.floor(g.player.y), blockedSet());
  let bestCell = null, bestErr = 1e9;
  for (let y = 1; y < g.maze.rows - 1; y++) {
    for (let x = 1; x < g.maze.cols - 1; x++) {
      if (dist[y][x] < 2) continue;
      const err = Math.abs(dist[y][x] - distance);
      if (err < bestErr && g.visible.has(key(x, y))) { bestErr = err; bestCell = [x, y]; }
    }
  }
  if (bestCell) {
    g.sentinels[0].x = bestCell[0] + 0.5;
    g.sentinels[0].y = bestCell[1] + 0.5;
    g.sentinels[0].mode = chasing ? 'chase' : 'patrol';
  }
}

// ---- boot + main loop ------------------------------------------------------

startRun(g.seed, g.daily);
g.mode = 'title';
walkSolution(0.3);
if (SHOT) stageShot();
window.__lantern = g;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  const t = SHOT ? 2.35 : now / 1000;
  g.view = drawGame(ctx, W, H, g, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
