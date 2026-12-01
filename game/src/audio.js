// All sound is synthesized with WebAudio oscillators — no audio files, no
// network. Created lazily on the first user gesture so the browser allows it.
let context = null;
let muted = false;

function ensureContext() {
  if (context === null) {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function blip({ type, from, to, seconds, gain }) {
  if (muted) return;
  const audio = ensureContext();
  if (audio === null) return;
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  envelope.gain.setValueAtTime(gain, now);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(envelope).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds + 0.02);
}

export const sfx = {
  unlock() {
    ensureContext();
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  pickup(combo) {
    // The pitch climbs with the combo: a streak sounds like a streak.
    const base = 520 + Math.min(combo, 8) * 60;
    blip({ type: 'sine', from: base, to: base * 1.6, seconds: 0.12, gain: 0.16 });
  },
  pulse() {
    blip({ type: 'square', from: 340, to: 70, seconds: 0.22, gain: 0.12 });
  },
  hit() {
    blip({ type: 'sawtooth', from: 160, to: 40, seconds: 0.35, gain: 0.2 });
  },
  nearMiss() {
    blip({ type: 'triangle', from: 900, to: 1300, seconds: 0.08, gain: 0.08 });
  },
  wave() {
    blip({ type: 'sine', from: 440, to: 440, seconds: 0.1, gain: 0.12 });
    setTimeout(() => blip({ type: 'sine', from: 660, to: 660, seconds: 0.14, gain: 0.12 }), 110);
  },
  over() {
    blip({ type: 'sawtooth', from: 220, to: 55, seconds: 0.7, gain: 0.16 });
  },
};
