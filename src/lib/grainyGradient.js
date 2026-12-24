const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time;
uniform float wide;
out vec4 color;

// Shades of the site's sage, light to dark
const vec3 PALE = vec3(0.87, 0.92, 0.89);
const vec3 SOFT = vec3(0.72, 0.81, 0.76);
const vec3 SAGE = vec3(0.57, 0.68, 0.63);
const vec3 DEEP = vec3(0.42, 0.55, 0.51);

float grain(vec2 cell) {
  return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = (uv - 0.5) * vec2(size.x / size.y, 1.0) * 1.5;

  // Folding the plane over itself a few times turns plain waves into soft drifting washes
  for (float i = 1.0; i < 4.0; i++) {
    p += 0.42 / i * sin(p.yx * 1.3 * i + time * vec2(0.17, 0.13) + i * 1.7);
  }

  vec3 wash = mix(SAGE, SOFT, smoothstep(-0.5, 0.8, sin(p.x * 1.4 + time * 0.07)));
  wash = mix(wash, DEEP, 0.75 * smoothstep(0.1, 1.0, sin(p.y * 1.7 - p.x * 0.6 + 1.0)));
  wash = mix(wash, PALE, 0.85 * smoothstep(0.2, 1.0, sin(p.x * 1.2 + p.y * 1.5 + 3.6 - time * 0.05)));

  // Quiet behind the text, fuller around the figurine: on the right, or on top once the layout stacks
  float focus = wide > 0.5 ? smoothstep(0.5, 0.9, uv.x) : smoothstep(0.68, 0.88, uv.y);
  float strength = mix(0.12, 0.8, focus);
  strength *= 0.72 + 0.28 * sin(p.x * 1.1 - p.y * 1.3);
  wash = clamp(wash + grain(floor(gl_FragCoord.xy)) * 0.18, 0.0, 1.0);
  color = vec4(wash * strength, strength);
}`;

const TWO_COLUMNS = '(width >= 48rem)'; // matches the `md:` hero layout
const MAX_RATIO = 1.5; // sharp enough for grain without shading every pixel of a dense screen

// Does nothing when WebGL is unavailable, which just leaves the background plain
export function startGrainyGradient(canvas, { still }) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return () => {};

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn('Hero gradient unavailable', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return () => {};
  }
  gl.useProgram(program);
  const sizeAt = gl.getUniformLocation(program, 'size');
  const timeAt = gl.getUniformLocation(program, 'time');
  const wideAt = gl.getUniformLocation(program, 'wide');

  // One triangle that covers the whole canvas
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  let clock = Math.random() * 100; // a different arrangement on each visit
  let last = null;
  let frame = null;

  const draw = () => {
    gl.uniform1f(timeAt, clock);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const tick = (now) => {
    clock += last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  };

  const pause = () => {
    cancelAnimationFrame(frame);
    frame = null;
    last = null;
  };

  const resizing = new ResizeObserver(() => {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(sizeAt, canvas.width, canvas.height);
    gl.uniform1f(wideAt, window.matchMedia(TWO_COLUMNS).matches ? 1 : 0);
    draw();
  });
  resizing.observe(canvas);

  const visibility = new IntersectionObserver(([entry]) => {
    if (still) return;
    if (!entry.isIntersecting) pause();
    else if (frame === null) frame = requestAnimationFrame(tick);
  });
  visibility.observe(canvas);

  return () => {
    pause();
    resizing.disconnect();
    visibility.disconnect();
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
