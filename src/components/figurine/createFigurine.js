import {
  BufferAttribute, CanvasTexture, CircleGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Quaternion, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { buildParts, HEAD_Y, LEG, paint } from './parts.js';
import { createBell } from './bell.js';
import { createCat } from './cat.js';
import { CAT, VIEW, watchCat } from './catMotion.js';
import { woodFloor } from './floor.js';
import { ding, meow } from './sound.js';
import { disposeTag, nametag } from './nametag.js';
import { HUSH, mixPose, poseAt, T } from './motion.js';

const PALETTE = {
  skin: '#efc7a3', skinShade: '#dda883', hair: '#23282a', ink: '#15191a', mouth: '#7a3b3a',
  hoodie: '#d6d8d8', hoodieShade: '#c0c3c4', hoodieFold: '#9fa4a6', cord: '#eceeee', trousers: '#3e5d58', trousersShade: '#34504b',
  shoe: '#1c1f21', shoeShade: '#3b4043', stripe: '#ffffff', sole: '#f4f5f5', white: '#ffffff', base: '#543622', baseShade: '#301d12',
};

const HIP = 0.62;
const MEOW = 0.75; // seconds
const SPIN_IN = 1.4; // seconds the base turns before he sets off
const spinIn = (t) => -Math.PI * 4 * Math.max(0, -t / SPIN_IN) ** 2.5;
const REPLY = 0.3; // seconds from the bell to his meow once he is here
const IDLE_BEFORE_GAZE = 2000; // milliseconds

// Height of the lowest bit of a shoe, measured from the hip
function soleHeight(leg, knee, ankle) {
  const shin = leg + knee;
  const pitch = shin + ankle;
  const under = (z) => -LEG.sole * Math.cos(pitch) - z * Math.sin(pitch);
  return -LEG.thigh * Math.cos(leg) - LEG.shin * Math.cos(shin) + Math.min(under(LEG.heel), under(LEG.toe));
}

// Two-bone reach that puts an upright finger in front of the mouth, in torso space
function solveHush(from, foreLen) {
  const shoulder = new Vector3(-0.29, 0.5, 0.1);
  const wrist = new Vector3(-0.045, 0.525, 0.56);
  const scale = 1.2;
  const a = 0.27 * scale;
  const b = foreLen * scale;
  const reach = wrist.clone().sub(shoulder);
  const d = Math.min(reach.length(), (a + b) * 0.995);
  const dir = reach.clone().normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const bend = new Vector3(-0.5, -1, 0).projectOnPlane(dir).normalize();
  const elbow = shoulder.clone().addScaledVector(dir, along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
  const down = new Vector3(0, -1, 0);
  const upper = new Quaternion().setFromUnitVectors(down, elbow.clone().sub(shoulder).normalize());
  const foreWorld = new Quaternion().setFromUnitVectors(down, wrist.clone().sub(elbow).normalize());
  const handWorld = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI);
  return {
    from, shoulder, scale, upper,
    fore: upper.clone().invert().multiply(foreWorld),
    hand: foreWorld.clone().invert().multiply(handWorld),
  };
}

function printTexture() {
  const W = 420;
  const H = 500;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#d8232a';
  x.fillRect(0, 0, W, H);
  // Wavy white panel with pulled-out corners
  const l = 34, t = 34, r = W - 34, b = H - 34;
  x.beginPath();
  x.moveTo(l, t);
  x.bezierCurveTo(W * 0.3, t + 34, W * 0.4, t + 8, W * 0.5, t + 16);
  x.bezierCurveTo(W * 0.6, t + 8, W * 0.7, t + 34, r, t);
  x.bezierCurveTo(r - 30, H * 0.3, r - 4, H * 0.4, r - 12, H * 0.5);
  x.bezierCurveTo(r - 4, H * 0.6, r - 30, H * 0.7, r, b);
  x.bezierCurveTo(W * 0.7, b - 34, W * 0.6, b - 8, W * 0.5, b - 16);
  x.bezierCurveTo(W * 0.4, b - 8, W * 0.3, b - 34, l, b);
  x.bezierCurveTo(l + 30, H * 0.7, l + 4, H * 0.6, l + 12, H * 0.5);
  x.bezierCurveTo(l + 4, H * 0.4, l + 30, H * 0.3, l, t);
  x.fillStyle = '#ffffff';
  x.fill();
  x.fillStyle = '#141414';
  x.textAlign = 'center';
  x.font = '900 118px Rockwell, "Roboto Slab", Georgia, serif';
  ['have', 'a', 'good', 'time'].forEach((word, i) => x.fillText(word, W / 2, 150 + i * 94, 300));
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildRig() {
  const { parts, anchors, print } = buildParts();
  Object.values(parts).forEach((g) => paint(g, PALETTE));
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
  const mesh = (name) => new Mesh(parts[name], material);
  const joint = (parent, x, y, z, ...children) => {
    const g = new Group();
    g.position.set(x, y, z);
    if (children.length) g.add(...children);
    parent.add(g);
    return g;
  };
  const scene = new Scene();
  const stage = joint(scene, 0, 0, 0, mesh('base')); // turntable: base, shadow and figure spin together
  const floor = woodFloor(1.175);
  stage.add(floor.mesh);
  const root = joint(stage, 0, 0, 0);
  const tag = nametag('Derek');
  tag.position.y = 2.82; // clear of the hair
  root.add(tag);
  const body = joint(root, 0, HIP, 0, mesh('hips'));
  const torso = joint(body, 0, 0, 0, mesh('torso'));
  const printMaterial = new MeshStandardMaterial({ roughness: 0.8 });
  if (typeof document !== 'undefined') printMaterial.map = printTexture();
  torso.add(new Mesh(print, printMaterial));
  const head = joint(torso, 0, 0.66, 0, mesh('head'));
  const hair = joint(head, 0, 0, 0, mesh('hair'));
  const eyes = joint(head, ...anchors.eyes, mesh('eyes'));
  const mouth = joint(head, ...anchors.mouth, mesh('mouth'));
  const limb = (parent, pos, drop, a, b) => {
    const top = joint(parent, ...pos, mesh(a));
    return [top, joint(top, 0, drop, 0, mesh(b))];
  };
  const hip = 0.17;
  const shoulder = 0.36;
  const [armL, foreL] = limb(torso, [shoulder, 0.53, 0], -0.27, 'upperL', 'foreL');
  const [armR, foreR] = limb(torso, [-shoulder, 0.53, 0], -0.27, 'upperR', 'foreR');
  joint(foreL, 0, anchors.wrist, 0, mesh('handL'));
  const handR = joint(foreR, 0, anchors.wrist, 0, mesh('handR'));
  const point = joint(handR, 0, 0, 0, mesh('point'));
  const hush = solveHush(armR.position.clone(), -anchors.wrist);
  const [legL, kneeL] = limb(body, [hip, 0, 0], -LEG.thigh, 'thighL', 'shinL');
  const [legR, kneeR] = limb(body, [-hip, 0, 0], -LEG.thigh, 'thighR', 'shinR');
  const ankleL = joint(kneeL, 0, -LEG.shin, 0, mesh('shoeL'));
  const ankleR = joint(kneeR, 0, -LEG.shin, 0, mesh('shoeR'));

  // Soft contact shadow faked with per-vertex alpha
  const disc = new CircleGeometry(0.62, 40).rotateX(-Math.PI / 2);
  const rgba = new Float32Array(disc.attributes.position.count * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set([0.07, 0.04, 0.02, i ? 0 : 0.62], i);
  disc.setAttribute('color', new BufferAttribute(rgba, 4));
  const shadow = new Mesh(disc, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  shadow.position.y = 0.006;
  stage.add(shadow);

  // gaze: where he is looking, -1 to 1 each way
  const apply = (p, gaze = { x: 0, y: 0 }) => {
    // Feet stay nearly level, and the lower one always rests on the floor
    ankleL.rotation.x = -(p.legL + p.kneeL) * 0.75;
    ankleR.rotation.x = -(p.legR + p.kneeR) * 0.75;
    const lowest = Math.min(soleHeight(p.legL, p.kneeL, ankleL.rotation.x), soleHeight(p.legR, p.kneeR, ankleR.rotation.x));
    root.position.set(p.x, p.y - HIP - lowest, p.z);
    root.rotation.y = p.yaw;
    shadow.position.x = p.x;
    shadow.position.z = p.z;
    torso.rotation.set(p.body.x, p.body.y, p.body.z);
    torso.scale.y = p.breath;
    head.rotation.set(p.head.x + gaze.y * 0.1, p.head.y + gaze.x * 0.2, p.head.z);
    // Eyes slide round the curve of the face
    const [ex, ey, ez] = anchors.eyes;
    const slide = gaze.x * 0.1;
    eyes.position.set(ex + Math.sin(slide) * ez, ey - gaze.y * 0.032, ez * Math.cos(slide));
    eyes.rotation.y = slide;
    hair.rotation.x = p.hair;
    armL.rotation.set(p.armL.x, 0, p.armL.z);
    armR.rotation.set(p.armR.x, 0, p.armR.z);
    foreL.rotation.set(p.foreL.x, 0, p.foreL.z);
    foreR.rotation.set(p.foreR.x, 0, p.foreR.z);
    // Ease from the swinging arm to the solved pose, which wins as hush reaches 1
    armR.position.lerpVectors(hush.from, hush.shoulder, p.hush);
    armR.scale.setScalar(1 + (hush.scale - 1) * p.hush);
    armR.quaternion.slerp(hush.upper, p.hush);
    foreR.quaternion.slerp(hush.fore, p.hush);
    handR.rotation.set(0, p.palm * (-Math.PI / 2), 0);
    handR.quaternion.slerp(hush.hand, p.hush);
    point.visible = p.hush > 0.05;
    point.scale.setScalar(Math.max(0.01, p.hush));
    legL.rotation.x = p.legL;
    legR.rotation.x = p.legR;
    kneeL.rotation.x = p.kneeL;
    kneeR.rotation.x = p.kneeR;
    eyes.scale.y = Math.max(0.08, p.blink);
    mouth.scale.y = p.mouth;
  };
  const dispose = () => {
    Object.values(parts).forEach((g) => g.dispose());
    [print, material, printMaterial, shadow.geometry, shadow.material].forEach((o) => o.dispose());
    printMaterial.map?.dispose();
    disposeTag(tag);
    floor.dispose();
  };
  return { scene, stage, root, head, material, apply, dispose };
}

export function createFigurine(canvas, { onLost, onBellHover } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const { scene, stage, root, head, material, apply, dispose: disposeRig } = buildRig();
  scene.add(new HemisphereLight('#ffffff', '#a9bdb5', 2.1));
  const key = new DirectionalLight('#fff6ea', 2.1);
  key.position.set(-2.5, 4, 4);
  const rim = new DirectionalLight('#cfe3ff', 0.9);
  rim.position.set(3, 2.5, -3);
  scene.add(key, rim);

  const camera = new PerspectiveCamera(26, 1, 0.1, 30);

  let t = -SPIN_IN;
  let waveT = null;
  let hushT = null;
  let catT = null; // stays at CAT.end once the cat is asleep
  let cat = null;
  const bell = createBell(stage);
  let overBell = false;
  let meowT = null;
  let replyT = null; // counts down to a meow
  let pointer = null; // last mouse position on the page
  let gaze = { x: 0, y: 0 };
  let idleSince = performance.now();
  let blend = null; // { from, k } while one action hands over to another
  let current = null;
  let angle = spinIn(t);
  let velocity = 0; // radians per second, left over after a drag
  let drag = null;
  let homing = 0; // how quickly he turns back to the front, 0 when he is not
  let last = 0;
  let frame = 0;
  let visible = true;
  let edge = 1.6; // right-hand side of the frame, in scene units

  const draw = () => {
    current = poseAt(t, waveT, hushT);
    if (blend) {
      const k = blend.k * blend.k * (3 - 2 * blend.k);
      current = mixPose(blend.from, current, k);
      current.y += Math.sin(k * Math.PI) * blend.hop;
    }
    apply(catT === null ? current : watchCat(current, catT), gaze);
    if (cat) {
      cat.group.visible = catT !== null;
      if (catT !== null) cat.apply(catT, VIEW, edge, meowT === null ? 0 : Math.sin(Math.min(1, meowT / MEOW) * Math.PI) ** 0.6);
    }
    stage.rotation.y = angle;
    renderer.render(scene, camera);
  };
  const resting = () => t >= T.waveEnd && waveT === null && hushT === null && blend === null && !drag && !homing && !velocity
    && (catT === null || catT >= CAT.asleep + 1.6);
  // Where he would look to meet the cursor, or straight ahead when busy, turned away or there is no mouse
  const aim = () => {
    const ahead = { x: 0, y: 0 };
    if (!pointer || !resting() || performance.now() - idleSince < IDLE_BEFORE_GAZE) return ahead;
    const box = canvas.getBoundingClientRect();
    const at = new Vector3(0, HEAD_Y, 0).applyMatrix4(head.matrixWorld).project(camera);
    const dx = pointer.x - (box.left + ((at.x + 1) / 2) * box.width);
    const dy = pointer.y - (box.top + ((1 - at.y) / 2) * box.height);
    const reach = Math.hypot(dx, dy) + box.width * 0.22;
    const turned = angle + root.rotation.y;
    const facing = turned - Math.round(turned / (Math.PI * 2)) * Math.PI * 2;
    if (Math.abs(facing) > 1.5 || !Number.isFinite(reach)) return ahead;
    return { x: Math.max(-1, Math.min(1, dx / reach - facing)), y: dy / reach };
  };
  const callOut = () => {
    if (meowT !== null) return;
    meow();
    meowT = 0;
  };
  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const spinning = t < 0;
    t = Math.min(T.idleEnd, t + dt);
    if (spinning) angle = spinIn(t);
    if (waveT !== null) {
      waveT += dt / (T.waveEnd - T.waveStart);
      if (waveT >= 1) waveT = null;
    }
    if (hushT !== null) {
      hushT += dt;
      if (hushT >= HUSH) hushT = null;
    }
    if (!resting()) idleSince = performance.now();
    const target = aim();
    const follow = 1 - Math.exp(-7 * dt);
    gaze = { x: gaze.x + (target.x - gaze.x) * follow, y: gaze.y + (target.y - gaze.y) * follow };
    if (Math.hypot(target.x - gaze.x, target.y - gaze.y) < 0.004) gaze = target;
    if (catT !== null) {
      const before = catT;
      catT = Math.min(CAT.end, catT + dt);
      if (before < CAT.meow && catT >= CAT.meow) callOut();
      // Shh, the cat is asleep. Skipped if he is already busy.
      if (before < CAT.shh && catT >= CAT.shh && hushT === null && waveT === null) hushT = 0;
    }
    if (replyT !== null) {
      replyT -= dt;
      if (replyT <= 0) {
        replyT = null;
        callOut();
      }
    }
    bell.tick(dt, t >= T.walkEnd);
    if (meowT !== null) {
      meowT += dt;
      if (meowT >= MEOW) meowT = null;
    }
    if (blend) {
      blend.k += dt / 0.4;
      if (blend.k >= 1) blend = null;
    }
    if (homing) {
      const front = catT === null ? 0 : VIEW;
      const left = Math.round((angle - front) / (Math.PI * 2)) * Math.PI * 2 + front - angle;
      angle += left * (1 - Math.exp(-homing * dt));
      if (Math.abs(left) < 0.003) {
        angle = front;
        homing = 0;
      }
    } else if (!drag && velocity) {
      angle += velocity * dt;
      velocity *= Math.exp(-2.6 * dt);
      if (Math.abs(velocity) < 0.04) velocity = 0;
    }
    draw();
    wake();
  };
  function wake() {
    const busy = t < T.idleEnd || waveT !== null || hushT !== null || (catT !== null && catT < CAT.end) || meowT !== null || replyT !== null || bell.isMoving() || blend !== null || drag !== null || homing > 0 || velocity !== 0;
    const target = aim();
    const looking = target.x !== gaze.x || target.y !== gaze.y
      || (pointer && resting() && performance.now() - idleSince < IDLE_BEFORE_GAZE);
    if (!frame && (busy || looking) && visible && !document.hidden) frame = requestAnimationFrame(tick);
    if (!busy && !looking) last = 0;
  }
  // Cut the intro short and hand over to a new action, hopping to the front if he was mid-walk
  const interrupt = () => {
    blend = { from: current, k: 0, hop: t < T.walkEnd ? 0.16 : 0 };
    t = Math.max(t, T.waveEnd);
    waveT = null;
    hushT = null;
  };
  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };

  const faceFront = () => {
    velocity = 0;
    homing = 10;
  };

  const callCat = () => {
    ding();
    bell.ring();
    if (catT !== null) {
      if (catT > CAT.meow) replyT = REPLY;
      wake();
      return;
    }
    cat ??= createCat(stage, material);
    if (t < T.waveEnd || hushT !== null) interrupt();
    catT = 0;
    velocity = 0;
    homing = 3;
    wake();
  };

  // Drag to spin. A wrapping button gets the events, since some browsers hide them from its children.
  const host = canvas.closest('button') ?? canvas;
  const onDown = (e) => {
    if (e.button || drag) return;
    drag = { id: e.pointerId, x: e.clientX, start: e.clientX, at: e.timeStamp, moved: false };
    velocity = 0;
    homing = 0;
    t = Math.max(0, t);
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.start) < 6) return;
      drag.moved = true;
      leaveBell();
      drag.x = e.clientX;
      host.setPointerCapture(e.pointerId);
      host.style.cursor = 'grabbing';
    }
    const turn = ((e.clientX - drag.x) * 4.5) / Math.max(200, canvas.clientWidth);
    const dt = Math.max(1, e.timeStamp - drag.at) / 1000;
    angle += turn;
    velocity = Math.max(-14, Math.min(14, velocity * 0.6 + (turn / dt) * 0.4));
    drag.x = e.clientX;
    drag.at = e.timeStamp;
    wake();
  };
  let swallowClick = false;
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const held = e.timeStamp - drag.at > 90; // paused before letting go, so no throw
    if (held || !drag.moved) velocity = 0;
    swallowClick = drag.moved && e.type === 'pointerup';
    drag = null;
    host.style.cursor = 'grab';
    wake();
    if (swallowClick) setTimeout(() => { swallowClick = false; });
  };
  const ray = new Raycaster();
  const isOver = (target, e) => {
    const box = canvas.getBoundingClientRect();
    const at = new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    ray.setFromCamera(at, camera);
    const [hit] = ray.intersectObject(target);
    return Boolean(hit) && !ray.intersectObject(root).some((h) => !h.object.isSprite && h.distance < hit.distance);
  };
  const onClick = (e) => {
    if (!swallowClick) {
      if (!e.detail) return; // 0 for keyboard presses
      if (bell.isHere() && isOver(bell.target, e)) {
        leaveBell();
        callCat();
      } else if (catT !== null && cat.isHere() && isOver(cat.target, e)) {
        callOut();
        wake();
      } else return;
    }
    swallowClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const leaveBell = () => {
    if (!overBell) return;
    overBell = false;
    host.style.cursor = 'grab';
    onBellHover?.(null);
  };
  const onHover = (e) => {
    if (e.pointerType !== 'mouse' || drag) return;
    if (!bell.isHere() || !isOver(bell.target, e)) {
      leaveBell();
      return;
    }
    if (overBell) return;
    overBell = true;
    host.style.cursor = 'pointer';
    bell.ring(0.4);
    wake();
    const top = bell.target.getWorldPosition(new Vector3());
    top.y += 0.26;
    top.project(camera);
    onBellHover?.({
      x: canvas.offsetLeft + ((top.x + 1) / 2) * canvas.clientWidth,
      y: canvas.offsetTop + ((1 - top.y) / 2) * canvas.clientHeight,
    });
  };
  const onKey = (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!way) return;
    e.preventDefault();
    homing = 0;
    t = Math.max(0, t);
    velocity = way * 2.6;
    wake();
  };
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = { x: e.clientX, y: e.clientY };
    wake();
  };
  const onPointerGone = () => {
    pointer = null;
    wake();
  };
  document.addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerGone);
  const noNativeDrag = (e) => e.preventDefault();
  const listeners = [
    ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp],
    ['click', onClick, true], ['keydown', onKey], ['dragstart', noNativeDrag],
    ['pointermove', onHover], ['pointerleave', leaveBell],
  ];
  listeners.forEach(([type, fn, capture]) => host.addEventListener(type, fn, capture));
  if (host === canvas) canvas.tabIndex = 0;
  // pan-y keeps vertical page scrolling on phones
  Object.assign(host.style, { cursor: 'grab', touchAction: 'pan-y', userSelect: 'none', webkitUserSelect: 'none' });

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const cap = matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(devicePixelRatio, cap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Pull back on narrow frames so the base and waving hand stay in shot
    const dist = 8.2 * Math.max(1, 0.92 / camera.aspect);
    camera.position.set(0, 1.3 + dist * 0.2, dist);
    camera.lookAt(0, 1.3, 0);
    camera.updateProjectionMatrix();
    edge = Math.min(2.3, Math.tan((camera.fov * Math.PI) / 360) * dist * 0.92 * camera.aspect);
    draw();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
    else sleep();
  });
  io.observe(canvas);
  const onVisibility = () => (document.hidden ? sleep() : wake());
  document.addEventListener('visibilitychange', onVisibility);
  const onContextLost = () => {
    sleep();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  resize();
  wake();

  return {
    wave() {
      // The opening walk already ends in a wave
      if (t >= T.waveEnd && waveT === null) {
        if (hushT !== null) interrupt();
        faceFront();
        waveT = 0;
      }
      wake();
    },
    hush() {
      faceFront();
      interrupt();
      hushT = 0;
      wake();
    },
    callCat,
    dispose() {
      sleep();
      listeners.forEach(([type, fn, capture]) => host.removeEventListener(type, fn, capture));
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onPointerGone);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      cat?.dispose();
      bell.dispose();
      disposeRig();
      renderer.dispose();
    },
  };
}
