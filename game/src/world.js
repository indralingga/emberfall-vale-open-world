// Seeded world generation: terrain patches, forest, town, harbor and props.
// The same seed always grows the same vale, so the map always matches the world.
import { WORLD, ROUTE, LANDMARKS } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Biome by position: snow north-east, pine forest west, meadow heart, sand south.
export function biomeAt(x, y) {
  if (y > 2280) return 'sea';
  if (y > 2140) return 'sand';
  if (x > 2700 && y < 950) return 'snow';
  if (x < 1050 && y < 1500) return 'pine';
  if (x > 2300 && y > 1700) return 'savanna';
  return 'meadow';
}

export function riverX(y) {
  return 1850 + Math.sin(y / 420) * 260 + Math.sin(y / 173) * 70;
}

export function isWater(x, y) {
  if (y > 2260) return true;
  if (Math.abs(x - riverX(y)) < 62 && y > 300 && y < 2280) return true;
  const lake = Math.hypot(x - 820, y - 900);
  if (lake < 210) return true;
  return false;
}

export function isBridge(x, y) {
  // Plank bridges where the lantern road crosses the river.
  return Math.abs(y - 1560) < 46 && Math.abs(x - riverX(y)) < 120;
}

function nearRoute(x, y, pad) {
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)) < pad) return true;
  }
  return false;
}

export function buildWorld(seed = 20261224) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], flowers = [], tufts = [], lamps = [], fences = [];
  const houses = [], stalls = [], boats = [], crystals = [], cacti = [];

  for (let i = 0; i < 900; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 200);
    const biome = biomeAt(x, y);
    if (isWater(x, y) || nearRoute(x, y, 74)) continue;
    if (LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < 150)) continue;
    const roll = rng();
    if (biome === 'pine' && roll < 0.85) trees.push({ x, y, s: 0.9 + rng() * 0.9, kind: 'pine', hue: rng() });
    else if (biome === 'meadow' && roll < 0.42) trees.push({ x, y, s: 0.8 + rng() * 0.8, kind: rng() < 0.22 ? 'blossom' : 'oak', hue: rng() });
    else if (biome === 'snow' && roll < 0.4) trees.push({ x, y, s: 0.8 + rng() * 0.7, kind: 'snowpine', hue: rng() });
    else if (biome === 'savanna' && roll < 0.3) cacti.push({ x, y, s: 0.8 + rng() * 0.7 });
    else if (roll < 0.55) rocks.push({ x, y, s: 0.5 + rng() * 1.1, rot: rng() * 6.28 });
  }
  for (let i = 0; i < 1400; i++) {
    const x = 40 + rng() * (WORLD.w - 80), y = 40 + rng() * (WORLD.h - 160);
    if (isWater(x, y)) continue;
    const biome = biomeAt(x, y);
    if (biome === 'meadow' || biome === 'pine') {
      if (rng() < 0.45) flowers.push({ x, y, c: ['#ffd166', '#ef476f', '#f78c6b', '#c77dff', '#ffffff'][Math.floor(rng() * 5)] });
      else tufts.push({ x, y, s: 0.7 + rng() * 0.8 });
    } else if (biome === 'snow') tufts.push({ x, y, s: 0.6, snow: true });
  }
  // Lanterns along the golden route.
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 170);
    for (let k = 0; k <= steps; k++) {
      const t = steps ? k / steps : 0;
      lamps.push({ x: a.x + (b.x - a.x) * t + (k % 2 ? 44 : -44), y: a.y + (b.y - a.y) * t + 18 });
    }
  }
  // Emberfall Town: cottages around the market green.
  const townPlan = [
    [1330, 1560, '#e4572e'], [1560, 1540, '#2a9d8f'], [1620, 1700, '#f2c14e'],
    [1300, 1720, '#277da1'], [1400, 1880, '#9b5de5'], [1580, 1880, '#ef476f'],
    [1220, 1620, '#43aa8b'], [1700, 1580, '#f3722c'],
  ];
  for (const [x, y, roof] of townPlan) houses.push({ x, y, w: 118, h: 92, roof, chimney: rng() < 0.7 });
  for (let i = 0; i < 5; i++) stalls.push({ x: 1380 + i * 52, y: 1635 + (i % 2) * 34, c: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'][i] });
  // Harbor cottages and boats.
  houses.push({ x: 360, y: 1920, w: 104, h: 84, roof: '#277da1', chimney: true });
  houses.push({ x: 620, y: 1980, w: 104, h: 84, roof: '#e4572e', chimney: false });
  houses.push({ x: 250, y: 2060, w: 96, h: 80, roof: '#f2c14e', chimney: true });
  for (let i = 0; i < 6; i++) boats.push({ x: 240 + i * 150 + rng() * 50, y: 2330 + rng() * 130, c: ['#e4572e', '#277da1', '#f2c14e', '#2a9d8f'][i % 4], phase: rng() * 6.28 });
  // Crystal Hollow cluster.
  for (let i = 0; i < 26; i++) crystals.push({ x: 520 + rng() * 260, y: 330 + rng() * 220, s: 0.6 + rng() * 1.5, hue: rng() });
  // Mill field fences.
  for (let i = 0; i < 9; i++) fences.push({ x: 950 + i * 44, y: 1560 });
  for (let i = 0; i < 7; i++) fences.push({ x: 950, y: 1560 + i * 44 });

  const colliders = [
    ...houses.map(h => ({ x: h.x, y: h.y, r: 62 })),
    ...trees.filter(t => t.s > 1.05).map(t => ({ x: t.x, y: t.y, r: 16 })),
    ...rocks.filter(r => r.s > 1.15).map(r => ({ x: r.x, y: r.y, r: 24 })),
  ];
  return { trees, rocks, flowers, tufts, lamps, fences, houses, stalls, boats, crystals, cacti, colliders };
}

export function blocked(world, x, y, radius, inCart) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 30) return true;
  if (isWater(x, y) && !isBridge(x, y)) return true;
  for (const c of world.colliders) {
    if (Math.hypot(c.x - x, c.y - y) < c.r + radius) return true;
  }
  return false;
}
