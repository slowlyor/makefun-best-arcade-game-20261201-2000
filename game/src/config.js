// Salvage Drift — tuning knobs in one place. All distances are in logical
// field units; the field is wider than it is tall so the belt feels open.
export const FIELD = { width: 960, height: 600 };
export const STEP = 1 / 60;
export const BEST_KEY = 'salvage-drift-best';

export const SHIP = {
  radius: 13,
  thrust: 620, // acceleration while a thrust key is held
  drag: 1.6, // velocity damping per second
  maxSpeed: 340,
  turnGlow: 0.9,
};

export const PULSE = {
  radius: 120,
  maxCharges: 3,
  cooldown: 0.35, // seconds between pulses
};

export const POD = {
  radius: 9,
  baseScore: 10,
  spawnEvery: 1.1, // seconds between pod spawns while below the cap
  cap: 6,
  drift: 26,
};

export const ROCK = {
  minRadius: 16,
  maxRadius: 44,
  baseSpeed: 34,
  speedPerWave: 7,
  baseCount: 5,
  extraPerWave: 2,
  maxCount: 26,
};

export const GAME = {
  hull: 3,
  podsPerWave: 20,
  nearMissRadius: 52, // inside this, a rock passing by pays a bonus
  nearMissScore: 5,
  invulnerableSeconds: 2,
  comboCap: 8, // multiplier tops out at x8
};
