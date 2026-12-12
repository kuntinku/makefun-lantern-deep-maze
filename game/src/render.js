// Rendering: the whole maze on one screen, bright enough to read at a
// glance. Corridors are lit floor, walls raised stone, the stairs carry
// a beacon and an EXIT marker, and the sidebar map fills in as you go.
import { VIEW_W, VIEW_H, SIDEBAR_W, FINAL_DEPTH, fmtTime, fmtScore } from './config.js';
import { WALL, key } from './maze.js';

export const PLAY_W = VIEW_W - SIDEBAR_W;

export function layout(g) {
  const tile = Math.min((PLAY_W - 36) / g.level.cols, (VIEW_H - 92) / g.level.rows);
  return {
    tile,
    ox: (PLAY_W - tile * g.level.cols) / 2,
    oy: 64 + (VIEW_H - 92 - tile * g.level.rows) / 2,
  };
}

export function buttonRects(g) {
  const cx = PLAY_W / 2;
  if (g.screen === 'title') {
    return [
      { id: 'daily', label: '▶  Descend — daily seed', x: cx - 190, y: 452, w: 380, h: 56, primary: true },
      { id: 'random', label: '🎲  Random run', x: cx - 190, y: 522, w: 380, h: 52 },
      { id: 'help', label: '📖  How to play', x: cx - 190, y: 588, w: 380, h: 52 },
    ];
  }
  if (g.screen === 'win' || g.screen === 'lose') {
    return [
      { id: 'daily', label: '🏮  Descend again', x: cx - 190, y: 556, w: 380, h: 56, primary: true },
      { id: 'random', label: '🎲  Random run', x: cx - 190, y: 626, w: 380, h: 52 },
    ];
  }
  return [];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, cx, cy, text, fill, ink) {
  ctx.font = '700 13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = fill;
  rr(ctx, cx - w / 2, cy - 11, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
}

function drawMaze(ctx, g, now) {
  const { level } = g;
  const spec = level.spec;
  const { tile, ox, oy } = layout(g);
  const px = (tx) => ox + tx * tile;
  const py = (ty) => oy + ty * tile;

  // Floor and walls.
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const X = px(x), Y = py(y);
      if (level.grid[y][x] === WALL) {
        ctx.fillStyle = spec.wall;
        ctx.fillRect(X, Y, tile + 0.5, tile + 0.5);
        ctx.fillStyle = spec.wallTop;
        ctx.fillRect(X + 1.5, Y + 1.5, tile - 3, Math.max(4, tile * 0.34));
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(X + 1.5, Y + 1.5, tile - 3, 2.5);
      } else {
        ctx.fillStyle = (x + y) % 2 ? spec.floor : spec.floorAlt;
        ctx.fillRect(X, Y, tile + 0.5, tile + 0.5);
        ctx.fillStyle = 'rgba(90,60,20,0.10)';
        ctx.fillRect(X, Y + tile - 2.5, tile, 2.5);
      }
    }
  }

  // Chalk marks the player dropped at junctions.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(2, tile * 0.09);
  ctx.lineCap = 'round';
  for (const k of g.chalk) {
    const [x, y] = k.split(',').map(Number);
    const cx = px(x + 0.5), cy = py(y + 0.5), r = tile * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  // Embers and oil flasks.
  for (const k of level.embers) {
    const [x, y] = k.split(',').map(Number);
    const cx = px(x + 0.5), cy = py(y + 0.5) + Math.sin(now / 320 + x * 1.7 + y) * tile * 0.05;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.55);
    glow.addColorStop(0, 'rgba(255,190,80,0.85)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, tile * 0.55, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(cx, cy, tile * 0.16, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(cx - tile * 0.05, cy - tile * 0.05, tile * 0.07, 0, 6.29); ctx.fill();
  }
  for (const k of level.flasks) {
    const [x, y] = k.split(',').map(Number);
    const cx = px(x + 0.5), cy = py(y + 0.5);
    ctx.fillStyle = '#39c2d7';
    rr(ctx, cx - tile * 0.16, cy - tile * 0.1, tile * 0.32, tile * 0.42, tile * 0.12); ctx.fill();
    ctx.fillStyle = '#1d7f92';
    ctx.fillRect(cx - tile * 0.09, cy - tile * 0.3, tile * 0.18, tile * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(cx - tile * 0.1, cy - tile * 0.02, tile * 0.09, tile * 0.26);
  }

  // Dim what the lantern has not mapped yet — readable, but clearly dark.
  ctx.fillStyle = 'rgba(8,10,28,0.46)';
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (!g.explored.has(key(x, y))) ctx.fillRect(px(x), py(y), tile + 0.5, tile + 0.5);
    }
  }

  // The stairs out, with a beacon so the way out is never in doubt.
  const [ex, ey] = level.exit;
  const ecx = px(ex + 0.5), ecy = py(ey + 0.5);
  const beam = ctx.createLinearGradient(0, ecy - tile * 3.2, 0, ecy);
  beam.addColorStop(0, 'rgba(255,224,130,0)');
  beam.addColorStop(1, 'rgba(255,224,130,0.55)');
  ctx.fillStyle = beam;
  ctx.fillRect(ecx - tile * 0.34, ecy - tile * 3.2, tile * 0.68, tile * 3.2);
  ctx.fillStyle = '#123f2e';
  rr(ctx, ecx - tile * 0.46, ecy - tile * 0.46, tile * 0.92, tile * 0.92, tile * 0.14); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  rr(ctx, ecx - tile * 0.46, ecy - tile * 0.46, tile * 0.92, tile * 0.92, tile * 0.14); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = ['#ffe9a3', '#ffd166', '#f4b942', '#d98e2b'][i];
    const w = tile * (0.72 - i * 0.13);
    ctx.fillRect(ecx - w / 2, ecy - tile * 0.34 + i * tile * 0.19, w, tile * 0.15);
  }
  const pulse = 1 + Math.sin(now / 260) * 0.08;
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ecx, ecy, tile * 0.62 * pulse, 0, 6.29); ctx.stroke();
  if (!g.gateOpen) {
    // Brass gate bars over the stairs until the key turns.
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = Math.max(3, tile * 0.1);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(ecx + i * tile * 0.26, ecy - tile * 0.44);
      ctx.lineTo(ecx + i * tile * 0.26, ecy + tile * 0.44);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a1d';
    ctx.beginPath(); ctx.arc(ecx, ecy, tile * 0.15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(ecx, ecy - tile * 0.03, tile * 0.06, 0, 6.29); ctx.fill();
  }
  pill(ctx, ecx, ecy - tile * 0.85, g.gateOpen ? '★ EXIT OPEN' : '🔒 EXIT', '#ffd166', '#3a2403');

  // The brass key, glowing in its dead end.
  if (!g.hasKey && !g.gateOpen) {
    const [kx, ky] = level.keyTile;
    const kcx = px(kx + 0.5), kcy = py(ky + 0.5) + Math.sin(now / 300) * tile * 0.06;
    const glow = ctx.createRadialGradient(kcx, kcy, 1, kcx, kcy, tile * 0.9);
    glow.addColorStop(0, 'rgba(255,220,120,0.9)');
    glow.addColorStop(1, 'rgba(255,190,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(kcx, kcy, tile * 0.9, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b97e1e';
    ctx.lineWidth = Math.max(3.5, tile * 0.13);
    ctx.beginPath(); ctx.arc(kcx - tile * 0.14, kcy - tile * 0.08, tile * 0.17, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kcx - tile * 0.02, kcy + tile * 0.02);
    ctx.lineTo(kcx + tile * 0.3, kcy + tile * 0.3);
    ctx.stroke();
    ctx.lineWidth = Math.max(3, tile * 0.1);
    ctx.beginPath();
    ctx.moveTo(kcx + tile * 0.18, kcy + tile * 0.3);
    ctx.lineTo(kcx + tile * 0.3, kcy + tile * 0.16);
    ctx.stroke();
    pill(ctx, kcx, kcy - tile * 0.78, '🗝 KEY', '#fff3c4', '#5a3a05');
  }

  // Sentinels: magenta wraiths with burning eyes.
  for (const s of level.sentinels) {
    const cx = px(s.x), cy = py(s.y) + Math.sin(now / 240 + s.phase) * tile * 0.05;
    const chasing = s.mode === 'chase';
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.8);
    glow.addColorStop(0, chasing ? 'rgba(255,60,80,0.55)' : 'rgba(200,60,160,0.4)');
    glow.addColorStop(1, 'rgba(200,60,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, tile * 0.8, 0, 6.29); ctx.fill();
    ctx.fillStyle = chasing ? '#c81e4a' : '#8e2a72';
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.08, tile * 0.34, Math.PI, 0);
    for (let i = 0; i <= 4; i++) {
      const fx = cx - tile * 0.34 + i * tile * 0.17;
      ctx.lineTo(fx, cy + tile * (i % 2 ? 0.22 : 0.4));
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(cx - tile * 0.13, cy - tile * 0.12, tile * 0.065, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + tile * 0.13, cy - tile * 0.12, tile * 0.065, 0, 6.29); ctx.fill();
    if (chasing) pill(ctx, cx, cy - tile * 0.72, '!', '#ff4757', '#ffffff');
  }

  // The lantern-bearer.
  const p = g.player;
  const pcx = px(p.x), pcy = py(p.y);
  const bob = p.moving ? Math.abs(Math.sin(now / 90)) * tile * 0.06 : 0;
  const halo = ctx.createRadialGradient(pcx, pcy, 2, pcx, pcy, tile * 2.6);
  halo.addColorStop(0, 'rgba(255,214,120,0.5)');
  halo.addColorStop(1, 'rgba(255,180,70,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(pcx, pcy, tile * 2.6, 0, 6.29); ctx.fill();
  if (!(p.invuln > 0 && Math.floor(now / 110) % 2)) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(pcx, pcy + tile * 0.36, tile * 0.3, tile * 0.12, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#274b8f';
    ctx.beginPath();
    ctx.arc(pcx, pcy - bob, tile * 0.36, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(pcx + tile * 0.3, pcy + tile * 0.38 - bob);
    ctx.lineTo(pcx - tile * 0.3, pcy + tile * 0.38 - bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(pcx, pcy - tile * 0.14 - bob, tile * 0.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1d3566';
    ctx.beginPath(); ctx.arc(pcx, pcy - tile * 0.24 - bob, tile * 0.23, Math.PI, 0); ctx.fill();
    // Lantern in hand, toward facing.
    const lx = pcx + p.faceX * tile * 0.42, ly = pcy + tile * 0.12 - bob;
    ctx.fillStyle = '#5a3a05';
    rr(ctx, lx - tile * 0.13, ly - tile * 0.17, tile * 0.26, tile * 0.36, tile * 0.06); ctx.fill();
    ctx.fillStyle = '#ffd166';
    rr(ctx, lx - tile * 0.09, ly - tile * 0.12, tile * 0.18, tile * 0.26, tile * 0.04); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(pcx, pcy - bob, tile * 0.46, 0, 6.29); ctx.stroke();
  }

  // Particles.
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(px(pt.x), py(pt.y), pt.size * tile, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Click-to-move destination marker.
  if (g.moveTarget) {
    const mx = px(g.moveTarget[0] + 0.5), my = py(g.moveTarget[1] + 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(mx, my, tile * (0.3 + 0.08 * Math.sin(now / 140)), 0, 6.29); ctx.stroke();
  }
}

function drawSidebar(ctx, g) {
  const x0 = PLAY_W;
  const spec = g.level.spec;
  const grad = ctx.createLinearGradient(x0, 0, VIEW_W, VIEW_H);
  grad.addColorStop(0, '#141b33');
  grad.addColorStop(1, '#0a0f22');
  ctx.fillStyle = grad;
  ctx.fillRect(x0, 0, SIDEBAR_W, VIEW_H);
  ctx.fillStyle = spec.accent;
  ctx.fillRect(x0, 0, 4, VIEW_H);
  const X = x0 + 26;
  const W = SIDEBAR_W - 52;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#ffb454';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('🏮 LANTERN DEEP', X, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 31px Georgia, serif';
  ctx.fillText('Depth ' + g.depth + ' of ' + FINAL_DEPTH, X, 76);
  ctx.fillStyle = '#aebadd';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(spec.name, X, 100);

  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('❤️'.repeat(Math.max(0, g.hearts)) + '🖤'.repeat(Math.max(0, 3 - g.hearts)), X, 138);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(fmtScore(g.score), X + W, 136);
  ctx.fillStyle = '#8fa0c8';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('S C O R E', X + W, 152);
  ctx.textAlign = 'left';

  // Time and lantern oil: the run is timed and counted, up front.
  ctx.fillStyle = '#8fa0c8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('⏱ TIME', X, 182);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(fmtTime(g.time), X + 74, 184);
  ctx.textAlign = 'right';
  ctx.fillStyle = g.oil < 20 ? '#ff6b6b' : '#ffd166';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(Math.ceil(g.oil) + 's oil', X + W, 184);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa0c8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', X, 208);
  ctx.fillStyle = '#232c4d';
  rr(ctx, X, 216, W, 16, 8); ctx.fill();
  const frac = Math.max(0, Math.min(1, g.oil / g.oilMax));
  const oilGrad = ctx.createLinearGradient(X, 0, X + W, 0);
  oilGrad.addColorStop(0, g.oil < 20 ? '#ff6b6b' : '#ff9d2e');
  oilGrad.addColorStop(1, '#ffd166');
  ctx.fillStyle = oilGrad;
  if (frac > 0.01) { rr(ctx, X, 216, Math.max(16, W * frac), 16, 8); ctx.fill(); }

  // Objective checklist.
  ctx.fillStyle = '#8fa0c8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', X, 262);
  const rows = [
    [g.hasKey || g.gateOpen, 'Find the brass key 🗝'],
    [g.gateOpen, 'Open the gate, reach the EXIT ★'],
    [g.embersGot > 0, 'Embers gathered: ' + g.embersGot],
  ];
  rows.forEach(([done, label], i) => {
    ctx.fillStyle = done ? '#7ee787' : '#e8ecfa';
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillText((done ? '✓ ' : '• ') + label, X, 288 + i * 26);
  });

  // The map that fills as you go.
  ctx.fillStyle = '#8fa0c8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('MAP — FILLS AS YOU EXPLORE', X, 384);
  const mapX = X, mapY = 394, mapW = W, mapH = 196;
  ctx.fillStyle = '#0d1330';
  rr(ctx, mapX, mapY, mapW, mapH, 12); ctx.fill();
  ctx.strokeStyle = '#2c3866';
  ctx.lineWidth = 2;
  rr(ctx, mapX, mapY, mapW, mapH, 12); ctx.stroke();
  const mt = Math.min((mapW - 16) / g.level.cols, (mapH - 16) / g.level.rows);
  const mox = mapX + (mapW - mt * g.level.cols) / 2;
  const moy = mapY + (mapH - mt * g.level.rows) / 2;
  for (let y = 0; y < g.level.rows; y++) {
    for (let x = 0; x < g.level.cols; x++) {
      if (!g.explored.has(key(x, y))) continue;
      ctx.fillStyle = g.level.grid[y][x] === WALL ? '#46589e' : '#c8d4ff';
      ctx.fillRect(mox + x * mt, moy + y * mt, mt + 0.4, mt + 0.4);
    }
  }
  const [ex, ey] = g.level.exit;
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 ' + Math.max(13, mt * 1.5) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', mox + (ex + 0.5) * mt, moy + (ey + 0.72) * mt);
  if (!g.hasKey && !g.gateOpen && g.explored.has(key(g.level.keyTile[0], g.level.keyTile[1]))) {
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(mox + (g.level.keyTile[0] + 0.5) * mt, moy + (g.level.keyTile[1] + 0.5) * mt, Math.max(3.5, mt * 0.42), 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mox + g.player.x * mt, moy + g.player.y * mt, Math.max(4, mt * 0.45), 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#ffb454';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mox + g.player.x * mt, moy + g.player.y * mt, Math.max(4, mt * 0.45), 0, 6.29);
  ctx.stroke();
  ctx.textAlign = 'left';

  ctx.fillStyle = '#aebadd';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText('Seed: ' + g.seedLabel + '   ·   Best: ' + fmtScore(g.best), X, 622);
  ctx.fillStyle = '#7c8cbb';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move · Shift — dash', X, 652);
  ctx.fillText('Click — walk there · C — chalk mark', X, 674);
  ctx.fillText('P — pause · H — help · M — ' + (g.muted ? 'unmute' : 'mute'), X, 696);
}

function drawButtons(ctx, g, now) {
  for (const b of buttonRects(g)) {
    const hover = g.hoverButton === b.id;
    ctx.fillStyle = b.primary ? (hover ? '#ffc46b' : '#ffb454') : (hover ? '#26325e' : '#1a2347');
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = b.primary ? '#ffe1a8' : '#46589e';
    ctx.lineWidth = 2;
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
    ctx.fillStyle = b.primary ? '#3a2403' : '#e8ecfa';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  ctx.textBaseline = 'alphabetic';
}

function shadePlayfield(ctx, alpha) {
  ctx.fillStyle = 'rgba(6,8,24,' + alpha + ')';
  ctx.fillRect(0, 0, PLAY_W, VIEW_H);
}

export function drawGame(ctx, g, now) {
  const spec = g.level.spec;
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, spec.bg);
  bg.addColorStop(1, '#070b1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawMaze(ctx, g, now);
  ctx.restore();

  // Depth banner over the playfield.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(7,11,28,0.72)';
  rr(ctx, 18, 14, 430, 40, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Depth ' + g.depth + ' — ' + spec.name, 34, 41);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('⏱ ' + fmtTime(g.time) + '   ★ ' + fmtScore(g.score), PLAY_W - 24, 41);
  ctx.textAlign = 'left';

  if (g.message && now < g.messageUntil && g.screen === 'play') {
    ctx.font = '600 18px system-ui, sans-serif';
    const w = ctx.measureText(g.message).width + 44;
    ctx.fillStyle = 'rgba(7,11,28,0.85)';
    rr(ctx, (PLAY_W - w) / 2, VIEW_H - 62, w, 42, 21); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)';
    ctx.lineWidth = 1.5;
    rr(ctx, (PLAY_W - w) / 2, VIEW_H - 62, w, 42, 21); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.textAlign = 'center';
    ctx.fillText(g.message, PLAY_W / 2, VIEW_H - 35);
    ctx.textAlign = 'left';
  }

  drawSidebar(ctx, g);

  if (g.screen === 'title') {
    shadePlayfield(ctx, 0.45);
    ctx.textAlign = 'center';
    ctx.font = '64px system-ui, sans-serif';
    ctx.fillText('🏮', PLAY_W / 2, 150);
    ctx.fillStyle = '#ffe9a3';
    ctx.font = '800 76px Georgia, serif';
    ctx.fillText('Lantern Deep', PLAY_W / 2, 228);
    ctx.fillStyle = '#e8ecfa';
    ctx.font = 'italic 21px Georgia, serif';
    ctx.fillText('Eight mazes below the world. One lantern. Mind the oil.', PLAY_W / 2, 268);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = '#c8d4ff';
    ctx.fillText('Find the brass key 🗝, open the gate, reach the EXIT ★ on every depth.', PLAY_W / 2, 316);
    ctx.fillText('Gather embers, sip oil flasks, chalk your turns —', PLAY_W / 2, 346);
    ctx.fillText('and do not let the sentinels catch you in the dark.', PLAY_W / 2, 376);
    drawButtons(ctx, g, now);
    ctx.fillStyle = '#aebadd';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Best score so far: ' + fmtScore(g.best), PLAY_W / 2, 676);
    ctx.textAlign = 'left';
  }

  if (g.screen === 'win' || g.screen === 'lose') {
    shadePlayfield(ctx, 0.55);
    const win = g.screen === 'win';
    ctx.textAlign = 'center';
    ctx.font = '58px system-ui, sans-serif';
    ctx.fillText(win ? '🌅' : '🕯️', PLAY_W / 2, 128);
    ctx.fillStyle = win ? '#ffe9a3' : '#ffb3b3';
    ctx.font = '800 56px Georgia, serif';
    ctx.fillText(win ? 'You reached the dawn' : 'The lantern went out', PLAY_W / 2, 196);
    ctx.fillStyle = '#e8ecfa';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(win
      ? 'Eight depths below the world, the Lantern Heart opens — and lets you go.'
      : g.loseReason || 'The dark keeps its maze this time.', PLAY_W / 2, 232);
    const r = g.result || {};
    const lines = [
      ['Depth reached', (r.depth || g.depth) + ' of ' + FINAL_DEPTH],
      ['Embers gathered', String(r.embers ?? g.embersGot)],
      ['Time', fmtTime(r.time ?? g.time)],
      ['Spare oil bonus', '+' + fmtScore(r.oilBonus || 0)],
      ['Hearts bonus', '+' + fmtScore(r.heartBonus || 0)],
      ['Speed bonus', '+' + fmtScore(r.speedBonus || 0)],
    ];
    ctx.font = '600 20px system-ui, sans-serif';
    lines.forEach(([label, value], i) => {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#aebadd';
      ctx.fillText(label, PLAY_W / 2 - 24, 288 + i * 36);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(value, PLAY_W / 2 + 24, 288 + i * 36);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 46px system-ui, sans-serif';
    ctx.fillText(fmtScore(g.score) + ' points', PLAY_W / 2, 536);
    if (g.newBest) {
      ctx.fillStyle = '#7ee787';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillText('★ New best score ★', PLAY_W / 2, 496);
    }
    drawButtons(ctx, g, now);
    ctx.textAlign = 'left';
  }

  if (g.help) {
    shadePlayfield(ctx, 0.72);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a3';
    ctx.font = '800 40px Georgia, serif';
    ctx.fillText('How to play', PLAY_W / 2, 130);
    ctx.fillStyle = '#e8ecfa';
    ctx.font = '600 19px system-ui, sans-serif';
    const lines = [
      '🗝  Find the brass key — it hides in a far dead end.',
      '🔒  The gate guards the EXIT stairs. Key in hand, walk up and it opens.',
      '🏮  Lantern oil drains as you explore. Blue flasks refill it.',
      '🔥  Embers are worth 60 points each. Detours pay, if you have the oil.',
      '👁  Sentinels patrol, then chase on sight. A catch costs a heart.',
      '✕  Press C to chalk a junction you have tried.',
      '🖱  Click any corridor and you will walk there. Shift dashes (burns oil).',
      '⏱  Eight depths, each larger and hungrier. Beat the clock, keep the flame.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, PLAY_W / 2, 196 + i * 44));
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('Press H or click to return', PLAY_W / 2, 590);
    ctx.textAlign = 'left';
  }

  if (g.paused && g.screen === 'play') {
    shadePlayfield(ctx, 0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a3';
    ctx.font = '800 52px Georgia, serif';
    ctx.fillText('Paused', PLAY_W / 2, 340);
    ctx.fillStyle = '#e8ecfa';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('The lantern waits. Press P to keep descending.', PLAY_W / 2, 386);
    ctx.textAlign = 'left';
  }
}
