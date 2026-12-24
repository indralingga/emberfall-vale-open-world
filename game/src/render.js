// All drawing for Emberfall Vale: terrain, landmarks, characters, weather,
// day-night light, HUD, minimap and the full parchment map. Canvas 2D only.
import { WORLD, ROUTE, LANDMARKS, BEACONS, QUESTS, COLORS, clamp } from './config.js';
import { biomeAt, riverX } from './world.js';
import { input } from './input.js';

const BIOME_FILL = {
  meadow: '#79b657', pine: '#4e7d4a', snow: '#e9f1f6', sand: '#eed9a3',
  sea: '#2e7fa8', savanna: '#c9b166',
};

function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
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

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,16,30,0.45)';
  ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = `rgba(23,35,59,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(242,193,78,0.75)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = '#fff6e5', align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---------- terrain ----------
function drawTerrain(ctx, s, view) {
  const cell = 180;
  const x0 = Math.max(0, Math.floor(view.x / cell) * cell);
  const y0 = Math.max(0, Math.floor(view.y / cell) * cell);
  for (let y = y0; y < view.y + view.h + cell; y += cell) {
    for (let x = x0; x < view.x + view.w + cell; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      ctx.fillStyle = BIOME_FILL[biome];
      ctx.fillRect(x - 2, y - 2, cell + 4, cell + 4);
      const h = hash2(x / cell, y / cell);
      ctx.fillStyle = h > 0.5 ? 'rgba(255,255,240,0.07)' : 'rgba(20,60,30,0.08)';
      ctx.beginPath();
      ctx.ellipse(x + cell * (0.25 + h * 0.5), y + cell * (0.3 + hash2(y, x) * 0.45),
        cell * (0.34 + h * 0.22), cell * 0.24, h * 3, 0, 6.29);
      ctx.fill();
    }
  }
  // Golden wheat fields by the mill.
  ctx.fillStyle = '#e3b94e';
  ctx.fillRect(940, 1570, 380, 230);
  ctx.strokeStyle = 'rgba(160,110,30,0.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath(); ctx.moveTo(950, 1586 + i * 18); ctx.lineTo(1310, 1586 + i * 18); ctx.stroke();
  }
  // Town green and market plaza.
  ctx.fillStyle = '#8fca6d';
  ctx.beginPath(); ctx.ellipse(1460, 1700, 330, 250, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#d9c39a';
  ctx.beginPath(); ctx.ellipse(1460, 1670, 150, 96, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(150,115,70,0.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(1460, 1670, 150, 96, 0, 0, 6.29); ctx.stroke();

  drawWater(ctx, s, view);
  drawRoad(ctx);
}

function drawWater(ctx, s, view) {
  const t = s.t;
  // The sea.
  const grad = ctx.createLinearGradient(0, 2220, 0, WORLD.h);
  grad.addColorStop(0, '#57b6c9'); grad.addColorStop(0.25, '#2e8fb4'); grad.addColorStop(1, '#175d86');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 2245, WORLD.w, WORLD.h - 2245);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= WORLD.w; x += 60) {
    const y = 2248 + Math.sin(x / 130 + t * 1.6) * 7;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 0; x <= WORLD.w; x += 70) {
      const y = 2330 + row * 72 + Math.sin(x / 160 + t * 1.2 + row * 2) * 6;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Mirror lake.
  const lake = ctx.createRadialGradient(780, 860, 30, 820, 900, 230);
  lake.addColorStop(0, '#8fd8e8'); lake.addColorStop(1, '#2e8fb4');
  ctx.fillStyle = lake;
  ctx.beginPath(); ctx.ellipse(820, 900, 225, 185, 0.2, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(820, 900, 225, 185, 0.2, 0, 6.29); ctx.stroke();
  // The river.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2e8fb4'; ctx.lineWidth = 128;
  ctx.beginPath();
  for (let y = 260; y <= 2300; y += 60) {
    const x = riverX(y);
    y === 260 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,225,245,0.55)'; ctx.lineWidth = 34;
  ctx.setLineDash([46, 70]); ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  for (let y = 280; y <= 2280; y += 60) {
    const x = riverX(y) - 14;
    y === 280 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Plank bridge where the road crosses.
  const bx = riverX(1560);
  ctx.fillStyle = '#9c6644';
  ctx.fillRect(bx - 118, 1518, 236, 84);
  ctx.strokeStyle = '#6f451f'; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.moveTo(bx - 112 + i * 28, 1518); ctx.lineTo(bx - 112 + i * 28, 1602); ctx.stroke();
  }
  ctx.fillStyle = '#7f5539';
  ctx.fillRect(bx - 118, 1510, 236, 12); ctx.fillRect(bx - 118, 1598, 236, 12);
}

function drawRoad(ctx) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#c8a165'; ctx.lineWidth = 56;
  ctx.beginPath();
  ROUTE.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.strokeStyle = '#e6c98c'; ctx.lineWidth = 40;
  ctx.beginPath();
  ROUTE.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(146,104,52,0.65)'; ctx.lineWidth = 4;
  ctx.setLineDash([4, 34]);
  ctx.beginPath();
  ROUTE.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- props & structures ----------
function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(15,35,25,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function drawTree(ctx, tr, t) {
  const sway = Math.sin(t * 1.3 + tr.x * 0.01) * 2.2;
  shadow(ctx, tr.x + 8, tr.y + 6, 30 * tr.s, 11 * tr.s);
  ctx.fillStyle = '#6f451f';
  ctx.fillRect(tr.x - 5 * tr.s, tr.y - 26 * tr.s, 10 * tr.s, 30 * tr.s);
  if (tr.kind === 'pine' || tr.kind === 'snowpine') {
    const greens = tr.kind === 'pine' ? ['#2d6a4f', '#40916c', '#52b788'] : ['#386641', '#6a994e', '#dbe7e4'];
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * tr.s, y = tr.y - (30 + i * 34) * tr.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(tr.x + sway * (i + 1) * 0.4, y - 52 * tr.s);
      ctx.lineTo(tr.x - w / 2, y); ctx.lineTo(tr.x + w / 2, y);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const cols = tr.kind === 'blossom'
      ? ['#f4a7c3', '#f8bbd0', '#fce4ec']
      : ['#2d6a4f', '#40916c', '#74c69d'];
    const blobs = [[0, -74, 40], [-30, -52, 30], [30, -52, 30], [0, -44, 34]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.arc(tr.x + dx * tr.s + sway, tr.y + dy * tr.s, r * tr.s, 0, 6.29);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    ctx.beginPath(); ctx.arc(tr.x - 14 * tr.s + sway, tr.y - 86 * tr.s, 16 * tr.s, 0, 6.29); ctx.fill();
  }
}

function drawHouse(ctx, h) {
  shadow(ctx, h.x + 10, h.y + h.h / 2 + 8, h.w * 0.62, 18);
  ctx.fillStyle = '#fdf0d5';
  ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 3;
  ctx.strokeRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  // Roof with ridge shading.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 16, h.y - h.h / 2 + 6);
  ctx.lineTo(h.x, h.y - h.h / 2 - 52);
  ctx.lineTo(h.x + h.w / 2 + 16, h.y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - h.h / 2 - 52);
  ctx.lineTo(h.x + h.w / 2 + 16, h.y - h.h / 2 + 6);
  ctx.lineTo(h.x, h.y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  if (h.chimney) {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(h.x + h.w / 4, h.y - h.h / 2 - 44, 18, 34);
  }
  ctx.fillStyle = '#7f5539';
  ctx.fillRect(h.x - 13, h.y + h.h / 2 - 44, 26, 44);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(h.x + 7, h.y + h.h / 2 - 22, 3.4, 0, 6.29); ctx.fill();
  for (const dx of [-h.w / 3, h.w / 3]) {
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(h.x + dx - 13, h.y - 16, 26, 26);
    ctx.strokeStyle = '#7f5539'; ctx.lineWidth = 3;
    ctx.strokeRect(h.x + dx - 13, h.y - 16, 26, 26);
    ctx.beginPath();
    ctx.moveTo(h.x + dx, h.y - 16); ctx.lineTo(h.x + dx, h.y + 10);
    ctx.moveTo(h.x + dx - 13, h.y - 3); ctx.lineTo(h.x + dx + 13, h.y - 3);
    ctx.stroke();
  }
}

function drawLandmark(ctx, s, lm) {
  const t = s.t;
  ctx.save();
  if (lm.id === 'windmill') {
    shadow(ctx, lm.x + 12, lm.y + 66, 70, 18);
    ctx.fillStyle = '#f4e3c1';
    ctx.beginPath();
    ctx.moveTo(lm.x - 46, lm.y + 64); ctx.lineTo(lm.x - 28, lm.y - 96);
    ctx.lineTo(lm.x + 28, lm.y - 96); ctx.lineTo(lm.x + 46, lm.y + 64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(lm.x - 40, lm.y - 92); ctx.lineTo(lm.x, lm.y - 142); ctx.lineTo(lm.x + 40, lm.y - 92);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(lm.x, lm.y - 104);
    ctx.rotate(t * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff6e5';
      ctx.fillRect(-7, -118, 15, 112);
      ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 2.5;
      ctx.strokeRect(-7, -118, 15, 112);
    }
    ctx.restore();
    ctx.fillStyle = '#7f5539';
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 104, 11, 0, 6.29); ctx.fill();
    ctx.fillRect(lm.x - 14, lm.y + 20, 28, 44);
  } else if (lm.id === 'spire') {
    shadow(ctx, lm.x + 14, lm.y + 92, 66, 18);
    const grad = ctx.createLinearGradient(lm.x - 40, 0, lm.x + 40, 0);
    grad.addColorStop(0, '#dfe7ee'); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, '#b9c9d6');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lm.x - 42, lm.y + 90); ctx.lineTo(lm.x - 24, lm.y - 150);
    ctx.lineTo(lm.x + 24, lm.y - 150); ctx.lineTo(lm.x + 42, lm.y + 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    for (let i = 0; i < 3; i++) ctx.fillRect(lm.x - 34 + i * 5, lm.y - 110 + i * 62, 68 - i * 10, 20);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(lm.x - 34, lm.y - 148); ctx.lineTo(lm.x, lm.y - 226); ctx.lineTo(lm.x + 34, lm.y - 148);
    ctx.closePath(); ctx.fill();
    const pulse = 0.65 + Math.sin(t * 2.4) * 0.35;
    ctx.fillStyle = `rgba(255,209,102,${pulse})`;
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 158, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7f5539'; ctx.fillRect(lm.x - 14, lm.y + 46, 28, 44);
  } else if (lm.id === 'observatory') {
    shadow(ctx, lm.x + 12, lm.y + 62, 86, 20);
    ctx.fillStyle = '#e8ddf2';
    ctx.fillRect(lm.x - 72, lm.y - 30, 144, 92);
    ctx.strokeStyle = '#9b8ec4'; ctx.lineWidth = 3;
    ctx.strokeRect(lm.x - 72, lm.y - 30, 144, 92);
    const dome = ctx.createRadialGradient(lm.x - 24, lm.y - 96, 12, lm.x, lm.y - 60, 92);
    dome.addColorStop(0, '#cdb4f0'); dome.addColorStop(1, '#5e548e');
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 28, 76, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2d5c';
    ctx.fillRect(lm.x - 9, lm.y - 108, 18, 62);
    ctx.save();
    ctx.translate(lm.x + 6, lm.y - 92); ctx.rotate(-0.62);
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, -9, 92, 18);
    ctx.fillStyle = '#e4572e'; ctx.fillRect(78, -13, 18, 26);
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(lm.x - 52, lm.y + 2, 26, 30); ctx.fillRect(lm.x + 26, lm.y + 2, 26, 30);
    ctx.fillStyle = '#5e548e'; ctx.fillRect(lm.x - 14, lm.y + 18, 28, 44);
  } else if (lm.id === 'falls') {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(lm.x - 150, lm.y + 90); ctx.lineTo(lm.x - 96, lm.y - 190);
    ctx.lineTo(lm.x + 96, lm.y - 190); ctx.lineTo(lm.x + 150, lm.y + 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(lm.x - 96, lm.y - 190); ctx.lineTo(lm.x - 20, lm.y - 190);
    ctx.lineTo(lm.x - 60, lm.y + 90); ctx.lineTo(lm.x - 150, lm.y + 90);
    ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, lm.y - 190, 0, lm.y + 110);
    fall.addColorStop(0, '#c9f2fb'); fall.addColorStop(1, '#57b6c9');
    ctx.fillStyle = fall;
    ctx.fillRect(lm.x - 44, lm.y - 190, 88, 292);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5;
    ctx.setLineDash([30, 26]); ctx.lineDashOffset = -t * 190;
    for (const dx of [-26, 0, 26]) {
      ctx.beginPath(); ctx.moveTo(lm.x + dx, lm.y - 186); ctx.lineTo(lm.x + dx, lm.y + 100); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 7; i++) {
      const px = lm.x - 60 + i * 20 + Math.sin(t * 3 + i * 2) * 6;
      ctx.beginPath(); ctx.arc(px, lm.y + 104 + Math.sin(t * 4 + i) * 5, 13 - (i % 3) * 3, 0, 6.29); ctx.fill();
    }
  } else if (lm.id === 'ruins') {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#cfc4ae' : '#e2d8c3';
      ctx.fillRect(lm.x - 150 + i * 8, lm.y - 40 + i * 26, 300 - i * 16, 24);
    }
    for (const dx of [-128, -64, 64, 128]) {
      const broken = dx === 64;
      ctx.fillStyle = '#e8dfc9';
      ctx.fillRect(lm.x + dx - 15, lm.y - (broken ? 66 : 138), 30, broken ? 66 : 138);
      ctx.fillStyle = '#cbbd9c';
      ctx.fillRect(lm.x + dx - 20, lm.y - (broken ? 76 : 150), 40, 14);
    }
    ctx.fillStyle = '#d8cbae';
    ctx.fillRect(lm.x - 150, lm.y - 168, 300, 20);
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 196, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(lm.x, lm.y - 196, 9, 0, 6.29); ctx.fill();
  } else if (lm.id === 'cave') {
    ctx.fillStyle = '#5b6770';
    ctx.beginPath();
    ctx.moveTo(lm.x - 170, lm.y + 80); ctx.lineTo(lm.x - 90, lm.y - 130);
    ctx.lineTo(lm.x + 30, lm.y - 180); ctx.lineTo(lm.x + 150, lm.y - 70);
    ctx.lineTo(lm.x + 175, lm.y + 80);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141c2e';
    ctx.beginPath(); ctx.ellipse(lm.x, lm.y + 26, 62, 76, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.85)';
    ctx.beginPath(); ctx.ellipse(lm.x, lm.y + 26, 40, 54, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  } else if (lm.id === 'harbor') {
    // Pier, crates and the tide bell.
    ctx.fillStyle = '#9c6644';
    ctx.fillRect(lm.x - 190, lm.y + 96, 400, 42);
    ctx.strokeStyle = '#6f451f'; ctx.lineWidth = 3;
    for (let i = 0; i < 13; i++) {
      ctx.beginPath(); ctx.moveTo(lm.x - 184 + i * 32, lm.y + 96); ctx.lineTo(lm.x - 184 + i * 32, lm.y + 138); ctx.stroke();
    }
    for (const [dx, dy] of [[-150, 40], [-104, 52], [120, 44], [166, 56]]) {
      ctx.fillStyle = '#c08552'; ctx.fillRect(lm.x + dx, lm.y + dy, 42, 42);
      ctx.strokeStyle = '#7f5539'; ctx.strokeRect(lm.x + dx, lm.y + dy, 42, 42);
      ctx.beginPath();
      ctx.moveTo(lm.x + dx, lm.y + dy); ctx.lineTo(lm.x + dx + 42, lm.y + dy + 42);
      ctx.moveTo(lm.x + dx + 42, lm.y + dy); ctx.lineTo(lm.x + dx, lm.y + dy + 42);
      ctx.stroke();
    }
    ctx.fillStyle = '#7f5539';
    ctx.fillRect(lm.x + 66, lm.y - 96, 12, 150);
    ctx.fillRect(lm.x + 30, lm.y - 104, 84, 12);
    const swing = Math.sin(t * 1.8) * 0.16;
    ctx.save(); ctx.translate(lm.x + 72, lm.y - 92); ctx.rotate(swing);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(-20, 34); ctx.quadraticCurveTo(-16, -8, 0, -12);
    ctx.quadraticCurveTo(16, -8, 20, 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98a1b'; ctx.fillRect(-22, 32, 44, 8);
    ctx.restore();
  }
  ctx.restore();
}

function drawCharacter(ctx, x, y, opts) {
  const { color, hat, dir = 1, walk = 0, scale = 1, name = null, questMark = false } = opts;
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  shadow(ctx, 0, 4, 20, 8);
  const bob = Math.abs(Math.sin(walk)) * 3;
  const legSwing = Math.sin(walk) * 9;
  ctx.strokeStyle = '#33415c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -16 - bob); ctx.lineTo(-5 + legSwing * 0.6, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -16 - bob); ctx.lineTo(6 - legSwing * 0.6, 0); ctx.stroke();
  // Cloak / tunic.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-15, -14 - bob);
  ctx.quadraticCurveTo(-17, -48 - bob, 0, -52 - bob);
  ctx.quadraticCurveTo(17, -48 - bob, 15, -14 - bob);
  ctx.quadraticCurveTo(0, -7 - bob, -15, -14 - bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,229,0.9)';
  ctx.fillRect(-15, -26 - bob, 30, 6);
  // Arms.
  ctx.strokeStyle = color; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-13, -44 - bob); ctx.lineTo(-19, -26 - bob + legSwing * 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -44 - bob); ctx.lineTo(19, -26 - bob - legSwing * 0.4); ctx.stroke();
  // Head and hat.
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(0, -62 - bob, 14, 0, 6.29); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(0, -72 - bob, 21, 7, 0, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -72 - bob); ctx.quadraticCurveTo(0, -96 - bob, 13, -72 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17233b';
  ctx.beginPath(); ctx.arc(5 * dir, -62 - bob, 2.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(-4 * dir, -62 - bob, 2.2, 0, 6.29); ctx.fill();
  ctx.restore();
  if (name) {
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(name).width + 18;
    ctx.fillStyle = 'rgba(23,35,59,0.78)';
    roundRect(ctx, x - w / 2, y - 122 * scale, w, 24, 12); ctx.fill();
    text(ctx, name, x, y - 110 * scale, 14, '#fff6e5', 'center', '700');
  }
  if (questMark) {
    const bounce = Math.sin(performance.now() / 280) * 5;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x, y - 140 * scale + bounce, 15, 0, 6.29); ctx.fill();
    text(ctx, '!', x, y - 139 * scale + bounce, 22, '#17233b', 'center', '900');
  }
}

function drawCart(ctx, cart, t) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  shadow(ctx, 0, 12, 52, 15);
  ctx.rotate(cart.angle);
  ctx.fillStyle = '#9c6644';
  roundRect(ctx, -44, -24, 88, 48, 12); ctx.fill();
  ctx.strokeStyle = '#6f451f'; ctx.lineWidth = 3;
  roundRect(ctx, -44, -24, 88, 48, 12); ctx.stroke();
  ctx.fillStyle = '#c08552';
  ctx.fillRect(-44, -8, 88, 7); ctx.fillRect(-44, 8, 88, 7);
  for (const [dx, dy] of [[-30, -27], [30, -27], [-30, 27], [30, 27]]) {
    ctx.fillStyle = '#33415c';
    ctx.beginPath(); ctx.arc(dx, dy, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(dx, dy, 5, 0, 6.29); ctx.fill();
  }
  // Sail.
  ctx.strokeStyle = '#7f5539'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-4, -86); ctx.stroke();
  const flutter = Math.sin(t * 5) * 5;
  ctx.fillStyle = '#fff6e5';
  ctx.beginPath();
  ctx.moveTo(-4, -86);
  ctx.quadraticCurveTo(46 + flutter, -62, 34, -22);
  ctx.lineTo(-4, -22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-4, -86);
  ctx.quadraticCurveTo(24 + flutter * 0.6, -70, 20, -46);
  ctx.lineTo(-4, -46);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, t) {
  const squash = 1 + Math.sin(t * 6 + e.phase) * 0.12;
  shadow(ctx, e.x, e.y + 8, 24, 9);
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(2 - squash > 1.12 ? 1.12 : 2 - squash, squash);
  const grad = ctx.createRadialGradient(-8, -26, 6, 0, -14, 34);
  grad.addColorStop(0, e.kind === 'sprite' ? '#dff6ff' : '#b7ef8f');
  grad.addColorStop(1, e.kind === 'sprite' ? '#6db3d8' : '#3f9d4e');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, -16, 27, 24, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#17233b';
  ctx.beginPath(); ctx.arc(-9, -20, 3.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -20, 3.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#17233b'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, -9, 7, 0.25, Math.PI - 0.25); ctx.stroke();
  if (e.kind === 'sprite') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.moveTo(-24, -30); ctx.lineTo(-44, -46); ctx.lineTo(-18, -44); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(24, -30); ctx.lineTo(44, -46); ctx.lineTo(18, -44); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(23,35,59,0.8)';
    roundRect(ctx, e.x - 26, e.y - 58, 52, 9, 4); ctx.fill();
    ctx.fillStyle = '#ef476f';
    roundRect(ctx, e.x - 24, e.y - 56, 48 * clamp(e.hp / e.maxHp, 0, 1), 5, 3); ctx.fill();
  }
}

function drawShard(ctx, sh, t) {
  const bob = Math.sin(t * 2.6 + sh.x * 0.02) * 6;
  const glow = ctx.createRadialGradient(sh.x, sh.y - 26 + bob, 2, sh.x, sh.y - 26 + bob, 52);
  glow.addColorStop(0, 'rgba(255,170,60,0.75)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sh.x, sh.y - 26 + bob, 52, 0, 6.29); ctx.fill();
  ctx.save(); ctx.translate(sh.x, sh.y - 26 + bob); ctx.rotate(Math.sin(t * 1.8 + sh.y) * 0.25);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(15, -4); ctx.lineTo(7, 24); ctx.lineTo(-8, 24); ctx.lineTo(-16, -5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(0, -26); ctx.lineTo(8, -2); ctx.lineTo(0, 16); ctx.lineTo(-7, -3);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, s, b) {
  const lit = s.litBeacons.has(b.id);
  shadow(ctx, b.x, b.y + 16, 40, 13);
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath();
  ctx.moveTo(b.x - 30, b.y + 16); ctx.lineTo(b.x - 17, b.y - 74);
  ctx.lineTo(b.x + 17, b.y - 74); ctx.lineTo(b.x + 30, b.y + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b6770';
  ctx.fillRect(b.x - 26, b.y - 92, 52, 20);
  if (lit) {
    const flick = Math.sin(s.t * 9 + b.x) * 4;
    const glow = ctx.createRadialGradient(b.x, b.y - 112, 4, b.x, b.y - 112, 130);
    glow.addColorStop(0, 'rgba(255,190,80,0.8)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(b.x, b.y - 112, 130, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.moveTo(b.x - 17, b.y - 90);
    ctx.quadraticCurveTo(b.x - 6, b.y - 138 + flick, b.x, b.y - 152 + flick);
    ctx.quadraticCurveTo(b.x + 10, b.y - 130, b.x + 17, b.y - 90);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(b.x - 9, b.y - 90);
    ctx.quadraticCurveTo(b.x, b.y - 124 + flick, b.x + 9, b.y - 90);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#3d4754';
    ctx.beginPath(); ctx.ellipse(b.x, b.y - 92, 20, 8, 0, 0, 6.29); ctx.fill();
  }
}

// ---------- main scene ----------
export function drawGame(ctx, s, W, H) {
  const cam = s.cam;
  const view = { x: cam.x - W / 2 / cam.zoom, y: cam.y - H / 2 / cam.zoom, w: W / cam.zoom, h: H / cam.zoom };
  ctx.fillStyle = '#79b657';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawTerrain(ctx, s, view);

  const inView = (x, y, pad = 220) => x > view.x - pad && x < view.x + view.w + pad && y > view.y - pad && y < view.y + view.h + pad;

  // Ground details.
  for (const f of s.world.flowers) {
    if (!inView(f.x, f.y, 30)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 4.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.8, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,110,60,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const g of s.world.tufts) {
    if (!inView(g.x, g.y, 30)) continue;
    ctx.strokeStyle = g.snow ? 'rgba(150,175,190,0.9)' : 'rgba(46,110,60,0.8)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(g.x + i * 5, g.y);
      ctx.quadraticCurveTo(g.x + i * 7, g.y - 11 * g.s, g.x + i * 10, g.y - 16 * g.s);
      ctx.stroke();
    }
  }
  for (const f of s.world.fences) {
    if (!inView(f.x, f.y, 60)) continue;
    ctx.fillStyle = '#9c6644';
    ctx.fillRect(f.x - 4, f.y - 26, 8, 30);
    ctx.fillRect(f.x - 22, f.y - 20, 44, 6);
    ctx.fillRect(f.x - 22, f.y - 9, 44, 6);
  }
  for (const lamp of s.world.lamps) {
    if (!inView(lamp.x, lamp.y, 80)) continue;
    ctx.fillStyle = '#5b4636';
    ctx.fillRect(lamp.x - 3, lamp.y - 52, 6, 54);
    const dusk = s.darkness;
    if (dusk > 0.12) {
      const glow = ctx.createRadialGradient(lamp.x, lamp.y - 60, 2, lamp.x, lamp.y - 60, 64);
      glow.addColorStop(0, `rgba(255,205,110,${0.75 * dusk})`);
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 60, 64, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, lamp.x - 9, lamp.y - 72, 18, 24, 5); ctx.fill();
    ctx.fillStyle = '#7f5539';
    ctx.fillRect(lamp.x - 12, lamp.y - 78, 24, 7);
  }
  for (const boat of s.world.boats) {
    if (!inView(boat.x, boat.y, 140)) continue;
    const bobY = Math.sin(s.t * 1.7 + boat.phase) * 5;
    ctx.save(); ctx.translate(boat.x, boat.y + bobY); ctx.rotate(Math.sin(s.t + boat.phase) * 0.05);
    ctx.fillStyle = boat.c;
    ctx.beginPath();
    ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.lineTo(38, 30); ctx.lineTo(-38, 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7f5539'; ctx.fillRect(-3, -74, 6, 74);
    ctx.fillStyle = '#fff6e5';
    ctx.beginPath(); ctx.moveTo(3, -72); ctx.lineTo(3, -8); ctx.lineTo(46, -8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const c of s.world.crystals) {
    if (!inView(c.x, c.y, 80)) continue;
    const pulse = 0.75 + Math.sin(s.t * 2 + c.x) * 0.25;
    ctx.fillStyle = c.hue > 0.5 ? `rgba(140,220,255,${pulse})` : `rgba(199,125,255,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 44 * c.s); ctx.lineTo(c.x + 13 * c.s, c.y);
    ctx.lineTo(c.x - 13 * c.s, c.y);
    ctx.closePath(); ctx.fill();
  }
  for (const c of s.world.cacti) {
    if (!inView(c.x, c.y, 60)) continue;
    ctx.strokeStyle = '#3f7d4e'; ctx.lineWidth = 13 * c.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - 52 * c.s); ctx.stroke();
    ctx.lineWidth = 9 * c.s;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 30 * c.s); ctx.lineTo(c.x - 20 * c.s, c.y - 30 * c.s); ctx.lineTo(c.x - 20 * c.s, c.y - 46 * c.s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 38 * c.s); ctx.lineTo(c.x + 20 * c.s, c.y - 38 * c.s); ctx.lineTo(c.x + 20 * c.s, c.y - 54 * c.s); ctx.stroke();
  }
  for (const r of s.world.rocks) {
    if (!inView(r.x, r.y, 70)) continue;
    shadow(ctx, r.x + 4, r.y + 6, 26 * r.s, 10 * r.s);
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.ellipse(r.x, r.y - 10 * r.s, 26 * r.s, 19 * r.s, r.rot, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c3ccd6';
    ctx.beginPath(); ctx.ellipse(r.x - 8 * r.s, r.y - 18 * r.s, 14 * r.s, 9 * r.s, r.rot, 0, 6.29); ctx.fill();
  }
  for (const coin of s.coins) {
    if (coin.taken || !inView(coin.x, coin.y, 50)) continue;
    const bob = Math.sin(s.t * 3.4 + coin.x) * 4;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y - 16 + bob, 11, 13, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#c98a1b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y - 16 + bob, 7, 9, 0, 0, 6.29); ctx.stroke();
  }
  for (const sh of s.shards) if (!sh.taken && inView(sh.x, sh.y, 90)) drawShard(ctx, sh, s.t);

  // Y-sorted tall things.
  const drawables = [];
  for (const h of s.world.houses) if (inView(h.x, h.y, 240)) drawables.push({ y: h.y + 50, fn: () => drawHouse(ctx, h) });
  for (const st of s.world.stalls) if (inView(st.x, st.y, 120)) drawables.push({ y: st.y + 26, fn: () => {
    shadow(ctx, st.x, st.y + 24, 34, 10);
    ctx.fillStyle = '#9c6644'; ctx.fillRect(st.x - 30, st.y - 6, 60, 30);
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.moveTo(st.x - 40, st.y - 8); ctx.lineTo(st.x, st.y - 46); ctx.lineTo(st.x + 40, st.y - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(st.x + i * 15 - 4, st.y - 34 + Math.abs(i) * 6, 8, 24 - Math.abs(i) * 5);
  } });
  for (const tr of s.world.trees) if (inView(tr.x, tr.y, 180)) drawables.push({ y: tr.y, fn: () => drawTree(ctx, tr, s.t) });
  for (const lm of LANDMARKS) if (lm.id !== 'town' && inView(lm.x, lm.y, 420)) {
    drawables.push({ y: lm.y + 80, fn: () => drawLandmark(ctx, s, lm) });
  }
  for (const b of BEACONS) if (inView(b.x, b.y, 200)) drawables.push({ y: b.y + 16, fn: () => drawBeacon(ctx, s, b) });
  for (const npc of s.npcs) if (inView(npc.x, npc.y, 160)) {
    const mark = s.questNpcId === npc.id;
    drawables.push({ y: npc.y, fn: () => drawCharacter(ctx, npc.x, npc.y, {
      color: npc.color, hat: npc.hat, dir: npc.dir || 1, walk: npc.walk || 0,
      name: npc.name, questMark: mark,
    }) });
  }
  for (const e of s.enemies) if (e.hp > 0 && inView(e.x, e.y, 160)) {
    drawables.push({ y: e.y, fn: () => drawEnemy(ctx, e, s.t) });
  }
  drawables.push({ y: s.cart.y + 6, fn: () => drawCart(ctx, s.cart, s.t) });
  if (!s.player.inCart) {
    drawables.push({ y: s.player.y + 2, fn: () => {
      drawCharacter(ctx, s.player.x, s.player.y, {
        color: '#277da1', hat: '#f2c14e', dir: s.player.dir, walk: s.player.walk,
      });
      if (s.player.swing > 0) {
        const a = s.player.swingAngle + (0.22 - s.player.swing) * 9;
        ctx.strokeStyle = 'rgba(255,246,229,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.player.x, s.player.y - 44);
        ctx.lineTo(s.player.x + Math.cos(a) * 62, s.player.y - 44 + Math.sin(a) * 62);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(160,220,255,0.5)'; ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(s.player.x, s.player.y - 44, 56, a - 0.7, a);
        ctx.stroke();
      }
    } });
  } else {
    drawables.push({ y: s.cart.y + 8, fn: () => drawCharacter(ctx, s.cart.x - 6, s.cart.y - 16, {
      color: '#277da1', hat: '#f2c14e', dir: Math.cos(s.cart.angle) >= 0 ? 1 : -1, walk: 0, scale: 0.92,
    }) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Objective beacon of light.
  if (s.objective) {
    const o = s.objective;
    const pulse = 1 + Math.sin(s.t * 3.2) * 0.16;
    ctx.strokeStyle = 'rgba(242,193,78,0.95)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, 44 * pulse, 17 * pulse, 0, 0, 6.29); ctx.stroke();
    const beam = ctx.createLinearGradient(0, o.y - 260, 0, o.y);
    beam.addColorStop(0, 'rgba(255,209,102,0)');
    beam.addColorStop(1, 'rgba(255,209,102,0.5)');
    ctx.fillStyle = beam;
    ctx.fillRect(o.x - 15, o.y - 260, 30, 260);
    ctx.fillStyle = '#f2c14e';
    ctx.save(); ctx.translate(o.x, o.y - 86 + Math.sin(s.t * 3.2) * 8); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-13, -13, 26, 26); ctx.restore();
  }

  // Particles and floating labels.
  for (const p of s.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(ctx, f.text, f.x, f.y, 21, f.color, 'center', '900');
  }
  ctx.globalAlpha = 1;

  // Landmark name signs when close.
  for (const lm of LANDMARKS) {
    const d = Math.hypot(lm.x - s.player.x, lm.y - s.player.y);
    if (d < 520 && inView(lm.x, lm.y, 300)) {
      ctx.font = '800 21px Georgia, serif';
      const w = ctx.measureText(lm.name).width + 44;
      ctx.fillStyle = 'rgba(23,35,59,0.72)';
      roundRect(ctx, lm.x - w / 2, lm.y - 212, w, 36, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(242,193,78,0.8)'; ctx.lineWidth = 1.5;
      roundRect(ctx, lm.x - w / 2, lm.y - 212, w, 36, 18); ctx.stroke();
      text(ctx, `${lm.icon} ${lm.name}`, lm.x, lm.y - 193, 20, '#fff6e5', 'center', '800', 'Georgia, serif');
    }
  }
  ctx.restore();

  drawLightAndWeather(ctx, s, W, H);
  drawHud(ctx, s, W, H);
  if (s.showMap) drawFullMap(ctx, s, W, H);
  if (!s.started) drawTitle(ctx, s, W, H);
}

function drawLightAndWeather(ctx, s, W, H) {
  const d = s.darkness;
  if (d > 0.02) {
    ctx.fillStyle = `rgba(16,24,58,${d * 0.52})`;
    ctx.fillRect(0, 0, W, H);
    // Stars.
    if (d > 0.45) {
      for (let i = 0; i < 90; i++) {
        const x = hash2(i, 7) * W, y = hash2(i, 13) * H * 0.7;
        ctx.globalAlpha = (d - 0.4) * (0.5 + 0.5 * Math.sin(s.t * 2 + i));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
      // Moon.
      ctx.fillStyle = '#fdf6d8';
      ctx.beginPath(); ctx.arc(W - 120, 92, 30, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(16,24,58,0.9)';
      ctx.beginPath(); ctx.arc(W - 104, 82, 26, 0, 6.29); ctx.fill();
    }
  }
  if (s.golden > 0.02) {
    ctx.fillStyle = `rgba(255,140,60,${s.golden * 0.16})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (s.weather === 'rain') {
    ctx.fillStyle = 'rgba(40,60,90,0.16)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (hash2(i, 31) * (W + 200) + s.t * 260) % (W + 200) - 100;
      const y = (hash2(i, 47) * H + s.t * 620) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 24);
    }
    ctx.stroke();
  }
  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,12,24,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

// ---------- HUD ----------
function drawHud(ctx, s, W, H) {
  const p = s.player;
  // Hearts, stamina, purse.
  panel(ctx, 16, 14, 252, 96);
  for (let i = 0; i < p.maxHp; i++) {
    const x = 38 + i * 29, y = 42;
    ctx.fillStyle = i < p.hp ? '#ef476f' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.bezierCurveTo(x - 16, y - 4, x - 8, y - 17, x, y - 7);
    ctx.bezierCurveTo(x + 8, y - 17, x + 16, y - 4, x, y + 10);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 30, 62, 160, 12, 6); ctx.fill();
  ctx.fillStyle = '#06d6a0';
  roundRect(ctx, 30, 62, 160 * clamp(p.stamina / 100, 0, 1), 12, 6); ctx.fill();
  text(ctx, `◆ ${s.shardsTaken}/12`, 220, 42, 19, '#ffb703', 'center', '900');
  text(ctx, `● ${p.coins}`, 220, 70, 18, '#ffd166', 'center', '800');
  text(ctx, p.inCart ? 'WINDCART' : 'ON FOOT', 110, 94, 12, '#a8dadc', 'center', '800');

  // Quest tracker.
  const quest = QUESTS[s.questIndex];
  const qw = Math.min(430, W - 560);
  if (qw > 240) {
    panel(ctx, W / 2 - qw / 2, 14, qw, 78);
    text(ctx, '✦ ' + quest.title, W / 2, 38, 20, '#f2c14e', 'center', '900', 'Georgia, serif');
    text(ctx, s.questText, W / 2, 66, 16.5, '#fff6e5', 'center', '600');
  }

  drawMinimap(ctx, s, W, H);

  // Compass + clock.
  const clockNames = ['Deep night', 'Dawn', 'Morning', 'Midday', 'Afternoon', 'Golden hour', 'Dusk', 'Night'];
  const clock = clockNames[Math.floor(s.timeOfDay * 8) % 8];
  panel(ctx, W - 196, 224, 180, 40, 0.7);
  text(ctx, `${s.weather === 'rain' ? '🌧' : s.darkness > 0.5 ? '🌙' : '☀'} ${clock}`, W - 106, 245, 16, '#fff6e5', 'center', '700');

  // Controls hint.
  if (W > 760) {
    panel(ctx, 16, H - 52, 560, 38, 0.62);
    text(ctx, 'WASD move · Shift sprint · Space / click sword · E talk & ride · M map · N mute', 30, H - 33, 14.5, '#e8f1f8', 'left', '600');
  }
  // Interact prompt.
  if (s.prompt) {
    ctx.font = '800 19px system-ui, sans-serif';
    const w = ctx.measureText(s.prompt).width + 44;
    panel(ctx, W / 2 - w / 2, H - 118, w, 44, 0.9);
    text(ctx, s.prompt, W / 2, H - 95, 19, '#fff6e5', 'center', '800');
  }
  // Dialogue.
  if (s.dialogue) {
    const dw = Math.min(680, W - 48);
    panel(ctx, W / 2 - dw / 2, H - 196, dw, 104, 0.92);
    text(ctx, s.dialogue.name, W / 2 - dw / 2 + 26, H - 168, 18, '#f2c14e', 'left', '900', 'Georgia, serif');
    wrapText(ctx, s.dialogue.line, W / 2 - dw / 2 + 26, H - 138, dw - 52, 21, 19);
    text(ctx, 'E ▸', W / 2 + dw / 2 - 34, H - 112, 15, '#a8dadc', 'center', '800');
  }
  // Toast banner.
  if (s.toast && s.toast.life > 0) {
    const a = clamp(s.toast.life, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '900 30px Georgia, serif';
    const w = ctx.measureText(s.toast.title).width + 90;
    panel(ctx, W / 2 - w / 2, 112, w, s.toast.sub ? 84 : 58, 0.9);
    text(ctx, s.toast.title, W / 2, 140, 29, '#f2c14e', 'center', '900', 'Georgia, serif');
    if (s.toast.sub) text(ctx, s.toast.sub, W / 2, 172, 16.5, '#fff6e5', 'center', '600');
    ctx.restore();
  }
  // Touch joystick.
  if (input.joy.active) {
    ctx.fillStyle = 'rgba(255,246,229,0.16)';
    ctx.beginPath(); ctx.arc(input.joy.ox, input.joy.oy, 58, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(242,193,78,0.85)';
    ctx.beginPath(); ctx.arc(input.joy.ox + input.joy.dx * 44, input.joy.oy + input.joy.dy * 44, 26, 0, 6.29); ctx.fill();
  }
  // Objective edge arrow.
  if (s.objective && s.started) {
    const dx = s.objective.x - p.x, dy = s.objective.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 420) {
      const a = Math.atan2(dy, dx);
      const ex = W / 2 + Math.cos(a) * (Math.min(W, H) / 2 - 70);
      const ey = H / 2 + Math.sin(a) * (Math.min(W, H) / 2 - 70);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15); ctx.closePath(); ctx.fill();
      ctx.restore();
      text(ctx, `${Math.round(d / 10)}m`, ex, ey + 32, 15, '#ffd166', 'center', '900');
    }
  }
}

function wrapText(ctx, str, x, y, maxW, lineH, size) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, '#fff6e5', 'left', '600');
      line = word; yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, '#fff6e5', 'left', '600');
}

function mapPoint(x, y, box) {
  return [box.x + (x / WORLD.w) * box.w, box.y + (y / WORLD.h) * box.h];
}

function drawMapBase(ctx, s, box) {
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.clip();
  const cellW = box.w / 56, cellH = box.h / 42;
  for (let j = 0; j < 42; j++) {
    for (let i = 0; i < 56; i++) {
      const wx = (i + 0.5) / 56 * WORLD.w + Math.sin(j * 1.7) * 46, wy = (j + 0.5) / 42 * WORLD.h + Math.cos(i * 1.3) * 34;
      ctx.fillStyle = BIOME_FILL[biomeAt(wx, wy)];
      ctx.fillRect(box.x + i * cellW - 1, box.y + j * cellH - 1, cellW + 2, cellH + 2);
    }
  }
  // River and lake.
  ctx.strokeStyle = '#2e8fb4'; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, box.w * 0.016);
  ctx.beginPath();
  for (let y = 280; y <= 2280; y += 90) {
    const [mx, my] = mapPoint(riverX(y), y, box);
    y === 280 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  }
  ctx.stroke();
  const [lx, ly] = mapPoint(820, 900, box);
  ctx.fillStyle = '#57b6c9';
  ctx.beginPath(); ctx.ellipse(lx, ly, box.w * 0.06, box.h * 0.07, 0.2, 0, 6.29); ctx.fill();
  // Golden route.
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = Math.max(2.5, box.w * 0.007);
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ROUTE.forEach((p, i) => {
    const [mx, my] = mapPoint(p.x, p.y, box);
    i === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Landmarks.
  for (const lm of LANDMARKS) {
    const [mx, my] = mapPoint(lm.x, lm.y, box);
    const found = s.discovered.has(lm.id);
    ctx.fillStyle = found ? '#fff6e5' : 'rgba(23,35,59,0.55)';
    ctx.beginPath(); ctx.arc(mx, my, Math.max(4, box.w * 0.011), 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#17233b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mx, my, Math.max(4, box.w * 0.011), 0, 6.29); ctx.stroke();
    if (box.w > 420) { ctx.font = '900 14.5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#17233b'; ctx.fillText(found ? lm.name : '?', mx, my - 16); }
  }
  // Beacons.
  for (const b of BEACONS) {
    const [mx, my] = mapPoint(b.x, b.y, box);
    ctx.fillStyle = s.litBeacons.has(b.id) ? '#ff8c42' : '#5b6770';
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
    const r = Math.max(4, box.w * 0.009);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  // Objective and player.
  if (s.objective) {
    const [mx, my] = mapPoint(s.objective.x, s.objective.y, box);
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx, my, 11 + Math.sin(s.t * 4) * 3, 0, 6.29); ctx.stroke();
    text(ctx, '✦', mx, my, 17, '#e4572e', 'center', '900');
  }
  const [px, py] = mapPoint(s.player.x, s.player.y, box);
  ctx.fillStyle = '#277da1';
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, box.w * 0.013), 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, box.w * 0.013), 0, 6.29); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.lineWidth = 2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 16); ctx.stroke();
}

function drawMinimap(ctx, s, W, H) {
  const box = { x: W - 196, y: 14, w: 180, h: 130 };
  panel(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 0.72);
  drawMapBase(ctx, s, box);
  text(ctx, 'N ↑', box.x + box.w - 18, box.y + 14, 13, '#17233b', 'center', '900');
}

function drawFullMap(ctx, s, W, H) {
  ctx.fillStyle = 'rgba(10,16,30,0.72)';
  ctx.fillRect(0, 0, W, H);
  const bw = Math.min(W - 90, (H - 170) * (WORLD.w / WORLD.h));
  const bh = bw * (WORLD.h / WORLD.w);
  const box = { x: W / 2 - bw / 2, y: H / 2 - bh / 2 + 26, w: bw, h: bh };
  panel(ctx, box.x - 22, box.y - 74, bw + 44, bh + 104, 0.94);
  text(ctx, '✦  Map of Emberfall Vale  ✦', W / 2, box.y - 44, 30, '#f2c14e', 'center', '900', 'Georgia, serif');
  drawMapBase(ctx, s, box);
  text(ctx, `Landmarks found ${s.discovered.size}/8 · Ember shards ${s.shardsTaken}/12 · Beacons lit ${s.litBeacons.size}/3 · M to close`,
    W / 2, box.y + bh + 20, 16, '#fff6e5', 'center', '700');
}

function drawTitle(ctx, s, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(16,24,58,0.42)');
  grad.addColorStop(0.55, 'rgba(16,24,58,0.08)');
  grad.addColorStop(1, 'rgba(16,24,58,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  text(ctx, '✦  EMBERFALL VALE  ✦', W / 2, H * 0.2, Math.min(76, W * 0.075), '#fff6e5', 'center', '900', 'Georgia, serif');
  text(ctx, 'An open-world lantern adventure — one valley, eight landmarks, twelve fallen embers',
    W / 2, H * 0.2 + 56, Math.min(21, W * 0.02), '#ffe9a8', 'center', '700', 'Georgia, serif');
  const bw = Math.min(620, W - 60);
  panel(ctx, W / 2 - bw / 2, H * 0.62, bw, 150, 0.88);
  text(ctx, 'Cross the vale on foot or by windcart. Follow the golden lantern road,', W / 2, H * 0.62 + 36, 17.5, '#fff6e5', 'center', '600');
  text(ctx, 'help Mira, Tobin and Sella, and relight the three beacons before the festival.', W / 2, H * 0.62 + 64, 17.5, '#fff6e5', 'center', '600');
  const pulse = 0.75 + Math.sin(s.t * 3.4) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  text(ctx, 'Press Enter or tap to begin', W / 2, H * 0.62 + 112, 23, '#f2c14e', 'center', '900', 'Georgia, serif');
  ctx.restore();
}
