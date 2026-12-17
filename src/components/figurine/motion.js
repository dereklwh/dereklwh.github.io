// Pure timeline: seconds in, joint angles out. No three.js or DOM, so it runs in Node.
export const HUSH = 3.4; // seconds for the finger-to-lips pose
export const T = { walkEnd: 3.3, waveStart: 3.5, waveEnd: 6, idleEnd: 10 };

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a, b, t) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const CYCLES = 3.5;
const RX = 0.62;
const RZ = 0.5;

// Round the back of the base, then straight out to the front so he arrives facing the visitor
const pathAt = (u) => {
  if (u < 0.5) return [RX * Math.sin(u * Math.PI * 2), RZ * Math.cos(u * Math.PI * 2)];
  const v = u * 2 - 1;
  return [-2.4 * v * (1 - v) ** 2, -RZ + 2 * RZ * v * v * (3 - 2 * v) - 1.2 * v * v * (1 - v)];
};
// Sampled by distance, so he keeps an even pace: [distance, x, z, heading]
const PATH = (() => {
  const out = [[0, 0, RZ, Math.PI / 2]];
  let [x, z] = pathAt(0);
  for (let i = 1; i <= 240; i++) {
    const [nx, nz] = pathAt(i / 240);
    const [d, , , last] = out[i - 1];
    const raw = Math.atan2(nx - x, nz - z);
    out.push([d + Math.hypot(nx - x, nz - z), nx, nz, raw + Math.round((last - raw) / (Math.PI * 2)) * Math.PI * 2]);
    [x, z] = [nx, nz];
  }
  out[240][3] = Math.PI * 2;
  // Average the heading over nearby samples so he leans into corners early
  return out.map(([d, px, pz], i) => {
    const r = Math.min(20, i, 240 - i);
    const near = out.slice(i - r, i + r + 1);
    return [d, px, pz, near.reduce((sum, p) => sum + p[3], 0) / near.length];
  });
})();
const alongPath = (k) => {
  const d = k * PATH[240][0];
  const i = Math.max(1, PATH.findIndex((p) => p[0] >= d - 1e-9));
  const [a, b] = [PATH[i - 1], PATH[i]];
  const f = clamp((d - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * f);
};

// Constant pace with short eased ends
const progress = (s) => {
  const e = 0.12;
  const area = 1 - e;
  if (s < e) return (s * s) / (2 * e) / area;
  if (s > 1 - e) return 1 - ((1 - s) * (1 - s)) / (2 * e) / area;
  return (s - e / 2) / area;
};

const blinkAt = (t, at) => {
  const d = Math.abs(t - at);
  return d < 0.09 ? d / 0.09 : 1;
};

function addWave(p, w, amount) {
  // w runs 0..1 over the whole gesture
  const up = smooth(0, 0.18, w) * (1 - smooth(0.82, 1, w)) * amount;
  const swing = Math.sin(clamp((w - 0.18) / 0.64) * Math.PI * 6) * up;
  p.armR.z += -1.62 * up;
  p.armR.x += -0.18 * up;
  p.foreR.z += -0.7 * up + swing * 0.45;
  p.head.z -= 0.08 * up;
  p.head.y += -0.06 * up;
  p.body.z -= 0.03 * up;
  p.mouth += 0.9 * up;
  p.palm = up;
}

// Chin down, steady stare, finger to lips. The arm itself is solved in the rig.
function addHush(p, s) {
  const w = smooth(0, 0.38, s) * (1 - smooth(HUSH - 0.45, HUSH, s));
  const settle = Math.sin(clamp((s - 0.3) / 0.35) * Math.PI) * 0.035;
  p.hush = w;
  p.head.x += 0.15 * w + settle;
  p.head.y += 0.07 * w;
  p.head.z += 0.05 * w;
  p.body.y += -0.14 * w;
  p.blink = Math.min(1 - 0.22 * w, blinkAt(s, 0.16));
  p.mouth = 1 - 0.35 * w;
}

// Blend two poses, taking the short way round for the turn
export function mixPose(a, b, k) {
  const out = {};
  for (const key of Object.keys(b)) {
    if (typeof b[key] === 'object') {
      out[key] = {};
      for (const axis of Object.keys(b[key])) out[key][axis] = a[key][axis] + (b[key][axis] - a[key][axis]) * k;
    } else {
      let from = a[key];
      if (key === 'yaw') from += Math.round((b.yaw - from) / (Math.PI * 2)) * Math.PI * 2;
      out[key] = from + (b[key] - from) * k;
    }
  }
  return out;
}

export function poseAt(t, waveT = null, hushT = null) {
  const s = clamp(t / T.walkEnd);
  const gone = progress(s);
  const [x, z, heading] = alongPath(gone);
  const walking = smooth(0, 0.25, t) * (1 - smooth(T.walkEnd - 0.3, T.walkEnd + 0.05, t));
  const g = gone * CYCLES * Math.PI * 2;
  const step = Math.sin(g);
  const setOff = smooth(-0.3, 0.4, t); // from facing the visitor into the walk
  const settle = 1 - smooth(T.idleEnd - 1, T.idleEnd, t);
  const breath = Math.sin(t * 2.4) * (1 - walking) * settle;

  const p = {
    x,
    z,
    y: 0,
    yaw: heading * setOff,
    body: { x: 0.06 * walking, y: step * 0.09 * walking, z: 0 },
    breath: 1 + breath * 0.012,
    head: { x: -0.03 * walking + breath * 0.012, y: -step * 0.07 * walking, z: Math.cos(g) * 0.025 * walking },
    hair: Math.cos(g * 2 - 0.9) * 0.022 * walking,
    armL: { x: step * 0.62 * walking, z: 0.16 },
    armR: { x: -step * 0.62 * walking, z: -0.16 },
    foreL: { x: -0.35 * walking - 0.08, z: 0 },
    foreR: { x: -0.35 * walking - 0.08, z: 0 },
    legL: -step * 0.5 * walking,
    legR: step * 0.5 * walking,
    kneeL: Math.max(0, Math.cos(g)) * 0.75 * walking,
    kneeR: Math.max(0, -Math.cos(g)) * 0.75 * walking,
    blink: Math.min(blinkAt(t, 1.6), blinkAt(t, 4.25), blinkAt(t, 5.9), blinkAt(t, 7.8), blinkAt(t, 9.3)),
    mouth: 1,
    hush: 0,
    palm: 0, // 1 turns the waving palm to the viewer
  };
  if (t > T.waveStart && t < T.waveEnd) addWave(p, (t - T.waveStart) / (T.waveEnd - T.waveStart), 1);
  if (waveT !== null) addWave(p, clamp(waveT), 1);
  if (hushT !== null) addHush(p, hushT);
  return p;
}
