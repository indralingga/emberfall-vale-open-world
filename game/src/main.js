// Emberfall Vale — game state, quests, combat, weather and the main loop.
// Explore freely: the golden lantern road suggests a route, never a rail.
import { WORLD, LANDMARKS, BEACONS, NPCS, QUESTS, SHARD_SPOTS, SAVE_KEY, clamp, dist } from './config.js';
import { buildWorld, blocked, makeRng } from './world.js';
import { attachInput, moveVector, wasPressed, endFrame, input } from './input.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 800, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();
attachInput(canvas);

// ---------- state ----------
const rng = makeRng(987654);
const state = {
  t: 0,
  started: false,
  showMap: false,
  world: buildWorld(),
  player: {
    x: 1460, y: 1780, dir: 1, walk: 0, hp: 5, maxHp: 5,
    stamina: 100, coins: 0, inCart: false, swing: 0, swingAngle: 0,
    hurtCooldown: 0, speedTrail: 0,
  },
  cart: { x: 1368, y: 1836, angle: -0.4, vx: 0, vy: 0 },
  cam: { x: 1460, y: 1700, zoom: 1 },
  npcs: NPCS.map(n => ({ ...n, homeX: n.x, homeY: n.y, walk: 0, dir: 1, wander: rng() * 6 })),
  enemies: [],
  shards: SHARD_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
  coins: [],
  litBeacons: new Set(),
  discovered: new Set(['town']),
  questIndex: 0,
  questText: QUESTS[0].text,
  questNpcId: 'mira',
  objective: QUESTS[0].target,
  slimesDefeated: 0,
  shardsTaken: 0,
  dialogue: null,
  dialogueIndex: 0,
  toast: null,
  prompt: null,
  particles: [],
  floaters: [],
  timeOfDay: 0.36,
  darkness: 0,
  golden: 0,
  weather: 'clear',
  weatherTimer: 50,
  festival: false,
};

for (let i = 0; i < 46; i++) {
  state.coins.push({ x: 180 + rng() * (WORLD.w - 360), y: 180 + rng() * (WORLD.h - 520), taken: false });
}
function spawnEnemies() {
  const spots = [
    [1080, 1300, 'slime'], [1240, 1280, 'slime'], [1010, 1500, 'slime'],
    [700, 1120, 'slime'], [2260, 1880, 'slime'], [2900, 820, 'sprite'],
    [3060, 520, 'sprite'], [640, 640, 'slime'], [1980, 1180, 'slime'],
  ];
  state.enemies = spots.map(([x, y, kind], i) => ({
    x, y, homeX: x, homeY: y, kind, hp: kind === 'sprite' ? 4 : 3,
    maxHp: kind === 'sprite' ? 4 : 3, phase: i * 1.7, hitFlash: 0, knockX: 0, knockY: 0,
  }));
}
spawnEnemies();

function toast(title, sub = null, life = 3.6) {
  state.toast = { title, sub, life };
  statusEl.textContent = sub ? `${title}. ${sub}` : title;
}
function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.3 + rng() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      life: 0.7 + rng() * 0.6, maxLife: 1.2, size: 2.5 + rng() * 4, color,
    });
  }
}
function floater(x, y, text, color = '#ffd166') {
  state.floaters.push({ x, y, text, color, life: 1.5 });
}

// ---------- save ----------
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questIndex: state.questIndex, shards: state.shards.map(s => s.taken),
      coins: state.player.coins, lit: [...state.litBeacons],
      discovered: [...state.discovered], slimes: state.slimesDefeated,
    }));
  } catch { /* private mode: play on without saving */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    state.questIndex = clamp(data.questIndex || 0, 0, QUESTS.length - 1);
    (data.shards || []).forEach((taken, i) => { if (state.shards[i]) state.shards[i].taken = !!taken; });
    state.shardsTaken = state.shards.filter(s => s.taken).length;
    state.player.coins = data.coins || 0;
    state.litBeacons = new Set(data.lit || []);
    state.discovered = new Set(data.discovered || ['town']);
    state.slimesDefeated = data.slimes || 0;
  } catch { /* corrupted save: start fresh */ }
}

// ---------- quests ----------
function setQuest(index) {
  state.questIndex = index;
  const quest = QUESTS[index];
  state.questText = quest.text;
  state.objective = quest.target;
  state.questNpcId = null;
  if (quest.id === 'meet-mira' || quest.id === 'festival') state.questNpcId = 'mira';
  if (quest.id === 'parcel') state.questNpcId = 'sella';
  if (quest.id === 'shards-3') {
    const next = state.shards.find(s => !s.taken);
    state.objective = next ? { x: next.x, y: next.y } : null;
    state.questText = `Gather ember shards (${Math.min(state.shardsTaken, 3)}/3)`;
  }
  if (quest.id === 'slimes-3') {
    state.questText = `Defeat slimes near the mill (${Math.min(state.slimesDefeated, 3)}/3)`;
  }
  if (quest.id === 'beacons') {
    const next = BEACONS.find(b => !state.litBeacons.has(b.id));
    state.objective = next ? { x: next.x, y: next.y } : null;
    state.questText = `Light the beacons (${state.litBeacons.size}/3) — Harbor · Mill · Sunspire`;
  }
  save();
}
function advanceQuest(title, sub) {
  sfx.quest();
  toast(title, sub);
  setQuest(Math.min(state.questIndex + 1, QUESTS.length - 1));
}

function talkTo(npc) {
  initAudio();
  if (state.dialogue && state.dialogue.npcId === npc.id) {
    state.dialogueIndex++;
    if (state.dialogueIndex >= npc.lines.length) {
      state.dialogue = null;
      finishTalk(npc);
      return;
    }
    state.dialogue.line = npc.lines[state.dialogueIndex];
    sfx.talk();
    return;
  }
  state.dialogue = { npcId: npc.id, name: npc.name, line: npc.lines[0] };
  state.dialogueIndex = 0;
  sfx.talk();
}
function finishTalk(npc) {
  const quest = QUESTS[state.questIndex];
  if (npc.id === 'mira' && quest.id === 'meet-mira') {
    advanceQuest('✦ A Map of Embers', 'Mira marked the lantern road. Gather 3 ember shards.');
  } else if (npc.id === 'sella' && quest.id === 'parcel') {
    advanceQuest('✦ The Tide Parcel', 'Sella rings the tide bell. Now light the 3 beacons.');
  } else if (npc.id === 'mira' && quest.id === 'festival') {
    state.festival = true;
    sfx.fanfare();
    toast('🎆 The Ember Festival!', 'Every beacon answers. The vale is yours to roam, Keeper.');
    for (let i = 0; i < 7; i++) {
      burst(1460 + (rng() - 0.5) * 700, 1500 + (rng() - 0.5) * 260,
        ['#ffd166', '#ef476f', '#06d6a0', '#c77dff', '#ff8c42'][i % 5], 42, 240);
    }
    setQuest(QUESTS.length - 1);
  }
}

// ---------- actions ----------
function tryInteract() {
  const p = state.player;
  if (state.dialogue) {
    const npc = state.npcs.find(n => n.id === state.dialogue.npcId);
    if (npc) talkTo(npc);
    return;
  }
  if (p.inCart) {
    p.inCart = false;
    p.x = state.cart.x + 54; p.y = state.cart.y + 30;
    sfx.mount();
    floater(p.x, p.y - 90, 'On foot', '#a8dadc');
    return;
  }
  for (const npc of state.npcs) {
    if (dist(p, npc) < 96) { talkTo(npc); return; }
  }
  for (const b of BEACONS) {
    if (dist(p, b) < 104 && !state.litBeacons.has(b.id)) {
      state.litBeacons.add(b.id);
      sfx.beacon();
      burst(b.x, b.y - 110, '#ffb703', 46, 210);
      burst(b.x, b.y - 110, '#ff8c42', 30, 150);
      toast(`🔥 ${b.name} lit!`, `${state.litBeacons.size} of 3 beacons burning`);
      if (QUESTS[state.questIndex].id === 'beacons') {
        if (state.litBeacons.size >= 3) {
          advanceQuest('✦ The Lantern Road Burns Bright', 'Return to Mira for the Ember Festival.');
        } else setQuest(state.questIndex);
      }
      save();
      return;
    }
  }
  if (dist(p, state.cart) < 104) {
    p.inCart = true;
    sfx.mount();
    toast('🛒 Windcart', 'Hold Shift for a burst of sail. E to hop off.');
  }
}

function swingSword() {
  const p = state.player;
  if (p.inCart || p.swing > 0) return;
  const mv = moveVector();
  p.swing = 0.22;
  p.swingAngle = mv.moving ? Math.atan2(mv.y, mv.x) : (p.dir > 0 ? -0.4 : Math.PI + 0.4);
  sfx.swing();
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(p, e);
    if (d < 104) {
      e.hp -= 1;
      e.hitFlash = 0.18;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      e.knockX += Math.cos(a) * 260;
      e.knockY += Math.sin(a) * 260;
      burst(e.x, e.y - 24, e.kind === 'sprite' ? '#aee6ff' : '#b7ef8f', 14, 170);
      sfx.hit();
      if (e.hp <= 0) {
        burst(e.x, e.y - 20, '#ffd166', 30, 220);
        p.coins += 3;
        floater(e.x, e.y - 70, '+3 coins');
        sfx.coin();
        if (e.kind === 'slime') {
          state.slimesDefeated++;
          if (QUESTS[state.questIndex].id === 'slimes-3') {
            if (state.slimesDefeated >= 3) {
              advanceQuest('✦ Pests at the Mill', 'Tobin hands you a parcel for Sella at the harbor.');
            } else setQuest(state.questIndex);
          }
        }
        setTimeout(() => { e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; }, 45000);
      }
    }
  }
}

// ---------- update ----------
function update(dt) {
  state.t += dt;
  const p = state.player;

  // Day-night cycle: a full day in about six minutes.
  state.timeOfDay = (state.timeOfDay + dt / 360) % 1;
  const sun = Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI / 2);
  state.darkness = clamp(-sun * 1.15 + 0.08, 0, 1);
  state.golden = clamp(1 - Math.abs(sun) * 3.2, 0, 1) * (state.darkness < 0.75 ? 1 : 0);
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weather = state.weather === 'rain' ? 'clear' : (rng() < 0.4 ? 'rain' : 'clear');
    state.weatherTimer = 45 + rng() * 55;
    if (state.weather === 'rain') toast('🌧 Rain over the vale', 'The lanterns hiss, the river rises a little.');
  }

  if (!state.started) {
    // Slow cinematic pan behind the title.
    state.cam.x = 1460 + Math.sin(state.t * 0.07) * 420;
    state.cam.y = 1660 + Math.cos(state.t * 0.05) * 180;
    state.cam.zoom = Math.max(W, H) / 1500;
    if (wasPressed('enter') || wasPressed(' ') || input.mouse.clicked) {
      state.started = true;
      initAudio();
      toast('✦ Emberfall Vale', 'Talk to Mira by the market green — follow the golden marker.');
    }
    return;
  }

  if (wasPressed('m')) state.showMap = !state.showMap;
  if (wasPressed('n')) toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  if (state.showMap) return;

  if (wasPressed('e')) tryInteract();
  if (wasPressed(' ') || wasPressed('j') || input.mouse.clicked) {
    if (!state.dialogue) swingSword();
  }
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtCooldown > 0) p.hurtCooldown -= dt;

  // Movement: on foot with stamina sprint, or sailing the windcart.
  const mv = moveVector();
  const sprinting = (input.keys.has('shift')) && p.stamina > 1 && mv.moving;
  if (sprinting) p.stamina = clamp(p.stamina - dt * 26, 0, 100);
  else p.stamina = clamp(p.stamina + dt * 17, 0, 100);

  if (p.inCart) {
    const cart = state.cart;
    const accel = sprinting ? 620 : 400;
    cart.vx += mv.x * accel * dt;
    cart.vy += mv.y * accel * dt;
    cart.vx *= Math.pow(0.32, dt);
    cart.vy *= Math.pow(0.32, dt);
    const speed = Math.hypot(cart.vx, cart.vy);
    const maxSpeed = sprinting ? 560 : 400;
    if (speed > maxSpeed) { cart.vx *= maxSpeed / speed; cart.vy *= maxSpeed / speed; }
    if (speed > 24) cart.angle = Math.atan2(cart.vy, cart.vx);
    const nx = cart.x + cart.vx * dt, ny = cart.y + cart.vy * dt;
    if (!blocked(state.world, nx, cart.y, 30, true)) cart.x = nx; else cart.vx *= -0.25;
    if (!blocked(state.world, cart.x, ny, 30, true)) cart.y = ny; else cart.vy *= -0.25;
    p.x = cart.x; p.y = cart.y;
    if (speed > 240 && rng() < 0.5) {
      state.particles.push({
        x: cart.x - Math.cos(cart.angle) * 44, y: cart.y + 14,
        vx: -cart.vx * 0.12, vy: -30 - rng() * 40,
        life: 0.55, maxLife: 0.55, size: 3.5, color: '#e6c98c',
      });
    }
  } else if (mv.moving && !state.dialogue) {
    const speed = sprinting ? 330 : 218;
    const nx = p.x + mv.x * speed * dt;
    const ny = p.y + mv.y * speed * dt;
    if (!blocked(state.world, nx, p.y, 17, false)) p.x = nx;
    if (!blocked(state.world, p.x, ny, 17, false)) p.y = ny;
    if (Math.abs(mv.x) > 0.1) p.dir = mv.x > 0 ? 1 : -1;
    p.walk += dt * (sprinting ? 13 : 9.5);
  }

  // NPCs amble around their homes.
  for (const npc of state.npcs) {
    npc.wander -= dt;
    if (npc.wander <= 0) {
      npc.wander = 2.5 + rng() * 4;
      npc.tx = npc.homeX + (rng() - 0.5) * 150;
      npc.ty = npc.homeY + (rng() - 0.5) * 110;
    }
    if (npc.tx !== undefined && !(state.dialogue && state.dialogue.npcId === npc.id)) {
      const dx = npc.tx - npc.x, dy = npc.ty - npc.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        npc.x += dx / d * 42 * dt;
        npc.y += dy / d * 42 * dt;
        npc.dir = dx > 0 ? 1 : -1;
        npc.walk += dt * 7;
      }
    }
  }

  // Enemies hop toward the player when close, otherwise patrol.
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    if (e.hitFlash > 0) e.hitFlash -= dt;
    e.x += e.knockX * dt; e.y += e.knockY * dt;
    e.knockX *= Math.pow(0.001, dt); e.knockY *= Math.pow(0.001, dt);
    const d = dist(p, e);
    let tx = e.homeX + Math.sin(state.t * 0.5 + e.phase) * 90;
    let ty = e.homeY + Math.cos(state.t * 0.4 + e.phase) * 70;
    let speed = 46;
    if (d < 330 && !p.inCart) { tx = p.x; ty = p.y; speed = e.kind === 'sprite' ? 118 : 92; }
    const dx = tx - e.x, dy = ty - e.y, len = Math.hypot(dx, dy) || 1;
    const hop = 0.55 + Math.abs(Math.sin(state.t * 5 + e.phase)) * 0.7;
    e.x += dx / len * speed * hop * dt;
    e.y += dy / len * speed * hop * dt;
    if (d < 52 && p.hurtCooldown <= 0 && !p.inCart) {
      p.hp -= 1;
      p.hurtCooldown = 1.1;
      sfx.hurt();
      burst(p.x, p.y - 40, '#ef476f', 16, 180);
      floater(p.x, p.y - 96, 'Ouch!', '#ef476f');
      if (p.hp <= 0) {
        p.hp = p.maxHp;
        p.x = 1460; p.y = 1780;
        toast('🏮 The lanterns guide you home', 'You wake in Emberfall Town, pockets intact.');
      }
    }
  }

  // Pickups.
  for (const sh of state.shards) {
    if (!sh.taken && dist(p, sh) < 58) {
      sh.taken = true;
      state.shardsTaken++;
      sfx.shard();
      burst(sh.x, sh.y - 30, '#ffb703', 34, 220);
      floater(sh.x, sh.y - 84, `Ember shard ${state.shardsTaken}/12`, '#ffb703');
      if (QUESTS[state.questIndex].id === 'shards-3') {
        if (state.shardsTaken >= 3) {
          advanceQuest('✦ Three Fallen Embers', 'Now clear the slimes troubling Barleywind Mill.');
        } else setQuest(state.questIndex);
      }
      if (state.shardsTaken === 12) toast('◆ All 12 ember shards!', 'The comet itself applauds. Free roam, Keeper.');
      save();
    }
  }
  for (const coin of state.coins) {
    if (!coin.taken && dist(p, coin) < 46) {
      coin.taken = true;
      p.coins++;
      sfx.coin();
      burst(coin.x, coin.y - 18, '#ffd166', 8, 110);
    }
  }

  // Landmark discovery.
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && dist(p, lm) < 240) {
      state.discovered.add(lm.id);
      sfx.discover();
      toast(`${lm.icon} ${lm.name}`, lm.blurb);
      save();
    }
  }

  // Interact prompt.
  state.prompt = null;
  if (!state.dialogue) {
    if (p.inCart) state.prompt = 'E — hop off the windcart';
    else {
      const npc = state.npcs.find(n => dist(p, n) < 96);
      const beacon = BEACONS.find(b => dist(p, b) < 104 && !state.litBeacons.has(b.id));
      if (npc) state.prompt = `E — talk to ${npc.name}`;
      else if (beacon) state.prompt = `E — light the ${beacon.name}`;
      else if (dist(p, state.cart) < 104) state.prompt = 'E — ride the windcart';
    }
  }

  // Fireflies at night, petals by day.
  if (rng() < 0.24) {
    state.particles.push({
      x: p.x + (rng() - 0.5) * 900, y: p.y + (rng() - 0.5) * 560,
      vx: (rng() - 0.5) * 36, vy: -12 - rng() * 26,
      life: 2.6, maxLife: 2.6, size: 2.6,
      color: state.darkness > 0.4 ? '#ffe66d' : '#f8bbd0',
    });
  }
  for (const part of state.particles) {
    part.x += part.vx * dt; part.y += part.vy * dt;
    part.vy += 60 * dt;
    part.life -= dt;
  }
  state.particles = state.particles.filter(part => part.life > 0);
  for (const f of state.floaters) { f.y -= 42 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter(f => f.life > 0);
  if (state.toast) {
    state.toast.life -= dt;
    if (state.toast.life <= 0) state.toast = null;
  }

  // Camera follows with a look-ahead toward the objective.
  const lookX = mv.x * 70, lookY = mv.y * 50;
  const targetZoom = clamp(Math.min(W, H) / 1040, 0.6, 0.98) * (p.inCart ? 0.92 : 1);
  state.cam.zoom += (targetZoom - state.cam.zoom) * Math.min(1, dt * 2.4);
  state.cam.x += (p.x + lookX - state.cam.x) * Math.min(1, dt * 4.2);
  state.cam.y += (p.y + lookY - state.cam.y) * Math.min(1, dt * 4.2);
  const halfW = W / 2 / state.cam.zoom, halfH = H / 2 / state.cam.zoom;
  state.cam.x = clamp(state.cam.x, Math.min(halfW, WORLD.w / 2), Math.max(WORLD.w - halfW, WORLD.w / 2));
  state.cam.y = clamp(state.cam.y, Math.min(halfH, WORLD.h / 2), Math.max(WORLD.h - halfH, WORLD.h / 2));
}

// ---------- screenshot presets (real game states, staged for the camera) ----------
function applyShot(name) {
  state.started = true;
  state.toast = null;
  if (name === 'cover') {
    state.player.x = 1504; state.player.y = 1806;
    state.cart.x = 1236; state.cart.y = 1964; state.cart.angle = -0.35;
    state.timeOfDay = 0.68; // golden hour
    setQuest(1);
    state.shards[0].taken = true; state.shards[1].taken = true; state.shardsTaken = 2;
    setQuest(1);
    state.player.coins = 14;
  } else if (name === 'harbor') {
    state.player.x = 520; state.player.y = 1976;
    state.cart.x = 640; state.cart.y = 2106; state.cart.angle = 0.5;
    state.timeOfDay = 0.74;
    state.litBeacons.add('beacon-harbor');
    state.discovered.add('harbor');
    setQuest(4);
    state.shardsTaken = 5; state.player.coins = 23;
  } else if (name === 'night') {
    state.player.x = 2476; state.player.y = 1246;
    state.cart.x = 2352; state.cart.y = 1346; state.cart.angle = -0.8;
    state.timeOfDay = 0.02;
    state.litBeacons.add('beacon-harbor'); state.litBeacons.add('beacon-mill');
    state.discovered.add('observatory'); state.discovered.add('spire');
    setQuest(4);
    state.shardsTaken = 9; state.player.coins = 41;
  } else if (name === 'map') {
    state.player.x = 2050; state.player.y = 1560;
    state.timeOfDay = 0.42;
    for (const lm of LANDMARKS) state.discovered.add(lm.id);
    state.litBeacons.add('beacon-harbor'); state.litBeacons.add('beacon-mill');
    state.shardsTaken = 9; state.player.coins = 41;
    setQuest(4);
    state.showMap = true;
  }
  const sun = Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI / 2);
  state.darkness = clamp(-sun * 1.15 + 0.08, 0, 1);
  state.golden = clamp(1 - Math.abs(sun) * 3.2, 0, 1);
  state.cam.x = state.player.x; state.cam.y = state.player.y - 30;
  state.cam.zoom = clamp(Math.min(window.innerWidth, window.innerHeight) / 1040, 0.6, 0.98);
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(shot);
else load(), setQuest(state.questIndex);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawGame(ctx, state, W, H);
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
