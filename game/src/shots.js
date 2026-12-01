// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot — thrust toward the nearest pod, swerve off any rock that
// gets close — so the frame is what a short game really looks like, and the
// same seed always gives the same frame.
import { FIELD, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Is the ship on course to hit a rock within `horizon` seconds if it keeps this velocity? */
function dangerAhead(state, horizon) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = ship.x + ship.vx * t;
    const y = ship.y + ship.vy * t;
    for (const rock of state.rocks) {
      const rx = rock.x + rock.vx * t;
      const ry = rock.y + rock.vy * t;
      if (Math.hypot(rx - x, ry - y) < rock.radius + SHIP.radius + 14) return rock;
    }
  }
  return null;
}

/**
 * Steer the tug: chase the nearest pod, unless a rock is closing in, in
 * which case thrust away from it. Returns a unit thrust vector or null.
 * `bold` flies closer to the rocks — the end scene uses it and gets caught.
 */
function autopilot(state, bold) {
  const ship = state.ship;
  const rock = dangerAhead(state, bold ? 0.3 : 0.8);
  if (rock) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  // Keep the tug off the very edge so it stays readable on screen.
  const margin = 90;
  let tx = ship.x;
  let ty = ship.y;
  if (ship.x < margin) tx = margin + 60;
  if (ship.x > FIELD.width - margin) tx = FIELD.width - margin - 60;
  if (ship.y < margin) ty = margin + 60;
  if (ship.y > FIELD.height - margin) ty = FIELD.height - margin - 60;
  if (tx !== ship.x || ty !== ship.y) {
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  let nearest = null;
  let nearestDistance = Infinity;
  for (const pod of state.pods) {
    const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = pod;
    }
  }
  if (nearest === null) return null;
  const dx = nearest.x - ship.x;
  const dy = nearest.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 12) return null;
  return { x: dx / d, y: dy / d };
}

function aimAt(state) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const pod of state.pods) {
    const d = Math.hypot(pod.x - state.ship.x, pod.y - state.ship.y);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = pod;
    }
  }
  const target = nearest ?? { x: FIELD.width / 2, y: 0 };
  return Math.atan2(target.y - state.ship.y, target.x - state.ship.x);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, null, -Math.PI / 2, false);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const bold = name === 'end';
  const limit = bold ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const thrust = autopilot(world.state, bold);
    const aim = aimAt(world.state);
    // The play pilot fires a pulse when a rock closes in; the end pilot
    // never does, so it eventually runs out of luck.
    const close = dangerAhead(world.state, 0.35);
    const pulse = !bold && close !== null && world.state.charges > 0;
    if (world.step(STEP, thrust, aim, pulse) & EVENT_OVER) {
      over = true;
      break;
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
