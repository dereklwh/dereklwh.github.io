import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { at, ball, lerpAt, merge, paint } from './parts.js';
import { capsule, ellipsoid, sculpt, smin } from './sculpt.js';
import { disposeTag, nametag } from './nametag.js';
import { BED, catPose, SIZE } from './catMotion.js';

const CAT_PALETTE = {
  cat: '#686a70', catDark: '#54565b', catEar: '#a89f9d', catEye: '#c6d488', catNose: '#222326', whisker: '#e8ecef', catMouth: '#8d4f53',
  fluff: '#eadcc4', fluffIn: '#f6eddd',
};
const L = 0.34;
const REST = 0.17; // head height when asleep
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5;
  return s - Math.floor(s);
};

/* ---------- body: one mesh whose rings follow a bending spine ---------- */

const END = 0.72;
const WIDTH = [[0, 0], [0.012, 0.038], [0.04, 0.08], [0.09, 0.095], [0.18, 0.09], [0.265, 0.1], [0.325, 0.07], [0.36, 0.034], [0.42, 0.026], [0.66, 0.025], [0.7, 0.018], [END, 0]];
const RINGS = 40;
const SIDES = 14;
const LEG_RINGS = [[0, 0.006], [0.12, 0.028], [0.4, 0.033], [0.62, 0.026], [0.8, 0.026], [0.9, 0.034], [0.98, 0.03], [1, 0]];
const LEG_SIDES = 8;
const NECK = [[0, 0.09], [0.35, 0.086], [0.7, 0.078], [1, 0.07]];

function bodyGeometry() {
  const idx = [];
  const tube = (start, rings, sides) => {
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
      const a = start + i * sides + j;
      const b = start + i * sides + ((j + 1) % sides);
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
    return start + rings * sides;
  };
  let n = tube(0, RINGS + 1, SIDES);
  for (let l = 0; l < 4; l++) n = tube(n, LEG_RINGS.length, LEG_SIDES);
  n = tube(n, NECK.length, SIDES);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  geo.setIndex(idx);
  geo.userData.keys = [{ key: 'cat', count: n }];
  return geo;
}

// Heading and position of the spine, measured from mid-body; s runs nose to tail
function spine(p) {
  const N = 72;
  const pts = [];
  const bend = p.bend / L;
  const mid = Math.round((L / 2 / END) * N);
  const ds = END / N;
  const sway = Math.sin(p.step * 0.5) * 2.4 * p.stride;
  const make = (i, prev, dir) => {
    const s = i * ds;
    const tail = Math.max(0, s - L);
    const curve = tail ? -(5.4 * p.lie + 1.5 * (1 - p.lie) * Math.min(1, p.bend) + sway) : -bend;
    const h = prev.h + (dir > 0 ? curve : bend) * ds;
    // Tail up in a question mark while walking, flat along the bed when asleep
    const up = Math.min(1, tail / 0.11) * 1.25 - Math.max(0, tail - 0.26) * 7;
    const pitch = tail ? up * (1 - p.lie) : 0;
    const c = Math.cos(pitch) * ds * -dir;
    return { s, h, pitch, x: prev.x + Math.sin(h) * c, y: prev.y + Math.sin(pitch) * ds, z: prev.z + Math.cos(h) * c };
  };
  pts[mid] = { s: mid * ds, h: 0, pitch: 0, x: 0, y: 0, z: 0 };
  for (let i = mid + 1; i <= N; i++) pts[i] = make(i, pts[i - 1], 1);
  for (let i = mid - 1; i >= 0; i--) pts[i] = make(i, pts[i + 1], -1);
  return (s) => {
    const f = Math.min(N - 1e-4, Math.max(0, s / ds));
    const i = Math.floor(f);
    const k = f - i;
    const a = pts[i];
    const b = pts[i + 1];
    const m = (q) => a[q] + (b[q] - a[q]) * k;
    return { x: m('x'), y: m('y'), z: m('z'), h: m('h'), pitch: m('pitch') };
  };
}

// Where the head sits, given the front end of the spine
const headAt = (neck, p) => {
  const ahead = 0.062 - 0.002 * p.lie;
  return new Vector3(
    neck.x + Math.sin(neck.h) * ahead,
    0.31 + (REST - 0.31) * p.lie + Math.sin(p.step * 2) * 0.004 * p.stride,
    neck.z + Math.cos(neck.h) * ahead,
  );
};

function shapeBody(geo, p) {
  const line = spine(p);
  const attr = geo.attributes.position;
  let o = 0;
  const bob = Math.abs(Math.sin(p.step)) * 0.008 * p.stride;
  const stand = 0.2 + bob;
  for (let i = 0; i <= RINGS; i++) {
    const k = i / RINGS;
    const s = END * (k + 0.05 * Math.sin(k * Math.PI * 2) * -1);
    const c = line(s);
    const body = s < L ? 1 : Math.max(0, 1 - (s - L) / 0.06);
    const w = lerpAt(WIDTH, s) * (1 + p.breath * 0.035 * body + 0.1 * p.lie * body);
    const hgt = w * (1 + 0.14 * body);
    const y = stand + (0.072 * body + 0.028 * (1 - body) - stand) * p.lie + c.y + p.breath * 0.003 * body;
    const sp = Math.sin(c.pitch);
    const cp = Math.cos(c.pitch);
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2;
      const n = Math.cos(a) * w;
      const v = -Math.sin(a) * hgt;
      attr.setXYZ(o++, c.x + Math.cos(c.h) * n + sp * Math.sin(c.h) * v, y + cp * v, c.z - Math.sin(c.h) * n + sp * Math.cos(c.h) * v);
    }
  }
  for (const [s, side, phase] of [[0.062, 1, 0], [0.062, -1, Math.PI], [0.262, 1, Math.PI * 1.25], [0.262, -1, Math.PI * 0.25]]) {
    const c = line(s);
    const front = s < 0.1;
    const g = p.step + phase;
    const reach = Math.sin(g) * 0.05 * p.stride;
    const lift = Math.max(0, Math.cos(g)) * 0.034 * p.stride;
    const fwd = reach * (1 - p.lie) + (front ? 0.1 : 0.05) * p.lie;
    const out = side * (0.044 - 0.012 * p.lie);
    const top = (stand - 0.045) * (1 - p.lie) + 0.05 * p.lie;
    for (const [k, r] of LEG_RINGS) {
      const y = top * (1 - k) + (lift + 0.004 + 0.018 * p.lie) * k;
      const f = fwd * k + (k > 0.8 ? 0.012 : 0);
      for (let j = 0; j < LEG_SIDES; j++) {
        const a = (j / LEG_SIDES) * Math.PI * 2;
        const n = out * (0.7 + 0.3 * k) + Math.cos(a) * r;
        const z = f + Math.sin(a) * r * (k > 0.8 ? 1.25 : 1);
        attr.setXYZ(o++, c.x + Math.cos(c.h) * n + Math.sin(c.h) * z, y + p.lie * Math.cos(a) * r * 0.5 * k, c.z - Math.sin(c.h) * n + Math.cos(c.h) * z);
      }
    }
  }
  // Thick neck that blends the chest into the head
  const front = line(0);
  const c = line(0.065);
  const from = new Vector3(c.x, stand + (0.075 - stand) * p.lie + 0.012, c.z);
  const along = headAt(front, p).sub(from);
  const side = new Vector3(Math.cos(c.h), 0, -Math.sin(c.h));
  const up = new Vector3().crossVectors(along, side).normalize();
  for (const [k, r] of NECK) for (let j = 0; j < SIDES; j++) {
    const a = (j / SIDES) * Math.PI * 2;
    const n = Math.cos(a) * r * 0.94;
    const v = Math.sin(a) * r;
    attr.setXYZ(o++, from.x + along.x * k + side.x * n + up.x * v, from.y + along.y * k + up.y * v, from.z + along.z * k + side.z * n + up.z * v);
  }
  attr.needsUpdate = true;
  geo.computeVertexNormals();
  return front;
}

/* ---------- head, eyes and bed ---------- */

function headPieces() {
  const pieces = [{
    geo: sculpt((x, y, z) => {
      const ax = Math.abs(x);
      let d = ellipsoid(x, y, z + 0.005, 0.104, 0.088, 0.098);
      d = smin(d, ellipsoid(ax - 0.05, y + 0.03, z - 0.02, 0.056, 0.05, 0.055), 0.04);
      d = smin(d, ellipsoid(ax - 0.021, y + 0.036, z - 0.1, 0.034, 0.027, 0.034), 0.022);
      d = smin(d, ellipsoid(x, y + 0.062, z - 0.088, 0.03, 0.02, 0.03), 0.02);
      d = smin(d, capsule(x, y, z, [0, 0.05, 0.06], [0, -0.01, 0.115], 0.026, 0.017), 0.035); // long straight nose
      const ear = capsule(ax, y, (z + 0.012) * 1.7, [0.06, 0.05, 0], [0.094, 0.172, 0], 0.05, 0.013);
      return smin(d, ear, 0.018);
    }, [-0.16, -0.12, -0.12], [0.16, 0.21, 0.15], 0.0165),
    key: 'cat',
  }];
  for (const s of [-1, 1]) {
    pieces.push(ball(0.03, 'catEar', [s * 0.077, 0.104, 0.013], [0.85, 1.6, 0.3], [0, 0, s * -0.23]));
    pieces.push(ball(0.027, 'cat', [s * 0.051, 0.022, 0.084], [1.1, 0.58, 0.62], [0, s * 0.35, s * 0.28])); // heavy upper lid
    const lid = [-1, -0.5, 0, 0.5, 1].map((k) => new Vector3(s * 0.05 + k * 0.022, -0.004 - (1 - k * k) * 0.009, 0.0955 - k * s * 0.008));
    pieces.push({ geo: new TubeGeometry(new CatmullRomCurve3(lid), 6, 0.0038, 4), key: 'catNose' });
    for (const k of [0, 1]) {
      pieces.push(at(new CylinderGeometry(0.0012, 0.0012, 0.12, 3), 'whisker', [s * 0.1, -0.032 - k * 0.014, 0.105], [0, s * 0.3, Math.PI / 2 + s * (0.12 - k * 0.22)]));
    }
  }
  pieces.push(ball(0.0125, 'catNose', [0, -0.012, 0.133], [1.2, 0.85, 0.7]));
  return pieces;
}
const eyePieces = () => [-1, 1].flatMap((s) => [
  ball(0.0235, 'catEye', [s * 0.05, 0, 0], [1.05, 0.82, 0.45], [0, s * 0.35, s * 0.2]),
  ball(0.013, 'catNose', [s * 0.0515, 0, 0.0075], [0.62, 1.25, 0.45], [0, s * 0.35, 0]),
]);

function fluffyBed() {
  const ring = 0.365;
  const tube = 0.078;
  const pieces = [
    at(new TorusGeometry(ring, tube, 8, 36), 'fluff', [0, 0.074, 0], [Math.PI / 2, 0, 0]),
    at(new SphereGeometry(0.35, 24, 6), 'fluffIn', [0, 0.04, 0], [], [1, 0.1, 1]),
  ];
  const pos = [];
  const nor = [];
  const shade = [];
  const n = new Vector3();
  const c = new Vector3();
  const tip = new Vector3();
  const u = new Vector3();
  const w = new Vector3();
  for (let i = 0; i < 820; i++) {
    const a = i * 2.39996;
    const b = -0.5 + hash(i + 1) * 4.1; // skips the underside
    n.set(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a));
    c.set(Math.cos(a) * ring, 0.074, Math.sin(a) * ring).addScaledVector(n, tube - 0.008);
    u.set(hash(i + 7) - 0.5, hash(i + 8) - 0.9, hash(i + 9) - 0.5);
    tip.copy(c).addScaledVector(n, (0.022 + hash(i + 3) * 0.016) * (Math.cos(b) < -0.2 ? 0.2 : 1)).addScaledVector(u, Math.cos(b) < -0.2 ? 0.012 : 0.04);
    u.cross(n).normalize();
    w.crossVectors(n, u);
    const base = [0, 1, 2].map((k) => c.clone()
      .addScaledVector(u, Math.cos(k * 2.0944) * 0.027).addScaledVector(w, Math.sin(k * 2.0944) * 0.027));
    const tone = 0.94 + hash(i + 5) * 0.08;
    for (let k = 0; k < 3; k++) {
      for (const [v, t] of [[base[k], tone * 0.95], [base[(k + 1) % 3], tone * 0.95], [tip, tone * 1.06]]) {
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y, n.z);
        shade.push(t);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  pieces.push({ geo, key: 'fluff', jitter: shade });
  return pieces;
}

/* ---------- assembled, only when the cat is first called ---------- */

export function createCat(stage, material) {
  const raw = {
    head: headPieces(),
    eyes: eyePieces(),
    mouth: [ball(0.021, 'catMouth', [0, -0.054, 0.113], [0.95, 1.1, 0.75])],
    bed: fluffyBed(),
  };
  const geos = Object.fromEntries(Object.entries(raw).map(([name, pieces]) => [name, merge(pieces)]));
  geos.body = bodyGeometry();
  Object.values(geos).forEach((g) => paint(g, CAT_PALETTE));
  const fur = material.clone(); // separate, so he can fade in at the edge of the frame
  fur.roughness = 0.75;
  const mesh = Object.fromEntries(Object.entries(geos).map(([name, g]) => [name, new Mesh(g, name === 'bed' ? material : fur)]));
  mesh.body.frustumCulled = false;

  const group = new Group();
  const cat = new Group();
  cat.scale.setScalar(SIZE);
  const head = new Group();
  head.add(mesh.head, mesh.eyes, mesh.mouth);
  mesh.eyes.position.set(0, 0.006, 0.0905);
  const { bed } = mesh;
  cat.add(head, mesh.body);

  const target = new Mesh(new SphereGeometry(0.21, 8, 6)); // generous area for taps, never drawn
  target.position.y = 0.17;
  target.visible = false;
  cat.add(target);

  const blob = (r) => {
    const g = new BufferGeometry();
    const pts = [0, 0, 0];
    const rgba = [0.07, 0.04, 0.02, 0.55];
    const idx = [];
    for (let i = 0; i < 28; i++) {
      pts.push(Math.cos((i / 28) * 6.2832) * r, 0, Math.sin((i / 28) * 6.2832) * r);
      rgba.push(0.07, 0.04, 0.02, 0);
      idx.push(0, ((i + 1) % 28) + 1, i + 1);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(rgba), 4));
    g.setIndex(idx);
    return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  };
  const bedShadow = blob(0.56);
  const catShadow = blob(0.25);
  const tag = nametag('Zhima');
  group.add(bed, cat, bedShadow, catShadow, tag);
  stage.add(group);

  // call: 0 to 1, how far into a meow he is
  const apply = (t, view, edge, call = 0) => {
    const p = catPose(t, edge);
    // Authored as seen from the front with the base already turned, so undo that turn here
    const cos = Math.cos(view);
    const sin = Math.sin(view);
    const place = (o, x, y, z) => o.position.set(x * cos - z * sin, y, x * sin + z * cos);
    place(bed, BED.x, p.bed.y, BED.z);
    place(bedShadow, BED.x, 0.004, BED.z);
    bed.scale.set(1 / Math.sqrt(p.bed.squash), p.bed.squash, 1 / Math.sqrt(p.bed.squash));
    bedShadow.scale.setScalar(1 - 0.25 * Math.min(1, p.bed.y));
    bedShadow.material.opacity = 1 - 0.8 * Math.min(1, p.bed.y / 2);

    cat.visible = p.alpha > 0;
    place(cat, p.x, p.y, p.z);
    cat.rotation.y = p.yaw - view;
    tag.visible = cat.visible;
    tag.material.opacity = p.alpha;
    place(tag, p.x, p.y + 0.84 - 0.26 * p.lie, p.z);
    const floor = Math.hypot(p.x, p.z) > 1.2 ? -0.176 : 0.008;
    catShadow.visible = cat.visible && p.bend < 0.6;
    place(catShadow, p.x, floor, p.z);
    catShadow.material.opacity = p.alpha * Math.max(0, 1 - (p.y - floor) * 4);
    const fading = p.alpha < 1;
    if (fur.transparent !== fading) {
      fur.transparent = fading;
      fur.needsUpdate = true;
    }
    fur.opacity = p.alpha;

    const neck = shapeBody(geos.body, p);
    const l = p.lie;
    const yaw = neck.h + 0.9 * p.glance - 0.75 * l;
    head.position.copy(headAt(neck, p));
    head.rotation.set(0.1 + 0.22 * l + 0.1 * Math.min(1, p.bend) * (1 - l), yaw, 0.18 * l, 'YXZ');
    head.position.y += 0.025 * call * l;
    head.rotation.x -= 0.26 * call;
    mesh.mouth.visible = call > 0.05;
    mesh.mouth.scale.y = Math.max(0.05, call);
    const open = Math.max(p.eyes, Math.min(1, call * 1.4));
    mesh.eyes.visible = open > 0.06;
    mesh.eyes.scale.y = Math.max(0.06, open);
  };
  const dispose = () => {
    stage.remove(group);
    Object.values(geos).forEach((g) => g.dispose());
    [bedShadow, catShadow].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    fur.dispose();
    target.geometry.dispose();
    disposeTag(tag);
  };
  return { group, target, isHere: () => cat.visible, apply, dispose };
}
