// A small synthesised meow: a buzzy tone through two moving vowel filters (ee, ah, oo)
function playMeow(ctx, out, at, pitch = 1) {
  const end = at + 0.62;
  const glide = (param, points) => {
    param.setValueAtTime(points[0][1], at);
    for (const [t, v] of points.slice(1)) param.linearRampToValueAtTime(v, at + t);
  };
  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  glide(voice.frequency, [[0, 560 * pitch], [0.14, 820 * pitch], [0.3, 780 * pitch], [0.62, 470 * pitch]]);
  const wobble = ctx.createOscillator();
  const depth = ctx.createGain();
  wobble.frequency.value = 22;
  depth.gain.value = 9;
  wobble.connect(depth).connect(voice.frequency);

  const level = ctx.createGain();
  glide(level.gain, [[0, 0], [0.07, 0.3], [0.28, 0.38], [0.62, 0]]);
  const formant = (points, q, amount) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    glide(f.frequency, points);
    const g = ctx.createGain();
    g.gain.value = amount;
    voice.connect(f).connect(g).connect(level);
  };
  formant([[0, 600], [0.2, 1150], [0.62, 560]], 3, 1);
  formant([[0, 2700], [0.22, 1900], [0.62, 1000]], 5, 0.7);
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 4200;
  level.connect(soft).connect(out);
  for (const o of [voice, wobble]) {
    o.start(at);
    o.stop(end);
  }
}

let shared = null;
// Browsers only allow sound that was unlocked during a tap, so call this from one
export function unlockSound() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) return;
  shared ??= new Ctx();
  if (shared.state !== 'running') shared.resume?.()?.catch?.(() => {});
}

export function meow() {
  unlockSound();
  if (!shared) return;
  playMeow(shared, shared.destination, shared.currentTime + 0.02, 0.92 + Math.random() * 0.18);
}

// Desk bell: a few clear partials, the high ones dying away first
export function ding() {
  unlockSound();
  if (!shared) return;
  const at = shared.currentTime + 0.01;
  for (const [freq, volume, length] of [[2093, 0.16, 1.1], [4210, 0.07, 0.6], [6340, 0.03, 0.3]]) {
    const tone = shared.createOscillator();
    const level = shared.createGain();
    tone.frequency.value = freq;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(volume, at + 0.004);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(level).connect(shared.destination);
    tone.start(at);
    tone.stop(at + length);
  }
}
