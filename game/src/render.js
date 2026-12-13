// BRAMBLELIGHT renderer: pseudo-3D hedges, stone-slab paths, big garden
// characters, golden exit arch, parchment sidebar with the filling map.
'use strict';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function mazeView(G) {
  const ts = Math.min(MAZE_W / G.maze.W, VIEW_H / G.maze.H);
  return { ts, ox: (MAZE_W - ts * G.maze.W) / 2, oy: (VIEW_H - ts * G.maze.H) / 2 };
}
function fmtTime(s) { const m = (s / 60) | 0, ss = (s % 60) | 0; return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); }
function pill(ctx, cx, cy, text, bg, fg, size) {
  ctx.font = '800 ' + (size || 13) + 'px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 18, h = (size || 13) + 9;
  ctx.fillStyle = 'rgba(60,40,10,0.35)'; rr(ctx, cx - w / 2, cy - h / 2 + 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = bg; rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
}
function heart(ctx, cx, cy, s, filled) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.3, cy, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.3, cy, cx, cy + s * 0.85);
  ctx.fillStyle = filled ? '#e63950' : '#d8cbb2'; ctx.fill();
  ctx.strokeStyle = filled ? '#a11c30' : '#b8a888'; ctx.lineWidth = 1.5; ctx.stroke();
  if (filled) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(cx - s * 0.35, cy - s * 0.35, s * 0.22, s * 0.14, -0.6, 0, 7); ctx.fill(); }
}

function drawHedge(ctx, x, y, ts, pal, tx, ty) {
  const lift = ts * 0.30;
  ctx.fillStyle = 'rgba(70,50,20,0.28)';
  rr(ctx, x + 2, y + ts - lift * 0.55, ts - 2, lift * 0.7, 5); ctx.fill();
  ctx.fillStyle = pal.hedgeSide;                       // shaded side face
  rr(ctx, x + 1, y + ts - lift - 2, ts - 2, lift + 2, 4); ctx.fill();
  ctx.fillStyle = pal.hedgeTop;                        // leafy top face
  rr(ctx, x - 0.5, y - lift * 0.55, ts + 1, ts - lift * 0.35, ts * 0.30); ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,20,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i < 4; i++) {                        // leaf clumps
    const hx = x + ts * (0.18 + tileHash(tx, ty, i) * 0.64);
    const hy = y - lift * 0.4 + ts * (0.16 + tileHash(tx, ty, i + 9) * 0.5);
    ctx.fillStyle = i % 2 ? pal.leaf : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(hx, hy, ts * (0.13 + tileHash(tx, ty, i + 20) * 0.1), 0, 7); ctx.fill();
  }
  if (tileHash(tx, ty, 77) < 0.34) {                   // flower dots
    for (let i = 0; i < 3; i++) {
      const fx = x + ts * (0.2 + tileHash(tx, ty, 80 + i) * 0.6);
      const fy = y + ts * (0.05 + tileHash(tx, ty, 90 + i) * 0.45);
      ctx.fillStyle = pal.flower; ctx.beginPath(); ctx.arc(fx, fy, Math.max(2, ts * 0.075), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(fx, fy, Math.max(1, ts * 0.032), 0, 7); ctx.fill();
    }
  }
}
function drawSlab(ctx, x, y, ts, pal, tx, ty) {
  ctx.fillStyle = (tx + ty) % 2 ? pal.pathA : pal.pathB;
  ctx.fillRect(x, y, ts + 0.5, ts + 0.5);
  ctx.strokeStyle = pal.grout; ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, ts - 3, ts - 3);
  if (tileHash(tx, ty, 5) < 0.3) {
    ctx.fillStyle = 'rgba(160,130,80,0.20)';
    ctx.beginPath(); ctx.ellipse(x + ts * tileHash(tx, ty, 6), y + ts * tileHash(tx, ty, 7), ts * 0.16, ts * 0.08, 0.4, 0, 7); ctx.fill();
  }
  if (tileHash(tx, ty, 11) < 0.12) {                   // a brave little sprout
    ctx.strokeStyle = '#5da24e'; ctx.lineWidth = 1.6;
    const sx = x + ts * 0.8, sy = y + ts * 0.85;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx - 3, sy - 6, sx - 6, sy - 7);
    ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 3, sy - 7, sx + 6, sy - 8); ctx.stroke();
  }
}
function glow(ctx, cx, cy, r, color, alpha) {
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,220,100,0)');
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.restore();
}
function drawExit(ctx, cx, cy, ts, t, unlocked) {
  glow(ctx, cx, cy, ts * 2.1, 'rgba(255,205,60,0.95)', 0.55 + Math.sin(t * 3) * 0.12);
  const w = ts * 1.25, h = ts * 1.55, base = cy + ts * 0.52;
  ctx.fillStyle = 'rgba(90,60,10,0.30)'; ctx.beginPath(); ctx.ellipse(cx, base + 3, w * 0.55, ts * 0.16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a12';
  rr(ctx, cx - w / 2, base - h, ts * 0.20, h, 4); ctx.fill();
  rr(ctx, cx + w / 2 - ts * 0.20, base - h, ts * 0.20, h, 4); ctx.fill();
  const grad = ctx.createLinearGradient(cx, base - h, cx, base);
  grad.addColorStop(0, '#ffe27a'); grad.addColorStop(1, '#d99a16');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, base - h + ts * 0.18, w / 2, Math.PI, 0); ctx.lineTo(cx + w / 2, base - h + ts * 0.42);
  ctx.lineTo(cx - w / 2, base - h + ts * 0.42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 2; ctx.stroke();
  if (!unlocked) {                                     // locked gate bars
    ctx.strokeStyle = '#6b4a1f'; ctx.lineWidth = Math.max(2, ts * 0.07);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx + i * ts * 0.26, base - h + ts * 0.42); ctx.lineTo(cx + i * ts * 0.26, base); ctx.stroke(); }
    ctx.fillStyle = '#f4b41a'; rr(ctx, cx - ts * 0.17, base - ts * 0.62, ts * 0.34, ts * 0.30, 4); ctx.fill();
    ctx.strokeStyle = '#8a5a12'; ctx.stroke();
    ctx.fillStyle = '#5c3d08'; ctx.beginPath(); ctx.arc(cx, base - ts * 0.48, ts * 0.055, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,250,210,0.85)';
    ctx.beginPath(); ctx.ellipse(cx, base - ts * 0.35, ts * 0.30, ts * 0.42, 0, 0, 7); ctx.fill();
  }
  pill(ctx, Math.max(70, Math.min(MAZE_W - 70, cx)), Math.max(20, base - h - ts * 0.34 + Math.sin(t * 2.4) * 2), unlocked ? 'EXIT — OPEN!' : 'EXIT', '#f4b41a', '#4a2f00', 15);
}
function drawKey(ctx, cx, cy, ts, t) {
  const bob = Math.sin(t * 3.2) * ts * 0.08;
  glow(ctx, cx, cy + bob, ts * 1.15, 'rgba(255,215,80,0.95)', 0.6);
  ctx.save(); ctx.translate(cx, cy + bob); ctx.rotate(-0.6 + Math.sin(t * 2) * 0.12);
  ctx.strokeStyle = '#d99a16'; ctx.lineWidth = ts * 0.13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-ts * 0.22, 0, ts * 0.20, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-ts * 0.04, 0); ctx.lineTo(ts * 0.42, 0); ctx.stroke();
  ctx.lineWidth = ts * 0.10;
  ctx.beginPath(); ctx.moveTo(ts * 0.28, 0); ctx.lineTo(ts * 0.28, ts * 0.20);
  ctx.moveTo(ts * 0.42, 0); ctx.lineTo(ts * 0.42, ts * 0.26); ctx.stroke();
  ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = ts * 0.05;
  ctx.beginPath(); ctx.arc(-ts * 0.22, 0, ts * 0.20, 3.4, 5.4); ctx.stroke();
  ctx.restore();
  pill(ctx, Math.max(34, cx), Math.max(20, cy - ts * 0.78 + bob), 'KEY', '#f4b41a', '#4a2f00', 13);
}
function drawSeed(ctx, cx, cy, ts, t, i) {
  const bob = Math.sin(t * 3 + i * 1.7) * ts * 0.06;
  glow(ctx, cx, cy + bob, ts * 0.62, 'rgba(255,200,60,0.9)', 0.5);
  ctx.strokeStyle = '#e8a013'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + t * 0.7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * ts * 0.20, cy + bob + Math.sin(a) * ts * 0.20);
    ctx.lineTo(cx + Math.cos(a) * ts * 0.30, cy + bob + Math.sin(a) * ts * 0.30); ctx.stroke();
  }
  ctx.fillStyle = '#ffcf3e'; ctx.beginPath(); ctx.arc(cx, cy + bob, ts * 0.19, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c47f08'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx - ts * 0.06, cy + bob - ts * 0.06, ts * 0.06, 0, 7); ctx.fill();
}
function drawFlask(ctx, cx, cy, ts, t) {
  const bob = Math.sin(t * 2.6 + cx) * ts * 0.05;
  glow(ctx, cx, cy + bob, ts * 0.6, 'rgba(90,190,255,0.9)', 0.45);
  ctx.fillStyle = '#2b7fd4'; rr(ctx, cx - ts * 0.16, cy - ts * 0.05 + bob, ts * 0.32, ts * 0.42, ts * 0.12); ctx.fill();
  ctx.fillStyle = '#7cc4ff'; rr(ctx, cx - ts * 0.09, cy - ts * 0.28 + bob, ts * 0.18, ts * 0.26, 3); ctx.fill();
  ctx.fillStyle = '#c98a3d'; rr(ctx, cx - ts * 0.11, cy - ts * 0.38 + bob, ts * 0.22, ts * 0.13, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(cx - ts * 0.06, cy + ts * 0.12 + bob, ts * 0.05, ts * 0.12, 0.3, 0, 7); ctx.fill();
}
function drawShearsPickup(ctx, cx, cy, ts, t) {
  const bob = Math.sin(t * 2.8) * ts * 0.05;
  glow(ctx, cx, cy + bob, ts * 0.6, 'rgba(255,160,90,0.9)', 0.45);
  ctx.save(); ctx.translate(cx, cy + bob); ctx.rotate(0.5);
  ctx.strokeStyle = '#d7dde6'; ctx.lineWidth = ts * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-ts * 0.28, -ts * 0.30); ctx.lineTo(ts * 0.10, ts * 0.10);
  ctx.moveTo(ts * 0.28, -ts * 0.30); ctx.lineTo(-ts * 0.10, ts * 0.10); ctx.stroke();
  ctx.strokeStyle = '#e85d2a'; ctx.lineWidth = ts * 0.08;
  ctx.beginPath(); ctx.arc(-ts * 0.20, ts * 0.26, ts * 0.13, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(ts * 0.20, ts * 0.26, ts * 0.13, 0, 7); ctx.stroke();
  ctx.restore();
}
function drawPortal(ctx, cx, cy, ts, t, hue) {
  glow(ctx, cx, cy, ts * 0.95, hue, 0.5);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = hue; ctx.globalAlpha = 0.95 - i * 0.25; ctx.lineWidth = 3 - i * 0.6;
    ctx.beginPath(); ctx.ellipse(cx, cy, ts * (0.42 - i * 0.11), ts * (0.52 - i * 0.12), Math.sin(t * 2 + i) * 0.25, t * (1.6 + i * 0.5), t * (1.6 + i * 0.5) + 4.6); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.10, ts * 0.16, 0, 0, 7); ctx.fill();
}
function drawExplorer(ctx, cx, cy, ts, t, p) {
  const s = ts / 32, bob = p.moving ? Math.abs(Math.sin(t * 11)) * 3 * s : Math.sin(t * 2.2) * 1.2 * s;
  const face = p.face; // -1 left, 1 right
  ctx.fillStyle = 'rgba(70,50,20,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 15 * s, 13 * s, 5 * s, 0, 0, 7); ctx.fill();
  if (p.invuln > 0 && ((t * 10) | 0) % 2 === 0) ctx.globalAlpha = 0.45;
  const step = p.moving ? Math.sin(t * 11) * 6 * s : 0;
  ctx.fillStyle = '#5b3a1e'; // boots
  rr(ctx, cx - 9 * s + step, cy + 8 * s - bob * 0.3, 8 * s, 8 * s, 3 * s); ctx.fill();
  rr(ctx, cx + 2 * s - step, cy + 8 * s - bob * 0.3, 8 * s, 8 * s, 3 * s); ctx.fill();
  ctx.fillStyle = '#8a5a2b'; // backpack
  rr(ctx, cx - face * 13 * s - 5 * s, cy - 8 * s - bob, 11 * s, 16 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#0e7c86'; // teal coat
  rr(ctx, cx - 10 * s, cy - 10 * s - bob, 20 * s, 20 * s, 7 * s); ctx.fill();
  ctx.fillStyle = '#0a5c64'; rr(ctx, cx - 10 * s, cy + 2 * s - bob, 20 * s, 8 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#f4b41a'; ctx.fillRect(cx - 1.5 * s, cy - 8 * s - bob, 3 * s, 14 * s); // coat trim
  ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; // arms
  ctx.beginPath(); ctx.moveTo(cx - 9 * s, cy - 6 * s - bob); ctx.lineTo(cx - 14 * s, cy + 3 * s - bob + step * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 9 * s, cy - 6 * s - bob); ctx.lineTo(cx + 14 * s, cy + 3 * s - bob - step * 0.6); ctx.stroke();
  // red scarf streaming behind
  ctx.fillStyle = '#e63950';
  ctx.beginPath();
  ctx.moveTo(cx - face * 6 * s, cy - 13 * s - bob);
  ctx.quadraticCurveTo(cx - face * 20 * s, cy - 15 * s - bob + Math.sin(t * 6) * 3 * s, cx - face * 25 * s, cy - 7 * s - bob + Math.sin(t * 6 + 1) * 3 * s);
  ctx.quadraticCurveTo(cx - face * 15 * s, cy - 8 * s - bob, cx - face * 5 * s, cy - 8 * s - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffcf9e'; // head
  ctx.beginPath(); ctx.arc(cx, cy - 17 * s - bob, 9 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2118'; // eyes look toward travel
  ctx.beginPath(); ctx.arc(cx + face * 3.5 * s - 3 * s, cy - 17 * s - bob, 1.5 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + face * 3.5 * s + 3 * s, cy - 17 * s - bob, 1.5 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a8642e'; ctx.lineWidth = 1.4 * s;
  ctx.beginPath(); ctx.arc(cx + face * 2 * s, cy - 13.5 * s - bob, 3 * s, 0.3, 2.6); ctx.stroke();
  ctx.fillStyle = 'rgba(255,130,130,0.55)';
  ctx.beginPath(); ctx.arc(cx - 6 * s, cy - 14 * s - bob, 2.4 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 6 * s, cy - 14 * s - bob, 2.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a21'; // explorer hat
  ctx.beginPath(); ctx.ellipse(cx, cy - 24 * s - bob, 15 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  rr(ctx, cx - 8 * s, cy - 34 * s - bob, 16 * s, 11 * s, 5 * s); ctx.fill();
  ctx.fillStyle = '#e63950'; ctx.fillRect(cx - 8 * s, cy - 27 * s - bob, 16 * s, 3.5 * s);
  ctx.globalAlpha = 1;
}
function drawHornet(ctx, cx, cy, ts, t, sentry) {
  const s = ts / 32, hover = Math.sin(t * 7 + sentry.phase) * 3 * s, face = sentry.face;
  ctx.fillStyle = 'rgba(70,50,20,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 14 * s, 11 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  const flap = Math.sin(t * 40 + sentry.phase) * 0.5;
  ctx.fillStyle = 'rgba(220,240,255,0.75)';
  ctx.beginPath(); ctx.ellipse(cx - 7 * s, cy - 13 * s + hover, 10 * s, 4.5 * s, -0.7 + flap, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 7 * s, cy - 13 * s + hover, 10 * s, 4.5 * s, 0.7 - flap, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7b731'; // striped body
  ctx.beginPath(); ctx.ellipse(cx, cy + hover, 14 * s, 11 * s, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy + hover, 14 * s, 11 * s, 0, 0, 7); ctx.clip();
  ctx.fillStyle = '#2b2118';
  [-7, 0, 7].forEach(off => ctx.fillRect(cx + (off - 2.2) * s, cy - 12 * s + hover, 4.4 * s, 24 * s));
  ctx.restore();
  ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); ctx.ellipse(cx, cy + hover, 14 * s, 11 * s, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#2b2118'; // stinger
  ctx.beginPath(); ctx.moveTo(cx - face * 13 * s, cy - 3 * s + hover); ctx.lineTo(cx - face * 20 * s, cy + 1 * s + hover);
  ctx.lineTo(cx - face * 13 * s, cy + 5 * s + hover); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; // angry eyes
  ctx.beginPath(); ctx.arc(cx + face * 8 * s - 3.5 * s, cy - 3 * s + hover, 3.4 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + face * 8 * s + 3.5 * s, cy - 3 * s + hover, 3.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.arc(cx + face * 9.5 * s - 3.5 * s, cy - 3 * s + hover, 1.7 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + face * 9.5 * s + 3.5 * s, cy - 3 * s + hover, 1.7 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + face * 8 * s - 7 * s, cy - 9 * s + hover); ctx.lineTo(cx + face * 8 * s - 1 * s, cy - 6.5 * s + hover); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + face * 8 * s + 7 * s, cy - 9 * s + hover); ctx.lineTo(cx + face * 8 * s + 1 * s, cy - 6.5 * s + hover); ctx.stroke();
  if (sentry.alert) pill(ctx, cx, cy - 26 * s + hover, '!', '#e63950', '#ffffff', 15);
}
function drawFox(ctx, cx, cy, ts, t, sentry) {
  const s = ts / 32, face = sentry.face, trot = Math.sin(t * 9 + sentry.phase) * 2 * s;
  ctx.fillStyle = 'rgba(70,50,20,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 14 * s, 14 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8730c'; // bushy tail
  ctx.beginPath(); ctx.ellipse(cx - face * 16 * s, cy + 2 * s + trot * 0.4, 11 * s, 6 * s, face * -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath(); ctx.ellipse(cx - face * 23 * s, cy - 1 * s + trot * 0.4, 5 * s, 4 * s, face * -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#c65a08'; // legs
  rr(ctx, cx - 11 * s, cy + 6 * s + trot, 5 * s, 9 * s, 2 * s); ctx.fill();
  rr(ctx, cx + 6 * s, cy + 6 * s - trot, 5 * s, 9 * s, 2 * s); ctx.fill();
  ctx.fillStyle = '#f07f13'; // body
  ctx.beginPath(); ctx.ellipse(cx, cy + trot * 0.3, 16 * s, 10 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath(); ctx.ellipse(cx + face * 4 * s, cy + 5 * s + trot * 0.3, 10 * s, 5.5 * s, 0, 0, 7); ctx.fill();
  const hx = cx + face * 15 * s, hy = cy - 8 * s + trot * 0.3;
  ctx.fillStyle = '#f07f13'; // ears
  ctx.beginPath(); ctx.moveTo(hx - 8 * s, hy - 4 * s); ctx.lineTo(hx - 6 * s, hy - 15 * s); ctx.lineTo(hx - 1 * s, hy - 6 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 2 * s, hy - 6 * s); ctx.lineTo(hx + 6 * s, hy - 15 * s); ctx.lineTo(hx + 9 * s, hy - 4 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy, 9.5 * s, 0, 7); ctx.fill(); // head
  ctx.fillStyle = '#fff4e0'; // muzzle
  ctx.beginPath(); ctx.ellipse(hx + face * 7 * s, hy + 3.5 * s, 6.5 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(hx + face * 12.5 * s, hy + 2 * s, 2 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + face * 3 * s, hy - 2.5 * s, 1.8 * s, 0, 7); ctx.fill();
  if (sentry.alert) pill(ctx, cx, cy - 28 * s, '!', '#e63950', '#ffffff', 15);
}

function drawMaze(ctx, G, t) {
  const m = G.maze, pal = m.cfg.pal, v = mazeView(G), ts = v.ts;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, pal.sky); sky.addColorStop(1, '#fdf3d0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  glow(ctx, 70, 56, 120, 'rgba(255,230,130,0.95)', 0.8); // morning sun
  ctx.fillStyle = '#ffd93e'; ctx.beginPath(); ctx.arc(70, 56, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  [[210, 44, 46], [640, 34, 56], [800, 66, 38]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.5, y + 6, r * 0.7, r * 0.3, 0, 0, 7); ctx.fill();
  });
  // stone paths first, then hedges south-to-north so tops overlap paths below
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++)
    if (m.grid[y][x] === TILE.FLOOR) drawSlab(ctx, v.ox + x * ts, v.oy + y * ts, ts, pal, x, y);
  // chalk marks
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(2, ts * 0.09); ctx.lineCap = 'round';
  G.chalk.forEach(k => {
    const [x, y] = k.split(',').map(Number);
    const cx = v.ox + (x + 0.5) * ts, cy = v.oy + (y + 0.5) * ts, r = ts * 0.24;
    ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
  });
  const cxOf = p => v.ox + (p.x + 0.5) * ts, cyOf = p => v.oy + (p.y + 0.5) * ts;
  m.portalPairs.forEach((pair, i) => pair.forEach(p =>
    drawPortal(ctx, cxOf(p), cyOf(p), ts * 1.3, t, i % 2 ? 'rgba(255,110,199,0.95)' : 'rgba(40,200,230,0.95)')));
  m.seeds.forEach((sd, i) => { if (!sd.got) drawSeed(ctx, cxOf(sd), cyOf(sd), ts, t, i); });
  m.oils.forEach(o => { if (!o.got) drawFlask(ctx, cxOf(o), cyOf(o), ts, t); });
  m.shearPickups.forEach(sp => { if (!sp.got) drawShearsPickup(ctx, cxOf(sp), cyOf(sp), ts, t); });
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++)
    if (m.grid[y][x] === TILE.WALL) drawHedge(ctx, v.ox + x * ts, v.oy + y * ts, ts, pal, x, y);
  // tall landmarks draw over the hedge tops so they are never hidden
  drawExit(ctx, cxOf(m.exit), cyOf(m.exit), ts, t, G.hasKey);
  if (!G.hasKey) drawKey(ctx, cxOf(m.key), cyOf(m.key), ts * 1.35, t);
  // very light unexplored tint — garden stays bright, map still fills
  ctx.fillStyle = 'rgba(252,248,225,0.34)';
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++)
    if (!G.explored.has(x + ',' + y)) ctx.fillRect(v.ox + x * ts, v.oy + y * ts - ts * 0.18, ts + 0.5, ts * 1.18);
  // actors sorted by depth
  const actors = G.sentries.map(sn => ({ y: sn.y, draw: () =>
    (sn.kind === 'fox' ? drawFox : drawHornet)(ctx, v.ox + (sn.x + 0.5) * ts, v.oy + (sn.y + 0.5) * ts, ts * 1.28, t, sn) }));
  actors.push({ y: G.player.y, draw: () =>
    drawExplorer(ctx, v.ox + (G.player.x + 0.5) * ts, v.oy + (G.player.y + 0.5) * ts, ts * 1.42, t, G.player) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
  // particles
  G.particles.forEach(pt => {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(v.ox + (pt.x + 0.5) * ts, v.oy + (pt.y + 0.5) * ts, pt.r, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (G.msg && G.msgT > 0) pill(ctx, MAZE_W / 2, 42, G.msg, 'rgba(38,77,42,0.92)', '#fff6dd', 17);
}

function drawMinimap(ctx, G, x, y, w, h) {
  const m = G.maze, pal = m.cfg.pal;
  ctx.fillStyle = '#2c4a2e'; rr(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fill();
  ctx.fillStyle = '#f3e5c3'; rr(ctx, x, y, w, h, 6); ctx.fill();
  const tw = w / m.W, th = h / m.H;
  for (let ty = 0; ty < m.H; ty++) for (let tx = 0; tx < m.W; tx++) {
    if (!G.explored.has(tx + ',' + ty)) { ctx.fillStyle = '#e2d3ac'; }
    else ctx.fillStyle = m.grid[ty][tx] === TILE.WALL ? pal.hedgeTop : '#fffaf0';
    ctx.fillRect(x + tx * tw, y + ty * th, tw + 0.5, th + 0.5);
  }
  const dot = (p, color, r) => {
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + (p.x + 0.5) * tw, y + (p.y + 0.5) * th, r, 0, 7); ctx.fill(); ctx.stroke();
  };
  if (!G.hasKey) dot(m.key, '#f4b41a', 5);
  dot(m.exit, '#e85d2a', 6);
  G.sentries.forEach(sn => dot(sn, '#e63950', 4));
  dot(G.player, '#0e7c86', 6);
}
function statBox(ctx, x, y, w, label, value, accent) {
  ctx.fillStyle = '#ffffff'; rr(ctx, x, y, w, 58, 10); ctx.fill();
  ctx.strokeStyle = '#e0cfa3'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = accent; rr(ctx, x, y, w, 6, 3); ctx.fill();
  ctx.fillStyle = '#8a744a'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 24);
  ctx.fillStyle = '#2c3a24'; ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(value, x + w / 2, y + 50);
}
function drawSidebar(ctx, G, t) {
  const x0 = MAZE_W;
  ctx.fillStyle = '#fff6dd'; ctx.fillRect(x0, 0, SIDE_W, VIEW_H);
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(x0, 0, 6, VIEW_H);
  const grad = ctx.createLinearGradient(x0, 0, x0, 104);
  grad.addColorStop(0, '#2f7a3d'); grad.addColorStop(1, '#1e5628');
  ctx.fillStyle = grad; ctx.fillRect(x0 + 6, 0, SIDE_W - 6, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a'; ctx.font = '900 37px Georgia, serif';
  ctx.fillText('BRAMBLELIGHT', x0 + SIDE_W / 2 + 3, 46);
  ctx.fillStyle = '#dff3d8'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Level ' + (G.level + 1) + ' of 8  ·  ' + G.maze.cfg.name, x0 + SIDE_W / 2 + 3, 74);
  for (let i = 0; i < 3; i++) heart(ctx, x0 + SIDE_W / 2 - 34 + i * 34, 92, 11, i < G.hearts);
  const px = x0 + 24, pw = SIDE_W - 48;
  statBox(ctx, px, 118, 104, 'SCORE', String(G.score), '#f4b41a');
  statBox(ctx, px + 116, 118, 104, 'TIME', fmtTime(G.time), '#0e7c86');
  statBox(ctx, px + 232, 118, 104, 'STEPS', String(G.steps), '#e85d2a');
  // daylight bar — wrong turns and dawdling cost you the light
  ctx.fillStyle = '#8a744a'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('☀ DAYLIGHT', px, 198);
  ctx.fillStyle = '#e8d9b0'; rr(ctx, px, 206, pw, 16, 8); ctx.fill();
  const frac = Math.max(0, Math.min(1, G.daylight / 100));
  const dg = ctx.createLinearGradient(px, 0, px + pw, 0);
  dg.addColorStop(0, '#ff9d2e'); dg.addColorStop(1, '#ffd93e');
  ctx.fillStyle = frac < 0.25 ? '#e63950' : dg;
  if (frac > 0.02) { rr(ctx, px, 206, pw * frac, 16, 8); ctx.fill(); }
  ctx.strokeStyle = '#c8ab72'; ctx.lineWidth = 1.5; rr(ctx, px, 206, pw, 16, 8); ctx.stroke();
  // objectives
  ctx.fillStyle = '#2c3a24'; ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('OBJECTIVES', px, 248);
  const objs = [
    [G.hasKey, 'Find the brass KEY'],
    [G.hasKey, 'Unlock the golden EXIT'],
    [G.seedsGot >= G.maze.seeds.length, 'Gather sun-seeds  ' + G.seedsGot + '/' + G.maze.seeds.length],
    [G.state === 'win' || G.state === 'clear', 'Reach the EXIT arch'],
  ];
  objs.forEach(([done, label], i) => {
    const oy = 272 + i * 27;
    ctx.fillStyle = done ? '#2f9e44' : '#ffffff';
    rr(ctx, px, oy - 15, 20, 20, 5); ctx.fill();
    ctx.strokeStyle = done ? '#1e6b2d' : '#c8ab72'; ctx.lineWidth = 1.5; ctx.stroke();
    if (done) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + 4, oy - 5); ctx.lineTo(px + 8.5, oy); ctx.lineTo(px + 16, oy - 11); ctx.stroke();
    }
    ctx.fillStyle = done ? '#6b8a5e' : '#3a4a30'; ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(label, px + 30, oy);
  });
  // tools row
  const tools = [
    ['✂ SHEARS ×' + G.shears, 'X cuts hedge'],
    ['✎ CHALK', 'C marks path'],
    ['» DASH', 'Shift · stamina'],
  ];
  tools.forEach(([top, sub], i) => {
    const tx = px + i * 116;
    ctx.fillStyle = i === 0 && G.shears > 0 ? '#ffe9b8' : '#ffffff';
    rr(ctx, tx, 384, 104, 52, 10); ctx.fill();
    ctx.strokeStyle = '#e0cfa3'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2c3a24'; ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText(top, tx + 52, 406);
    ctx.fillStyle = '#8a744a'; ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText(sub, tx + 52, 426);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#2c3a24'; ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('MAP — FILLS AS YOU EXPLORE', px, 462);
  drawMinimap(ctx, G, px + 6, 474, pw - 12, 168);
  ctx.fillStyle = '#8a744a'; ctx.font = '600 12.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows / click to walk · P pause · H help · M mute', x0 + SIDE_W / 2 + 3, 668);
  ctx.fillText('seed: ' + G.seedStr, x0 + SIDE_W / 2 + 3, 690);
  ctx.textAlign = 'left';
}
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(40,30,10,0.35)'; rr(ctx, x + 6, y + 8, w, h, 22); ctx.fill();
  ctx.fillStyle = '#fff6dd'; rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#f4b41a'; ctx.lineWidth = 2; rr(ctx, x + 9, y + 9, w - 18, h - 18, 16); ctx.stroke();
}
function drawTitle(ctx, G, t) {
  drawMaze(ctx, G, t); drawSidebar(ctx, G, t);
  ctx.fillStyle = 'rgba(30,60,35,0.42)'; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  panel(ctx, 92, 66, 712, 588);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e5628'; ctx.font = '900 76px Georgia, serif';
  ctx.fillText('BRAMBLELIGHT', 448, 168);
  ctx.fillStyle = '#b8860b'; ctx.font = 'italic 700 24px Georgia, serif';
  ctx.fillText('the hedge-garden maze', 448, 206);
  drawExplorer(ctx, 448, 292, 64, t, { face: 1, moving: true, invuln: 0 });
  drawHornet(ctx, 300, 292, 52, t, { face: 1, phase: 1, alert: true });
  drawFox(ctx, 596, 296, 52, t, { face: -1, phase: 2, alert: false });
  ctx.fillStyle = '#3a4a30'; ctx.font = '600 20px system-ui, sans-serif';
  const lines = [
    'Eight garden mazes. Find the brass KEY, unlock the golden EXIT.',
    'Hornets and foxes patrol — a sting costs a heart.',
    'Snip shortcuts with shears, chalk your route, dash past danger,',
    'and mind the daylight: wrong turns burn the light.',
    'Your map fills in as you explore. Every run is timed & counted.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, 448, 392 + i * 30));
  pill(ctx, 448, 578, '▶  PRESS ENTER OR CLICK TO START', '#2f9e44', '#ffffff', 20);
  ctx.fillStyle = '#8a744a'; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows / click-to-walk · Shift dash · X shears · C chalk', 448, 622);
  ctx.textAlign = 'left';
}
function drawClear(ctx, G, t, won) {
  drawMaze(ctx, G, t); drawSidebar(ctx, G, t);
  ctx.fillStyle = 'rgba(30,60,35,0.38)'; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  panel(ctx, 148, 96, 600, 500);
  ctx.textAlign = 'center';
  if (won) {
    // golden trophy
    glow(ctx, 448, 240, 130, 'rgba(255,215,80,0.95)', 0.7);
    ctx.fillStyle = '#f4b41a';
    ctx.beginPath(); ctx.moveTo(398, 180); ctx.lineTo(498, 180); ctx.lineTo(488, 258);
    ctx.quadraticCurveTo(448, 292, 408, 258); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(392, 205, 24, 1.2, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(504, 205, 24, -1.2, 1.9); ctx.stroke();
    ctx.fillStyle = '#d99a16'; ctx.fillRect(438, 282, 20, 30);
    rr(ctx, 402, 312, 92, 18, 5); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.font = '900 44px Georgia, serif'; ctx.fillText('★', 448, 240);
    ctx.fillStyle = '#1e5628'; ctx.font = '900 54px Georgia, serif';
    ctx.fillText('GARDEN MASTERED!', 448, 404);
    ctx.fillStyle = '#3a4a30'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('All 8 hedge mazes cleared.', 448, 440);
  } else {
    drawExit(ctx, 448, 258, 72, t, true);
    ctx.fillStyle = '#1e5628'; ctx.font = '900 52px Georgia, serif';
    ctx.fillText('LEVEL CLEAR!', 448, 404);
    ctx.fillStyle = '#3a4a30'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(G.maze.cfg.name + ' solved — next garden awaits.', 448, 440);
  }
  ctx.font = '900 26px system-ui, sans-serif'; ctx.fillStyle = '#2c3a24';
  ctx.fillText('SCORE ' + G.score + '   ·   TIME ' + fmtTime(G.time) + '   ·   STEPS ' + G.steps, 448, 486);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#8a744a';
  ctx.fillText('Sun-seeds ' + G.seedsGot + '/' + G.maze.seeds.length + '   ·   Hearts left ' + G.hearts + '   ·   Daylight ' + Math.max(0, Math.round(G.daylight)) + '%', 448, 520);
  pill(ctx, 448, 562, won ? '▶  ENTER — PLAY AGAIN' : '▶  ENTER — NEXT LEVEL', '#2f9e44', '#ffffff', 18);
  const v = mazeView(G);
  G.particles.forEach(pt => {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.max));
    ctx.fillStyle = pt.color;
    ctx.save();
    ctx.translate(v.ox + (pt.x + 0.5) * v.ts, v.oy + (pt.y + 0.5) * v.ts);
    ctx.rotate(pt.x * 3 + pt.y);
    ctx.fillRect(-pt.r, -pt.r * 0.45, pt.r * 2, pt.r * 0.9);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
function drawHelp(ctx, G, t) {
  drawMaze(ctx, G, t); drawSidebar(ctx, G, t);
  ctx.fillStyle = 'rgba(30,60,35,0.45)'; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  panel(ctx, 168, 92, 560, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e5628'; ctx.font = '900 44px Georgia, serif';
  ctx.fillText('HOW TO PLAY', 448, 162);
  ctx.textAlign = 'left'; ctx.fillStyle = '#3a4a30'; ctx.font = '600 19px system-ui, sans-serif';
  const rows = [
    ['WASD / arrows', 'walk the stone paths'],
    ['Click a path', 'walk there automatically'],
    ['Shift', 'dash (uses stamina, refills fast)'],
    ['X', 'snip the hedge you face (limited shears)'],
    ['C', 'chalk an ✕ so you never loop twice'],
    ['Portals', 'step in to pop out at its twin ring'],
    ['Hornets & foxes', 'they chase — a touch costs a heart'],
    ['Daylight', 'drains as you wander; sun-flasks refill it'],
    ['P / H / M / R', 'pause · help · mute · restart level'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 212 + i * 40;
    ctx.fillStyle = '#1e5628'; ctx.font = '900 18px system-ui, sans-serif'; ctx.fillText(k, 212, y);
    ctx.fillStyle = '#3a4a30'; ctx.font = '600 18px system-ui, sans-serif'; ctx.fillText(v, 392, y);
  });
  pill(ctx, 448, 580, 'H — BACK TO THE GARDEN', '#2f9e44', '#ffffff', 16);
  ctx.textAlign = 'left';
}
function drawGame(ctx, G, t) {
  if (G.state === 'title') return drawTitle(ctx, G, t);
  if (G.state === 'clear') return drawClear(ctx, G, t, false);
  if (G.state === 'win') return drawClear(ctx, G, t, true);
  if (G.state === 'help') return drawHelp(ctx, G, t);
  drawMaze(ctx, G, t); drawSidebar(ctx, G, t);
  if (G.state === 'pause') {
    ctx.fillStyle = 'rgba(30,60,35,0.45)'; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
    pill(ctx, MAZE_W / 2, VIEW_H / 2, '❚❚ PAUSED — P TO RESUME', '#fff6dd', '#1e5628', 22);
  }
  if (G.state === 'over') {
    ctx.fillStyle = 'rgba(60,25,25,0.45)'; ctx.fillRect(0, 0, MAZE_W, VIEW_H);
    panel(ctx, 198, 210, 500, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a11c30'; ctx.font = '900 48px Georgia, serif';
    ctx.fillText(G.daylight <= 0 ? 'DUSK FELL…' : 'STUNG OUT!', 448, 300);
    ctx.fillStyle = '#3a4a30'; ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('The garden keeps its secrets — this time.', 448, 344);
    ctx.font = '900 24px system-ui, sans-serif'; ctx.fillStyle = '#2c3a24';
    ctx.fillText('SCORE ' + G.score + '  ·  LEVEL ' + (G.level + 1) + ' OF 8', 448, 392);
    pill(ctx, 448, 448, '▶  ENTER — TRY AGAIN', '#e63950', '#ffffff', 18);
    ctx.textAlign = 'left';
  }
}
