import { CanvasTexture, CircleGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';

const PLANKS = ['#573a26', '#523623', '#5c3e29', '#553824'];
const ROWS = 8;
const SIZE = 1024;

const random = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Wide, quiet oak boards: close tones, soft seams and only a hint of grain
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
    let left = -rnd() * 600;
    while (left < SIZE) {
      const w = 620 + rnd() * 320;
      let tone = Math.floor(rnd() * PLANKS.length);
      if (tone === last) tone = (tone + 1) % PLANKS.length;
      last = tone;
      x.fillStyle = PLANKS[tone];
      x.fillRect(left, top, w, h);

      x.strokeStyle = 'rgba(30,16,8,0.1)';
      x.lineWidth = 3;
      for (let g = 1; g <= 3; g++) {
        const y = top + (h * (g - 0.2 + rnd() * 0.4)) / 4;
        const bow = (rnd() - 0.5) * 18;
        x.beginPath();
        x.moveTo(left, y);
        x.quadraticCurveTo(left + w / 2, y + bow, left + w, y);
        x.stroke();
      }

      x.fillStyle = '#3d2718';
      x.fillRect(left, top, w, 3);
      x.fillRect(left, top, 3, h);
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
