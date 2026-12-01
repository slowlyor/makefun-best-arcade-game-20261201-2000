// Salvage Drift — everything on screen, drawn in code: neon vector shapes on
// a starfield, a HUD with score on top, hull in a corner and the wave number.
import { FIELD, POD, PULSE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A fixed starfield, generated once, so the belt has depth behind the play.
  const stars = [];
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: rand() * FIELD.width,
      y: rand() * FIELD.height,
      size: 0.6 + rand() * 1.6,
      twinkle: rand() * TAU,
    });
  }

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * dpr);
    canvas.height = Math.round(FIELD.height * scale * dpr);
    return { scale, dpr };
  }

  function drawBackground(time) {
    const gradient = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, 60,
      FIELD.width / 2, FIELD.height / 2, FIELD.width * 0.7,
    );
    gradient.addColorStop(0, '#0a1030');
    gradient.addColorStop(1, '#05060f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const alpha = 0.35 + 0.35 * Math.sin(time * 1.6 + star.twinkle);
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    // Faint drift lanes: the belt's currents, drawn as thin guide lines.
    ctx.strokeStyle = 'rgba(80, 120, 255, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, (FIELD.height / 5) * i);
      ctx.bezierCurveTo(
        FIELD.width * 0.3, (FIELD.height / 5) * i - 26,
        FIELD.width * 0.7, (FIELD.height / 5) * i + 26,
        FIELD.width, (FIELD.height / 5) * i,
      );
      ctx.stroke();
    }
  }

  function drawRock(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    const count = rock.bumps.length;
    for (let i = 0; i <= count; i += 1) {
      const angle = (i / count) * TAU;
      const r = rock.radius * rock.bumps[i % count];
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#1b1f33';
    ctx.fill();
    ctx.strokeStyle = '#ff9d5c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 157, 92, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-rock.radius * 0.4, -rock.radius * 0.2);
    ctx.lineTo(rock.radius * 0.3, rock.radius * 0.35);
    ctx.moveTo(rock.radius * 0.1, -rock.radius * 0.5);
    ctx.lineTo(-rock.radius * 0.2, rock.radius * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  function drawPod(pod, time) {
    const pulse = 1 + 0.18 * Math.sin(time * 5 + pod.phase);
    const glow = ctx.createRadialGradient(pod.x, pod.y, 1, pod.x, pod.y, POD.radius * 3.2);
    glow.addColorStop(0, 'rgba(57, 255, 157, 0.55)');
    glow.addColorStop(1, 'rgba(57, 255, 157, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pod.x, pod.y, POD.radius * 3.2, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(pod.x, pod.y);
    ctx.rotate(time * 1.2 + pod.phase);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#39ff9d';
    ctx.beginPath();
    ctx.moveTo(0, -POD.radius);
    ctx.lineTo(POD.radius * 0.8, 0);
    ctx.lineTo(0, POD.radius);
    ctx.lineTo(-POD.radius * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#052012';
    ctx.beginPath();
    ctx.arc(0, 0, POD.radius * 0.28, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, time) {
    if (ship.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while shielded
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.aim);
    if (ship.thrusting) {
      const flicker = 12 + Math.random() * 10;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.lineTo(-10 - flicker, 0);
      ctx.lineTo(-10, -5);
      ctx.closePath();
      ctx.fill();
    }
    // The tug: a dart hull, a cockpit dot and two salvage claws up front.
    ctx.fillStyle = '#37e6ff';
    ctx.strokeStyle = '#bff6ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.lineTo(18, -13);
    ctx.moveTo(12, 8);
    ctx.lineTo(18, 13);
    ctx.stroke();
    ctx.fillStyle = '#062a33';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, best) {
    // Score, dead centre on top — the number the whole game is about.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText(`SCORE ${state.score}`, FIELD.width / 2, 12);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#8fa8d8';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width / 2, 50);

    // Hull: three tug icons top-left, lost ones drawn as dim outlines.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('HULL', 18, 16);
    for (let i = 0; i < 3; i += 1) {
      const x = 24 + i * 30;
      const y = 44;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < state.hull ? '#ff4d6d' : 'rgba(255, 77, 109, 0.18)';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 18, 14);
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`${state.podsCollected % 20}/20 pods to next wave`, FIELD.width - 18, 42);

    // Pulse charges, bottom-left: filled cells are ready pulses.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('PULSE', 18, FIELD.height - 34);
    for (let i = 0; i < PULSE.maxCharges; i += 1) {
      const x = 18 + i * 26;
      const y = FIELD.height - 26;
      ctx.fillStyle = i < state.charges ? '#37e6ff' : 'rgba(55, 230, 255, 0.15)';
      roundRect(ctx, x, y, 20, 10, 5);
      ctx.fill();
    }

    // Combo, bottom-right, only while a streak is alive.
    if (state.combo > 1) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#39ff9d';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width - 18, FIELD.height - 36);
    }
  }

  function panel(title, lines, accent) {
    const width = 520;
    const height = 120 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(5, 8, 20, 0.82)';
    roundRect(ctx, x, y, width, height, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(title, FIELD.width / 2, y + 52);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '600 18px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, y + 108 + i * 34);
    });
  }

  function draw(state, screen, best) {
    const { scale, dpr } = fitCanvas();
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    if (state.shake > 0) {
      const magnitude = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    drawBackground(state.time);

    if (screen === SCREEN_TITLE) {
      for (const rock of state.rocks) drawRock(rock);
      for (const pod of state.pods) drawPod(pod, state.time);
      panel('SALVAGE DRIFT', [
        'Dodge the rocks. Grab the glowing pods.',
        'Click or Space fires a pulse — every pod recharges one.',
        'WASD / arrows to thrust · mouse to aim · P to pause',
        'Press Enter or click to launch',
      ], '#37e6ff');
      return;
    }

    for (const rock of state.rocks) drawRock(rock);
    for (const pod of state.pods) drawPod(pod, state.time);
    for (const ring of state.rings) {
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = '#37e6ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.colour;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    if (screen !== SCREEN_OVER) drawShip(state.ship, state.time);
    for (const floater of state.floaters) {
      ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
      ctx.fillStyle = floater.colour;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      // Keep a rising label inside the field so it never clips off the top.
      ctx.fillText(floater.text, floater.x, Math.max(18, floater.y));
    }
    ctx.globalAlpha = 1;
    drawHud(state, best);

    if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['P or Esc to keep drifting'], '#8fa8d8');
    }
    if (screen === SCREEN_OVER) {
      panel('GAME OVER', [
        `Final score  ${state.score}`,
        `Wave reached  ${state.wave}   ·   Best combo  x${state.bestCombo}`,
        `Pods salvaged  ${state.podsCollected}`,
        'Press R or click to drift again',
      ], '#ff4d6d');
    }
  }

  return { draw };
}
