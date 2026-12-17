import { CanvasTexture, NearestFilter, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';

// Hand-drawn pixel letters, seven rows each
const GLYPHS = {
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.####'],
  h: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
};
const PIXEL = 0.024; // one letter pixel in scene units
const ZOOM = 8;

export function nametag(text) {
  if (typeof document === 'undefined') return new Sprite();
  const letters = [...text].map((c) => GLYPHS[c]);
  const w = letters.reduce((n, g) => n + g[0].length + 1, 3);
  const h = 11;
  const c = document.createElement('canvas');
  c.width = w * ZOOM;
  c.height = h * ZOOM;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,0.25)';
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#ffffff';
  let left = 2;
  for (const g of letters) {
    g.forEach((row, j) => [...row].forEach((v, i) => {
      if (v === '#') x.fillRect((left + i) * ZOOM, (j + 2) * ZOOM, ZOOM, ZOOM);
    }));
    left += g[0].length + 1;
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = NearestFilter;
  // No depth test: like the game, the name shows through whatever is in front
  const tag = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  tag.scale.set(w * PIXEL, h * PIXEL, 1);
  tag.renderOrder = 10;
  return tag;
}

export function disposeTag(tag) {
  tag.material.map?.dispose();
  tag.material.dispose();
}
