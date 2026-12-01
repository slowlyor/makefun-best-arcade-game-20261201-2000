// Salvage Drift — the world: one tug, drifting rocks, glowing pods, and the
// rules that tie them together. Pure state and stepping; nothing here draws.
import { FIELD, GAME, POD, PULSE, ROCK, SHIP, STEP } from './config.js';

export const EVENT_HIT = 1; // the tug took a rock hit this step
export const EVENT_OVER = 2; // hull reached zero this step
export const EVENT_POD = 4; // a pod was collected this step
export const EVENT_PULSE = 8; // a pulse went off this step
export const EVENT_WAVE = 16; // the wave rose this step
export const EVENT_NEAR_MISS = 32; // a rock slipped past for a bonus

const TAU = Math.PI * 2;

function wrap(value, size) {
  if (value < 0) return value + size;
  if (value >= size) return value - size;
  return value;
}

function makeRock(random, wave, edge) {
  const radius = random.range(ROCK.minRadius, ROCK.maxRadius);
  const speed = random.range(0.6, 1.15) * (ROCK.baseSpeed + ROCK.speedPerWave * (wave - 1));
  const angle = random.range(0, TAU);
  let x;
  let y;
  if (edge) {
    // Spawn just outside one edge so the belt refills from off-screen.
    const side = Math.floor(random.range(0, 4));
    if (side === 0) { x = -radius; y = random.range(0, FIELD.height); }
    else if (side === 1) { x = FIELD.width + radius; y = random.range(0, FIELD.height); }
    else if (side === 2) { x = random.range(0, FIELD.width); y = -radius; }
    else { x = random.range(0, FIELD.width); y = FIELD.height + radius; }
  } else {
    x = random.range(60, FIELD.width - 60);
    y = random.range(60, FIELD.height - 60);
  }
  // Craggy outline: a fixed set of radial bumps per rock, so each one keeps
  // its own silhouette while it spins.
  const bumps = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) bumps.push(random.range(0.72, 1.18));
  return {
    x, y, radius,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    spin: random.range(-1.4, 1.4),
    angle: random.range(0, TAU),
    bumps,
    nearMissPaid: false,
  };
}

function makePod(random) {
  return {
    x: random.range(40, FIELD.width - 40),
    y: random.range(40, FIELD.height - 40),
    vx: random.range(-POD.drift, POD.drift),
    vy: random.range(-POD.drift, POD.drift),
    phase: random.range(0, TAU),
    age: 0,
  };
}

export function createWorld(random) {
  const state = {
    ship: {
      x: FIELD.width / 2, y: FIELD.height / 2,
      vx: 0, vy: 0, aim: -Math.PI / 2,
      invulnerable: 0, thrusting: false,
    },
    rocks: [],
    pods: [],
    particles: [], // short-lived sparks: pulse rings, pod bursts, hull hits
    rings: [],
    score: 0,
    hull: GAME.hull,
    wave: 1,
    podsCollected: 0,
    combo: 0,
    bestCombo: 0,
    charges: PULSE.maxCharges,
    pulseCooldown: 0,
    podTimer: 0,
    shake: 0,
    time: 0,
    floaters: [], // rising "+10" score labels
  };

  function rockTarget() {
    return Math.min(ROCK.maxCount, ROCK.baseCount + ROCK.extraPerWave * (state.wave - 1));
  }

  function spawnRocks(count, edge) {
    for (let i = 0; i < count; i += 1) state.rocks.push(makeRock(random, state.wave, edge));
  }

  function reset() {
    state.ship.x = FIELD.width / 2;
    state.ship.y = FIELD.height / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.aim = -Math.PI / 2;
    state.ship.invulnerable = 0;
    state.ship.thrusting = false;
    state.rocks = [];
    state.pods = [];
    state.particles = [];
    state.rings = [];
    state.floaters = [];
    state.score = 0;
    state.hull = GAME.hull;
    state.wave = 1;
    state.podsCollected = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.charges = PULSE.maxCharges;
    state.pulseCooldown = 0;
    state.podTimer = 0;
    state.shake = 0;
    state.time = 0;
    spawnRocks(rockTarget(), false);
    for (let i = 0; i < 3; i += 1) state.pods.push(makePod(random));
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: random.range(0.25, 0.6), maxLife: 0.6,
        colour, size: random.range(1.5, 3.5),
      });
    }
  }

  function floater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, life: 0.9, maxLife: 0.9 });
  }

  function firePulse() {
    if (state.charges <= 0 || state.pulseCooldown > 0) return 0;
    state.charges -= 1;
    state.pulseCooldown = PULSE.cooldown;
    state.rings.push({ x: state.ship.x, y: state.ship.y, radius: 8, maxRadius: PULSE.radius, life: 0.4, maxLife: 0.4 });
    let shattered = 0;
    for (let i = state.rocks.length - 1; i >= 0; i -= 1) {
      const rock = state.rocks[i];
      const d = Math.hypot(rock.x - state.ship.x, rock.y - state.ship.y);
      if (d < PULSE.radius + rock.radius * 0.5) {
        burst(rock.x, rock.y, '#ff9d5c', 10, 160);
        state.rocks.splice(i, 1);
        shattered += 1;
      }
    }
    return EVENT_PULSE | (shattered > 0 ? 0 : 0);
  }

  function collectPod(pod, index) {
    state.pods.splice(index, 1);
    state.podsCollected += 1;
    state.combo = Math.min(GAME.comboCap, state.combo + 1);
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    const gained = POD.baseScore * state.combo;
    state.score += gained;
    if (state.charges < PULSE.maxCharges) state.charges += 1;
    burst(pod.x, pod.y, '#39ff9d', 12, 140);
    floater(pod.x, pod.y - 14, `+${gained}`, '#39ff9d');
    if (state.podsCollected % GAME.podsPerWave === 0) {
      state.wave += 1;
      spawnRocks(ROCK.extraPerWave, true);
      return EVENT_POD | EVENT_WAVE;
    }
    return EVENT_POD;
  }

  function hitRock(rock) {
    state.hull -= 1;
    state.combo = 0;
    state.ship.invulnerable = GAME.invulnerableSeconds;
    state.shake = 0.45;
    burst(state.ship.x, state.ship.y, '#ff4d6d', 22, 240);
    floater(state.ship.x, state.ship.y - 24, 'HULL HIT', '#ff4d6d');
    // Knock the tug away from the rock and shove the rock aside so the two
    // separate instead of grinding through each other.
    const dx = state.ship.x - rock.x;
    const dy = state.ship.y - rock.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ship.vx += (dx / d) * 260;
    state.ship.vy += (dy / d) * 260;
    rock.vx -= (dx / d) * 60;
    rock.vy -= (dy / d) * 60;
    return state.hull <= 0 ? EVENT_HIT | EVENT_OVER : EVENT_HIT;
  }

  /**
   * Advance the world one fixed step. `thrust` is a unit vector or null,
   * `aim` the mouse angle, `pulse` true when the player fired this step.
   * Returns a bitmask of EVENT_* flags.
   */
  function step(dt, thrust, aim, pulse) {
    const ship = state.ship;
    let events = 0;
    state.time += dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (state.shake > 0) state.shake -= dt;

    if (pulse) events |= firePulse();

    ship.thrusting = thrust !== null;
    if (thrust) {
      ship.vx += thrust.x * SHIP.thrust * dt;
      ship.vy += thrust.y * SHIP.thrust * dt;
    }
    const damp = Math.exp(-SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = wrap(ship.x + ship.vx * dt, FIELD.width);
    ship.y = wrap(ship.y + ship.vy * dt, FIELD.height);
    if (aim !== null) ship.aim = aim;

    for (const rock of state.rocks) {
      rock.x = wrap(rock.x + rock.vx * dt, FIELD.width);
      rock.y = wrap(rock.y + rock.vy * dt, FIELD.height);
      rock.angle += rock.spin * dt;
      // Near-miss: a rock sweeping close by without touching pays a bonus,
      // once per rock, so risky flying is worth something.
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (!rock.nearMissPaid && d < GAME.nearMissRadius + rock.radius && d > SHIP.radius + rock.radius) {
        rock.nearMissPaid = true;
        state.score += GAME.nearMissScore;
        floater(ship.x, ship.y - 22, `+${GAME.nearMissScore} NEAR MISS`, '#ffd23e');
        events |= EVENT_NEAR_MISS;
      }
    }

    state.podTimer += dt;
    if (state.podTimer >= POD.spawnEvery && state.pods.length < POD.cap) {
      state.podTimer = 0;
      state.pods.push(makePod(random));
    }
    for (const pod of state.pods) {
      pod.age += dt;
      pod.x = wrap(pod.x + pod.vx * dt, FIELD.width);
      pod.y = wrap(pod.y + pod.vy * dt, FIELD.height);
    }

    for (let i = state.pods.length - 1; i >= 0; i -= 1) {
      const pod = state.pods[i];
      if (Math.hypot(pod.x - ship.x, pod.y - ship.y) < POD.radius + SHIP.radius + 4) {
        events |= collectPod(pod, i);
      }
    }

    if (ship.invulnerable <= 0) {
      for (const rock of state.rocks) {
        if (Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.radius + SHIP.radius - 2) {
          events |= hitRock(rock);
          break;
        }
      }
    }

    while (state.rocks.length < rockTarget()) {
      state.rocks.push(makeRock(random, state.wave, true));
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i -= 1) {
      const r = state.rings[i];
      r.life -= dt;
      r.radius += (r.maxRadius - r.radius) * dt * 14;
      if (r.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
