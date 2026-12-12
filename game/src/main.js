// Lantern Deep — game state and rules.
// Eight procedural mazes: find the brass key, open the gate, reach the
// EXIT stairs before the lantern oil runs out, and mind the sentinels.
import {
  VIEW_W, VIEW_H, FINAL_DEPTH, PLAYER_SPEED, DASH_SPEED, PLAYER_RADIUS,
  SIGHT_RADIUS, OIL_PER_DEPTH, OIL_FLASK, DASH_OIL_COST, SCORE,
} from './config.js';
import { buildDepth, findPath, isFloor, key, WALL } from './maze.js';
import { dailySeed, randomSeed } from './rng.js';
import { SoundKit } from './audio.js';
import { drawGame, layout, buttonRects, PLAY_W } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundKit();
const params = new URLSearchParams(location.search);

const g = {
  screen: 'title', paused: false, help: false, staged: false,
  depth: 1, level: null, player: null, explored: new Set(), chalk: new Set(),
  hasKey: false, gateOpen: false, score: 0, embersGot: 0,
  time: 0, oil: OIL_PER_DEPTH, oilMax: OIL_PER_DEPTH, hearts: 3,
  seedText: dailySeed(), seedLabel: dailySeed(),
  best: Number(localStorage.getItem('lantern-deep-best') || 0),
  message: '', messageUntil: 0, particles: [], shake: 0,
  moveTarget: null, movePath: null, hoverButton: null,
  result: null, newBest: false, loseReason: '', muted: false,
  keys: new Set(), stepTimer: 0, gateHintAt: 0,
};
window.__lantern = g;

function say(text, seconds = 3.2) {
  g.message = text;
  g.messageUntil = performance.now() + seconds * 1000;
}

function burst(x, y, color, count = 16, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 0.6) * speed;
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0.7, maxLife: 0.7, color, size: 0.05 + Math.random() * 0.06,
    });
  }
}

function exploreAround(x, y, radius = SIGHT_RADIUS) {
  const r = Math.ceil(radius);
  for (let ty = Math.floor(y) - r; ty <= Math.floor(y) + r; ty++) {
    for (let tx = Math.floor(x) - r; tx <= Math.floor(x) + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= g.level.cols || ty >= g.level.rows) continue;
      const dx = tx + 0.5 - x, dy = ty + 0.5 - y;
      if (dx * dx + dy * dy <= radius * radius) g.explored.add(key(tx, ty));
    }
  }
}

function loadDepth(depth) {
  g.depth = depth;
  g.level = buildDepth(depth, g.seedText);
  g.hasKey = false;
  g.gateOpen = false;
  g.chalk = new Set();
  g.explored = new Set();
  g.moveTarget = null;
  g.movePath = null;
  g.oil = OIL_PER_DEPTH;
  g.oilMax = OIL_PER_DEPTH;
  const [sx, sy] = g.level.start;
  g.player = {
    x: sx + 0.5, y: sy + 0.5, faceX: 1, faceY: 0,
    moving: false, invuln: 0,
  };
  exploreAround(g.player.x, g.player.y);
}

function startRun(seedText, label) {
  g.seedText = seedText;
  g.seedLabel = label;
  g.score = 0;
  g.embersGot = 0;
  g.time = 0;
  g.hearts = 3;
  g.result = null;
  g.newBest = false;
  g.paused = false;
  g.help = false;
  g.screen = 'play';
  loadDepth(1);
  say('Depth 1 — find the brass key, then the EXIT stairs.', 4);
}

function finishRun(won, reason = '') {
  const oilBonus = won ? Math.round(g.oil * SCORE.oilBonusPerSecond) : 0;
  const heartBonus = won ? g.hearts * SCORE.heartBonus : 0;
  const speedBonus = won
    ? Math.max(0, Math.round(SCORE.speedBonusMax * (1 - g.time / 900)))
    : 0;
  g.score += oilBonus + heartBonus + speedBonus;
  g.result = {
    depth: g.depth, embers: g.embersGot, time: g.time,
    oilBonus, heartBonus, speedBonus,
  };
  g.loseReason = reason;
  g.screen = won ? 'win' : 'lose';
  if (g.score > g.best) {
    g.best = Math.round(g.score);
    g.newBest = true;
    localStorage.setItem('lantern-deep-best', String(g.best));
  }
  if (won) sound.win(); else sound.lose();
}

function blocked(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= g.level.cols || ty >= g.level.rows) return true;
  if (g.level.grid[ty][tx] === WALL) return true;
  const [ex, ey] = g.level.exit;
  if (!g.gateOpen && tx === ex && ty === ey) return true;
  return false;
}

function collides(x, y) {
  const r = PLAYER_RADIUS;
  const tiles = [
    [Math.floor(x - r), Math.floor(y - r)], [Math.floor(x + r), Math.floor(y - r)],
    [Math.floor(x - r), Math.floor(y + r)], [Math.floor(x + r), Math.floor(y + r)],
  ];
  return tiles.some(([tx, ty]) => blocked(tx, ty));
}

function movePlayer(dx, dy, dt, speed) {
  const p = g.player;
  const nx = p.x + dx * speed * dt;
  if (!collides(nx, p.y)) p.x = nx;
  const ny = p.y + dy * speed * dt;
  if (!collides(p.x, ny)) p.y = ny;
  if (dx || dy) { p.faceX = dx || p.faceX; p.faceY = dy; }
  p.moving = Boolean(dx || dy);
}

function playerTile() {
  return [Math.floor(g.player.x), Math.floor(g.player.y)];
}

function checkPickups() {
  const [tx, ty] = playerTile();
  const k = key(tx, ty);
  if (g.level.embers.has(k)) {
    g.level.embers.delete(k);
    g.embersGot++;
    g.score += SCORE.ember;
    sound.ember();
    burst(g.player.x, g.player.y, '#ffb454', 12, 1.8);
  }
  if (g.level.flasks.has(k)) {
    g.level.flasks.delete(k);
    g.oil = Math.min(g.oilMax, g.oil + OIL_FLASK);
    sound.flask();
    say('Oil flask — the flame stands taller. +' + OIL_FLASK + 's');
    burst(g.player.x, g.player.y, '#39c2d7', 14, 1.8);
  }
  const [kx, ky] = g.level.keyTile;
  if (!g.hasKey && !g.gateOpen && tx === kx && ty === ky) {
    g.hasKey = true;
    g.score += SCORE.key;
    sound.keyPickup();
    say('Brass key in hand — now the EXIT gate will open.', 4);
    burst(g.player.x, g.player.y, '#ffd166', 24, 2.6);
  }
  const [ex, ey] = g.level.exit;
  const distExit = Math.hypot(g.player.x - (ex + 0.5), g.player.y - (ey + 0.5));
  if (!g.gateOpen && distExit < 1.25) {
    if (g.hasKey) {
      g.gateOpen = true;
      g.hasKey = false;
      g.score += SCORE.gate;
      sound.gateOpen();
      say('The gate swings open — down the EXIT stairs!', 4);
      burst(ex + 0.5, ey + 0.5, '#ffd166', 30, 3);
    } else if (performance.now() - g.gateHintAt > 5000) {
      g.gateHintAt = performance.now();
      say('Locked. The brass key hides in a far dead end — follow the map.', 3.6);
    }
  }
  if (g.gateOpen && tx === ex && ty === ey) {
    g.score += SCORE.depth;
    if (g.depth >= FINAL_DEPTH) {
      burst(g.player.x, g.player.y, '#ffe9a3', 60, 4);
      finishRun(true);
    } else {
      sound.depthClear();
      const cleared = g.depth;
      loadDepth(g.depth + 1);
      say('Depth ' + cleared + ' cleared! Depth ' + g.depth + ' — ' +
        g.level.spec.name + '. Fresh oil, new key.', 4.2);
    }
  }
}

function updateSentinels(dt) {
  const p = g.player;
  for (const s of g.level.sentinels) {
    const distP = Math.hypot(p.x - s.x, p.y - s.y);
    const wasChasing = s.mode === 'chase';
    s.mode = distP < 6.2 ? 'chase' : 'patrol';
    if (s.mode === 'chase' && !wasChasing) sound.alert();
    s.repath -= dt;
    if (s.repath <= 0 || !s.path || s.pathIndex >= s.path.length) {
      s.repath = s.mode === 'chase' ? 0.45 : 1.6;
      let target;
      if (s.mode === 'chase') {
        target = playerTile();
      } else {
        target = s.home;
        for (let tries = 0; tries < 12; tries++) {
          const tx = s.home[0] + Math.floor(Math.random() * 13) - 6;
          const ty = s.home[1] + Math.floor(Math.random() * 13) - 6;
          if (isFloor(g.level.grid, tx, ty)) { target = [tx, ty]; break; }
        }
      }
      s.path = findPath(g.level.grid, Math.floor(s.x), Math.floor(s.y), target[0], target[1]);
      s.pathIndex = s.path && s.path.length > 1 ? 1 : 0;
    }
    if (s.path && s.pathIndex < s.path.length) {
      const [tx, ty] = s.path[s.pathIndex];
      const dx = tx + 0.5 - s.x, dy = ty + 0.5 - s.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.08) s.pathIndex++;
      else {
        const step = Math.min(d, s.speed * dt);
        s.x += dx / d * step;
        s.y += dy / d * step;
      }
    }
    if (distP < 0.55 && p.invuln <= 0 && g.screen === 'play') {
      g.hearts--;
      p.invuln = 2.2;
      g.shake = 14;
      sound.hurt();
      burst(p.x, p.y, '#ff6b6b', 22, 3);
      s.x = s.home[0] + 0.5;
      s.y = s.home[1] + 0.5;
      s.path = null;
      if (g.hearts <= 0) finishRun(false, 'The sentinels took the last of the light.');
      else say('Caught! ' + g.hearts + (g.hearts === 1 ? ' heart' : ' hearts') + ' left.', 3);
    }
  }
}

function update(dt) {
  if (g.screen !== 'play' || g.paused || g.help || g.staged) return;
  g.time += dt;
  const dashing = g.keys.has('shift');
  g.oil -= dt * (dashing ? 1 + DASH_OIL_COST : 1);
  if (g.oil <= 0) {
    g.oil = 0;
    finishRun(false, 'The oil ran dry on depth ' + g.depth + '. Flasks are worth the detour.');
    return;
  }
  if (g.player.invuln > 0) g.player.invuln -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 40);

  let dx = 0, dy = 0;
  if (g.keys.has('left')) dx -= 1;
  if (g.keys.has('right')) dx += 1;
  if (g.keys.has('up')) dy -= 1;
  if (g.keys.has('down')) dy += 1;
  const speed = dashing ? DASH_SPEED : PLAYER_SPEED;
  if (dx || dy) {
    g.moveTarget = null;
    g.movePath = null;
    const len = Math.hypot(dx, dy);
    movePlayer(dx / len, dy / len, dt, speed);
  } else if (g.movePath && g.movePath.length) {
    const [tx, ty] = g.movePath[0];
    const ddx = tx + 0.5 - g.player.x, ddy = ty + 0.5 - g.player.y;
    const d = Math.hypot(ddx, ddy);
    if (d < 0.09) {
      g.movePath.shift();
      if (!g.movePath.length) g.moveTarget = null;
    } else {
      movePlayer(ddx / d, ddy / d, dt, speed);
    }
  } else {
    g.player.moving = false;
  }

  if (g.player.moving) {
    g.stepTimer -= dt;
    if (g.stepTimer <= 0) { g.stepTimer = dashing ? 0.16 : 0.24; sound.step(); }
    if (dashing && Math.random() < 0.5) {
      g.particles.push({
        x: g.player.x, y: g.player.y, vx: -g.player.faceX, vy: 0.4,
        life: 0.35, maxLife: 0.35, color: '#ffd166', size: 0.07,
      });
    }
  }

  exploreAround(g.player.x, g.player.y);
  checkPickups();
  if (g.screen === 'play') updateSentinels(dt);
}

function updateParticles(dt) {
  for (const pt of g.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 1.6 * dt;
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'shift', ShiftRight: 'shift',
};

window.addEventListener('keydown', (e) => {
  sound.ensure();
  if (KEYMAP[e.code]) {
    g.keys.add(KEYMAP[e.code]);
    if (e.code.startsWith('Arrow')) e.preventDefault();
    return;
  }
  if (e.code === 'KeyM') { g.muted = sound.toggleMute(); say(g.muted ? 'Muted.' : 'Sound on.'); }
  if (e.code === 'KeyH') g.help = !g.help;
  if (e.code === 'KeyP' && g.screen === 'play') g.paused = !g.paused;
  if (e.code === 'KeyC' && g.screen === 'play') {
    const [tx, ty] = playerTile();
    const k = key(tx, ty);
    if (g.chalk.has(k)) g.chalk.delete(k);
    else { g.chalk.add(k); sound.chalk(); say('Chalk mark dropped — tried this way.'); }
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    if (g.screen === 'title' || g.screen === 'win' || g.screen === 'lose') {
      startRun(dailySeed(), dailySeed());
    }
  }
  if (e.code === 'KeyR' && g.screen === 'play') startRun(g.seedText, g.seedLabel);
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) g.keys.delete(KEYMAP[e.code]);
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return [
    (e.clientX - rect.left) * VIEW_W / rect.width,
    (e.clientY - rect.top) * VIEW_H / rect.height,
  ];
}

canvas.addEventListener('mousemove', (e) => {
  const [mx, my] = canvasPos(e);
  const hit = buttonRects(g).find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  g.hoverButton = hit ? hit.id : null;
  canvas.style.cursor = hit || (g.screen === 'play' && mx < PLAY_W) ? 'pointer' : 'default';
});

canvas.addEventListener('click', (e) => {
  sound.ensure();
  const [mx, my] = canvasPos(e);
  if (g.help) { g.help = false; return; }
  const hit = buttonRects(g).find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  if (hit) {
    sound.click();
    if (hit.id === 'daily') startRun(dailySeed(), dailySeed());
    else if (hit.id === 'random') { const s = randomSeed(); startRun(s, s); }
    else if (hit.id === 'help') g.help = true;
    return;
  }
  if (g.screen !== 'play' || g.paused || mx >= PLAY_W) return;
  const { tile, ox, oy } = layout(g);
  const tx = Math.floor((mx - ox) / tile), ty = Math.floor((my - oy) / tile);
  if (!isFloor(g.level.grid, tx, ty)) return;
  const [px, py] = playerTile();
  const path = findPath(g.level.grid, px, py, tx, ty);
  if (path && path.length > 1) {
    g.movePath = path.slice(1);
    g.moveTarget = [tx, ty];
  }
});

// Screenshot staging (?shot=cover|title|deep|win): deterministic mid-run
// states so the maker's screenshots show the game exactly as it plays —
// maze, brass key, EXIT beacon, map filling in, timer and score.
function stageShot(name) {
  g.staged = true;
  g.seedText = params.get('seed') || 'lantern-deep';
  g.seedLabel = g.seedText;
  if (name === 'title') {
    loadDepth(1);
    for (let y = 0; y < g.level.rows; y++)
      for (let x = 0; x < g.level.cols; x++) g.explored.add(key(x, y));
    g.screen = 'title';
    g.best = Math.max(g.best, 3860);
    return;
  }
  if (name === 'win') {
    loadDepth(FINAL_DEPTH);
    for (let y = 0; y < g.level.rows; y++)
      for (let x = 0; x < g.level.cols; x++) g.explored.add(key(x, y));
    g.screen = 'win';
    g.score = 6210;
    g.embersGot = 41;
    g.time = 754;
    g.hearts = 2;
    g.newBest = true;
    g.result = { depth: 8, embers: 41, time: 754, oilBonus: 310, heartBonus: 500, speedBonus: 292 };
    return;
  }
  const deep = name === 'deep';
  loadDepth(deep ? 6 : 3);
  g.screen = 'play';
  const route = g.level.keyRoute;
  const upto = Math.floor(route.length * (deep ? 0.82 : 0.58));
  for (let i = 0; i <= upto && i < route.length; i++) {
    exploreAround(route[i][0] + 0.5, route[i][1] + 0.5);
  }
  const sol = g.level.solution;
  for (let i = 0; i < Math.floor(sol.length * 0.4); i++) {
    exploreAround(sol[i][0] + 0.5, sol[i][1] + 0.5);
  }
  const spot = route[Math.min(upto, route.length - 1)];
  g.player.x = spot[0] + 0.5;
  g.player.y = spot[1] + 0.5;
  g.player.faceX = 1;
  const chalkSpot = route[Math.floor(route.length * 0.3)];
  g.chalk.add(key(chalkSpot[0], chalkSpot[1]));
  if (g.level.sentinels.length) {
    const s = g.level.sentinels[0];
    const near = sol[Math.min(sol.length - 1, Math.floor(sol.length * 0.62))];
    s.x = near[0] + 0.5;
    s.y = near[1] + 0.5;
    s.mode = 'patrol';
  }
  if (deep) {
    g.hasKey = true;
    g.score = 3860; g.embersGot = 23; g.time = 412; g.oil = 57; g.hearts = 2;
    say('Brass key in hand — the EXIT gate will open now.', 999);
  } else {
    g.score = 2480; g.embersGot = 14; g.time = 157; g.oil = 79; g.hearts = 3;
    say('Find the brass key 🗝 — the gate guards the EXIT stairs.', 999);
  }
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else {
  loadDepth(1);
  exploreAround(g.player.x, g.player.y, 7);
  g.screen = 'title';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  updateParticles(dt);
  drawGame(ctx, g, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
