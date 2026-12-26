// A film trailer, upright: a red door stands where no door should be. Every door leads to another real place, without a cut.
// Change the words, the places and the order here. A place is a picture in public/places and the part of it that lies ahead.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { fit, go, inOut, into, out } from "./kit";
import { Place, usePlaces } from "./place";

const film = {
  lines: ["Somebody left\na door here.", "It opens\nif you knock.", "Once\nis enough."],
  title: ["Knock", "Twice"],
  by: "A film by Framotion",
  red: "#b00a12",
  frame: "#efe8da",
  brass: "#d8a653",
};

// The frames at which the camera steps through a door, then the slam, and the last cut to black.
const THROUGH = [116, 204, 286], SLAM = 398, BLACK = 500, W = 1080, H = 1920, FACE = "Gloock, serif";
const NAMES = ["sea", "snow", "wood", "stars", "dusk", "gold", "fog", "pier"] as const;
type Where = { place: Place; ahead: number; dim: [number, number, number]; spill: [number, number, number] };
const where = (all: Record<(typeof NAMES)[number], Place>): Where[] => [
  { place: all.sea, ahead: 0.585, dim: [0.95, 0.88, 0.88], spill: [1, 0.62, 0.35] },
  { place: all.snow, ahead: 0.6, dim: [0.86, 0.92, 1.08], spill: [0.62, 0.78, 1] },
  { place: all.wood, ahead: 0.24, dim: [0.36, 0.46, 0.44], spill: [0.62, 0.85, 0.4] },
  { place: all.stars, ahead: 0.455, dim: [0.5, 0.5, 0.62], spill: [0.1, 0.1, 0.16] },
  { place: all.dusk, ahead: 0.6, dim: [1.05, 0.95, 1], spill: [1, 0.55, 0.55] },
  { place: all.gold, ahead: 0.6162, dim: [1.05, 1, 0.95], spill: [1, 0.72, 0.36] },
  { place: all.fog, ahead: 0.295, dim: [1, 1, 1.05], spill: [0.7, 0.76, 0.9] },
  { place: all.pier, ahead: 0.745, dim: [1, 1, 1], spill: [0.55, 0.75, 1] },
];

const wait = delayRender("typeface");
new FontFace("Gloock", `url(${staticFile("gloock.woff2")})`).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

/** Looks into a place from any point `q` in it: the ground lies at height 0, the rest is far away. `hit` is what the look meets. */
const LOOK = `uniform sampler2D map; uniform float turn; uniform vec3 dim;
  vec3 look(vec3 q, vec3 d, out vec3 hit, out float ground){
    vec3 o = vec3(0., 1.7, 0.), s = q - o; float k = dot(s, d), far = -k + sqrt(max(0., k * k - dot(s, s) + 8100.)), t = d.y < -.0001 ? -q.y / d.y : 1e6;
    ground = t < far ? 1. : 0.; hit = q + d * min(t, far); vec3 e = normalize(hit - o);
    float a = sin(-turn), c = cos(turn); vec3 l = vec3(e.x * c + e.z * a, e.y, -e.x * a + e.z * c);
    return textureLod(map, vec2(fract(atan(-l.z, -l.x) / 6.2831853), 1. - acos(clamp(l.y, -1., 1.)) / 3.14159265), 0.).rgb * dim; }`;
const setLook = (m: THREE.ShaderMaterial, w: Where) => {
  w.place.sky.wrapS = THREE.RepeatWrapping;
  w.place.sky.generateMipmaps = false;
  w.place.sky.minFilter = THREE.LinearFilter;
  m.uniforms.map.value = w.place.sky;
  m.uniforms.turn.value = (w.ahead - 0.25) * Math.PI * 2;
  m.uniforms.dim.value.fromArray(w.dim);
};
const looks = () => ({ map: { value: null as THREE.Texture | null }, turn: { value: 0 }, dim: { value: new THREE.Vector3(1, 1, 1) } });

/** The place around the camera. Doors throw a shadow on its ground, and the light of the place behind them. */
type Open = { x: number; z: number; open: number; spill: number[] };
const World: React.FC<{ w: Where; doors: Open[]; sun?: [number, number, number]; dark?: number; light?: number }> = ({ w, doors, sun = [0, 1, 0], dark = 0, light = 1 }) => {
  const camera = useThree((s) => s.camera);
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { ...looks(), n: { value: 0 }, at: { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, tint: { value: Array.from({ length: 48 }, () => new THREE.Vector3()) }, sun: { value: new THREE.Vector3() }, dark: { value: 0 } },
      vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `${LOOK} uniform vec4 at[48]; uniform vec3 tint[48], sun; uniform int n; uniform float dark; varying vec3 w;
        void main(){ vec3 p; float g; vec3 c = look(cameraPosition, normalize(w - cameraPosition), p, g), l = vec3(0.); float s = 0.;
          if (g > .5) for (int i = 0; i < 48; i++) { if (i >= n) break; vec4 d = at[i];
            float z = p.z - d.z;
            // The shadow: from here towards the sun, does the door stand in between?
            if (dark > 0. && z > 0.) { float t = z / max(.001, -sun.z); vec2 q = vec2(p.x + sun.x * t - d.x, sun.y * t); float e = .015 + t * .035; s = max(s, smoothstep(-e, e, .56 - abs(q.x)) * smoothstep(-e, e, 2.22 - q.y)); }
            s = max(s, .75 * exp(-pow(length(vec2(max(0., abs(p.x - d.x) - .5), z)) * 5., 1.3)));
            if (d.w > 0. && z > 0.) for (int k = 0; k < 4; k++) { vec3 r = vec3(d.x, .3 + float(k) * .5, d.z) - p; float q = dot(r, r) + .12; l += tint[i] * d.w * z * r.y / (q * q) * .8; }
          }
          c *= 1. - s * max(dark, .55); c += (c * 2.4 + .03) * l; gl_FragColor = vec4(min(c, vec3(1.)), 1.);
          #include <colorspace_fragment>
        }`,
    }));
    m.renderOrder = -10;
    m.frustumCulled = false;
    return m;
  }, []);
  const m = mesh.material as THREE.ShaderMaterial;
  setLook(m, w);
  m.uniforms.n.value = Math.min(48, doors.length);
  doors.slice(0, 48).forEach((d, i) => { m.uniforms.at.value[i].set(d.x, 0, d.z, d.open * light); m.uniforms.tint.value[i].fromArray(d.spill); });
  m.uniforms.sun.value.fromArray(sun).normalize();
  m.uniforms.dark.value = dark;
  mesh.position.copy(camera.position);
  mesh.onBeforeRender = (_a, _b, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
  return <primitive object={mesh} />;
};

const STEP = 6.2, DOOR = -3;
/** The opening of a door: a look into the place behind it, from exactly where you will stand. */
const Behind: React.FC<{ w: Where; x: number; z: number; shift: number; solid: boolean }> = ({ w, x, z, shift, solid }) => {
  const m = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { ...looks(), base: { value: new THREE.Vector3() } }, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `${LOOK} uniform vec3 base; varying vec3 w; void main(){ vec3 p; float g; vec3 d = normalize(w - cameraPosition); gl_FragColor = vec4(min(look(cameraPosition - base, d, p, g), vec3(1.)), 1.);
      #include <colorspace_fragment>
    }`,
  }), []);
  m.depthWrite = solid;
  m.stencilWrite = !solid;
  setLook(m, w);
  m.uniforms.base.value.set(x, 0, z - (DOOR + STEP) + shift);
  return <mesh position={[0, 1.05, 0]} material={m} renderOrder={-5}><planeGeometry args={[0.92, 2.1]} /></mesh>;
};

const slab = (w: number, h: number, d: number, b = 0.008) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + b, -h / 2 + b).lineTo(w / 2 - b, -h / 2 + b).lineTo(w / 2 - b, h / 2 - b).lineTo(-w / 2 + b, h / 2 - b).closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3 }).translate(0, 0, -d / 2 + b);
};
const parts = (() => {
  let p: Record<string, THREE.BufferGeometry> | null = null;
  return () => (p ??= {
    leaf: slab(0.9, 2.08, 0.045, 0.005), panel: slab(0.27, 0.58, 0.034, 0.016), small: slab(0.27, 0.32, 0.034, 0.016), rim: slab(0.355, 0.67, 0.03, 0.012), rimS: slab(0.355, 0.41, 0.03, 0.012),
    side: slab(0.11, 2.21, 0.16), top: slab(1.14, 0.11, 0.16), cap: slab(1.24, 0.045, 0.22), sill: slab(1.2, 0.035, 0.26),
    knob: new THREE.SphereGeometry(0.034, 40, 28), neck: new THREE.CylinderGeometry(0.013, 0.02, 0.05, 24).rotateX(Math.PI / 2), plate: new THREE.CylinderGeometry(0.036, 0.036, 0.008, 40).rotateX(Math.PI / 2), ring: new THREE.TorusGeometry(0.052, 0.0085, 16, 48),
  });
})();

/** A door in its frame. `turn` is how far it stands open, `knock` moves the knocker. With `far` it is drawn only where another door lets one see it. */
const Door: React.FC<{ x?: number; z?: number; y?: number; face?: number; turn: number; knock?: number; env: THREE.Texture; spin: number; power?: number; to?: Where; far?: boolean; solid?: boolean; glow?: number[]; shift?: number }> = ({ x = 0, z = DOOR, face = 0, turn, knock = 0, env, spin, power = 1, to, far = false, solid = false, glow, shift = 0 }) => {
  const g = parts(), st = far ? { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc } : {}, e = { envMap: env, envMapRotation: new THREE.Euler(0, spin, 0), envMapIntensity: power, ...st };
  const red = <meshPhysicalMaterial color={film.red} roughness={0.34} clearcoat={0.8} clearcoatRoughness={0.18} {...e} />, white = <meshPhysicalMaterial color={film.frame} roughness={0.5} clearcoat={0.25} emissive={glow ? new THREE.Color().fromArray(glow) : "#000"} emissiveIntensity={glow ? 0.1 : 0} {...e} />, brass = <meshPhysicalMaterial color={film.brass} metalness={1} roughness={0.2} {...e} envMapIntensity={power * 1.4} />;
  return (
    <group position={[x, 0, z]} rotation-y={face}>
      {to && turn > 0.002 ? <Behind w={to} x={x} z={z} shift={shift} solid={solid} /> : null}
      {[-1, 1].map((s) => <mesh key={s} geometry={g.side} position={[s * 0.515, 1.105, 0]}>{white}</mesh>)}
      <mesh geometry={g.top} position={[0, 2.155, 0]}>{white}</mesh>
      <mesh geometry={g.cap} position={[0, 2.23, 0]}>{white}</mesh>
      <mesh geometry={g.sill} position={[0, 0.012, 0]}>{white}</mesh>
      <group position={[-0.45, 1.06, 0.03]} rotation-y={-turn * 1.92}>
        <group position={[0.45, 0, 0]}>
          <mesh geometry={g.leaf}>{red}</mesh>
          {[-0.2, 0.2].map((a) => [[g.panel, g.rim, 0.55], [g.panel, g.rim, -0.18], [g.small, g.rimS, -0.77]].map(([p, q, b], i) => (
            <group key={`${a}${i}`} position={[a, b as number, 0]}>{[1, -1].map((s) => <React.Fragment key={s}><mesh geometry={q as THREE.BufferGeometry} position-z={s * 0.02}>{red}</mesh><mesh geometry={p as THREE.BufferGeometry} position-z={s * 0.03}>{red}</mesh></React.Fragment>)}</group>
          )))}
          {[1, -1].map((s) => <group key={s} position={[0.395, -0.02, s * 0.026]}><mesh geometry={g.plate}>{brass}</mesh><mesh geometry={g.neck} position-z={s * 0.025}>{brass}</mesh><mesh geometry={g.knob} position-z={s * 0.062}>{brass}</mesh></group>)}
          <group position={[0, 0.63, 0.05]}><mesh geometry={g.plate} scale={0.8}>{brass}</mesh><group rotation-x={-0.12 - knock * 0.75}><mesh geometry={g.ring} position={[0, -0.05, 0.012]}>{brass}</mesh></group></group>
        </group>
      </group>
    </group>
  );
};

/** Doors as far as one can see. Behind each of them lies another place. */
const field = (() => {
  const all: { x: number; z: number; far: number; face: number; to: number }[] = [];
  for (let i = 0; i < 9000 && all.length < 47; i++) {
    const far = 7.4 * 9 ** random(`d${i}`), x = (random(`e${i}`) - 0.5) * far * 0.56;
    if (all.every((o) => Math.abs(o.x / o.far - x / far) > 0.62 / far + 0.62 / o.far || Math.abs(4.4 / o.far - 4.4 / far) > 0.75 / Math.min(far, o.far))) all.push({ x, z: 4 - far, far, face: (random(`f${i}`) - 0.5) * 0.5, to: [0, 5, 1, 4, 7, 2, 6][all.length % 7] });
  }
  return all.sort((a, b) => b.far - a.far);
})();

/** Snow, or the small lights in a wood. */
const Bits: React.FC<{ n: number; colour: string; size: number; fall: number; on: number}> = ({ n, colour, size, fall, on }) => {
  const f = useCurrentFrame();
  const m = useMemo(() => new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false }), n), [n, colour]);
  const o = new THREE.Object3D(), camera = useThree((s) => s.camera);
  for (let i = 0; i < n; i++) {
    const h = 5, y = (((random(`y${i}`) * h - f * fall * (0.7 + random(`v${i}`) * 0.6)) % h) + h) % h;
    o.position.set((random(`a${i}`) - 0.5) * 7 + Math.sin(f * 0.03 + i) * 0.25, y, 2.6 - random(`b${i}`) * 12);
    o.scale.setScalar(size * (0.5 + random(`s${i}`)) * (fall > 0.01 ? 1 : 0.6 + 0.4 * Math.sin(f * 0.2 + i * 3)) * Math.min(1, Math.max(0, camera.position.z - o.position.z - 0.5) / 2.2));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
  m.frustumCulled = false;
  (m.material as THREE.MeshBasicMaterial).opacity = on;
  return <primitive object={m} />;
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number; roll?: number }> = ({ eye, look, fov, roll = 0 }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, h = (k: number) => 0.007 * (Math.sin(f * 0.1 + k * 7) + 0.6 * Math.sin(f * 0.24 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4), look[2]);
  camera.updateProjectionMatrix();
  return null;
};

/** One soft lamp from above and beside, so that the paint and the panels have a shape. */
const Key: React.FC<{ power: number }> = ({ power }) => <><directionalLight position={[-3.2, 5, 3.4]} intensity={power} color="#fff3e2" /><directionalLight position={[4, 2, 2]} intensity={power * 0.25} color="#cfdcff" /></>;

/** The way through a place: arrive fast, look, then run at the door. */
const way = (f: number, from: number, to: number, start: number, push: number) => {
  const t = f - from, long = to - from, run = 32, slow = (q: number) => start - (push > 0 ? 1.9 * (1 - Math.exp((-q * push) / 1.9)) : 0) - 0.012 * q;
  if (t < long - run) return slow(t);
  const a = slow(long - run), v = slow(long - run - 1) - a, q = t - (long - run);
  return a - v * q - ((a - DOOR - v * run) / run ** 2.4) * q ** 2.4;
};

const Scene: React.FC<{ all: Where[] }> = ({ all }) => {
  const f = useCurrentFrame(), { gl } = useThree();
  const envs = useMemo(() => { const p = new THREE.PMREMGenerator(gl); return all.slice(0, 4).map((w) => p.fromEquirectangular(w.place.light).texture); }, [gl, all]);
  const n = THROUGH.filter((c) => c <= f).length, spin = (i: number) => (all[i].ahead - 0.25) * Math.PI * 2, POWER = [0.9, 0.55, 0.7, 0.42];
  const start = [0, ...THROUGH][n];
  const knocks = [[24, 36], [130, 140], [218, 228]][n] ?? [], hit = Math.max(0, ...knocks.map((k): number => (f < k ? go(f, [k - 5, k - 1], [0, 1], out) : Math.exp(-(f - k) * 0.7)))), jolt = knocks.reduce((s, k) => s + (f >= k ? Math.exp(-(f - k) * 0.45) * Math.sin((f - k) * 2.6) * 0.006 : 0), 0);
  if (n < 3) {
    const open = go(f, ([[46, 82], [149, 176], [236, 260]] as [number, number][])[n], [0, 1], (t) => (t < 0.18 ? 0.1 * (t / 0.18) ** 2 : 0.1 + 0.9 * inOut((t - 0.18) / 0.82)));
    const z = way(f, start, THROUGH[n], n ? DOOR + STEP : 4.3, [0, 0.36, 0.3][n]), y = [1.12, 1.16, 1.14][n] + 0.1 * go(f, [THROUGH[n] - 30, THROUGH[n]], [0, 1]), next = n + 1;
    const x = (n === 1 ? 0.12 : -0.1) * Math.sin(Math.min(1, (f - start) / 60) * Math.PI) * (z > -1 ? 1 : 0);
    return (
      <>
        <Eye eye={[x, y, z]} look={[x * 0.4, y + 0.16, z - 6]} fov={48} roll={[0.0, 0.02, -0.02][n] * Math.sin(Math.min(1, (f - start) / 70) * Math.PI)} />
        <Key power={[1.5, 1.3, 1][n]} />
        <World w={all[n]} doors={[{ x: 0, z: DOOR, open, spill: all[next].spill }]} sun={n === 0 ? [0.12, 0.13, -1] : [0.05, 0.6, -1]} dark={n === 0 ? 0.62 : 0} light={[0.9, 0.7, 0.2][n]} />
        <Door turn={open + jolt} knock={hit} env={envs[n]} spin={spin(n)} power={POWER[n]} to={all[next]} glow={open > 0 ? all[next].spill.map((c) => c * open) : undefined} />
        {open > 0 ? (next < 3 ? <Door far z={DOOR - STEP} turn={0} env={envs[next]} spin={spin(next)} power={POWER[next]} /> : field.map((d, i) => <Door key={i} far x={d.x} z={d.z - STEP} face={d.face} turn={0} env={envs[3]} spin={spin(3)} power={POWER[3]} />)) : null}
        {n === 1 ? <Bits n={420} colour="#ffffff" size={0.011} fall={0.022} on={0.9 * go(f, [start, start + 12], [0, 1])} /> : null}
        {n === 2 ? <Bits n={90} colour="#ffe9a0" size={0.012} fall={0.002} on={0.95 * go(f, [start, start + 12], [0, 1])} /> : null}
      </>
    );
  }
  // The night: every door there is. They open together, and they shut together.
  const t = f - start, up = go(t, [0, 62], [0, 1], inOut), last = f >= SLAM + 6;
  const all_ = (d: { far: number }) => f < SLAM ? go(f, [336 + d.far * 0.16, 358 + d.far * 0.16], [0, 0.84], out) : Math.max(0, 0.84 - ((f - SLAM) / 4) ** 2);
  if (last) {
    const q = f - SLAM - 6, k2 = [476, 488], h2 = Math.max(0, ...k2.map((k) => (f < k ? 0 : Math.exp(-(f - k) * 0.5)))), j2 = k2.reduce((s, k) => s + (f >= k ? Math.exp(-(f - k) * 0.4) * Math.cos((f - k) * 2.4) * 0.012 : 0), 0);
    return (
      <>
        <Eye eye={[0, 1.1 + h2 * 0.004, 2.7 - q * 0.0075]} look={[0, 2.02, DOOR]} fov={48} />
        <Key power={1.1} />
        <World w={all[3]} doors={[{ x: 0, z: DOOR, open: 0, spill: [0, 0, 0] }]} />
        <Door turn={Math.abs(j2)} env={envs[3]} spin={spin(3)} power={0.95} />
      </>
    );
  }
  const shake = f >= SLAM ? 0.05 * Math.exp(-(f - SLAM) * 0.4) * Math.sin(f * 2.7) : 0;
  return (
    <>
      <Eye eye={[0, 1.24 + 3.3 * up + shake, 3.2 - 1.2 * (1 - Math.exp(-t * 0.16)) + 2 * up - 0.006 * t]} look={[0, 1.4 + 0.5 * up, -10]} fov={48} />
      <Key power={0.55} />
      <World w={all[3]} doors={field.map((d) => ({ x: d.x, z: d.z, open: all_(d) / 0.84, spill: all[d.to].spill }))} light={3.2} />
      {field.map((d, i) => <Door key={i} solid x={d.x} z={d.z} face={d.face} turn={all_(d)} env={envs[3]} spin={spin(3)} power={POWER[3]} to={all[d.to]} glow={all_(d) > 0 ? all[d.to].spill.map((c) => c * all_(d)) : undefined} />)}
    </>
  );
};

const Says: React.FC<{ text: string; from: number; to: number; ink?: string }> = ({ text, from, to, ink = "#fff" }) => {
  const f = useCurrentFrame();
  if (f < from || f > to) return null;
  const k = go(f, [from, from + 20], [0, 1], out), a = go(f, [to - 8, to], [1, 0], (t) => t);
  return <div style={{ position: "absolute", width: "100%", textAlign: "center", top: 118, whiteSpace: "pre-line", fontFamily: FACE, fontSize: 98, lineHeight: 1.04, letterSpacing: "-0.015em", color: ink, opacity: Math.min(k * 1.3, a), filter: `blur(${(1 - k) * 12}px)`, transform: `scale(${0.97 + 0.03 * k})` }}>{text}</div>;
};

export const size = { durationInFrames: 510, fps: 30, width: 1080, height: 1920 };
const Knock: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(NAMES), all = useMemo(() => (places ? where(places) : null), [places]);
  if (!all) return <AbsoluteFill style={{ background: "#000" }} />;
  const title = go(f, [SLAM + 14, SLAM + 34], [0, 1], out), flash = THROUGH.reduce((s, c) => Math.max(s, f >= c - 3 && f <= c + 6 ? 1 - Math.abs(f - c) / 7 : 0), 0);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile("knock.m4a")} />
      <ThreeCanvas width={W} height={H} dpr={1} camera={{ fov: 48, near: 0.02, far: 300 }} gl={{ antialias: true, stencil: true, toneMapping: THREE.NoToneMapping }} style={{ filter: flash > 0 ? `blur(${flash * 5}px)` : undefined }}>
        <Scene all={all} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 52%, transparent 52%, #0006 100%)" }} />
      <Says text={film.lines[0]} from={6} to={76} />
      <Says text={film.lines[1]} from={THROUGH[0] + 8} to={THROUGH[1] - 28} ink="#17202c" />
      <Says text={film.lines[2]} from={THROUGH[1] + 8} to={THROUGH[2] - 26} />
      {f > SLAM + 12 ? (
        <>
          <div style={{ position: "absolute", width: "100%", top: 150, textAlign: "center", fontFamily: FACE, fontSize: fit(film.title, 296, 1000, 0.62), lineHeight: 0.86, letterSpacing: "-0.03em", color: "#fff", opacity: title, filter: `blur(${(1 - title) * 16}px)` }}>{film.title.map((w, i) => <div key={i}>{w}</div>)}</div>
          <div style={{ position: "absolute", width: "100%", top: 712, textAlign: "center", fontFamily: FACE, fontSize: 44, color: "#fff", opacity: go(f, [SLAM + 36, SLAM + 52], [0, 1]) }}>{film.by}</div>
        </>
      ) : null}
      {f >= BLACK ? <AbsoluteFill style={{ background: "#000" }} /> : null}
    </AbsoluteFill>
  );
};
export default Knock;
