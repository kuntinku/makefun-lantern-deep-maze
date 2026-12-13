// BRAMBLELIGHT game state, input and update loop.
// Eight hedge mazes: key -> golden exit, sentries, shears, chalk, portals.
'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const G = {
  state: 'title', level: 0, maze: null, seedStr: params.get('seed') || 'bramblelight',
  player: { x: 1, y: 1, face: 1, dir: [1, 0], moving: false, invuln: 0 },
  sentries: [], score: 0, time: 0, steps: 0, hearts: 3,
  daylight: 100, stamina: 100, hasKey: false, shears: 1, seedsGot: 0,
  explored: new Set(), chalk: new Set(), particles: [],
  msg: '', msgT: 0, frozen: false, portalCd: 0, lockedCd: 0, chirpT: 4,
};
const keys = new Set();
let clickPath = null, lastTile = '';

function setupLevel(idx, keepRun) {
  G.level = idx;
  G.maze = generateMaze(idx, G.seedStr);
  G.player.x = G.maze.start.x; G.player.y = G.maze.start.y;
  G.player.face = 1; G.player.dir = [1, 0]; G.player.invuln = 0;
  G.sentries = G.maze.sentryPosts.map((p, i) => ({
    x: p.x, y: p.y, kind: i % 3 === 2 ? 'fox' : 'hornet',
    face: i % 2 ? -1 : 1, phase: i * 1.93, alert: false, path: null, repath: Math.random() * 0.5,
  }));
  G.hasKey = false; G.seedsGot = 0; G.shears = G.maze.cfg.shears;
  G.daylight = 100; G.stamina = 100;
  G.explored = new Set(); G.chalk = new Set(); clickPath = null; lastTile = '';
  if (!keepRun) { G.score = 0; G.time = 0; G.steps = 0; G.hearts = 3; }
  markExplored(3.4);
}
function markExplored(radius) {
  const px = Math.round(G.player.x), py = Math.round(G.player.y);
  for (let y = Math.max(0, py - 5); y <= Math.min(G.maze.H - 1, py + 5); y++)
    for (let x = Math.max(0, px - 5); x <= Math.min(G.maze.W - 1, px + 5); x++)
      if (Math.hypot(x - G.player.x, y - G.player.y) <= radius) G.explored.add(x + ',' + y);
}
function burst(x, y, color, n, spread) {
  for (let i = 0; i < n; i++) G.particles.push({
    x, y, vx: (Math.random() - 0.5) * (spread || 2.4), vy: -Math.random() * 2 - 0.4,
    life: 0.7 + Math.random() * 0.6, max: 1.2, r: 2 + Math.random() * 3.5, color,
  });
}
function say(text) { G.msg = text; G.msgT = 2.6; }
function isWall(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= G.maze.W || ty >= G.maze.H) return true;
  return G.maze.grid[ty][tx] === TILE.WALL;
}
function collides(x, y) {
  const r = 0.32;
  return isWall(Math.floor(x - r + 0.5), Math.floor(y - r + 0.5)) ||
         isWall(Math.floor(x + r + 0.5), Math.floor(y - r + 0.5)) ||
         isWall(Math.floor(x - r + 0.5), Math.floor(y + r + 0.5)) ||
         isWall(Math.floor(x + r + 0.5), Math.floor(y + r + 0.5));
}
function moveActor(a, dx, dy) {
  if (!collides(a.x + dx, a.y)) a.x += dx;
  if (!collides(a.x, a.y + dy)) a.y += dy;
}
function nearestFloor(tx, ty) {
  let best = null, bd = 1e9;
  for (let y = 1; y < G.maze.H - 1; y++) for (let x = 1; x < G.maze.W - 1; x++) {
    if (G.maze.grid[y][x] !== TILE.FLOOR) continue;
    const d = (x - tx) * (x - tx) + (y - ty) * (y - ty);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}

function update(dt, t) {
  G.particles = G.particles.filter(p => (p.life -= dt) > 0);
  G.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; });
  if (G.msgT > 0) G.msgT -= dt;
  if (G.state !== 'play' || G.frozen) return;
  G.time += dt;
  G.daylight -= dt * 0.42;                       // dusk is always coming
  G.portalCd -= dt; G.lockedCd -= dt;
  G.player.invuln -= dt;
  G.chirpT -= dt;
  if (G.chirpT < 0) { Audio8.chirp(); G.chirpT = 3 + Math.random() * 6; }
  if (G.daylight <= 0) { G.daylight = 0; G.state = 'over'; Audio8.sting(); return; }

  // --- movement: keys, or follow a click-to-walk path
  let mx = 0, my = 0;
  if (keys.has('arrowleft') || keys.has('a')) mx -= 1;
  if (keys.has('arrowright') || keys.has('d')) mx += 1;
  if (keys.has('arrowup') || keys.has('w')) my -= 1;
  if (keys.has('arrowdown') || keys.has('s')) my += 1;
  if (mx || my) clickPath = null;
  else if (clickPath && clickPath.length) {
    const wp = clickPath[0];
    const dx = wp.x - G.player.x, dy = wp.y - G.player.y;
    if (Math.hypot(dx, dy) < 0.09) clickPath.shift();
    else { mx = dx; my = dy; }
  }
  const dashing = (keys.has('shift')) && G.stamina > 1 && (mx || my);
  G.stamina = Math.max(0, Math.min(100, G.stamina + (dashing ? -34 : 26) * dt));
  const len = Math.hypot(mx, my);
  G.player.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    if (Math.abs(mx) > Math.abs(my)) G.player.dir = [Math.sign(mx), 0];
    else G.player.dir = [0, Math.sign(my)];
    if (mx) G.player.face = Math.sign(mx);
    const speed = dashing ? 8.6 : 5.3;
    const ox = G.player.x, oy = G.player.y;
    moveActor(G.player, mx * speed * dt, my * speed * dt);
    if (dashing && Math.random() < 0.5) burst(G.player.x, G.player.y + 0.3, 'rgba(255,240,200,0.9)', 1, 0.7);
    const tile = Math.round(G.player.x) + ',' + Math.round(G.player.y);
    if (tile !== lastTile) {
      lastTile = tile; G.steps++;
      if (G.steps % 2 === 0) Audio8.step();
      markExplored(3.4);
    }
    if (G.player.x === ox && G.player.y === oy) clickPath = null;
  }

  // --- sentries patrol, then chase when you stray close
  const ptx = Math.round(G.player.x), pty = Math.round(G.player.y);
  for (const sn of G.sentries) {
    sn.repath -= dt;
    const distP = Math.hypot(sn.x - G.player.x, sn.y - G.player.y);
    sn.alert = distP < 6.5;
    if (sn.repath <= 0 || !sn.path || !sn.path.length) {
      sn.repath = 0.55;
      let target;
      if (sn.alert) target = { x: ptx, y: pty };
      else {
        const floors = [];
        for (let i = 0; i < 24; i++) {
          const fx = 1 + ((Math.random() * (G.maze.W - 2)) | 0);
          const fy = 1 + ((Math.random() * (G.maze.H - 2)) | 0);
          if (G.maze.grid[fy][fx] === TILE.FLOOR) floors.push({ x: fx, y: fy });
        }
        target = floors[0] || { x: Math.round(sn.x), y: Math.round(sn.y) };
      }
      sn.path = findPath(G.maze.grid, G.maze.W, G.maze.H, Math.round(sn.x), Math.round(sn.y), target.x, target.y) || [];
    }
    if (sn.path && sn.path.length) {
      const wp = sn.path[0];
      const dx = wp.x - sn.x, dy = wp.y - sn.y, d = Math.hypot(dx, dy);
      if (d < 0.08) sn.path.shift();
      else {
        const sp = (sn.kind === 'fox' ? 3.05 : 2.65) * (sn.alert ? 1.18 : 0.8);
        sn.x += dx / d * sp * dt; sn.y += dy / d * sp * dt;
        if (Math.abs(dx) > 0.05) sn.face = Math.sign(dx);
      }
    }
    if (distP < 0.58 && G.player.invuln <= 0) {
      G.hearts--; G.player.invuln = 2.2; Audio8.sting();
      burst(G.player.x, G.player.y, '#e63950', 16, 3);
      say(sn.kind === 'fox' ? 'The fox nipped you! −1 heart' : 'Stung! −1 heart');
      const away = Math.atan2(G.player.y - sn.y, G.player.x - sn.x);
      moveActor(G.player, Math.cos(away) * 1.1, Math.sin(away) * 1.1);
      if (G.hearts <= 0) { G.state = 'over'; return; }
    }
  }

  // --- pickups, key, portals, exit
  const near = p => Math.hypot(p.x - G.player.x, p.y - G.player.y) < 0.62;
  for (const sd of G.maze.seeds) if (!sd.got && near(sd)) {
    sd.got = true; G.seedsGot++; G.score += SCORE.seed; Audio8.seed();
    burst(sd.x, sd.y, '#ffcf3e', 14, 2.6); say('Sun-seed! +' + SCORE.seed);
  }
  for (const o of G.maze.oils) if (!o.got && near(o)) {
    o.got = true; G.daylight = Math.min(100, G.daylight + 38); G.score += SCORE.oil; Audio8.oil();
    burst(o.x, o.y, '#7cc4ff', 12, 2.2); say('Sun-flask: daylight restored');
  }
  for (const sp of G.maze.shearPickups) if (!sp.got && near(sp)) {
    sp.got = true; G.shears += 2; Audio8.key();
    burst(sp.x, sp.y, '#ffb37a', 12, 2.2); say('Hedge shears +2 — press X facing a hedge');
  }
  if (!G.hasKey && near(G.maze.key)) {
    G.hasKey = true; G.score += SCORE.key; Audio8.key();
    burst(G.maze.key.x, G.maze.key.y, '#ffe27a', 24, 3.4);
    say('Brass KEY found! The EXIT arch is open');
  }
  if (G.portalCd <= 0) for (const pair of G.maze.portalPairs) for (let i = 0; i < 2; i++) {
    if (Math.hypot(pair[i].x - G.player.x, pair[i].y - G.player.y) < 0.45) {
      const dest = pair[1 - i];
      burst(G.player.x, G.player.y, '#7ce7ff', 18, 3);
      G.player.x = dest.x; G.player.y = dest.y; G.portalCd = 1.4; clickPath = null;
      markExplored(3.4); Audio8.portal(); say('Whoosh — portal!');
      burst(dest.x, dest.y, '#ff9ed2', 18, 3);
    }
  }
  if (near(G.maze.exit)) {
    if (G.hasKey) {
      const bonus = SCORE.level + G.hearts * SCORE.heart + Math.round(G.daylight) * SCORE.timeBonusPerSec;
      G.score += bonus;
      if (G.level >= LEVELS.length - 1) { G.state = 'win'; Audio8.win(); confetti(); }
      else { G.state = 'clear'; Audio8.clear(); confetti(); }
      say('Level bonus +' + bonus);
    } else if (G.lockedCd <= 0) {
      G.lockedCd = 2.4; Audio8.locked();
      say('Locked! Find the brass KEY first');
    }
  }
}
function confetti() {
  const colors = ['#e63950', '#f4b41a', '#2f9e44', '#0e7c86', '#c084fc', '#ff8fb2'];
  for (let i = 0; i < 130; i++) G.particles.push({
    x: Math.random() * G.maze.W, y: Math.random() * G.maze.H * 0.55,
    vx: (Math.random() - 0.5) * 1.4, vy: 0.4 + Math.random() * 1.1,
    life: 2.4 + Math.random() * 1.6, max: 4, r: 2.5 + Math.random() * 3.5,
    color: colors[i % colors.length],
  });
}
function snipHedge() {
  if (G.state !== 'play') return;
  const tx = Math.round(G.player.x) + G.player.dir[0];
  const ty = Math.round(G.player.y) + G.player.dir[1];
  if (G.shears <= 0) { say('No shears left!'); Audio8.locked(); return; }
  if (tx <= 0 || ty <= 0 || tx >= G.maze.W - 1 || ty >= G.maze.H - 1 || G.maze.grid[ty][tx] !== TILE.WALL) {
    say('Face a hedge to snip a shortcut'); return;
  }
  G.maze.grid[ty][tx] = TILE.FLOOR; G.shears--; Audio8.snip();
  burst(tx, ty, '#6fbf5e', 22, 3);
  G.explored.add(tx + ',' + ty);
  say('Snip! Shortcut cut through the hedge');
}
function startRun() { setupLevel(0, false); G.state = 'play'; say('Find the brass KEY!'); }
function advance() {
  if (G.state === 'title' || G.state === 'over' || G.state === 'win') startRun();
  else if (G.state === 'clear') { setupLevel(G.level + 1, true); G.state = 'play'; say(LEVELS[G.level].name + ' — find the KEY'); }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  Audio8.ensure();
  keys.add(k);
  if (k === 'enter' || k === ' ') advance();
  else if (k === 'x') snipHedge();
  else if (k === 'c' && G.state === 'play') {
    const tile = Math.round(G.player.x) + ',' + Math.round(G.player.y);
    if (G.chalk.has(tile)) G.chalk.delete(tile);
    else { G.chalk.add(tile); G.score += SCORE.chalk; }
    Audio8.chalk();
  }
  else if (k === 'p' && (G.state === 'play' || G.state === 'pause')) G.state = G.state === 'play' ? 'pause' : 'play';
  else if (k === 'h') G.state = G.state === 'help' ? 'play' : 'help';
  else if (k === 'm') { Audio8.muted = !Audio8.muted; say(Audio8.muted ? 'Sound off' : 'Sound on'); }
  else if (k === 'r' && G.state === 'play') { const sc = G.score; setupLevel(G.level, true); G.score = sc; say('Level restarted'); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', e => {
  Audio8.ensure();
  if (G.state !== 'play') { advance(); return; }
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * VIEW_W / rect.width;
  const py = (e.clientY - rect.top) * VIEW_H / rect.height;
  const v = mazeView(G);
  const tx = Math.floor((px - v.ox) / v.ts), ty = Math.floor((py - v.oy) / v.ts);
  if (tx < 0 || ty < 0 || tx >= G.maze.W || ty >= G.maze.H) return;
  const dest = G.maze.grid[ty][tx] === TILE.FLOOR ? { x: tx, y: ty } : nearestFloor(tx, ty);
  clickPath = findPath(G.maze.grid, G.maze.W, G.maze.H,
    Math.round(G.player.x), Math.round(G.player.y), dest.x, dest.y);
});

// Deterministic showcase states for screenshots (?shot=cover|title|deep|win).
function stageShot(kind) {
  G.frozen = true;
  if (kind === 'title') {
    setupLevel(2, false); G.state = 'title';
    for (let y = 0; y < G.maze.H; y++) for (let x = 0; x < G.maze.W; x++) G.explored.add(x + ',' + y);
    G.score = 0; G.time = 0; G.steps = 0; G.seedsGot = 0; G.shears = 2; G.daylight = 100;
    return;
  }
  if (kind === 'deep') {
    setupLevel(6, false); G.state = 'play';
    const spot = nearestFloor(G.maze.W * 0.38, G.maze.H * 0.58);
    G.player.x = spot.x; G.player.y = spot.y; G.player.face = 1; G.player.moving = true;
    for (let y = 0; y < G.maze.H; y++) for (let x = 0; x < G.maze.W; x++)
      if (!(x > G.maze.W * 0.72 && y < G.maze.H * 0.34)) G.explored.add(x + ',' + y);
    G.hasKey = true; G.score = 28450; G.time = 312; G.steps = 486;
    G.seedsGot = 9; G.maze.seeds.slice(0, 9).forEach(s => s.got = true);
    G.shears = 2; G.daylight = 58; G.hearts = 3;
    say('KEY found — EXIT arch is OPEN!');
    return;
  }
  if (kind === 'win') {
    setupLevel(7, false); G.state = 'win';
    for (let y = 0; y < G.maze.H; y++) for (let x = 0; x < G.maze.W; x++) G.explored.add(x + ',' + y);
    const spot = nearestFloor(G.maze.W * 0.5, G.maze.H * 0.5);
    G.player.x = spot.x; G.player.y = spot.y;
    G.hasKey = true; G.score = 41280; G.time = 1247; G.steps = 1932;
    G.seedsGot = G.maze.seeds.length; G.maze.seeds.forEach(s => s.got = true);
    G.shears = 1; G.daylight = 68; G.hearts = 3;
    confetti();
    return;
  }
  // cover: mid-run in Sunseed Court, map mostly filled, everything on show
  setupLevel(2, false); G.state = 'play';
  const spot = nearestFloor(G.maze.W * 0.44, G.maze.H * 0.56);
  G.player.x = spot.x; G.player.y = spot.y; G.player.face = 1; G.player.moving = true;
  for (let y = 0; y < G.maze.H; y++) for (let x = 0; x < G.maze.W; x++)
    if (!(x < 4 && y < 4)) G.explored.add(x + ',' + y);
  const trail = findPath(G.maze.grid, G.maze.W, G.maze.H,
    G.maze.start.x, G.maze.start.y, spot.x, spot.y) || [];
  trail.forEach((p, i) => { if (i % 4 === 2) G.chalk.add(p.x + ',' + p.y); });
  G.score = 12480; G.time = 107; G.steps = 238;
  G.seedsGot = 5; G.maze.seeds.slice(0, 5).forEach(s => s.got = true);
  G.shears = 2; G.daylight = 72; G.hearts = 3;
  G.sentries.forEach((sn, i) => { sn.alert = i === 0; });
  say('Hornets patrol the Sunseed Court!');
}

setupLevel(0, false);
const shot = params.get('shot');
if (shot) stageShot(shot);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt, now / 1000);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGame(ctx, G, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
