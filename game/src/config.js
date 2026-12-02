// NOVA BLOOM — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 16,
  speed: 430,
  /** Seconds between shots (hold to fire). */
  fireInterval: 0.16,
  rapidInterval: 0.085,
  invulnerable: 2,
  /** How far from the edges the ship may fly. */
  top: 150,
  bottom: 676,
};

export const BULLET = {
  speed: 760,
  radius: 5,
  /** A bullet that leaves the top without hitting breaks the combo. */
  missBreaksCombo: true,
};

export const LIVES = 3;

/** Enemy kinds and their base stats. Speed and spawn rate grow with the wave. */
export const FOE = {
  drifter: { hp: 1, speed: 120, radius: 18, points: 50 },
  weaver: { hp: 1, speed: 150, radius: 17, points: 80 },
  charger: { hp: 2, speed: 110, radius: 19, points: 120 },
  bramble: { hp: 46, speed: 55, radius: 52, points: 1000 },
};

export const WAVE = {
  /** First wave spawns this many foes, then +2 a wave. */
  baseCount: 7,
  perWave: 2,
  /** Seconds between spawns on wave 1; each wave multiplies by this (to a floor). */
  interval: 0.85,
  intervalScale: 0.93,
  minInterval: 0.26,
  /** Foe speed grows this much per wave. */
  speedPerWave: 11,
  /** A boss (bramble) anchors every 5th wave. */
  bossEvery: 5,
  /** Seconds of calm and bonus text between waves. */
  clearPause: 2.6,
  clearBonus: 100,
};

export const MOTE = {
  radius: 11,
  speed: 150,
  points: 25,
  /** Chance a destroyed foe drops a sun mote. */
  dropChance: 0.7,
};

export const POWERUP = {
  radius: 15,
  speed: 110,
  /** Chance a destroyed foe drops a power-up instead of a mote. */
  dropChance: 0.1,
  /** Seconds a timed power-up lasts. */
  duration: 12,
};

/** Combo: +1 a kill, x1 + one step per 8 combo, capped here. A hit or a miss resets it. */
export const COMBO = { step: 8, maxMultiplier: 5 };

/** Pool sizes: everything is allocated once, at boot; nothing allocates mid-game. */
export const POOL = { bullets: 96, foes: 48, foeShots: 64, motes: 40, powerups: 8, particles: 256, floaters: 20 };

export const PALETTE = {
  backdrop: '#070a1a',
  skyTop: '#141a3d',
  skyMid: '#1d1440',
  skyBottom: '#0a2a33',
  nebulaPink: '#ff5fa2',
  nebulaTeal: '#2de2c5',
  nebulaGold: '#ffc44d',
  ship: '#7df9ff',
  shipCore: '#fff7c0',
  bullet: '#8ef6ff',
  foeDrifter: '#ff5470',
  foeWeaver: '#c77dff',
  foeCharger: '#ff9f1c',
  foeBoss: '#ff2e88',
  foeShot: '#ff6b9d',
  mote: '#ffd23f',
  powerSpread: '#7CFC98',
  powerRapid: '#4cc9f0',
  powerShield: '#f72585',
  panel: '#141830ee',
  panelEdge: '#3d5a80',
  text: '#f4f7ff',
  muted: '#9aa7c7',
  danger: '#ff5470',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-bloom.best';
