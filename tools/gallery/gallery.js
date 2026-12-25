// The gallery on framotion.vercel.app: a bright hall in which our films stand as screens. Scrolling walks through it.
// Build it with: sh tools/gallery/build.sh
import {
  BoxGeometry, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, VideoTexture, WebGLRenderer,
} from "three";

const walk = document.getElementById("walk"), stage = document.getElementById("hall"), notes = [...document.querySelectorAll("#walk .note")], intro = document.getElementById("intro");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, WHITE = "#f6f7f9";

// Where the films stand: three in every room, and the last one alone at the end of the hall. The first film stands in the middle.
const ROOM = 15;
const place = (k, slot) => ({ left: { x: -4.7, z: -k * ROOM + 0.4, turn: 0.72 }, middle: { x: 0, z: -k * ROOM - 1.3, turn: 0 }, right: { x: 4.6, z: -k * ROOM + 0.2, turn: -0.7 } })[slot];
const films = notes.map((el, i) => {
  const tall = el.dataset.shape === "portrait", last = i === notes.length - 1, k = Math.floor(i / 3), at = last ? { x: 0, z: -3 * ROOM - 3.4, turn: 0 } : place(k, (k ? ["left", "middle", "right"] : ["middle", "left", "right"])[i % 3]);
  const w = last ? 9.6 : tall ? 2.2 : 4.5, h = last ? 5.4 : tall ? 3.911 : 2.531;
  return { i, el, name: el.dataset.film, tall, w, h, ...at, foot: 0.02 };
});

const gl = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFShadowMap;
const scene = new Scene(), camera = new PerspectiveCamera(38, 1, 0.1, 90);
scene.background = new Color(WHITE);
scene.fog = new Fog(WHITE, 15, 46);

// Daylight: the sky from everywhere, and the sun through long openings in the roof.
scene.add(new HemisphereLight("#ffffff", "#f1f3f6", 2.95));
const sun = new DirectionalLight("#fff1da", 0.95);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 8;
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 });
scene.add(sun, sun.target);

const plaster = new MeshStandardMaterial({ color: "#f3f4f6", roughness: 1 });
const block = (w, h, d, x, y, z, shade = true) => {
  const m = new Mesh(new BoxGeometry(w, h, d), plaster);
  m.position.set(x, y, z);
  m.castShadow = shade;
  m.receiveShadow = true;
  scene.add(m);
  return m;
};
const HIGH = 7.2, WIDE = 10.5, END = -3 * ROOM - 5;
block(0.5, HIGH, 90, -WIDE - 0.25, HIGH / 2, -28);
block(0.5, HIGH, 90, WIDE + 0.25, HIGH / 2, -28);
block(WIDE * 2, HIGH, 0.5, 0, HIGH / 2, END);
// The roof lets the sun in between its beams.
for (let z = 12; z > END - 2; z -= 3) block(WIDE * 2 + 1, 0.55, 1.75, 0, HIGH + 0.2, z);
// Walls with a wide gate stand between the rooms.
for (let k = 0; k < 3; k++) {
  const z = -k * ROOM - 7.4, gate = 7.4;
  for (const s of [-1, 1]) block(WIDE - gate / 2, HIGH, 0.7, s * (gate / 2 + (WIDE - gate / 2) / 2), HIGH / 2, z);
  block(gate, HIGH - 5, 0.7, 0, 5 + (HIGH - 5) / 2, z);
}

// The floor is polished: below it stands the same world upside down, seen through it.
const floor = new Mesh(new PlaneGeometry(WIDE * 2, 90), new MeshStandardMaterial({ color: "#f1f2f5", roughness: 1, transparent: true, opacity: 0.8 }));
floor.rotation.x = -Math.PI / 2;
floor.position.z = -28;
floor.receiveShadow = true;
floor.renderOrder = 2;
scene.add(floor);

const soft = (() => {
  const e = document.createElement("canvas");
  e.width = 256;
  e.height = 64;
  const x = e.getContext("2d");
  x.filter = "blur(13px)";
  x.fillStyle = "#000";
  x.fillRect(30, 24, 196, 16);
  return new CanvasTexture(e);
})();

/** What the floor gives back: softer and paler the higher it stands. */
const mirror = (map) => new ShaderMaterial({
  uniforms: { map: { value: map }, white: { value: new Color(WHITE) }, seen: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: "varying vec2 u; varying float far; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }",
  fragmentShader: `uniform sampler2D map; uniform vec3 white; uniform float seen; varying vec2 u; varying float far;
    void main(){ float r = .004 + u.y * .05; vec3 c = vec3(0.); float n = 0.;
      for (int i = -3; i <= 3; i++) for (int j = -2; j <= 2; j++) { vec2 d = vec2(float(i), float(j)); float w = exp(-dot(d, d) * .16); c += texture2D(map, clamp(u + d * r * vec2(.42, .5), .003, .997)).rgb * w; n += w; }
      float side = smoothstep(0., .02 + u.y * .1, u.x) * smoothstep(0., .02 + u.y * .1, 1. - u.x);
      float a = seen * pow(1. - u.y, 1.7) * side * (1. - smoothstep(16., 40., far)); gl_FragColor = vec4(c / n, a); }`,
});

const loader = new TextureLoader();
for (const f of films) {
  const g = new Group(), still = loader.load(`films/${f.name}.jpg`);
  still.colorSpace = SRGBColorSpace;
  still.anisotropy = 8;
  f.look = new MeshBasicMaterial({ map: still, toneMapped: false, fog: false, transparent: true });
  f.glass = mirror(still);
  const y = f.foot + f.h / 2;
  const body = new Mesh(new BoxGeometry(f.w + 0.05, f.h + 0.05, 0.1), new MeshStandardMaterial({ color: "#1b1e24", roughness: 0.6, transparent: true })), face = new Mesh(new PlaneGeometry(f.w, f.h), f.look), below = new Mesh(new PlaneGeometry(f.w, f.h), f.glass), shade = new Mesh(new PlaneGeometry(f.w * 1.32, 1.7), new MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.42, depthWrite: false }));
  body.position.set(0, y, -0.056);
  body.castShadow = true;
  face.position.y = y;
  face.userData.film = f;
  below.position.y = -y;
  below.scale.y = -1;
  below.material.side = 2;
  below.renderOrder = 1;
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(0, 0.012, 0.1);
  shade.renderOrder = 3;
  g.add(body, face, below, shade);
  g.position.set(f.x, 0, f.z);
  g.rotation.y = f.turn;
  scene.add(g);
  f.face = face;
  f.group = g;
  f.parts = [body, face, shade];
  f.seen = 1;
}

// A film only loads when someone comes near, and only plays while it can be seen.
const wake = (f, near) => {
  if (near && !f.video) {
    const v = Object.assign(document.createElement("video"), { src: `films/${f.name}.mp4`, muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
    f.video = v;
    v.addEventListener("playing", () => {
      if (f.moving) return;
      const t = new VideoTexture(v);
      t.colorSpace = SRGBColorSpace;
      t.minFilter = t.magFilter = LinearFilter;
      t.anisotropy = 8;
      f.moving = t;
      f.look.map = t;
      f.look.needsUpdate = true;
      f.glass.uniforms.map.value = t;
    });
  }
  if (f.video && near !== f.awake) {
    f.awake = near;
    if (near) f.video.play().catch(() => {});
    else f.video.pause();
  }
};

/** The places where the visitor stops: first the whole room, then every film from the front. */
let stops = [];
const fit = () => {
  const W = stage.clientWidth, H = stage.clientHeight, wide = W / H > 1, half = Math.tan((camera.fov * Math.PI) / 360), aspect = W / H;
  gl.setSize(W, H);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  // The first look: three screens under the headline. On a phone the middle one leads.
  const back = wide ? Math.max(8.6, 10.9 / (2 * half * aspect) + 1.0) : 5.05 / (2 * half * aspect) - 1.3;
  stops = [{ eye: new Vector3(0, 2.0, back), look: new Vector3(0, wide ? 2.62 : 1.35, -3) }];
  for (const f of films) {
    const away = Math.max(f.h / (wide ? 0.66 : f.tall ? 0.55 : 0.5), f.w / ((wide ? 0.55 : 0.9) * aspect)) / (2 * half);
    const n = new Vector3(Math.sin(f.turn), 0, Math.cos(f.turn)), side = new Vector3(Math.cos(f.turn), 0, -Math.sin(f.turn)), mid = new Vector3(f.x, f.h / 2, f.z);
    // On a wide page the words stand left of the screen, on a phone below it.
    const shift = wide ? -away * half * aspect * 0.36 : 0, drop = wide ? -0.06 : -away * half * (f.tall ? 0.25 : 0.36);
    const look = mid.clone().addScaledVector(side, shift).setY(mid.y + drop * 1.0), eye = mid.clone().addScaledVector(n, away).addScaledVector(side, shift).setY(Math.max(1.0, mid.y * 0.86 + (wide ? 0.1 : drop * 0.6)));
    stops.push({ eye, look });
  }
};
new ResizeObserver(fit).observe(stage);
fit();

const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const eye = new Vector3(), look = new Vector3(), ahead = new Vector3(), spot = new Vector3(), mouse = new Vector2(), lag = new Vector2(), aim = new Vector2(9, 9);
let at = 0, shown = -2, seen = true, last = 0, hover = null;
const want = () => {
  const r = walk.getBoundingClientRect(), long = r.height - innerHeight;
  return Math.min(1, Math.max(0, -r.top / long)) * (stops.length - 1);
};
/** From stop to stop, resting a little at each. Between two rooms the way leads through the gate. */
const go = (p) => {
  const i = Math.min(stops.length - 2, Math.floor(p)), t = Math.min(1, Math.max(0, (p - i - 0.16) / 0.68)), k = ease(t), a = stops[i], b = stops[i + 1];
  eye.lerpVectors(a.eye, b.eye, k);
  look.lerpVectors(a.look, b.look, k);
  if (i > 0 && i % 3 === 0) {
    // To the next room: past the middle screen on its right, and through the gate, looking ahead.
    const z = -(i / 3 - 1) * ROOM, way = [a.eye, new Vector3(3.3, 1.9, z - 1.2), new Vector3(0.9, 1.9, z - 7.6), b.eye], u = k * 3, n = Math.min(2, Math.floor(u)), q = u - n;
    const pt = (m) => way[Math.max(0, Math.min(3, m))], h = (c) => {
      const [p0, p1, p2, p3] = [pt(n - 1)[c], pt(n)[c], pt(n + 1)[c], pt(n + 2)[c]];
      return 0.5 * (2 * p1 + (p2 - p0) * q + (2 * p0 - 5 * p1 + 4 * p2 - p3) * q * q + (3 * p1 - p0 - 3 * p2 + p3) * q * q * q);
    };
    eye.set(h("x"), h("y"), h("z"));
    ahead.set(eye.x * 0.3, 1.8, eye.z - 9);
    const first = Math.min(1, k / 0.3), end = Math.max(0, (k - 0.62) / 0.38), e1 = first * first * (3 - 2 * first), e2 = end * end * (3 - 2 * end);
    look.lerpVectors(a.look, ahead, e1).lerp(b.look, e2);
  }
};

stage.addEventListener("pointermove", (e) => {
  const r = stage.getBoundingClientRect();
  aim.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  if (e.pointerType === "mouse") mouse.copy(aim);
});
const ray = new Raycaster();
const under = () => {
  ray.setFromCamera(aim, camera);
  return ray.intersectObjects(films.filter((f) => f.seen > 0.5).map((f) => f.face))[0]?.object.userData.film ?? null;
};
stage.addEventListener("click", (e) => {
  if (e.target.closest("a, button")) return;
  const r = stage.getBoundingClientRect();
  aim.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  const f = under();
  if (f) dispatchEvent(new CustomEvent("film", { detail: f.name }));
});
/** For the list beside the hall and for links: walk to a film. */
addEventListener("visit", (e) => {
  const i = films.findIndex((f) => f.name === e.detail) + 1, r = walk.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top + ((r.height - innerHeight) * i) / (stops.length - 1), behavior: calm ? "auto" : "smooth" });
});

new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) films.forEach((f) => wake(f, false)); }).observe(walk);
const draw = (now) => {
  requestAnimationFrame(draw);
  if (!seen || document.hidden) return void (last = now);
  const dt = Math.min(0.06, (now - last) / 1000 || 0.016), to = want();
  last = now;
  at = calm ? Math.round(to) : at + (to - at) * (1 - Math.exp(-dt * 6.5));
  go(at);
  lag.lerp(mouse, 1 - Math.exp(-dt * 3));
  const free = calm ? 0 : 1;
  camera.position.set(eye.x + lag.x * 0.34 * free, eye.y + lag.y * 0.14 * free + 0.012 * Math.sin(now / 1400) * free, eye.z);
  camera.lookAt(look.x + lag.x * 0.1 * free, look.y, look.z);
  sun.position.set(7.5, 15, camera.position.z + 1);
  sun.target.position.set(-1.5, 0, camera.position.z - 7);
  const near = Math.round(at) - 1, still = Math.abs(at - near - 1) < 0.3;
  walk.classList.toggle("still", still);
  if (near !== shown) {
    shown = near;
    notes.forEach((n, i) => { n.classList.toggle("on", i === near); n.inert = i !== near; });
    intro.classList.toggle("on", near < 0);
    intro.inert = near >= 0;
    document.querySelectorAll("#rail button").forEach((b, i) => b.toggleAttribute("aria-current", i === near));
    const room = Math.floor(Math.max(0, near) / 3);
    films.forEach((f, i) => wake(f, !calm && (Math.floor(i / 3) === room || Math.abs(i - near) <= 1)));
  }
  // A screen makes room when it would stand behind the words or in the way.
  const wide = camera.aspect > 1;
  camera.updateMatrixWorld();
  for (const f of films) {
    let to = 1;
    if (at > 0.45 && f.i !== near) {
      const out = Math.hypot(f.x - camera.position.x, f.z - camera.position.z);
      let left = 9;
      for (const s of [-1, 1]) {
        spot.set(f.x + Math.cos(f.turn) * f.w * 0.5 * s, f.h / 2, f.z - Math.sin(f.turn) * f.w * 0.5 * s).applyMatrix4(camera.matrixWorldInverse);
        if (spot.z < -0.3) left = Math.min(left, spot.applyMatrix4(camera.projectionMatrix).x);
        else left = -9;
      }
      if (out < 5.2 || (still && (!wide || left < 0.02))) to = 0;
    }
    f.seen += (to - f.seen) * (1 - Math.exp(-dt * 9));
    const v = f.seen < 0.01 ? 0 : f.seen > 0.99 ? 1 : f.seen;
    f.group.visible = v > 0;
    f.parts[0].material.opacity = f.parts[1].material.opacity = v;
    f.parts[2].material.opacity = 0.42 * v;
    f.parts[0].castShadow = v > 0.5;
    f.glass.uniforms.seen.value = v;
  }
  const h = aim.x < 2 ? under() : null;
  if (h !== hover) stage.style.cursor = (hover = h) ? "pointer" : "";
  gl.render(scene, camera);
};
stage.prepend(gl.domElement);
walk.classList.add("live");
requestAnimationFrame(draw);
