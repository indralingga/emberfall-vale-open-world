// Emberfall Vale — world constants, landmarks, route and quest script.
// Everything in the vale is original: names, places, people and the lantern road.

export const WORLD = { w: 3600, h: 2600 };
export const SAVE_KEY = 'emberfall-vale-save-v1';

// The golden lantern road: one route the player can always follow or leave.
export const ROUTE = [
  { x: 420, y: 2050 }, { x: 760, y: 1880 }, { x: 1120, y: 1980 },
  { x: 1450, y: 1720 }, { x: 1750, y: 1500 }, { x: 2050, y: 1580 },
  { x: 2350, y: 1320 }, { x: 2620, y: 1080 }, { x: 2920, y: 900 },
  { x: 3180, y: 640 },
];

export const LANDMARKS = [
  { id: 'harbor', name: 'Saltwind Harbor', x: 430, y: 2070, icon: '⚓', blurb: 'Fishing boats, gulls and the keeper of the tide bell.' },
  { id: 'town', name: 'Emberfall Town', x: 1450, y: 1720, icon: '🏮', blurb: 'Lantern market, the stable and Mira the mapmaker.' },
  { id: 'windmill', name: 'Barleywind Mill', x: 1120, y: 1420, icon: '🌾', blurb: 'Its sails turn even when the vale is still.' },
  { id: 'falls', name: 'Mirror Falls', x: 820, y: 760, icon: '💧', blurb: 'A waterfall that holds the sky twice a day.' },
  { id: 'cave', name: 'Crystal Hollow', x: 620, y: 430, icon: '◆', blurb: 'Singing crystals grow in the cold dark.' },
  { id: 'ruins', name: 'Sunken Steps', x: 2050, y: 2050, icon: '♜', blurb: 'Old stairs descending into warm shallow water.' },
  { id: 'observatory', name: 'Starwatch Dome', x: 2620, y: 1080, icon: '✦', blurb: 'Astronomer Pell charts the ember comet.' },
  { id: 'spire', name: 'Sunspire Tower', x: 3180, y: 620, icon: '☀', blurb: 'The great beacon above the snowline.' },
];

export const BEACONS = [
  { id: 'beacon-harbor', name: 'Harbor Beacon', x: 560, y: 1930 },
  { id: 'beacon-mill', name: 'Mill Beacon', x: 1230, y: 1330 },
  { id: 'beacon-spire', name: 'Sunspire Beacon', x: 3180, y: 700 },
];

export const NPCS = [
  { id: 'mira', name: 'Mira the Mapmaker', x: 1470, y: 1660, color: '#e4572e', hat: '#f2c14e',
    lines: ['The ember comet scattered twelve shards across the vale.',
            'Gather three, and I will mark the lantern road on your map.',
            'The windcart at the stable is yours — press E beside it.'] },
  { id: 'tobin', name: 'Tobin the Miller', x: 1150, y: 1470, color: '#4c956c', hat: '#fefee3',
    lines: ['Slimes keep nibbling my barley sacks!',
            'Clear three of the wobbly pests and the mill is yours to climb.'] },
  { id: 'sella', name: 'Sella the Tide-Keeper', x: 470, y: 2010, color: '#277da1', hat: '#f9c74f',
    lines: ['You brought my parcel all this way? Bless the lantern road.',
            'Light the three beacons and the fleet can sail home tonight.'] },
  { id: 'pell', name: 'Pell the Astronomer', x: 2590, y: 1130, color: '#5e548e', hat: '#e0b1cb',
    lines: ['The comet returns when the last beacon answers the first.',
            'Mind the snow sprites above the dome — they pinch.'] },
  { id: ' Bram'.trim(), name: 'Bram the Stablehand', x: 1330, y: 1810, color: '#9c6644', hat: '#ede0d4',
    lines: ['The windcart loves a straight road and hates deep water.',
            'Hold Shift for a burst of sail. Mind the fences!'] },
];

export const QUESTS = [
  { id: 'meet-mira', title: 'A Map of Embers', text: 'Talk to Mira in Emberfall Town', target: { x: 1470, y: 1660 } },
  { id: 'shards-3', title: 'Three Fallen Embers', text: 'Gather 3 ember shards', target: null },
  { id: 'slimes-3', title: 'Pests at the Mill', text: 'Defeat 3 slimes near Barleywind Mill', target: { x: 1120, y: 1420 } },
  { id: 'parcel', title: 'The Tide Parcel', text: 'Carry the parcel to Sella at Saltwind Harbor', target: { x: 470, y: 2010 } },
  { id: 'beacons', title: 'Light the Lantern Road', text: 'Light the 3 beacons (Harbor · Mill · Sunspire)', target: null },
  { id: 'festival', title: 'The Ember Festival', text: 'Return to Mira in Emberfall Town', target: { x: 1470, y: 1660 } },
  { id: 'free', title: 'Keeper of the Vale', text: 'Free roam: find all 12 shards & 8 landmarks', target: null },
];

export const SHARD_SPOTS = [
  [1520, 1580], [1240, 1760], [980, 1180], [700, 900], [560, 520], [900, 420],
  [1750, 1250], [2100, 1680], [2320, 2050], [2750, 760], [3050, 980], [3300, 420],
];

export const COLORS = {
  ink: '#17233b', paper: '#fff6e5', gold: '#f2c14e', ember: '#ff7b3f',
  teal: '#2a9d8f', deep: '#123c4a', rose: '#e4572e',
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function lerp(a, b, t) { return a + (b - a) * t; }
