import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry,
  LatheGeometry, Path, PlaneGeometry, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ellipsoid, sculpt, smin } from './sculpt.js';

export const HEAD_Y = 0.6; // head centre above the neck joint
export const LEG = { thigh: 0.28, shin: 0.26, sole: 0.08, heel: -0.16, toe: 0.39 }; // joint spacing, then the shoe around the ankle

// Each piece remembers its palette key so colours can be swapped without rebuilding
export function merge(pieces) {
  const keys = [];
  const geos = pieces.map(({ geo, key, jitter }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    keys.push({ key, count: g.attributes.position.count, jitter });
    return g;
  });
  const out = mergeGeometries(geos);
  out.userData.keys = keys;
  return out;
}

export function paint(geo, palette) {
  const n = geo.attributes.position.count;
  const arr = geo.attributes.color?.array ?? new Float32Array(n * 3);
  const c = new Color();
  let o = 0;
  for (const { key, count, jitter } of geo.userData.keys) {
    c.set(palette[key]);
    for (let i = 0; i < count; i++) {
      const k = jitter ? jitter[i] : 1;
      arr[o++] = c.r * k;
      arr[o++] = c.g * k;
      arr[o++] = c.b * k;
    }
  }
  if (geo.attributes.color) geo.attributes.color.needsUpdate = true;
  else geo.setAttribute('color', new BufferAttribute(arr, 3));
}

export const at = (geo, key, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], s = [1, 1, 1]) => {
  geo.scale(...s);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  return { geo, key };
};
export const ball = (r, key, pos, s, rot) => at(new SphereGeometry(r, 14, 9), key, pos, rot, s);
const pill = (r, len, key, pos, rot, s) => at(new CapsuleGeometry(r, len, 3, 12), key, pos, rot, s);

const H = { x: 0.6, y: 0.62, z: 0.55 };

function skull() {
  const g = new SphereGeometry(1, 30, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const taper = y < 0 ? 1 - 0.2 * y * y : 1;
    p.setXYZ(i, p.getX(i) * H.x * taper, y * H.y, p.getZ(i) * H.z * taper);
  }
  g.computeVertexNormals();
  return { geo: g.translate(0, HEAD_Y, 0), key: 'skin' };
}

// Locks of hair: where each starts in degrees round the head (0 = face), and how far its tip drops
const LOCKS = [
  [-180, 3], [-150, 6], [-122, 3], [-97, 7], [-76, 3], [-57, 9], [-38, 4], [-24, 9], [-3, 5], [11, 2], [23, 8], [44, 5], [60, 9],
  [79, 4], [101, 7], [127, 3], [153, 6], [180, 3],
];
const rad = Math.PI / 180;
const ease = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// Full mop: locks fall from a crown set back on the head and end in a soft, uneven fringe
function mop() {
  const U = 126;
  const V = 12;
  const lock = (deg) => {
    const d = ((((deg + 180) % 360) + 360) % 360) - 180;
    const i = LOCKS.findIndex(([b]) => b > d);
    const k = (d - LOCKS[i - 1][0]) / (LOCKS[i][0] - LOCKS[i - 1][0]);
    return [Math.sin(k ** 1.7 * Math.PI) ** 0.75, LOCKS[i - 1][1]]; // skewed, so tips sweep to one side
  };
  const edge = (deg) => {
    const d = Math.abs(deg);
    const [k, drop] = lock(deg);
    return 68 + ease(44, 72, d) * 25 + ease(105, 150, d) * 20 + k * drop;
  };
  const crown = new Vector3(0.1, 1, -0.28).normalize();
  const dir = new Vector3();
  const pos = [];
  const idx = [];
  for (let j = 0; j <= V + 2; j++) {
    for (let i = 0; i <= U; i++) {
      const deg = (i / U) * 360 - 180;
      const v = Math.min(1, j / V);
      const e = edge(deg) * rad;
      dir.set(Math.sin(e) * Math.sin(deg * rad), Math.cos(e), Math.sin(e) * Math.cos(deg * rad));
      const span = crown.angleTo(dir);
      const a = Math.sin((1 - v) * span) / Math.sin(span);
      const b = Math.sin(v * span) / Math.sin(span);
      dir.multiplyScalar(b).addScaledVector(crown, a);
      const groove = (1 - lock(deg + (1 - v) * 30)[0]) * 0.065 * ease(0.1, 0.6, v);
      const lift = 0.06 * Math.exp(-((dir.x - 0.55) ** 2 + (dir.y - 0.7) ** 2 + dir.z ** 2) / 0.3);
      const full = 1.15 + 0.035 * Math.sin(v * Math.PI) + lift - 0.05 * v ** 5 - 0.06 * ease(110, 150, Math.abs(deg)) * v ** 3 - groove;
      const k = j <= V ? full : j === V + 1 ? full - 0.05 : 0.95;
      pos.push(dir.x * H.x * k, dir.y * H.y * k + HEAD_Y - (j > V ? 0.004 : 0), dir.z * H.z * k);
    }
  }
  for (let j = 0; j < V + 2; j++) {
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i;
      const b = a + U + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Close the shading seam at the back
  const n = g.attributes.normal;
  for (let j = 0; j <= V + 2; j++) {
    const a = j * (U + 1);
    const b = a + U;
    const m = new Vector3().fromBufferAttribute(n, a).add(new Vector3().fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, m.x, m.y, m.z);
    n.setXYZ(b, m.x, m.y, m.z);
  }
  return { geo: g, key: 'hair' };
}

function lensFrame(side) {
  const trace = (P, w, h, r, cut) => {
    const s = new P();
    const pts = [[-w, h], [w, h], [w - cut, -h], [-w + cut, -h]];
    pts.forEach(([x, y], i) => {
      const [px, py] = pts[(i + 3) % 4];
      const [nx, ny] = pts[(i + 1) % 4];
      const a = Math.hypot(px - x, py - y);
      const b = Math.hypot(nx - x, ny - y);
      const x1 = x + ((px - x) / a) * r;
      const y1 = y + ((py - y) / a) * r;
      if (i) s.lineTo(x1, y1);
      else s.moveTo(x1, y1);
      s.quadraticCurveTo(x, y, x + ((nx - x) / b) * r, y + ((ny - y) / b) * r);
    });
    s.closePath();
    return s;
  };
  const shape = trace(Shape, 0.245, 0.165, 0.06, 0.03);
  shape.holes.push(trace(Path, 0.208, 0.13, 0.04, 0.026));
  const g = new ExtrudeGeometry(shape, {
    depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 5,
  });
  return at(g, 'ink', [side * 0.272, HEAD_Y - 0.04, 0.495], [0, side * 0.3, 0]);
}

/* Low-profile trainer, lofted heel to toe so the side stripes can follow its surface */
const SHOE = { z0: -0.16, len: 0.55, base: -0.322 };
export const lerpAt = (pts, u) => {
  const i = Math.max(1, pts.findIndex(([x]) => x >= u));
  const [x0, y0] = pts[i - 1];
  const [x1, y1] = pts[i];
  const k = (u - x0) / (x1 - x0);
  return y0 + (y1 - y0) * k * k * (3 - 2 * k);
};
const shoeCap = (u) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 5));
const shoeW = (u) => lerpAt([[0, 0.088], [0.35, 0.09], [0.7, 0.112], [1, 0.1]], u) * shoeCap(u);
const shoeH = (u) => lerpAt([[0, 0.215], [0.4, 0.2], [0.72, 0.112], [1, 0.07]], u) * shoeCap(u) ** 0.8;

const shoeStep = (k) => k + (0.5 - 0.5 * Math.cos(k * Math.PI) - k) * 0.85; // closer rings at the ends

function shoeUpper() {
  const U = 18;
  const A = 12;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= A; j++) {
    const u = shoeStep(i / U);
    const a = (j / A) * Math.PI;
    const c = Math.cos(a);
    pos.push(Math.sign(c) * Math.abs(c) ** 0.6 * shoeW(u), SHOE.base + Math.sin(a) ** 0.6 * shoeH(u), SHOE.z0 + u * SHOE.len);
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < A; j++) {
    const a = i * (A + 1) + j;
    const b = a + A + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, key: 'shoe' };
}

// Points are [position along the shoe, fraction of its height there]
function stripe(side, pts, width) {
  const N = 11;
  const curve = new CatmullRomCurve3(pts.map(([u, f]) => new Vector3(u * SHOE.len, f * shoeH(u), 0)));
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N);
    const t = curve.getTangent(i / N);
    for (const e of [-1, 1]) {
      const z = p.x - t.y * e * width * 0.5;
      const u = Math.min(0.97, Math.max(0.03, z / SHOE.len));
      const y = Math.min(shoeH(u) * 0.97, Math.max(0.002, p.y + t.x * e * width * 0.5));
      const sin = (y / shoeH(u)) ** (1 / 0.6);
      const x = shoeW(u) * Math.sqrt(1 - sin * sin) ** 0.6;
      pos.push(side * (x + 0.005), SHOE.base + y + 0.002, SHOE.z0 + u * SHOE.len);
    }
    if (i < N) {
      const a = i * 2;
      idx.push(...(side > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, key: 'stripe' };
}

function sole(key, y, h, grow) {
  const pts = [];
  const at2 = (i, s) => {
    const u = shoeStep(i / 24);
    return new Vector2(s * shoeW(u) * grow, -(u - 0.5) * SHOE.len * 1.025);
  };
  for (let i = 0; i <= 24; i++) pts.push(at2(i, 1));
  for (let i = 23; i > 0; i--) pts.push(at2(i, -1));
  const g = new ExtrudeGeometry(new Shape(pts), { depth: h, bevelEnabled: false });
  return at(g, key, [0, y, SHOE.z0 + SHOE.len / 2], [-Math.PI / 2, 0, 0]);
}

const STRIPES = [
  [[[0.05, 0.62], [0.24, 0.7], [0.42, 0.66], [0.58, 0.45], [0.69, 0.04]], 0.026],
  [[[0.05, 0.36], [0.24, 0.44], [0.38, 0.4], [0.5, 0.24], [0.58, 0.03]], 0.026],
  [[[0.57, 0.86], [0.47, 0.45], [0.36, 0.03]], 0.022],
  [[[0.67, 0.86], [0.57, 0.45], [0.47, 0.03]], 0.022],
];
const stripes = () => [-1, 1].flatMap((s) => STRIPES.map(([pts, w]) => stripe(s, pts, w)));

// toe: which way the foot turns out
function shoe(toe) {
  const out = [shoeUpper(), sole('sole', -0.335, 0.02, 1.05), sole('shoeShade', -0.34, 0.006, 1.04)];
  out.push(...stripes());
  for (const u of [0.5, 0.59, 0.68]) {
    out.push(at(new CylinderGeometry(0.008, 0.008, 0.08, 6), 'shoeShade', [0, SHOE.base + shoeH(u) + 0.004, SHOE.z0 + u * SHOE.len], [0, 0, Math.PI / 2]));
  }
  const seam = [0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88].map((k) => {
    const c = Math.cos(k * Math.PI);
    const u = 0.79 - 0.1 * c * c;
    return new Vector3(Math.sign(c) * Math.abs(c) ** 0.6 * shoeW(u), SHOE.base + Math.sin(k * Math.PI) ** 0.6 * shoeH(u), SHOE.z0 + u * SHOE.len);
  });
  out.push({ geo: new TubeGeometry(new CatmullRomCurve3(seam), 14, 0.005, 4), key: 'shoeShade' });
  out.forEach(({ geo }) => geo.rotateY(toe * 0.32));
  return out;
}

const TORSO = [[0.0, 0], [0.33, 0], [0.35, 0.03], [0.35, 0.075], [0.395, 0.1], [0.408, 0.16], [0.398, 0.28], [0.365, 0.43], [0.3, 0.55], [0.18, 0.64], [0.0, 0.65]];
const PRINT = { w: 0.252, h: 0.3, y: 0.405 };
const chestZ = (x, y) => {
  const k = TORSO.findIndex(([, h]) => h >= y);
  const [r0, h0] = TORSO[k - 1];
  const [r1, h1] = TORSO[k];
  const r = r0 + ((r1 - r0) * (y - h0)) / (h1 - h0);
  return 0.8 * Math.sqrt(r * r - x * x);
};

// Patch that hugs the chest; keeps its UVs for the printed texture
function printPatch() {
  const g = new PlaneGeometry(PRINT.w, PRINT.h, 10, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + PRINT.y;
    p.setXYZ(i, x, y, chestZ(x, y) + 0.009);
  }
  g.computeVertexNormals();
  return g;
}

// Kangaroo pocket: puffy panel with slanted hand openings
const POUCH = { y0: 0.088, y1: 0.238, wide: 0.25, top: 0.145 };
const pouchW = (v) => POUCH.wide + (POUCH.top - POUCH.wide) * Math.max(0, (v - 0.3) / 0.7);
function pouch() {
  const N = 18;
  const M = 8;
  const g = new PlaneGeometry(2, 1, N, M);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i);
    const v = p.getY(i) + 0.5;
    const x = u * pouchW(v);
    const y = POUCH.y0 + v * (POUCH.y1 - POUCH.y0);
    const rim = Math.min((1 - Math.abs(u)) * 5, v * 5, (1 - v) * 5, 1);
    p.setXYZ(i, x, y, chestZ(x, y) - 0.006 + 0.056 * Math.sqrt(rim));
  }
  g.computeVertexNormals();
  return { geo: g, key: 'hoodie' };
}
function pouchOpening(s) {
  const pts = [0.3, 0.5, 0.75, 1].map((v) => {
    const x = s * (pouchW(v) - 0.004);
    const y = POUCH.y0 + v * (POUCH.y1 - POUCH.y0);
    return new Vector3(x, y, chestZ(x, y) + 0.012);
  });
  return { geo: new TubeGeometry(new CatmullRomCurve3(pts), 10, 0.011, 6), key: 'hoodieFold' };
}

// Hood worn down: a rolled collar running into a slack pouch on the back
const hood = () => ({
  geo: sculpt((x, y, z) => {
    const back = Math.max(0, -z);
    const ring = Math.hypot(Math.hypot(x / 1.12, z + 0.02) - 0.205, y - 0.585 - 0.1 * back) - 0.06 - 0.05 * back;
    // Loose outer fold that fades out towards the chest
    const fold = Math.hypot(Math.hypot(x / 1.05, z + 0.06) - 0.275, y - 0.545 - 0.06 * back) - 0.058 + 0.2 * Math.max(0, z + 0.1);
    const low = Math.max(0, 0.47 - y);
    const sag = ellipsoid(x, y - 0.42, z + 0.3, 0.275 - 0.3 * low, 0.205, 0.125);
    const seam = z < -0.3 ? 0.01 * Math.exp(-((x / 0.016) ** 2)) : 0;
    return smin(ring, smin(fold, sag, 0.05), 0.022) + seam;
  }, [-0.38, 0.18, -0.5], [0.38, 0.74, 0.3], 0.04),
  key: 'hoodie',
});

function figureParts() {
  const face = [skull()];
  for (const s of [-1, 1]) {
    face.push(ball(0.13, 'skin', [s * 0.6, HEAD_Y - 0.08, -0.02], [0.55, 1.1, 0.8]));
    face.push(ball(0.07, 'skinShade', [s * 0.655, HEAD_Y - 0.08, 0.01], [0.4, 1.1, 0.8]));
    face.push(lensFrame(s));
    face.push(pill(0.018, 0.5, 'ink', [s * 0.56, HEAD_Y + 0.03, 0.29], [Math.PI / 2, s * -0.2, 0]));
    face.push(pill(0.021, 0.16, 'hair', [s * 0.26, HEAD_Y + 0.165, 0.505], [0, 0, Math.PI / 2 - s * 0.1]));
  }
  face.push(pill(0.018, 0.06, 'ink', [0, HEAD_Y + 0.01, 0.575], [0, 0, Math.PI / 2]));
  face.push(ball(0.052, 'skinShade', [0, HEAD_Y - 0.19, 0.545], [0.9, 0.9, 1]));
  face.push(at(new CylinderGeometry(0.13, 0.15, 0.2, 20), 'skinShade', [0, 0.0, 0]));

  const eye = (s) => ball(0.054, 'ink', [s * 0.2, 0, 0], [0.8, 1.2, 0.5], [0, s * 0.25, 0]);
  const profile = TORSO.map(([x, y]) => new Vector2(x, y));
  const torso = [
    at(new LatheGeometry(profile, 36), 'hoodie', [], [], [1, 1, 0.8]),
    at(new CylinderGeometry(0.357, 0.345, 0.08, 36), 'hoodieShade', [0, 0.04, 0], [], [1, 1, 0.8]),
    pouch(), pouchOpening(-1), pouchOpening(1),
    hood(),
    pill(0.012, 0.12, 'cord', [-0.168, 0.475, 0.238], [-0.36, 0, 0.03]),
    pill(0.012, 0.15, 'cord', [0.168, 0.46, 0.244], [-0.33, 0, -0.03]),
  ];
  const upper = [pill(0.125, 0.22, 'hoodie', [0, -0.13, 0])];
  const sleeve = () => [
    pill(0.118, 0.1, 'hoodie', [0, -0.07, 0]),
    at(new SphereGeometry(0.126, 20, 10), 'hoodie', [0, -0.135, 0], [0.12, 0, 0], [1, 0.42, 1]), // fabric bunched at the cuff
    at(new CylinderGeometry(0.1, 0.088, 0.062, 20), 'hoodieShade', [0, -0.2, 0]),
  ];
  const hand = (s) => [
    ball(0.1, 'skin', [0, -0.09, 0], [0.8, 1.05, 1]),
    ball(0.042, 'skin', [0, -0.06, 0.095], [0.8, 1.35, 0.9], [0.5, 0, s * 0.1]),
  ];
  // Raised index finger, thumb and three curled fingers; only shown for the hush pose
  const point = [
    pill(0.032, 0.15, 'skin', [-0.035, -0.235, 0.02]),
    pill(0.03, 0.07, 'skin', [-0.095, -0.125, 0.04], [0, 0, -0.5]),
    ...[0, 1, 2].map((i) => pill(0.029, 0.05, 'skinShade', [0.045, -0.15 + i * 0.05, 0.085], [0, 0, Math.PI / 2])),
  ];
  const thigh = [at(new CylinderGeometry(0.19, 0.205, 0.32, 24), 'trousers', [0, -0.13, 0]), ball(0.2, 'trousers', [0, -0.27, 0], [1, 0.6, 1])];
  const shin = () => [
    at(new CylinderGeometry(0.2, 0.212, 0.15, 24), 'trousers', [0, -0.055, 0]),
    at(new CylinderGeometry(0.215, 0.215, 0.03, 24), 'trousersShade', [0, -0.13, 0]),
    at(new CylinderGeometry(0.08, 0.08, 0.12, 16), 'white', [0, -0.14, -0.02]),
  ];
  const foot = (toe) => shoe(toe).map(({ geo, key }) => ({ geo: geo.translate(0, LEG.shin, 0), key }));
  return {
    head: face, hair: [mop()],
    eyes: [eye(-1), eye(1)], mouth: [ball(0.055, 'mouth', [0, 0, 0], [1.15, 0.5, 0.35])],
    torso, hips: [at(new CylinderGeometry(0.325, 0.33, 0.2, 28), 'trousers', [0, -0.03, 0], [], [1, 1, 0.78])],
    upperL: upper, upperR: [pill(0.125, 0.22, 'hoodie', [0, -0.13, 0])], foreL: sleeve(), foreR: sleeve(), handL: hand(1), handR: hand(-1), point,
    thighL: thigh, thighR: thigh.map(({ geo, key }) => ({ geo: geo.clone(), key })),
    shinL: shin(), shinR: shin(), shoeL: foot(1), shoeR: foot(-1),
    anchors: { eyes: [0, HEAD_Y - 0.045, 0.528], mouth: [0, HEAD_Y - 0.345, 0.437], wrist: -0.2 },
  };
}

export function buildParts() {
  const { anchors, ...raw } = figureParts();
  const parts = Object.fromEntries(Object.entries(raw).map(([name, pieces]) => [name, merge(pieces)]));
  parts.base = merge([
    at(new CylinderGeometry(1.2, 1.2, 0.1, 56), 'base', [0, -0.05, 0]),
    at(new CylinderGeometry(1.2, 1.14, 0.08, 56), 'baseShade', [0, -0.14, 0]),
  ]);
  return { parts, anchors, print: printPatch() };
}
