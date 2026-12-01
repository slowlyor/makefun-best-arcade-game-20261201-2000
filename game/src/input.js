// Keyboard + mouse, read fresh every frame. Thrust keys are WASD or arrows,
// Space or a click fires the pulse, R restarts from the game-over screen.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PULSE = 'pulse';
export const ACTION_RESTART = 'restart';
export const ACTION_PAUSE = 'pause';

const THRUST_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, inside: false };

  function onKeyDown(event) {
    if (THRUST_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }
  function onMouseDown(event) {
    event.preventDefault();
    pressed.add('Mouse');
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }
  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    mouse,
    /** Unit thrust direction from the keys held this frame, or null. */
    thrust() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      if (x === 0 && y === 0) return null;
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** True once for each fresh press of the named action since the last frame. */
    action(name) {
      if (name === ACTION_PULSE) return pressed.has('Space') || pressed.has('Mouse');
      if (name === ACTION_CONFIRM) return pressed.has('Enter') || pressed.has('Space') || pressed.has('Mouse');
      if (name === ACTION_RESTART) return pressed.has('KeyR') || pressed.has('Mouse');
      if (name === ACTION_PAUSE) return pressed.has('KeyP') || pressed.has('Escape');
      return false;
    },
    /** Call at the end of each frame: one-shot presses are spent. */
    endFrame() {
      pressed.clear();
    },
  };
}
