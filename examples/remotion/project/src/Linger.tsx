// A product film in real places, upright: the sun sets behind a glass lamp, night falls, and the lamp has kept the sun.
// Change the words here. The lamp is made below, the places are in public/places. The name is a path: see WORD.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { GroundedSkybox } from "three/examples/jsm/objects/GroundedSkybox.js";
import { go, inOut, into, out } from "./kit";
import { Place, usePlaces } from "./place";

const film = {
  one: "The sun leaves at 19:42.",
  two: "This one stays.",
  up: "Turn it up.",
  down: "Turn it down.",
  hours: ["Forty hours of light.", "From one afternoon."],
  line: "The lamp that keeps the sun",
  glow: "#ffab4d",
  metal: "#d9ab6a",
};

// The cuts, in frames: sunset and night, the dial, snow, pier, wood, the valley, the name.
const CUTS = [0, 196, 268, 298, 328, 358, 448], LAST = 550, W = 1080, H = 1920, FACE = "Host, sans-serif";
const NIGHT = [96, 132];

const wait = delayRender("typeface");
new FontFace("Host", `url(${staticFile("host-grotesk.woff2")})`, { weight: "300 800" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

// "Linger" in Host Grotesk without the dot on the i, 1000 units to the em.
const WORD = "M56 0V700H176V94H489V0Z M552 0V496H672V0Z M748 0V496H868V419Q893 460 935 484Q978 508 1033 508Q1125 508 1176 451Q1227 393 1227 282V0H1107V270Q1107 337 1079 372Q1052 406 996 406Q941 406 905 367Q868 328 868 256V0Z M1569 -232Q1505 -232 1448 -211Q1391 -190 1352 -146Q1313 -102 1304 -34H1423Q1434 -77 1473 -102Q1512 -128 1567 -128Q1606 -128 1640 -111Q1673 -95 1693 -61Q1712 -27 1712 25V89Q1697 64 1673 43Q1649 22 1615 9Q1581 -4 1537 -4Q1467 -4 1410 30Q1354 63 1321 121Q1288 180 1288 253Q1288 325 1321 383Q1354 441 1410 474Q1467 508 1538 508Q1597 508 1642 483Q1687 459 1712 422V496H1832V30Q1832 -55 1797 -113Q1761 -172 1701 -202Q1642 -232 1569 -232ZM1561 100Q1605 100 1639 120Q1672 140 1691 174Q1711 209 1711 252Q1711 296 1691 330Q1672 364 1639 384Q1605 403 1561 403Q1517 403 1483 384Q1449 364 1430 331Q1411 297 1411 253Q1411 209 1430 175Q1449 140 1483 120Q1517 100 1561 100Z M2144 -12Q2069 -12 2012 20Q1954 53 1922 111Q1889 169 1889 245Q1889 322 1921 382Q1953 441 2011 475Q2069 508 2145 508Q2218 508 2274 476Q2329 444 2359 389Q2390 335 2390 267Q2390 257 2390 245Q2390 233 2388 219H1976V297H2269Q2266 349 2231 379Q2196 410 2145 410Q2108 410 2076 394Q2045 377 2026 344Q2007 312 2007 262V233Q2007 187 2026 154Q2044 121 2075 104Q2106 87 2144 87Q2185 87 2213 105Q2241 124 2254 155H2376Q2363 107 2330 70Q2298 32 2251 10Q2204 -12 2144 -12Z M2452 0V496H2572V420Q2591 457 2621 479Q2651 500 2690 500H2757V393H2678Q2643 393 2620 374Q2596 356 2584 317Q2572 279 2572 221V0Z";

/** What a direction or a point on the ground looks like: one place, or on the way from one to another. */
const SKY = `uniform sampler2D a, b; uniform float shift, turn, m; uniform vec3 dimA, dimB, warm;
  vec3 seen(vec2 u, float l){ vec3 x = l < 0. ? texture2D(a, u).rgb : textureLod(a, u, l).rgb, y = l < 0. ? texture2D(b, u + vec2(shift, 0.)).rgb : textureLod(b, u + vec2(shift, 0.), l).rgb; return mix(x * dimA, y * dimB, m); }`;
type Look = { a: Place; b?: Place; ahead: number; aheadB?: number; m?: number; dimA?: number[]; dimB?: number[] };
const uniforms = () => ({ a: { value: null as THREE.Texture | null }, b: { value: null as THREE.Texture | null }, shift: { value: 0 }, turn: { value: 0 }, m: { value: 0 }, dimA: { value: new THREE.Vector3(1, 1, 1) }, dimB: { value: new THREE.Vector3(1, 1, 1) }, warm: { value: new THREE.Color(film.glow) } });
const fill = (u: ReturnType<typeof uniforms>, k: Look) => {
  const b = k.b ?? k.a;
  [k.a, b].forEach((p) => { p.sky.wrapS = THREE.RepeatWrapping; });
  u.a.value = k.a.sky;
  u.b.value = b.sky;
  u.shift.value = (k.aheadB ?? k.ahead) - k.ahead;
  u.turn.value = (k.ahead - 0.25) * Math.PI * 2;
  u.m.value = k.m ?? 0;
  u.dimA.value.fromArray(k.dimA ?? [1, 1, 1]);
  u.dimB.value.fromArray(k.dimB ?? k.dimA ?? [1, 1, 1]);
};

/** The place, and on its ground the light of every lamp. A lamp is x, y, z and how bright. */
const MANY = 64;
const World: React.FC<{ look: Look; lamps: number[][]; power: number }> = ({ look, lamps, power }) => {
  const { gl, scene } = useThree();
  const box = useMemo(() => {
    const b = new GroundedSkybox(look.a.sky, 1.7, 90, 128);
    b.material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms(), lamps: { value: Array.from({ length: MANY }, () => new THREE.Vector4()) }, lit: { value: 0 } }, depthWrite: false,
      vertexShader: "varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `${SKY} uniform vec4 lamps[${MANY}]; uniform int lit; varying vec2 u; varying vec3 w;
        void main(){ vec3 c = seen(u, -1.); float l = 0.;
          for (int i = 0; i < lit; i++) { vec3 d = lamps[i].xyz - w; float r = dot(d, d) + .02; l += lamps[i].w * max(d.y, 0.) / (r * sqrt(r)); }
          vec3 raw = mix(texture2D(a, u).rgb, texture2D(b, u + vec2(shift, 0.)).rgb * 2.2, m);
          c += (raw * 1.5 + .015) * warm * l; gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }) as unknown as THREE.MeshBasicMaterial;
    b.position.y = 1.69;
    return b;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const near = (look.m ?? 0) > 0.5 && look.b ? look.b : look.a, light = useMemo(() => new THREE.PMREMGenerator(gl).fromEquirectangular(near.light).texture, [gl, near]);
  const u = (box.material as unknown as THREE.ShaderMaterial).uniforms as ReturnType<typeof uniforms> & { lamps: { value: THREE.Vector4[] }; lit: { value: number } };
  fill(u, look);
  const on = lamps.filter((l) => l[3] > 0).slice(0, MANY);
  u.lit.value = on.length; // dark lamps cost nothing
  on.forEach((l, i) => u.lamps.value[i].fromArray(l));
  box.rotation.y = u.turn.value;
  scene.environment = light;
  scene.environmentRotation.set(0, u.turn.value + (near === look.b ? u.shift.value * Math.PI * 2 : 0), 0);
  scene.environmentIntensity = power;
  return <primitive object={box} />;
};

/** A ball of glass. It turns the world upside down, as glass does, and can hold a small sun. */
const Ball: React.FC<{ look: Look; on: number; r: number }> = ({ look, on, r }) => {
  const mesh = useMemo(() => new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: { ...uniforms(), on: { value: 0 } },
    vertexShader: "varying vec3 w, c; varying float r; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; c = modelMatrix[3].xyz; r = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `${SKY} uniform float on; varying vec3 w, c; varying float r;
      vec3 at(vec3 d, float l){ float s = sin(-turn), k = cos(turn); vec3 q = vec3(d.x * k + d.z * s, d.y, -d.x * s + d.z * k); return seen(vec2(atan(-q.z, -q.x) / 6.2831853, 1. - acos(clamp(q.y, -1., 1.)) / 3.14159265), l); }
      void main(){ vec3 v = normalize(w - cameraPosition), n = normalize(w - c), t = refract(v, n, 1. / 1.42);
        vec3 p = n + t * (-2. * dot(t, n)), e = refract(t, -normalize(p), 1.42); if (dot(e, e) < .1) e = reflect(t, -normalize(p));
        float f = .04 + .96 * pow(1. - clamp(dot(-v, n), 0., 1.), 5.), b = length(cross(v, c - cameraPosition)) / r;
        vec3 glass = at(e, 2.) * vec3(.97, .98, 1.) * (1. - .28 * smoothstep(.72, 1., b)), back = at(reflect(v, n), 1.5);
        float up = on * (.75 + .25 * on);
        vec3 sun = vec3(1.9, 1.62, 1.2) * exp(-pow(b / (.15 + .1 * on), 2.)) + warm * vec3(1.25, .95, .72) * exp(-b * 2.7) * 1.7 + warm * vec3(1., .52, .3) * (.1 + .42 * smoothstep(.62, .97, b)) + warm * vec3(1., .7, .5) * .5 * pow(max(0., dot(n, vec3(0., -1., 0.))), 3.);
        vec3 o = glass * (1. - .45 * min(1., on * 1.4)) + sun * up; o = mix(o, back, f * .9); gl_FragColor = vec4(min(o, vec3(1.)), 1.);
        #include <colorspace_fragment>
      }`,
  })), []);
  const u = (mesh.material as THREE.ShaderMaterial).uniforms as ReturnType<typeof uniforms> & { on: { value: number } };
  fill(u, look);
  u.on.value = on;
  return <primitive object={mesh} scale={r} />;
};

/** Light in the air around a lamp: a soft picture that always faces the camera. */
const air = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const e = document.createElement("canvas");
    e.width = e.height = 512;
    const x = e.getContext("2d")!, d = x.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const q = Math.hypot((i % 512) - 255.5, Math.floor(i / 512) - 255.5) / 256, v = Math.max(0, 1 - q), g = 0.62 * v ** 5 + 0.16 * v ** 2;
      d.data.set([255, 255, 255, Math.min(255, g * 255 + random(i) - 0.5)], i * 4);
    }
    x.putImageData(d, 0, 0);
    return (t = new THREE.CanvasTexture(e));
  };
})();
const Air: React.FC<{ size: number; on: number }> = ({ size, on }) => (
  <sprite scale={size} renderOrder={5}><spriteMaterial map={air()} color={film.glow} opacity={on} transparent blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} /></sprite>
);

const R = 0.5, MID = 0.6;
/** The lamp: a turned foot, a dial with fine teeth, a hoop to carry it, and the ball. */
const Lamp: React.FC<{ look: Look; on: number; dial?: number; hoop?: number }> = ({ look, on, dial = 0, hoop = 0.35 }) => {
  const { foot, teeth, ring } = useMemo(() => {
    const line = [[0, 0], [0.37, 0], [0.392, 0.012], [0.396, 0.03], [0.372, 0.108], [0.362, 0.118], [0, 0.118]].map((q) => new THREE.Vector2(q[0], q[1]));
    const s = new THREE.Shape(), n = 132;
    for (let i = 0; i <= n * 4; i++) {
      const a = (i / (n * 4)) * Math.PI * 2, q = 0.352 + (i % 4 < 2 ? 0.007 : 0);
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
    }
    return { foot: new THREE.LatheGeometry(line, 128), teeth: new THREE.ExtrudeGeometry(s, { depth: 0.076, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.128, 0), ring: new THREE.TorusGeometry(0.585, 0.0135, 24, 160, Math.PI * 1.7).rotateZ(-Math.PI * 0.35) };
  }, []);
  const metal = <meshPhysicalMaterial color={film.metal} metalness={1} roughness={0.27} clearcoat={0.4} clearcoatRoughness={0.3} />;
  return (
    <>
      <mesh geometry={foot} castShadow receiveShadow>{metal}</mesh>
      <group rotation-y={dial}>
        <mesh geometry={teeth} castShadow receiveShadow>{metal}</mesh>
        <mesh position={[0, 0.212, 0.334]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.009, 32]} /><meshBasicMaterial color="#3a1c05" /></mesh>
      </group>
      <mesh position={[0, 0.208, 0]}><cylinderGeometry args={[0.318, 0.33, 0.02, 96]} /><meshStandardMaterial color="#17130f" roughness={0.6} /></mesh>
      <group position={[0, MID, 0]}>
        <mesh geometry={ring} rotation-y={hoop} castShadow>{metal}</mesh>
        <Ball look={look} on={on} r={R} />
        <Air size={5.2} on={0.75 * on} />
        <pointLight color={film.glow} intensity={on * 2.6} decay={1.6} distance={30} />
      </group>
    </>
  );
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number }> = ({ eye, look, fov }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, h = (k: number) => 0.0035 * (Math.sin(f * 0.09 + k * 7) + 0.6 * Math.sin(f * 0.23 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4), look[2]);
  camera.updateProjectionMatrix();
  return null;
};

const Foot: React.FC<{ dark: number; z: number }> = ({ dark, z }) => (
  <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, z]}><planeGeometry args={[1.5, 1.5]} /><meshBasicMaterial map={air()} color="#000" transparent opacity={dark} depthWrite={false} /></mesh>
);

/** The valley: a lamp for everyone, none in front of another. They go on from near to far. */
const valley = (() => {
  const all: { x: number; z: number; far: number }[] = [];
  for (let i = 0; i < 6000 && all.length < 58; i++) {
    const far = 5.6 * 15 ** random(`z${i}`), x = (random(`x${i}`) - 0.5) * far * 0.52;
    if (all.every((o) => Math.hypot(o.x / o.far - x / far, 3 / o.far - 3 / far) > 0.4 / far + 0.4 / o.far)) all.push({ x, z: 0.5 - far, far });
  }
  return all.sort((p, q) => p.far - q.far).map((o, i) => ({ ...o, at: 4 + 54 * (i / all.length) ** 0.8 + random(`t${i}`) * 6 }));
})();
const Valley: React.FC<{ look: Look; on: number[] }> = ({ look, on }) => (
  <>
    {valley.map((v, i) => (
      <group key={i} position={[v.x, 0, v.z]} scale={0.62}>
        <mesh position-y={0.07}><cylinderGeometry args={[0.35, 0.385, 0.16, 48]} /><meshStandardMaterial color={film.metal} metalness={1} roughness={0.3} /></mesh>
        <group position-y={MID}><Ball look={look} on={on[i]} r={R} />{on[i] > 0.01 ? <Air size={3.4} on={0.6 * on[i]} /> : null}</group>
      </group>
    ))}
  </>
);

const SIZE = 0.003, DOT = [(612 - 1387) * SIZE, 640 * SIZE];
const Name: React.FC = () => {
  const g = useMemo(() => {
    const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${WORD}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
    return new THREE.ExtrudeGeometry(shapes, { depth: 130, bevelSize: 4, bevelThickness: 4, bevelSegments: 3, curveSegments: 24 }).translate(-1387, 0, -65).scale(SIZE, SIZE, SIZE);
  }, []);
  return <mesh geometry={g} castShadow><meshPhysicalMaterial color="#f4ece2" roughness={0.45} clearcoat={0.3} clearcoatRoughness={0.4} /></mesh>;
};

const Says: React.FC<{ text: string; from: number; to: number; top?: number; ink?: string }> = ({ text, from, to, top = 236, ink = "#fff" }) => {
  const f = useCurrentFrame();
  if (f < from || f > to) return null;
  const k = go(f, [from, from + 18], [0, 1], out), a = go(f, [to - 9, to], [1, 0], (t) => t);
  return <div style={{ position: "absolute", width: "100%", textAlign: "center", top, fontFamily: FACE, fontWeight: 400, fontSize: 88, lineHeight: 1.08, letterSpacing: "-0.045em", color: ink, opacity: Math.min(k * 1.4, a), filter: `blur(${(1 - k) * 12}px)`, transform: `translateY(${(1 - k) * 14}px)` }}>{text}</div>;
};

export const Linger: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["gold", "stars", "snow", "pier", "wood"] as const);
  if (!places) return <AbsoluteFill style={{ background: "#000" }} />;
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]), s = f - CUTS[n];
  const mix = (a: number, b: number, e = (x: number) => x) => a + (b - a) * e(Math.min(1, Math.max(0, t)));
  const Z = -3, DARK = [0.52, 0.5, 0.6];
  let look: Look = { a: places.stars, ahead: 0.455, dimA: DARK }, lamps: number[][] = [], on = 1, power = 0.5, world: React.ReactNode = null;
  if (n === 0) {
    // The camera moves until sun, ball and eye stand in one line. Then the day goes out, and the ball does not.
    const line = go(f, [0, 92], [0, 1], inOut), away = 6.4 - 1.5 * line + go(f, [104, 196], [0, 0.9], inOut), rise = Math.tan((3.6 * Math.PI) / 180), night = go(f, [NIGHT[0] + 10, NIGHT[1] + 8], [0, 1], inOut), out1 = go(f, [NIGHT[0] - 4, NIGHT[1] - 8], [0, 1], inOut);
    const dusk = [1 - 0.86 * out1, 1 - 0.9 * out1, 1 - 0.8 * out1];
    on = go(f, [84, 122], [0, 1], inOut);
    look = { a: places.gold, b: places.stars, ahead: 0.6162, aheadB: 0.455, m: night, dimA: dusk, dimB: DARK };
    power = 1 - 0.72 * out1 + 0.22 * night;
    const x = 1.75 * (1 - line), eye = [x, MID - away * rise + go(f, [104, 196], [0, 0.45], inOut), Z + away];
    lamps = [[0, MID, Z, on * 0.85]];
    world = (
      <>
        <Eye eye={eye} look={[x * 0.35, 0.98, Z]} fov={41} />
        <directionalLight castShadow position={[0, 1.3, -20]} intensity={5 * (1 - out1)} color="#ffc27a" shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-far={60} shadow-radius={5} shadow-bias={-0.0005} />
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[60, 60]} /><shadowMaterial color="#1a0d05" opacity={0.55 * (1 - out1)} /></mesh>
        <Foot dark={0.9} z={Z} />
        <group position={[0, 0, Z]}><Lamp look={look} on={on} /></group>
      </>
    );
  } else if (n === 1) {
    const turn = go(f, [CUTS[1] + 8, CUTS[1] + 32], [0, 1], inOut) - go(f, [CUTS[1] + 42, CUTS[1] + 64], [0, 0.82], inOut);
    on = 0.22 + 0.78 * turn;
    lamps = [[0, MID, Z, on * 0.85]];
    world = <><Eye eye={[mix(0.7, 0.42), mix(0.66, 0.58), Z + mix(1.95, 1.8)]} look={[mix(0.04, 0.0), 0.24, Z]} fov={35} /><Foot dark={0.9} z={Z} /><group position={[0, 0, Z]}><Lamp look={look} on={on} dial={-0.5 + turn * 1.5} hoop={1.1} /></group></>;
  } else if (n < 5) {
    const [p, ahead, dim] = ([[places.snow, 0.6, [0.2, 0.25, 0.42]], [places.pier, 0.245, [0.1, 0.13, 0.24]], [places.wood, 0.2, [0.05, 0.075, 0.1]]] as [Place, number, number[]][])[n - 2];
    look = { a: p, ahead, dimA: dim };
    power = 0.25;
    lamps = [[0, MID, Z, 0.42]];
    const q = (f - CUTS[2]) / (CUTS[5] - CUTS[2]);
    world = <><Eye eye={[0.5 - q, 1.0, Z + 5.4 - 0.9 * q]} look={[0, 1.02, Z]} fov={41} /><Foot dark={0.9} z={Z} /><group position={[0, 0, Z]}><Lamp look={look} on={1} hoop={0.6 - q * 0.6} /></group></>;
  } else if (n === 5) {
    const lit = valley.map((v) => go(s, [v.at, v.at + 7], [0, 1], out));
    lamps = valley.map((v, i) => [v.x, 0.42, v.z, 0.42 * lit[i]]);
    world = <><Eye eye={[0, mix(1.1, 3.4, inOut), mix(1.2, 0.2)]} look={[0, mix(1.7, 2.2, inOut), -14]} fov={43} /><Valley look={look} on={lit} /></>;
  } else {
    const back = go(s, [4, 62], [0, 1], inOut), zz = -14, d = 2.6 + 20.4 * back;
    lamps = [[DOT[0], DOT[1], zz, 3.4]];
    world = (
      <>
        <Eye eye={[DOT[0] * (1 - back), DOT[1] - 0.1 + 0.1 * back, zz + d]} look={[DOT[0] * (1 - back), DOT[1] + 0.12 + 2.1 * back, zz]} fov={41} />
        <directionalLight position={[-4, 8, 12]} intensity={0.32 + 0.3 * back} color="#c9d2ff" />
        <group position={[0, 0, zz]}><Name /><group position={[DOT[0], DOT[1], 0]}><Ball look={look} on={1} r={0.235} /><Air size={2.6} on={0.8} /></group></group>
        <pointLight position={[DOT[0], DOT[1], zz + 0.9]} color={film.glow} intensity={9} decay={1.3} />
      </>
    );
  }
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile("linger.m4a")} />
      <ThreeCanvas key={n} width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 41, near: 0.05, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <World look={look} lamps={lamps} power={power} />
        {world}
      </ThreeCanvas>
      <Says text={film.one} from={10} to={92} ink="#1d2a3d" />
      <Says text={film.two} from={134} to={190} />
      <Says text={film.up} from={CUTS[1] + 8} to={CUTS[1] + 38} top={1540} />
      <Says text={film.down} from={CUTS[1] + 41} to={CUTS[2] - 1} top={1540} />
      <Says text={film.hours[0]} from={CUTS[2] + 2} to={CUTS[2] + 46} />
      <Says text={film.hours[1]} from={CUTS[2] + 48} to={CUTS[5] - 1} />
      <div style={{ position: "absolute", width: "100%", textAlign: "center", top: 1650, fontFamily: FACE, fontWeight: 400, fontSize: 58, letterSpacing: "-0.035em", color: "#fff", opacity: go(f, [CUTS[6] + 60, CUTS[6] + 78], [0, 1]) }}>{film.line}</div>
    </AbsoluteFill>
  );
};
