// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the belt. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_NEAR_MISS, EVENT_OVER, EVENT_POD, EVENT_PULSE, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PULSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(text) {
    status.textContent = text;
  }

  function startPlay() {
    world.reset();
    screen = SCREEN_PLAY;
    sfx.unlock();
    announce('Salvage Drift started. Dodge the rocks, collect the pods.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    sfx.over();
    announce(`Game over. Final score ${world.state.score}, wave ${world.state.wave}, best combo times ${world.state.bestCombo}. Press R to drift again.`);
  }

  function handleEvents(events) {
    if (events & EVENT_POD) sfx.pickup(world.state.combo);
    if (events & EVENT_PULSE) sfx.pulse();
    if (events & EVENT_NEAR_MISS) sfx.nearMiss();
    if (events & EVENT_WAVE) {
      sfx.wave();
      announce(`Wave ${world.state.wave}. The belt thickens.`);
    }
    if (events & EVENT_HIT) sfx.hit();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;

    if (screen === SCREEN_TITLE) {
      // The belt drifts behind the title so the first frame is already alive.
      while (accumulator >= STEP) {
        world.step(STEP, null, -Math.PI / 2, false);
        accumulator -= STEP;
      }
      if (input.action(ACTION_CONFIRM)) startPlay();
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const thrust = input.thrust();
        let aim = null;
        if (input.mouse.inside) {
          const rect = canvas.getBoundingClientRect();
          const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
          const offsetX = (rect.width - FIELD.width * scale) / 2;
          const offsetY = (rect.height - FIELD.height * scale) / 2;
          const mouseX = (input.mouse.x - offsetX) / scale;
          const mouseY = (input.mouse.y - offsetY) / scale;
          aim = Math.atan2(mouseY - world.state.ship.y, mouseX - world.state.ship.x);
        }
        handleEvents(world.step(STEP, thrust, aim, input.action(ACTION_PULSE)));
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
      if (input.action(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.action(ACTION_PAUSE) || input.action(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
    } else if (screen === SCREEN_OVER) {
      if (input.action(ACTION_RESTART) || input.action(ACTION_CONFIRM)) startPlay();
    }

    renderer.draw(world.state, screen, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
