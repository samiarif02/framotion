// The first thing on framotion.vercel.app: our name as nine soft, glossy toys. Press one and it jumps, sings and throws balls.
// Built into site/hero.js with: cd examples/remotion/project && npx esbuild ../../../tools/hero/hero.js --bundle --minify --format=esm --outfile=../../../site/hero.js
import {
  Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene, ShadowMaterial, ShapePath, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import outlines from "./letters.json";

const RED = "#ff2e17", BLUE = "#1a36ff", PINK = "#ff7dbb", GREEN = "#0fb455", WHITE = "#ffffff", YELLOW = "#ffc800", SKY = "#27a9f0";
// Every ground with the nine toys that stand out on it.
const WORLDS = [
  ["#ffd21f", [RED, BLUE, PINK, GREEN, RED, WHITE, BLUE, PINK, GREEN]],
  ["#ff9ccb", [BLUE, RED, YELLOW, WHITE, GREEN, BLUE, RED, YELLOW, GREEN]],
  ["#45b9f2", [YELLOW, RED, WHITE, PINK, YELLOW, BLUE, RED, WHITE, PINK]],
  ["#3ed67c", [WHITE, PINK, BLUE, YELLOW, RED, WHITE, PINK, BLUE, YELLOW]],
  ["#ff7a45", [WHITE, BLUE, YELLOW, SKY, PINK, BLUE, WHITE, YELLOW, SKY]],
];
let world = 0;
const COLOURS = WORLDS[0][1];
const hero = document.querySelector("header");
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784];
const box = document.getElementById("toys"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFShadowMap;
const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 0.1, 100);

// What the toys reflect: a yellow room with large lamps.
{
  const room = new Scene();
  room.background = new Color("#ffffff").multiplyScalar(0.42);
  const lamp = (w, h, at, power) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(power, power, power), side: DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(9, 2.6, [-2, 9, 8], 13);
  lamp(1.6, 9, [9, 3, 9], 9);
  lamp(1.4, 9, [-10, 2, 7], 7);
  const floor = new Mesh(new PlaneGeometry(60, 60), new MeshBasicMaterial({ color: "#7a7a7a" }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4;
  room.add(floor);
  scene.environment = new PMREMGenerator(gl).fromScene(room, 0.015).texture;
}
const sun = new DirectionalLight("#ffffff", 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 7;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const ground = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ color: "#000000", opacity: 0.2 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const shape = (c, set) => {
  const p = new ShapePath();
  for (const [op, ...a] of outlines[set][c]) {
    if (op === "M") p.moveTo(...a);
    else if (op === "L") p.lineTo(...a);
    else if (op === "Q") p.quadraticCurveTo(...a);
    else p.bezierCurveTo(...a);
  }
  const g = new ExtrudeGeometry(p.toShapes(true), { depth: 0.09, bevelThickness: 0.12, bevelSize: 0.05, bevelOffset: -0.042, bevelSegments: 16, curveSegments: 16 });
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -0.05);
  return { g, w: b.max.x - b.min.x, h: b.max.y - b.min.y };
};
const forms = {};
const form = (c, set) => (forms[set + c] ??= shape(c, set));
const toys = [..."FRAMOTION"].map((c, i) => {
  const body = new Mesh(undefined, new MeshPhysicalMaterial({ color: COLOURS[i], roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 }));
  body.castShadow = body.receiveShadow = true;
  const holder = new Group();
  holder.add(body);
  scene.add(holder);
  // Height above its place, sideways lean, turn, and how much it is squashed: each a spring.
  return { c, i, w: 0, body, holder, y: 5 + i * 0.55, vy: 0, lean: 0, vl: 0, turn: 0, vt: 0, nod: 0, vn: 0, flat: 0, vf: 0, home: new Vector3(), colour: i };
});

// Balls that fly out when a toy is pressed.
const MANY = 90, balls = new InstancedMesh(new SphereGeometry(1, 28, 20), new MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }), MANY), dummy = new Object3D();
balls.castShadow = true;
balls.frustumCulled = false;
const flying = Array.from({ length: MANY }, () => ({ p: new Vector3(0, -50, 0), v: new Vector3(), r: 0, life: 0 }));
flying.forEach((_, i) => balls.setColorAt(i, new Color(COLOURS[i % 9])));
scene.add(balls);
let nextBall = 0;

let rows = 1, floors = [0];
const place = () => {
  const W = box.clientWidth, H = box.clientHeight;
  gl.setSize(W, H);
  camera.aspect = W / H;
  // One line where there is room. On a phone three lines of three, on steps.
  rows = W / H > 1.25 ? 1 : 3;
  for (const t of toys) {
    const { g, w } = form(t.c, rows === 1 ? "tall" : "wide");
    t.body.geometry = g;
    t.w = w;
  }
  const per = 9 / rows, gap = rows > 1 ? 0.05 : 0.035, tall = 0.86;
  floors = Array.from({ length: rows }, (_, r) => (rows - 1 - r) * tall);
  let widest = 0;
  for (let r = 0; r < rows; r++) {
    const line = toys.slice(r * per, (r + 1) * per), all = line.reduce((s, t) => s + t.w + gap, -gap);
    let x = -all / 2;
    for (const t of line) {
      t.home.set(x + t.w / 2, floors[r], rows > 1 ? (r - 1) * 0.42 : 0);
      t.row = r;
      x += t.w + gap;
    }
    widest = Math.max(widest, all);
  }
  const half = Math.tan((camera.fov * Math.PI) / 360), high = rows > 1 ? tall * 3 : 0.75;
  const back = Math.max((widest * (rows > 1 ? 1.13 : 1.1)) / (2 * half * camera.aspect), (high * (rows > 1 ? 1.2 : 1.45)) / (2 * half));
  camera.far = back + 30;
  camera.userData = { back, high };
  camera.updateProjectionMatrix();
  const s = Math.max(widest * 0.62, high) + 0.6, c = sun.shadow.camera;
  [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-s, s, s, -s, 0.1, 40];
  c.updateProjectionMatrix();
  sun.position.set(-3.4, 8, 6);
};
new ResizeObserver(place).observe(box);
place();

let sound;
const sing = (hz, loud = 0.2) => {
  if (!sound) return;
  const t = sound.currentTime, g = sound.createGain(), a = sound.createOscillator(), b = sound.createOscillator();
  a.type = "sine";
  b.type = "triangle";
  a.frequency.setValueAtTime(hz * 1.6, t);
  a.frequency.exponentialRampToValueAtTime(hz, t + 0.05);
  b.frequency.value = hz * 2;
  const low = sound.createGain();
  low.gain.value = 0.25;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  a.connect(g);
  b.connect(low).connect(g);
  g.connect(sound.destination);
  a.start(t);
  b.start(t);
  a.stop(t + 0.6);
  b.stop(t + 0.6);
};

const press = (t, hard = 1, loud = 0.2) => {
  t.vy = 2.5 * hard;
  t.vf = -5 * hard;
  t.vt += (Math.random() < 0.5 ? -1 : 1) * 9 * hard;
  // Its neighbours feel it.
  for (const o of toys) if (o.row === t.row && Math.abs(o.i - t.i) === 1) { o.vl += (o.i - t.i) * -2.4 * hard; o.vf -= 1.6 * hard; }
  for (let k = 0; k < 9; k++) {
    const b = flying[nextBall];
    b.p.set(t.home.x + (Math.random() - 0.5) * t.w * 0.6, t.home.y + 0.35, t.home.z + 0.2);
    b.v.set((Math.random() - 0.5) * 2.6, 1.8 + Math.random() * 1.9, 0.5 + Math.random() * 1.6);
    b.r = 0.035 + Math.random() * 0.05;
    b.life = 5;
    nextBall = (nextBall + 1) % MANY;
  }
  if (loud) sing(NOTES[t.i], loud);
  flood(t);
};

/** A new colour runs out from the toy over the whole first page, and all toys change with it. */
const flood = (t) => {
  world = (world + 1) % WORLDS.length;
  const [ground, paint] = WORLDS[world], b = box.getBoundingClientRect(), h = hero.getBoundingClientRect();
  const p = t.home.clone().setY(t.home.y + 0.35).project(camera), layer = document.createElement("i");
  layer.style.cssText = `position:absolute;inset:0;background:${ground};--x:${b.left - h.left + ((p.x + 1) / 2) * b.width}px;--y:${b.top - h.top + ((1 - p.y) / 2) * b.height}px`;
  layer.className = "flood";
  // Above the colours that still run, below everything else.
  hero.insertBefore(layer, hero.querySelector(":scope > :not(.flood)"));
  layer.addEventListener("animationend", () => { hero.style.background = ground; layer.remove(); });
  toys.forEach((o) => { o.to = new Color(paint[o.i]); o.after = Math.abs(o.i - t.i) * 0.045; });
  flying.forEach((_, i) => balls.setColorAt(i, new Color(paint[i % 9])));
  balls.instanceColor.needsUpdate = true;
};

const ray = new Raycaster(), mouse = new Vector2(9, 9), view = new Vector2(), at = new Vector2();
let near = null, touched = performance.now();
const find = (e) => {
  const b = gl.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(toys.map((t) => t.body))[0];
  return hit ? toys.find((t) => t.body === hit.object) : null;
};
box.addEventListener("pointermove", (e) => {
  const t = find(e);
  view.copy(mouse);
  if (t && t !== near) {
    const push = Math.max(-1, Math.min(1, (e.movementX || 0) / 14));
    t.vl -= push * 3.2;
    t.vn -= 2.2;
    t.vf -= 1.4;
    sing(NOTES[t.i], 0.045);
  }
  near = t;
  box.style.cursor = t ? "pointer" : "";
});
box.addEventListener("pointerleave", () => { near = null; view.set(0, 0); });
box.addEventListener("click", (e) => {
  sound ??= new (window.AudioContext || window.webkitAudioContext)();
  const t = find(e);
  if (t) { touched = performance.now(); press(t); }
});
// The name can be typed, too.
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !seen || /input|textarea/i.test(e.target.tagName)) return;
  const all = toys.filter((t) => t.c === e.key.toUpperCase());
  if (all.length) {
    sound ??= new (window.AudioContext || window.webkitAudioContext)();
    press(all.sort((a, b) => (a.used ?? 0) - (b.used ?? 0))[0]);
    all[0].used = touched = performance.now();
  }
});

const step = (dt, time) => {
  for (const t of toys) {
    if (time > 0.12 + t.i * 0.07 || t.landed) {
      t.vy -= 13 * dt;
      t.y += t.vy * dt;
      if (t.y < 0) {
        if (t.vy < -0.7) {
          t.vf += t.vy * 0.85;
          t.vn += (Math.random() - 0.5) * 2;
        }
        t.landed = true;
        t.y = 0;
        t.vy = t.vy < -0.9 ? -t.vy * 0.34 : 0;
      }
    }
    // Springs: a stiffness and a damping each.
    const idle = t.landed ? 0.035 * Math.sin(time * 1.5 - t.i * 0.6) : 0;
    const pull = (v, x, to, k, d) => v + ((to - x) * k - v * d) * dt;
    t.vl = pull(t.vl, t.lean, 0, 90, 5);
    t.lean += t.vl * dt;
    t.vn = pull(t.vn, t.nod, 0, 80, 5);
    t.nod += t.vn * dt;
    t.vt = pull(t.vt, t.turn, idle * 2 + at.x * 0.2, 38, 4.4);
    t.turn += t.vt * dt;
    t.vf = pull(t.vf, t.flat, idle * 0.5, 210, 9);
    t.flat += t.vf * dt;
    const s = Math.max(-0.42, Math.min(0.42, t.flat));
    t.holder.position.set(t.home.x, t.home.y + t.y, t.home.z);
    t.holder.rotation.set(t.nod, t.turn, t.lean);
    t.holder.scale.set(1 - s * 0.55, 1 + s, 1 - s * 0.55);
    if (t.after > 0) t.after -= dt;
    else if (t.to) t.body.material.color.lerp(t.to, 1 - Math.exp(-dt * 12));
  }
  flying.forEach((b, i) => {
    if (b.life > 0) {
      b.life -= dt;
      b.v.y -= 7 * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < b.r && b.v.y < 0) {
        b.p.y = b.r;
        b.v.y *= -0.6;
        b.v.x *= 0.9;
        b.v.z *= 0.9;
      }
    }
    dummy.position.copy(b.p);
    dummy.scale.setScalar(b.life > 0 ? b.r * Math.min(1, b.life * 2) : 0.0001);
    dummy.updateMatrix();
    balls.setMatrixAt(i, dummy.matrix);
  });
  balls.instanceMatrix.needsUpdate = true;
};

let seen = true, last = 0, time = 0;
new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box);
const draw = (now) => {
  requestAnimationFrame(draw);
  if (!seen || document.hidden) { last = now; return; }
  let dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  // When nobody plays, it plays by itself.
  if (now - touched > 4200) {
    touched = now;
    press(toys[Math.floor(Math.random() * 9)], 0.8, 0);
  }
  at.lerp(view, 1 - Math.exp(-dt * 5));
  // Small steps keep the springs steady on slow computers.
  for (; dt > 0; dt -= 1 / 120) step(Math.min(dt, 1 / 120), (time += Math.min(dt, 1 / 120)));
  const { back, high } = camera.userData;
  camera.position.set(at.x * back * 0.12, high * 0.5 + back * 0.12 + at.y * back * 0.03, back);
  camera.lookAt(0, high * (rows > 1 ? 0.46 : 0.5), 0);
  gl.render(scene, camera);
};
if (calm) {
  for (const t of toys) Object.assign(t, { y: 0, landed: true });
  step(0, 0);
  const { back, high } = camera.userData;
  const still = () => { camera.position.set(0, high * 0.5 + back * 0.12, back); camera.lookAt(0, high * 0.48, 0); step(0, 0); gl.render(scene, camera); };
  still();
  new ResizeObserver(still).observe(box);
} else requestAnimationFrame(draw);
box.append(gl.domElement);
box.classList.add("ready");

