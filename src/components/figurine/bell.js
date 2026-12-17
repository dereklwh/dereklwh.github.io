import { CylinderGeometry, Group, LatheGeometry, Mesh, MeshPhongMaterial, SphereGeometry, Vector2 } from 'three';
import { at, merge, paint } from './parts.js';

const COLORS = { brass: '#e2aa3c', brassLight: '#f0c468', foot: '#1f2223' };
const LENGTH = 0.8; // seconds a ring takes to settle
const FALL = 0.4; // seconds to drop in

const turned = (points, key) => at(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 40), key);

const FOOT = [[0.188, 0], [0.196, 0.012], [0.196, 0.03], [0.186, 0.048], [0.166, 0.062], [0.156, 0.078], [0.154, 0.1]];
const LIP = [[0.15, 0.084], [0.168, 0.086], [0.172, 0.094], [0.172, 0.118], [0.166, 0.13], [0.153, 0.138]];
const DOME = Array.from({ length: 15 }, (_, i) => {
  const a = (i / 14) * (Math.PI / 2);
  return [0.152 * Math.cos(a) ** 0.85, 0.136 + 0.148 * Math.sin(a)];
});
const COLLAR = [[0.034, 0.276], [0.034, 0.29], [0.028, 0.293], [0.035, 0.306], [0.034, 0.322], [0.024, 0.336], [0, 0.338]];

// Soft light and dark bands up the dome stand in for reflections
function domePiece() {
  const piece = turned(DOME, 'brass');
  piece.geo = piece.geo.toNonIndexed(); // merge would do this anyway, and the shading is per vertex
  const p = piece.geo.attributes.position;
  piece.jitter = Float32Array.from({ length: p.count }, (_, i) => {
    const h = (p.getY(i) - 0.136) / 0.148;
    return 1 - 0.34 * Math.exp(-(((h - 0.24) / 0.13) ** 2)) + 0.16 * Math.exp(-(((h - 0.58) / 0.14) ** 2));
  });
  return piece;
}

// A desk bell on the floor, at the front left of the base
export function createBell(stage) {
  const material = new MeshPhongMaterial({ vertexColors: true, specular: '#fff0c4', shininess: 70 });
  const dome = merge([domePiece(), turned(LIP, 'brassLight'), turned(COLLAR, 'brassLight')]);
  const foot = merge([turned(FOOT, 'foot')]);
  const knob = merge([
    at(new CylinderGeometry(0.013, 0.013, 0.05, 12), 'brass', [0, 0.355, 0]),
    at(new CylinderGeometry(0.034, 0.03, 0.016, 24), 'brassLight', [0, 0.384, 0]),
  ]);
  const geos = [dome, foot, knob];
  geos.forEach((g) => paint(g, COLORS));
  const group = new Group();
  const [top, , button] = geos.map((g) => {
    const mesh = new Mesh(g, material);
    group.add(mesh);
    return mesh;
  });
  const target = new Mesh(new SphereGeometry(0.25, 8, 6)); // generous area for taps, never drawn
  target.position.y = 0.18;
  target.visible = false;
  group.add(target);
  group.position.set(-0.72, 0.008, 0.62);
  group.visible = false;
  stage.add(group);

  let fallen = 0;
  let t = null;
  let force = 0;
  const ring = (strength = 1) => {
    t = 0;
    force = strength;
  };
  return {
    target,
    isHere: () => group.visible,
    // A full ring, or just a nudge when the cursor finds it
    ring,
    isMoving: () => t !== null || (group.visible && fallen < FALL),
    // Waits until the floor is clear, since his walk passes right through this spot
    tick(dt, clear) {
      if (clear && fallen < FALL) {
        group.visible = true;
        fallen = Math.min(FALL, fallen + dt);
        group.position.y = 0.008 + 2.4 * (1 - (fallen / FALL) ** 2);
        if (fallen === FALL && t === null) ring(0.7);
      }
      if (t === null) return;
      t += dt;
      if (t >= LENGTH) t = null;
      const swing = t === null ? 0 : Math.sin(t * 34) * Math.exp(-5 * t) * 0.16 * force;
      const press = t === null ? 0 : Math.max(0, 1 - t / 0.16) * force;
      top.rotation.z = swing;
      button.rotation.z = swing;
      button.position.y = -0.028 * press;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      target.geometry.dispose();
      material.dispose();
    },
  };
}
