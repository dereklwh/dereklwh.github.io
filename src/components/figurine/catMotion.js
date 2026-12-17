// Pure timeline for the cat visit: seconds in, positions and angles out. World units, before the turntable spins.
export const VIEW = -0.6; // how far the base turns to show the bed
export const CAT = { land: 0.5, enter: 1.1, meow: 1.55, circle: 3.5, settle: 8.1, asleep: 9.6, shh: 10.4, end: 17 };

const TAU = Math.PI * 2;
const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (a, b, t) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const BED = { x: 0.56, z: -0.25 };
const BED_FLOOR = 0.07;
export const SIZE = 1.3;
const BODY = 0.34 * SIZE; // spine length
const BEND = { circle: 2.1, sleep: 2.75 }; // radians of curl along the spine

const bezier = (p, u) => {
  const v = 1 - u;
  return p[0] * v ** 3 + 3 * p[1] * v * v * u + 3 * p[2] * v * u * u + p[3] * u ** 3;
};
const hop = (a, b, t) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);

// edge: how far right the frame reaches, so he always walks in from the side of the picture
export function catPose(t, edge = 1.6) {
  const fall = clamp(t / CAT.land);
  const s = t - CAT.land;
  const wobble = s > 0 ? Math.exp(-6 * s) * Math.cos(s * 20) * 0.32 : 0;
  const bed = { y: 2.9 * (1 - fall * fall), squash: s > 0 ? 1 - wobble : 1.08 };

  const lie = ease(CAT.settle, CAT.asleep, t);
  const bend = BEND.circle * ease(CAT.circle - 0.7, CAT.circle + 0.4, t) + (BEND.sleep - BEND.circle) * lie;
  const radius = BODY / BEND.circle + (BODY / BEND.sleep - BODY / BEND.circle) * lie;

  // In from the right, up onto the base, over the rim
  const u = clamp((t - CAT.enter) / (CAT.circle - CAT.enter));
  const R = BODY / BEND.circle;
  const px = [edge, edge - 0.45, BED.x + R + 0.02, BED.x + R];
  const pz = [0.78, 0.74, 0.3, BED.z];
  const spin = ease(CAT.circle, CAT.settle + 0.9, t) * 0.15 + clamp((t - CAT.circle) / (CAT.settle + 0.9 - CAT.circle)) * 0.85;
  const phi = Math.PI / 2 + spin * (TAU * 2 + 2.75);
  let x = bezier(px, u);
  let z = bezier(pz, u);
  let yaw;
  if (u < 1) {
    const e = 0.004;
    yaw = Math.atan2(bezier(px, u + e) - bezier(px, u - e), bezier(pz, u + e) - bezier(pz, u - e));
    if (yaw < 0) yaw += TAU;
  } else {
    x = BED.x + Math.sin(phi) * radius;
    z = BED.z + Math.cos(phi) * radius;
    yaw = phi + Math.PI / 2;
  }
  const at = (k) => CAT.enter + (CAT.circle - CAT.enter) * k;
  const y = -0.18 * (1 - ease(at(0.2), at(0.38), t)) + 0.1 * hop(at(0.18), at(0.4), t)
    + BED_FLOOR * ease(at(0.66), at(0.85), t) + 0.17 * hop(at(0.62), at(0.92), t);
  const walked = u * 1.6 + spin * (TAU * 2 + 2.75) * R;
  const breath = Math.sin((t - CAT.asleep) * 2.1) * lie * (1 - ease(CAT.end - 1.5, CAT.end, t));

  return {
    bed, x, y, z, yaw, bend, lie, breath,
    alpha: ease(CAT.enter, CAT.enter + 0.45, t),
    step: (walked / 0.27) * TAU,
    stride: (u > 0 ? 1 : 0) * (1 - ease(CAT.settle - 0.2, CAT.settle + 0.8, t)),
    eyes: Math.max(0, (1 - ease(CAT.asleep - 0.7, CAT.asleep, t)) * (Math.abs(t - 2.7) < 0.09 ? 0.1 : 1)),
    glance: ease(1.4, 1.8, t) * (1 - ease(2.6, 3.1, t)), // looks out at the visitor on the way in
  };
}

// Derek hops when the bed lands, watches the cat, and stays turned to the visitor while the base spins
export function watchCat(pose, t) {
  const p = { ...pose, head: { ...pose.head }, body: { ...pose.body } };
  const look = ease(0.3, 0.8, t) * (1 - ease(CAT.asleep + 0.6, CAT.asleep + 1.6, t)) * (1 - pose.hush);
  p.yaw -= VIEW * ease(0, 1.3, t);
  p.y += 0.07 * hop(CAT.land, CAT.land + 0.3, t);
  p.body.y += 0.3 * look;
  p.head.y += 0.72 * look;
  p.head.x += 0.16 * look * ease(2, 3.5, t);
  return p;
}
