import { CanvasTexture, CircleGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';

const PLANKS = ['#5c3d28', '#513421', '#674630', '#4a2f1e', '#604029', '#563825'];
const ROWS = 12;
const SIZE = 1024;

const random = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Long dark oak boards with staggered joints, thin seams and fine flowing grain
function plankTexture() {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const x = c.getContext('2d');
  const rnd = random(21);
  const h = SIZE / ROWS;
  let last = -1;
  for (let row = 0; row < ROWS; row++) {
    const top = row * h;
    let left = -rnd() * 520;
    while (left < SIZE) {
      const w = 430 + rnd() * 320;
      let tone = Math.floor(rnd() * PLANKS.length);
      if (tone === last) tone = (tone + 1) % PLANKS.length;
      last = tone;
      x.save();
      x.beginPath();
      x.rect(left, top, w, h);
      x.clip();
      x.fillStyle = PLANKS[tone];
      x.fillRect(left, top, w, h);

      // Grain lines share one slow drift, and part around an arch on some boards
      const phase = rnd() * 6;
      const drift = 3 + rnd() * 5;
      const arch = rnd() > 0.45 ? { at: w * (0.3 + rnd() * 0.4), wide: 90 + rnd() * 70, mid: h * (0.35 + rnd() * 0.3) } : null;
      for (let g = 0; g < 17; g++) {
        const base = (h * (g + 0.3 + rnd() * 0.5)) / 17;
        x.strokeStyle = g % 4 === 3 ? 'rgba(176,124,84,0.2)' : `rgba(24,12,6,${0.2 + rnd() * 0.2})`;
        x.lineWidth = 1.4 + rnd() * 1.6;
        x.beginPath();
        for (let k = 0; k <= 24; k++) {
          const px = (w * k) / 24;
          let py = base + Math.sin(px / 120 + phase + base * 0.02) * drift;
          if (arch) {
            const near = Math.exp(-(((px - arch.at) / arch.wide) ** 2));
            py += Math.sign(base - arch.mid) * near * 15 * Math.exp(-Math.abs(base - arch.mid) / 26);
          }
          if (k) x.lineTo(left + px, top + py);
          else x.moveTo(left + px, top + py);
        }
        x.stroke();
      }

      x.fillStyle = 'rgba(226,176,132,0.12)';
      x.fillRect(left, top + 3, w, 3);
      x.fillStyle = '#24140b';
      x.fillRect(left, top, w, 3);
      x.fillRect(left, top, 3, h);
      x.restore();
      left += w;
    }
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function woodFloor(radius) {
  const geo = new CircleGeometry(radius, 56).rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({ roughness: 0.5 });
  if (typeof document !== 'undefined') material.map = plankTexture();
  const mesh = new Mesh(geo, material);
  mesh.position.y = 0.003;
  mesh.rotation.y = 1.25;
  const dispose = () => {
    material.map?.dispose();
    material.dispose();
    geo.dispose();
  };
  return { mesh, dispose };
}
