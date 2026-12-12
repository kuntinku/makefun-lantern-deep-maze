// render.js — all canvas drawing for Lantern Deep: the lantern-lit maze with
// fog of war, the explored-map sidebar, HUD, and every overlay screen.
// The simulation lives in main.js; this file only reads state and paints.

import { TILE, OIL_MAX, FINAL_DEPTH } from './config.js';
import { key, isFloor } from './maze.js';

export const SIDEBAR = 302;

function hash2(x, y) {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 2246822519, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Clickable rectangles for the current screen; main.js hit-tests these. */
export function buttonRects(W, H, mode) {
  const cx = (W - SIDEBAR) / 2;
  if (mode === 'title') return [
    { id: 'play', label: '▶  Descend', x: cx - 130, y: H * 0.62, w: 260, h: 52 },
    { id: 'daily', label: 'Daily seed run', x: cx - 130, y: H * 0.62 + 64, w: 260, h: 44 },
    { id: 'help', label: 'How to play', x: cx - 130, y: H * 0.62 + 118, w: 260, h: 44 },
  ];
  if (mode === 'win' || mode === 'lose') return [
    { id: 'again', label: '↻  New run', x: cx - 130, y: H * 0.66, w: 260, h: 52 },
    { id: 'daily', label: 'Daily seed run', x: cx - 130, y: H * 0.66 + 64, w: 260, h: 44 },
  ];
  if (mode === 'help' || mode === 'pause') return [
    { id: 'resume', label: mode === 'help' ? 'Back' : '▶  Resume', x: cx - 110, y: H * 0.8, w: 220, h: 48 },
  ];
  return [];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawButtons(ctx, W, H, g) {
  for (const b of buttonRects(W, H, g.mode)) {
    const hover = g.mouse.x >= b.x && g.mouse.x <= b.x + b.w && g.mouse.y >= b.y && g.mouse.y <= b.y + b.h;
    ctx.fillStyle = hover ? '#ffb347' : 'rgba(20,36,48,0.92)';
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = hover ? '#1a1206' : '#ffe3b3';
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawCell(ctx, g, x, y, px, py, bright) {
  const { maze, theme } = g;
  const wall = maze.cells[y][x] === 1;
  if (wall) {
    const below = isFloor(maze, x, y + 1);
    ctx.fillStyle = theme.wall;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - (below ? 12 : 4));
    // deterministic stone speckle + occasional crack
    const h = hash2(x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(px + 6 + h * 26, py + 6 + hash2(y, x) * 18, 5, 3);
    if (h > 0.82) {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + h * 20, py + 4);
      ctx.lineTo(px + 14 + h * 14, py + 18);
      ctx.lineTo(px + 9 + h * 18, py + 30);
      ctx.stroke();
    }
    if (below) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(px, py + TILE - 9, TILE, 9); }
  } else {
    ctx.fillStyle = (x + y) % 2 ? theme.floor : theme.floorAlt;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    if (hash2(x * 3, y * 7) > 0.86) {
      ctx.fillStyle = 'rgba(255,214,150,0.10)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!bright) { ctx.fillStyle = 'rgba(2,8,14,0.42)'; ctx.fillRect(px, py, TILE, TILE); }
}

function glowDot(ctx, x, y, r, color, alpha = 1) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawItems(ctx, g, camX, camY, t) {
  const { maze } = g;
  const toPx = (cx, cy) => [(cx + 0.5) * TILE - camX, (cy + 0.5) * TILE - camY];
  const seen = (cx, cy) => g.visible.has(key(cx, cy));

  for (const k of g.embers) {
    const [cx, cy] = k.split(',').map(Number);
    if (!seen(cx, cy)) continue;
    const [px, py] = toPx(cx, cy);
    const bob = Math.sin(t * 3 + cx * 1.7 + cy) * 3;
    glowDot(ctx, px, py + bob, 26, 'rgba(255,150,60,0.55)');
    ctx.fillStyle = '#ffd166';
    ctx.save();
    ctx.translate(px, py + bob); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(px, py + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const k of g.flasks) {
    const [cx, cy] = k.split(',').map(Number);
    if (!seen(cx, cy)) continue;
    const [px, py] = toPx(cx, cy);
    glowDot(ctx, px, py, 30, 'rgba(110,220,255,0.4)');
    ctx.fillStyle = '#9be7ff';
    roundRect(ctx, px - 7, py - 4, 14, 16, 5); ctx.fill();
    ctx.fillStyle = '#3d7ea6';
    ctx.fillRect(px - 3, py - 11, 6, 8);
    ctx.fillStyle = '#e8fbff';
    ctx.fillRect(px - 4, py + 1, 3, 8);
  }
  if (maze.keyCell && !g.hasKey && seen(...maze.keyCell)) {
    const [px, py] = toPx(...maze.keyCell);
    const bob = Math.sin(t * 2.4) * 3;
    glowDot(ctx, px, py + bob, 40, 'rgba(255,209,102,0.65)');
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px - 7, py + bob, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 1, py + bob); ctx.lineTo(px + 14, py + bob);
    ctx.moveTo(px + 9, py + bob); ctx.lineTo(px + 9, py + bob + 7);
    ctx.moveTo(px + 14, py + bob); ctx.lineTo(px + 14, py + bob + 9);
    ctx.stroke();
  }
  if (maze.gateCell && !g.gateOpen) {
    const [gx, gy] = maze.gateCell;
    if (g.explored.has(key(gx, gy))) {
      const px = gx * TILE - camX, py = gy * TILE - camY;
      ctx.fillStyle = 'rgba(10,10,16,0.55)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const bx = px + 8 + i * 9;
        ctx.beginPath(); ctx.moveTo(bx, py + 4); ctx.lineTo(bx, py + TILE - 4); ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c4303';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2 - 1, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(px + TILE / 2 - 1.2, py + TILE / 2, 2.4, 5);
    }
  }
  // Exit portal: golden swirl, plus a faint beacon visible through fog.
  const [ex, ey] = toPx(...maze.exit);
  glowDot(ctx, ex, ey, 90, 'rgba(255,190,70,0.35)');
  if (g.explored.has(key(...maze.exit)) || seen(...maze.exit)) {
    ctx.save();
    ctx.translate(ex, ey);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ['#ffd166', '#ffb347', '#fff3b0'][i];
      ctx.lineWidth = 4 - i;
      ctx.beginPath();
      ctx.arc(0, 0, 15 - i * 4, t * (1.6 + i * 0.7) + i * 2.1, t * (1.6 + i * 0.7) + i * 2.1 + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath(); ctx.arc(0, 0, 4.5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const k of g.chalk) {
    const [cx, cy] = k.split(',').map(Number);
    if (!g.explored.has(k)) continue;
    const [px, py] = toPx(cx, cy);
    ctx.strokeStyle = 'rgba(240,248,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - 7, py - 7); ctx.lineTo(px + 7, py + 7);
    ctx.moveTo(px + 7, py - 7); ctx.lineTo(px - 7, py + 7);
    ctx.stroke();
  }
  if (g.path && g.path.length > 1) {
    ctx.fillStyle = 'rgba(255,227,179,0.75)';
    for (const [cx, cy] of g.path.slice(1)) {
      const [px, py] = toPx(cx, cy);
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawKeeper(ctx, g, camX, camY, t) {
  const p = g.player;
  const px = p.x * TILE - camX, py = p.y * TILE - camY;
  const blink = p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(px, py + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  const sway = Math.sin(p.walkCycle) * (p.moving ? 2.4 : 0.6);
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath();
  ctx.moveTo(px, py - 16);
  ctx.quadraticCurveTo(px + 14, py - 4, px + 11 + sway, py + 15);
  ctx.quadraticCurveTo(px, py + 19, px - 11 - sway, py + 15);
  ctx.quadraticCurveTo(px - 14, py - 4, px, py - 16);
  ctx.fill();
  ctx.fillStyle = '#c98f2d';
  ctx.beginPath();
  ctx.moveTo(px, py - 16);
  ctx.quadraticCurveTo(px + 14, py - 4, px + 11 + sway, py + 15);
  ctx.quadraticCurveTo(px + 3, py + 16, px + 2, py - 8);
  ctx.closePath(); ctx.fill();
  // hood + face
  ctx.fillStyle = '#8a5a1d';
  ctx.beginPath(); ctx.arc(px, py - 12, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe0bd';
  ctx.beginPath(); ctx.arc(px + p.faceX * 2.4, py - 11, 6.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26221c';
  ctx.beginPath();
  ctx.arc(px + p.faceX * 2.4 - 2.4, py - 11.5, 1.15, 0, Math.PI * 2);
  ctx.arc(px + p.faceX * 2.4 + 2.4, py - 11.5, 1.15, 0, Math.PI * 2);
  ctx.fill();
  // lantern in the leading hand
  const lx = px + p.faceX * 15, ly = py + 2 + Math.sin(t * 5) * 1.6;
  glowDot(ctx, lx, ly, 44, 'rgba(255,190,90,0.8)');
  ctx.strokeStyle = '#5c4303'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + p.faceX * 8, py - 2); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#3a2c10';
  roundRect(ctx, lx - 5.5, ly - 8, 11, 15, 3); ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, lx - 3.5, ly - 5.5, 7, 10, 2); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.arc(lx, ly, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSentinel(ctx, g, s, camX, camY, t) {
  if (!g.visible.has(key(Math.floor(s.x), Math.floor(s.y)))) return;
  const px = s.x * TILE - camX, py = s.y * TILE - camY;
  const chasing = s.mode === 'chase';
  glowDot(ctx, px, py, chasing ? 52 : 34, chasing ? 'rgba(255,60,60,0.4)' : 'rgba(150,60,200,0.3)');
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(px, py + 15, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  const hover = Math.sin(t * 3.2 + s.phase) * 2.4;
  ctx.fillStyle = chasing ? '#3d1220' : '#241a38';
  ctx.beginPath();
  ctx.moveTo(px, py - 18 + hover);
  ctx.quadraticCurveTo(px + 15, py - 6 + hover, px + 10, py + 14 + hover);
  ctx.lineTo(px + 4, py + 8 + hover); ctx.lineTo(px, py + 15 + hover);
  ctx.lineTo(px - 4, py + 8 + hover); ctx.lineTo(px - 10, py + 14 + hover);
  ctx.quadraticCurveTo(px - 15, py - 6 + hover, px, py - 18 + hover);
  ctx.fill();
  ctx.strokeStyle = chasing ? '#ff5964' : '#8b6fd8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py - 11 + hover, 8.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  const eye = chasing ? '#ff2e3e' : '#c9a7ff';
  glowDot(ctx, px - 3.4, py - 10 + hover, 9, eye, 0.9);
  glowDot(ctx, px + 3.4, py - 10 + hover, 9, eye, 0.9);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(px - 3.4, py - 10 + hover, 1.5, 0, Math.PI * 2);
  ctx.arc(px + 3.4, py - 10 + hover, 1.5, 0, Math.PI * 2);
  ctx.fill();
  if (chasing) {
    ctx.fillStyle = '#ff5964';
    ctx.font = '900 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', px, py - 26 + hover);
  }
}

function drawMinimap(ctx, g, x, y, w, h) {
  const { maze, theme } = g;
  ctx.fillStyle = 'rgba(4,12,20,0.92)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  const cw = w / maze.cols, ch = h / maze.rows;
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const k = key(cx, cy);
      if (!g.explored.has(k)) continue;
      const wall = maze.cells[cy][cx] === 1;
      ctx.fillStyle = wall ? theme.wallTop : 'rgba(255,227,179,0.5)';
      if (g.visible.has(k) && !wall) ctx.fillStyle = '#ffe3b3';
      ctx.fillRect(x + cx * cw, y + cy * ch, Math.ceil(cw), Math.ceil(ch));
    }
  }
  const dot = (cx, cy, color, r = 3.4) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (cx + 0.5) * cw, y + (cy + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k of g.chalk) { const [cx, cy] = k.split(',').map(Number); dot(cx, cy, '#f0f8ff', 2.4); }
  if (maze.keyCell && !g.hasKey && g.explored.has(key(...maze.keyCell))) dot(...maze.keyCell, '#ffd166', 4);
  // The exit beacon always shows on the map: a way out worth finding.
  dot(...maze.exit, '#ffb347', 4.6);
  ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x + (maze.exit[0] + 0.5) * cw, y + (maze.exit[1] + 0.5) * ch, 7, 0, Math.PI * 2);
  ctx.stroke();
  dot(Math.floor(g.player.x), Math.floor(g.player.y), '#ffffff', 4);
  ctx.strokeStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x + g.player.x * cw, y + g.player.y * ch, 6.4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSidebar(ctx, W, H, g, t) {
  const x = W - SIDEBAR;
  const grad = ctx.createLinearGradient(x, 0, W, 0);
  grad.addColorStop(0, '#0a1a26');
  grad.addColorStop(1, '#07121c');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, SIDEBAR, H);
  ctx.fillStyle = 'rgba(255,179,71,0.5)';
  ctx.fillRect(x, 0, 2, H);
  const px = x + 22;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText('🏮 Lantern Deep', px, 42);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`Depth ${g.depth} of ${FINAL_DEPTH} · ${g.theme.name}`, px, 66);
  ctx.fillStyle = '#6f93a8';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`seed ${g.seed}${g.daily ? ' (daily)' : ''}`, px, 86);

  // Oil gauge — the run's clock.
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('Lantern oil', px, 118);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, px, 126, SIDEBAR - 44, 18, 9); ctx.fill();
  const frac = Math.max(0, g.oil / OIL_MAX);
  const oilGrad = ctx.createLinearGradient(px, 0, px + SIDEBAR - 44, 0);
  oilGrad.addColorStop(0, frac < 0.25 ? '#ff5964' : '#ff9e3d');
  oilGrad.addColorStop(1, '#ffd166');
  ctx.fillStyle = oilGrad;
  if (frac > 0) { roundRect(ctx, px, 126, (SIDEBAR - 44) * frac, 18, 9); ctx.fill(); }
  if (frac < 0.25 && Math.floor(t * 3) % 2 === 0) {
    ctx.fillStyle = '#ff8b93';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('⚠ oil low — find embers!', px, 162);
  }

  const rows = [
    ['⏱  Run time', fmtTime(g.timeRun)],
    ['⏳  This depth', fmtTime(g.timeDepth)],
    ['⭐  Score', g.score.toLocaleString('en-US')],
    ['🔥  Embers here', `${g.embersDepthTaken} / ${g.embersTotal}`],
    ['🗝  Brass key', g.maze.keyCell ? (g.hasKey ? 'held ✓' : 'hidden…') : 'not needed'],
    ['✎  Chalk marks', `${g.chalk.size} dropped`],
    ['👁  Map explored', `${Math.round(100 * g.exploredFloor / Math.max(1, g.totalFloor))}%`],
    ['🏆  Best score', Math.max(g.best, g.score).toLocaleString('en-US')],
  ];
  const compact = H < 780;
  let ry = compact ? 184 : 192;
  ctx.font = `${compact ? 14.5 : 16}px Georgia, serif`;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#9fc3d8';
    ctx.fillText(label, px, ry);
    ctx.fillStyle = '#fff7e0';
    ctx.textAlign = 'right';
    ctx.fillText(value, W - 22, ry);
    ctx.textAlign = 'left';
    ry += compact ? 21 : 27;
  }

  ctx.fillStyle = '#ffe3b3';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('Map — fills as you explore', px, ry + 8);
  const mapW = SIDEBAR - 44;
  const mapH = Math.min(compact ? 128 : 238, mapW * g.maze.rows / g.maze.cols);
  drawMinimap(ctx, g, px, ry + 20, mapW, mapH);

  const ly = ry + 20 + mapH + (compact ? 28 : 34);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = `${compact ? 12 : 13.5}px Georgia, serif`;
  const lines = [
    'WASD / arrows — walk      Shift — dash',
    'Click a corridor — walk there',
    'C or right-click — chalk mark',
    'P pause · H help · M mute · R restart',
    'Reach the golden portal. Oil is time:',
    'embers refill it, sentinels burn it.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, px, ly + i * (compact ? 16 : 20)));
}

function drawMazeView(ctx, W, H, g, t) {
  const viewW = W - SIDEBAR;
  const { maze, theme } = g;
  ctx.fillStyle = theme.fog;
  ctx.fillRect(0, 0, viewW, H);
  const worldW = maze.cols * TILE, worldH = maze.rows * TILE;
  let camX = g.player.x * TILE - viewW / 2;
  let camY = g.player.y * TILE - H / 2;
  if (!g.centerCam) {
    camX = worldW <= viewW ? (worldW - viewW) / 2 : Math.max(0, Math.min(worldW - viewW, camX));
    camY = worldH <= H ? (worldH - H) / 2 : Math.max(0, Math.min(worldH - H, camY));
  }
  if (g.shake > 0) {
    camX += (Math.random() - 0.5) * g.shake * 14;
    camY += (Math.random() - 0.5) * g.shake * 14;
  }
  const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(maze.cols - 1, Math.ceil((camX + viewW) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(maze.rows - 1, Math.ceil((camY + H) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = key(x, y);
      if (!g.explored.has(k)) continue;
      drawCell(ctx, g, x, y, x * TILE - camX, y * TILE - camY, g.visible.has(k));
    }
  }
  drawItems(ctx, g, camX, camY, t);
  for (const s of g.sentinels) drawSentinel(ctx, g, s, camX, camY, t);
  drawKeeper(ctx, g, camX, camY, t);

  // Lantern light: warm pool around the keeper, darkness beyond.
  const px = g.player.x * TILE - camX, py = g.player.y * TILE - camY;
  const radius = TILE * (2.7 + 3.3 * Math.max(0.12, g.oil / OIL_MAX)) * (1 + Math.sin(t * 7) * 0.015);
  const dark = ctx.createRadialGradient(px, py, radius * 0.4, px, py, radius);
  dark.addColorStop(0, 'rgba(2,6,12,0)');
  dark.addColorStop(0.74, 'rgba(2,6,12,0.2)');
  dark.addColorStop(1, 'rgba(2,6,12,0.72)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, viewW, H);
  glowDot(ctx, px, py, radius * 0.72, 'rgba(255,180,80,0.20)');

  // Particles and floating score text ride above the darkness.
  for (const p of g.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * TILE - camX, p.y * TILE - camY, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.font = '700 17px Georgia, serif';
    ctx.fillText(f.text, f.x * TILE - camX, f.y * TILE - camY);
    ctx.restore();
  }

  // Exit compass: a golden arrow at the lantern's edge pointing home.
  const dx = maze.exit[0] + 0.5 - g.player.x, dy = maze.exit[1] + 0.5 - g.player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 3.2 && g.mode === 'play') {
    const ang = Math.atan2(dy, dx);
    const ax = px + Math.cos(ang) * 74, ay = py + Math.sin(ang) * 74;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255,209,102,0.92)';
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,227,179,0.9)';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText(`${Math.round(dist)}`, ax, ay + 24);
  }

  if (g.messageT > 0 && g.message) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, g.messageT);
    ctx.font = '700 24px Georgia, serif';
    const w = ctx.measureText(g.message).width + 44;
    ctx.fillStyle = 'rgba(6,16,26,0.88)';
    roundRect(ctx, viewW / 2 - w / 2, 26, w, 46, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,71,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffe3b3';
    ctx.fillText(g.message, viewW / 2, 57);
    ctx.restore();
  }
  return { camX, camY, viewW };
}

function overlayPanel(ctx, W, H, title, lines, accent = '#ffb347') {
  const viewW = W - SIDEBAR;
  ctx.fillStyle = 'rgba(3,9,16,0.72)';
  ctx.fillRect(0, 0, viewW, H);
  const pw = Math.min(640, viewW - 60), ph = Math.min(H - 90, 150 + lines.length * 30);
  const x = viewW / 2 - pw / 2, y = H / 2 - ph / 2 - 30;
  ctx.fillStyle = 'rgba(8,22,34,0.96)';
  roundRect(ctx, x, y, pw, ph, 18); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText(title, viewW / 2, y + 64);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#cfe6f2';
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 112 + i * 30));
}

export function drawGame(ctx, W, H, g, t) {
  const view = drawMazeView(ctx, W, H, g, t);
  drawSidebar(ctx, W, H, g, t);
  const viewW = W - SIDEBAR;
  if (g.mode === 'title') {
    ctx.fillStyle = 'rgba(3,9,16,0.55)';
    ctx.fillRect(0, 0, viewW, H);
    ctx.textAlign = 'center';
    glowDot(ctx, viewW / 2, H * 0.3, 190, 'rgba(255,180,80,0.35)');
    ctx.font = '64px Georgia, serif';
    ctx.fillText('🏮', viewW / 2, H * 0.3);
    ctx.fillStyle = '#ffe3b3';
    ctx.font = '700 62px Georgia, serif';
    ctx.fillText('Lantern Deep', viewW / 2, H * 0.3 + 74);
    ctx.fillStyle = '#cfe6f2';
    ctx.font = '19px Georgia, serif';
    ctx.fillText('Eight dark mazes. One lantern. Oil is time —', viewW / 2, H * 0.3 + 112);
    ctx.fillText('gather embers, steal the brass key, outrun the sentinels,', viewW / 2, H * 0.3 + 140);
    ctx.fillText('and reach the golden portal before the light dies.', viewW / 2, H * 0.3 + 168);
    drawButtons(ctx, W, H, g);
  } else if (g.mode === 'help') {
    overlayPanel(ctx, W, H, 'How to play', [
      '🕹  WASD / arrows walk · Shift dashes (burns oil)',
      '🖱  Click any explored corridor to walk there',
      '✎  C or right-click drops a chalk mark on the map',
      '🔥  Embers and flasks refill your lantern oil',
      '🗝  From depth 2, the portal gate needs the brass key',
      '👁  Sentinels patrol; red eyes mean they chase you',
      '💀  A touch burns oil. An empty lantern ends the run',
      '🧭  The golden arrow and map ring mark the way out',
      '🏆  Clear depth 8 to win — leftover oil becomes score',
    ]);
    drawButtons(ctx, W, H, g);
  } else if (g.mode === 'pause') {
    overlayPanel(ctx, W, H, 'Paused', [
      `Depth ${g.depth} · ${g.theme.name}`,
      `Score ${g.score.toLocaleString('en-US')} · time ${fmtTime(g.timeRun)}`,
      'Your lantern waits, patient as stone.',
    ]);
    drawButtons(ctx, W, H, g);
  } else if (g.mode === 'win') {
    overlayPanel(ctx, W, H, '🏆 The Last Lantern Lit', [
      `You crossed all ${FINAL_DEPTH} depths in ${fmtTime(g.timeRun)}.`,
      `Final score ${g.score.toLocaleString('en-US')} · embers ${g.embersTaken}`,
      `Seed ${g.seed} — share it and race a friend.`,
      g.newBest ? '★ New best score! ★' : `Best score ${g.best.toLocaleString('en-US')}`,
    ], '#ffd166');
    drawButtons(ctx, W, H, g);
  } else if (g.mode === 'lose') {
    overlayPanel(ctx, W, H, '🕯 The Light Went Out', [
      `The dark kept you on depth ${g.depth} (${g.theme.name}).`,
      `Score ${g.score.toLocaleString('en-US')} · survived ${fmtTime(g.timeRun)}`,
      `Map explored ${Math.round(100 * g.exploredFloor / Math.max(1, g.totalFloor))}% · embers ${g.embersTaken}`,
      'Wrong turns cost oil — chalk your dead ends next time.',
    ], '#ff5964');
    drawButtons(ctx, W, H, g);
  }
  return view;
}
