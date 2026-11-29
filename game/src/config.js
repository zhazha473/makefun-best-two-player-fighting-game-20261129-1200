// TIDEBOUND — config.js
// One job: every number the game tunes from. Frame data, reach, recovery,
// damage, meter, timers and colours live here so a balance pass touches
// one file and nothing else. All times are frames at 60 frames a second.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const FLOOR_Y = 640;
export const GRAVITY = 0.9;
export const JUMP_V = -17;
export const WALK_BACK_SPEED = 2.2;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const HP_MAX = 100;
export const METER_MAX = 100;
export const CHIP_FRACTION = 0.1;
export const INPUT_BUFFER_FRAMES = 8;
export const HITSTOP_LIGHT = 4;
export const HITSTOP_MEDIUM = 6;
export const HITSTOP_HEAVY = 8;
export const HITSTOP_SUPER = 12;
export const BLOCKSTUN = 9;
export const HITSTUN_LIGHT = 12;
export const HITSTUN_HEAVY = 20;
export const KNOCKDOWN_FRAMES = 48;
export const SUPER_COST = 100;
export const ROUND_INTRO_FRAMES = 70;
export const ROUND_END_FRAMES = 130;
export const DUMMY_BLOCK_EVERY_FRAMES = 150;

// Meter gained per event. Meter is the comeback engine: taking hits
// builds it fastest, so a losing fighter earns their super first.
export const METER_ON_HIT_DEALT = 7;
export const METER_ON_HIT_TAKEN = 5;
export const METER_ON_BLOCK = 2;
export const METER_ON_WHIF = 1;

// Move table. Each move: startup frames before the hitbox appears,
// active frames the hitbox lives, recovery frames before the fighter
// can act again, damage, reach in pixels from the fighter's chest,
// height of the hitbox, knockback, hitstop class and meter gained.
// Reach is the soul of the match-up: Bram out-ranges Mara everywhere
// but pays for it with slower startups; Mara is faster up close.
export const MOVES = {
  jab: {
    mara: { startup: 5, active: 3, recovery: 7, damage: 5, reach: 54, height: 34, knockback: 2, hitstop: HITSTOP_LIGHT, stun: HITSTUN_LIGHT, meter: 6, arc: 0 },
    bram: { startup: 7, active: 3, recovery: 8, damage: 6, reach: 66, height: 34, knockback: 2, hitstop: HITSTOP_LIGHT, stun: HITSTUN_LIGHT, meter: 6, arc: 0 },
  },
  sweep: {
    mara: { startup: 9, active: 4, recovery: 14, damage: 8, reach: 80, height: 26, knockback: 4, hitstop: HITSTOP_MEDIUM, stun: HITSTUN_HEAVY, meter: 8, arc: -1, knockdown: true },
    bram: { startup: 11, active: 4, recovery: 15, damage: 9, reach: 94, height: 26, knockback: 4, hitstop: HITSTOP_MEDIUM, stun: HITSTUN_HEAVY, meter: 8, arc: -1, knockdown: true },
  },
  uppercut: {
    mara: { startup: 8, active: 5, recovery: 16, damage: 12, reach: 62, height: 78, knockback: 6, hitstop: HITSTOP_HEAVY, stun: HITSTUN_HEAVY, meter: 10, arc: 1, launch: true },
    bram: { startup: 10, active: 6, recovery: 18, damage: 14, reach: 72, height: 84, knockback: 7, hitstop: HITSTOP_HEAVY, stun: HITSTUN_HEAVY, meter: 10, arc: 1, launch: true },
  },
  projectile: {
    mara: { startup: 12, active: 0, recovery: 20, damage: 4, reach: 0, height: 0, knockback: 1, hitstop: HITSTOP_LIGHT, stun: HITSTUN_LIGHT, meter: 5, arc: 0, root: 45, speed: 7, kind: 'net' },
    bram: { startup: 10, active: 0, recovery: 18, damage: 7, reach: 0, height: 0, knockback: 3, hitstop: HITSTOP_MEDIUM, stun: HITSTUN_LIGHT, meter: 5, arc: 0, speed: 11, kind: 'harpoon' },
  },
  super: {
    mara: { startup: 14, active: 20, recovery: 24, damage: 22, reach: 420, height: 120, knockback: 10, hitstop: HITSTOP_SUPER, stun: HITSTUN_HEAVY, meter: 0, arc: 0, wave: true },
    bram: { startup: 12, active: 20, recovery: 24, damage: 24, reach: 460, height: 120, knockback: 10, hitstop: HITSTOP_SUPER, stun: HITSTUN_HEAVY, meter: 0, arc: 0, wave: true },
  },
};

// The two fighters. Silhouette first: Mara is short and broad with a
// net on her back; Bram is tall and thin with a harpoon over his
// shoulder. Colours never share a channel family, so the eye can tell
// them apart at a glance even when the sprites overlap.
export const FIGHTERS = {
  mara: {
    id: 'mara',
    name: 'MARA',
    title: 'the Net-Mender',
    height: 168,
    width: 62,
    walk: 3.4,
    skin: '#e8b48a',
    cloth: '#c65a2e',
    clothDark: '#8f3d1d',
    accent: '#3f7d5a',
    accentLight: '#7fc79a',
    weapon: '#d8c9a3',
    blurb: 'Mends nets, breaks guards. Fast hands, short reach, a net that holds you still.',
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Harpooner',
    height: 200,
    width: 54,
    walk: 2.8,
    skin: '#d9a06f',
    cloth: '#274b6d',
    clothDark: '#16324a',
    accent: '#c8ccd4',
    accentLight: '#eef1f5',
    weapon: '#b9c4cc',
    blurb: 'Throws first, asks later. Longest reach on the pier, slowest hands in the game.',
  },
};

// The three stages. Each one is a different hour and a different
// palette, drawn in code — no images, no network.
export const STAGES = [
  {
    id: 'pier',
    name: 'STORM PIER',
    sub: 'dusk, rain coming in off the sea',
    skyTop: '#2b2350',
    skyMid: '#7a4a6b',
    skyLow: '#e0784a',
    sea: '#1d2f4a',
    wood: '#5a3d28',
    woodDark: '#3c2818',
    accent: '#ffd27a',
  },
  {
    id: 'lighthouse',
    name: 'LIGHTHOUSE ROOF',
    sub: 'midnight, the beam sweeps the town',
    skyTop: '#070d1f',
    skyMid: '#12233f',
    skyLow: '#274b6d',
    sea: '#0a1626',
    wood: '#4a4a52',
    woodDark: '#2e2e36',
    accent: '#ffe9a8',
  },
  {
    id: 'market',
    name: 'FISH MARKET DAWN',
    sub: 'first light, stalls opening, gulls overhead',
    skyTop: '#7fa8c9',
    skyMid: '#e8b48a',
    skyLow: '#f7d9a0',
    sea: '#3d6b8a',
    wood: '#7a5a34',
    woodDark: '#54401f',
    accent: '#ff5a3c',
  },
];

// Keys. Player one on the left hand, player two on the right hand.
// Mouse clicks the menus; the fight itself is keyboard only.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', sweep: 'KeyG', projectile: 'KeyH', heavy: 'KeyJ', super: 'KeyK' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'Comma', sweep: 'Period', projectile: 'Slash', heavy: 'Quote', super: 'Semicolon' },
};

export const MENU_KEYS = {
  start: ['Enter', 'Space'],
  rematch: ['KeyR'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  stagePrev: ['Digit1'],
  stageNext: ['Digit2'],
  stagePick: ['Digit3'],
  dummy: ['KeyT'],
};
