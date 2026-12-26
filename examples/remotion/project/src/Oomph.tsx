// A product film for a small speaker on a very large floor. Every beat throws the grains up, and they come down as another figure of sound.
// Change the lines, the colours and the name here. The first letter of the name goes around the speaker, so an o works best.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { go, inOut, out } from "./kit";
import { Ground, usePlaces } from "./place";

const film = {
  one: "This weighs 300 grams.",
  two: "Now with sound.",
  name: "oomph",
  line: "The small speaker that moves the floor",
  body: "#ff6420",
  dark: "#1d1a1b",
  grain: "#2233ee",
  ink: "#17161a",
};

// The cuts, in frames: far away, close, the first beat, from above, in the air, the name.
const CUTS = [0, 74, 120, 180, 300, 322], LAST = 420, W = 1920, H = 1080, FACE = "Unbounded, sans-serif";
/** The beats: when, which figure the grains come down in, how high they go, and for how long. */
const BEATS: { at: number; to: number; high: number; long: number }[] = [
  { at: 120, to: 1, high: 0.75, long: 14 }, { at: 135, to: 1, high: 0.16, long: 8 }, { at: 150, to: 2, high: 0.6, long: 14 }, { at: 165, to: 2, high: 0.16, long: 8 },
  { at: 180, to: 3, high: 0.5, long: 13 }, { at: 195, to: 3, high: 0.14, long: 8 }, { at: 210, to: 4, high: 0.5, long: 13 }, { at: 225, to: 4, high: 0.14, long: 8 },
  { at: 240, to: 5, high: 0.5, long: 13 }, { at: 255, to: 6, high: 0.5, long: 12 }, { at: 270, to: 7, high: 0.5, long: 13 }, { at: 285, to: 7, high: 0.14, long: 8 },
  { at: 300, to: 8, high: 2.1, long: 42 }, { at: 360, to: 8, high: 0.05, long: 7 }, { at: 390, to: 8, high: 0.05, long: 7 },
];
const MANY = 56000, R = 0.33; // the grains, and the radius of the speaker
const SUN: [number, number, number] = [4.6, 4.2, -7.5];
const NEAR = 24000, ROUND = 1.1; // at most so many grains are drawn rounder, when they are so close

const ready = new FontFace("Unbounded", `url(${staticFile("unbounded.woff2")})`, { weight: "200 900" }).load().then((f) => { (document.fonts as unknown as Set<FontFace>).add(f); });
const useFont = () => {
  const [ok, set] = useState(false), [wait] = useState(() => delayRender("typeface"));
  useEffect(() => { ready.then(() => set(true)).catch(cancelRender); }, []);
  useEffect(() => { if (ok) continueRender(wait); }, [ok, wait]);
  return ok;
};

const PI = Math.PI;
/** The figures. Where the wave is still, the grains stay: the lines are where the number is 0. */
const plate = (m: number, n: number, s: number, L = 3.1) => (x: number, z: number) => Math.cos((m * PI * x) / L) * Math.cos((n * PI * z) / L) + s * Math.cos((n * PI * x) / L) * Math.cos((m * PI * z) / L);
const disc = (k: number, m: number, a: number) => (x: number, z: number) => { const d = Math.hypot(x, z), t = Math.atan2(z, x); return Math.cos(k * d) + a * Math.cos(m * t) * Math.min(1, d / 1.2); };
const FIGURES = [disc(3.4, 1, 0), disc(3.0, 6, 0.75), plate(1, 3, 1), plate(2, 5, -1), disc(3.7, 8, 0.6), plate(3, 4, 1), plate(3, 7, 1)];
const AREA = { x: 5.6, z: 3.3 };

/** Where every grain is after every beat. */
const settle = () => {
  const all = [new Float32Array(MANY * 2)];
  for (let i = 0; i < MANY; i++) {
    let x = 0, z = 0, k = 0;
    do { const a = random(`x${i}.${k}`) * 6.283, d = Math.sqrt(random(`z${i}.${k}`)) + 0.5 * random(`w${i}.${k}`) ** 5; x = Math.cos(a) * d * AREA.x * 1.3; z = Math.sin(a) * d * AREA.z * 1.42; k++; } // thick in the middle, thin at the edge
     while (Math.hypot(x, z) < R + 0.06);
    all[0].set([x, z], i * 2);
  }
  FIGURES.forEach((u, n) => {
    const was = all[n], now = new Float32Array(MANY * 2), e = 0.004;
    for (let i = 0; i < MANY; i++) {
      let x = was[i * 2] + (random(`a${n}.${i}`) - 0.5) * 0.7, z = was[i * 2 + 1] + (random(`b${n}.${i}`) - 0.5) * 0.7;
      for (let s = 0; s < 26; s++) {
        const v = u(x, z), gx = (u(x + e, z) - v) / e, gz = (u(x, z + e) - v) / e, q = v / (gx * gx + gz * gz + 0.35), l = Math.hypot(gx, gz) * Math.abs(q), c = l > 0.12 ? 0.12 / l : 1;
        x -= gx * q * c;
        z -= gz * q * c;
      }
      const a = random(`c${n}.${i}`) * 6.283, w = 0.075 * Math.sqrt(-Math.log(1 - 0.98 * random(`d${n}.${i}`)));
      x += Math.cos(a) * w;
      z += Math.sin(a) * w;
      const d = Math.hypot(x, z);
      if (d < R + 0.05) { x *= (R + 0.05 + 0.1 * random(`e${i}`)) / d; z *= (R + 0.05 + 0.1 * random(`e${i}`)) / d; }
      now.set([x, z], i * 2);
    }
    all.push(now);
  });
  all.push(name(all[FIGURES.length]));
  return all;
};
/** The name, laid with grains. The hole of its first letter is where the speaker stands. */
const WORD = { size: 2.35, from: 0, to: 0 };
const name = (was: Float32Array) => {
  const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true })!, px = 200;
  x.font = `900 ${px}px ${FACE}`;
  c.width = Math.max(2400, Math.ceil(x.measureText(film.name).width) + 240);
  c.height = 700;
  x.font = `900 ${px}px ${FACE}`;
  const o = x.measureText(film.name[0]), mid = [120 + (o.actualBoundingBoxRight - o.actualBoundingBoxLeft) / 2, 354 + (o.actualBoundingBoxDescent - o.actualBoundingBoxAscent) / 2], k = WORD.size / px;
  x.fillText(film.name, 120, 354);
  const d = x.getImageData(0, 0, c.width, c.height).data, spots: number[][] = [];
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (d[(j * c.width + i) * 4 + 3] > 128) {
    spots.push([(i - mid[0]) * k, (j - mid[1]) * k]);
    lo = Math.min(lo, i);
    hi = Math.max(hi, i);
  }
  WORD.from = (lo - mid[0]) * k;
  WORD.to = (hi - mid[0]) * k;
  const now = new Float32Array(MANY * 2), order = Array.from({ length: MANY }, (_, i) => i).sort((a, b) => was[a * 2] - was[b * 2]);
  spots.sort((a, b) => a[0] - b[0]);
  order.forEach((i, n) => {
    if (n % 14 === 13) { // a few miss it, as they would
      const a = random(`m${i}`) * 6.283, far = 1.5 + 3.4 * random(`n${i}`);
      now.set([(WORD.from + WORD.to) / 2 + Math.cos(a) * far * 1.9, Math.sin(a) * far], i * 2);
      return;
    }
    const at = Math.min(spots.length - 1, Math.floor((n / MANY) * spots.length + (random(`o${i}`) - 0.5) * (spots.length / 60))), s = spots[Math.max(0, at)];
    now.set([s[0] + (random(`p${i}`) - 0.5) * 0.03, s[1] + (random(`q${i}`) - 0.5) * 0.03], i * 2);
  });
  return now;
};

/** Many small balls as one shape. Drawn one by one, a computer without a graphics card needs three times as long. */
const heap = (many: number, detail: number, radius: number) => {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal");
  const one = mergeVertices(ball), dots = one.attributes.position.array, side = one.index!.array, n = dots.length / 3, index = new Uint32Array(many * side.length), g = new THREE.BufferGeometry();
  for (let i = 0; i < many; i++) for (let k = 0; k < side.length; k++) index[i * side.length + k] = i * n + side[k];
  g.setIndex(new THREE.BufferAttribute(index, 1));
  for (const what of ["position", "normal", "color"]) g.setAttribute(what, new THREE.BufferAttribute(new Float32Array(many * n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const at = g.attributes.position.array as Float32Array, normal = g.attributes.normal.array as Float32Array, color = g.attributes.color.array as Float32Array;
  let count = 0;
  return {
    mesh,
    clear: () => { count = 0; },
    full: () => count >= many,
    add: (m: ArrayLike<number>, size: number, tint: Float32Array, i: number) => { // m is a turn and a place
      for (let k = 0, o = count * n * 3; k < n * 3; k += 3, o += 3) {
        const x = dots[k], y = dots[k + 1], z = dots[k + 2];
        for (let c = 0; c < 3; c++) {
          const v = m[c] * x + m[4 + c] * y + m[8 + c] * z;
          normal[o + c] = v;
          at[o + c] = m[12 + c] + v * size * radius;
          color[o + c] = tint[i * 3 + c];
        }
      }
      count++;
    },
    done: () => { g.setDrawRange(0, count * side.length); for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).needsUpdate = true; },
  };
};

const Grains: React.FC<{ f: number; at: Float32Array[] }> = ({ f, at }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { far, near, tint, luck } = useMemo(() => {
    const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, tint = new Float32Array(MANY * 3), luck = new Float32Array(MANY * 2);
    new THREE.Color(film.grain).getHSL(hsl);
    for (let i = 0; i < MANY; i++) {
      c.setHSL(hsl.h + (random(`h${i}`) - 0.5) * 0.03, hsl.s, hsl.l * (0.8 + 0.5 * random(`l${i}`))).toArray(tint, i * 3);
      luck.set([random(`r${i}`), random(`s${i}`)], i * 2);
    }
    return { far: heap(MANY, 0, 0.0135), near: heap(NEAR, 1, 0.0125), tint, luck };
  }, []);
  const o = new THREE.Object3D(), seen = new THREE.Vector3(), slope = Math.tan((camera.fov * PI) / 360);
  camera.updateMatrixWorld();
  /** How far away a point is, or null when it is not in the picture. */
  const sees = (x: number, y: number, z: number) => {
    seen.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const high = Math.max(0, -seen.z) * slope;
    return -seen.z < -0.3 || Math.abs(seen.x) > high * (W / H) + 0.3 || Math.abs(seen.y) > high + 0.3 ? null : -seen.z;
  };
  far.clear();
  near.clear();
  for (let i = 0; i < MANY; i++) {
    const r1 = luck[i * 2], r2 = luck[i * 2 + 1];
    let b = -1, t = 1;
    for (let n = BEATS.length - 1; n >= 0; n--) {
      const p = at[n ? BEATS[n - 1].to : 0], late = Math.min(5, Math.hypot(p[i * 2], p[i * 2 + 1]) * 0.95), q = f - BEATS[n].at - late;
      if (q >= 0) { b = n; t = Math.min(1, q / (BEATS[n].long * (0.72 + 0.28 * r1) - 0)); break; }
    }
    const A = at[b > 0 ? BEATS[b - 1].to : 0], B = b < 0 ? A : at[BEATS[b].to], e = t * t * (3 - 2 * t), slow = b >= 0 && BEATS[b].long > 30, rise = slow ? Math.min(1, Math.sin(PI * t ** 0.55) * 1.02) : 4 * t * (1 - t);
    const pile = b >= 0 && BEATS[b].to === 8 ? 0.075 * r2 * e : 0.03 * r2 * r2;
    const y = 0.011 + pile + (b < 0 ? 0 : BEATS[b].high * (0.15 + 0.85 * r1 * (0.4 + 0.6 * r2)) * Math.max(0, rise));
    o.position.set(A[i * 2] + (B[i * 2] - A[i * 2]) * e, y, A[i * 2 + 1] + (B[i * 2 + 1] - A[i * 2 + 1]) * e);
    const shade = sees(o.position.x - (SUN[0] / SUN[1]) * y, 0, o.position.z - (SUN[2] / SUN[1]) * y), deep = sees(o.position.x, y, o.position.z);
    if (deep === null && shade === null) continue; // out of the picture, and its shadow too
    o.rotation.set(r1 * 6 + t * 5 * r2 + b, r2 * 6 + t * 4 + b, 0);
    o.updateMatrix();
    (deep !== null && deep < ROUND / slope && !near.full() ? near : far).add(o.matrix.elements, 0.7 + 0.8 * r2 * r2, tint, i);
  }
  far.done();
  near.done();
  return <><primitive object={far.mesh} /><primitive object={near.mesh} /></>;
};

/** How far the cone is out, in this frame. */
const push = (f: number) => {
  const b = [...BEATS].reverse().find((x) => x.at <= f);
  if (!b) return 0;
  const t = f - b.at;
  return (b.high > 0.3 ? 1 : 0.55) * Math.exp(-t / 3.2) * Math.cos(t * 1.25);
};
const weave = () => {
  const e = document.createElement("canvas"), x = e.getContext("2d")!;
  e.width = e.height = 64;
  x.fillStyle = "#8a8a8a";
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const up = (i + j) % 2, g = up ? x.createLinearGradient(i * 16, 0, i * 16 + 16, 0) : x.createLinearGradient(0, j * 16, 0, j * 16 + 16);
    g.addColorStop(0, "#c4c4c4"); g.addColorStop(0.5, "#fff"); g.addColorStop(1, "#c4c4c4");
    x.fillStyle = g;
    x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
  }
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
};
const turned = (pts: number[][], n = 128) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
const Speaker: React.FC<{ f: number }> = ({ f }) => {
  const k = push(f), out1 = 0.022 * k;
  const g = useMemo(() => {
    const side = Array.from({ length: 25 }, (_, i) => { const a = -PI / 2 + (PI * i) / 24; return [0.255 + 0.075 * Math.cos(a), 0.125 + 0.105 * Math.sin(a)]; });
    return {
      side: turned([[0, 0.02], ...side]), rim: turned(Array.from({ length: 17 }, (_, i) => { const a = (2 * PI * i) / 16; return [0.243 + 0.014 * Math.cos(a), 0.232 + 0.011 * Math.sin(a)]; })),
      soft: turned(Array.from({ length: 13 }, (_, i) => { const a = PI - (PI * i) / 12; return [0.205 + 0.026 * Math.cos(a), 0.218 + 0.022 * Math.sin(a)]; })),
      cone: turned(Array.from({ length: 81 }, (_, i) => { const q = i / 80; return [0.182 - 0.112 * q, 0.218 - 0.063 * q ** 0.8 + 0.0016 * Math.cos(q * 2 * PI * 7)]; })), cap: turned(Array.from({ length: 13 }, (_, i) => { const a = (PI / 2) * (i / 12); return [0.078 * Math.sin(a), 0.155 + 0.034 * Math.cos(a)]; })),
      strap: new THREE.TorusGeometry(0.075, 0.011, 16, 64),
    };
  }, []);
  const cloth = useMemo(() => { const t = weave(); t.repeat.set(72, 13); return t; }, []);
  return (
    <group position-y={0.004 + 0.012 * Math.max(0, k)}>
      <mesh geometry={g.side} castShadow receiveShadow><meshStandardMaterial color={film.body} map={cloth} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.rim} castShadow receiveShadow><meshPhysicalMaterial color={film.body} roughness={0.3} clearcoat={0.6} side={THREE.DoubleSide} /></mesh>
      <group position-y={out1}>
        <mesh geometry={g.soft} castShadow receiveShadow scale={[1, 1, 1]}><meshPhysicalMaterial color={film.dark} roughness={0.42} clearcoat={0.3} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={g.cone} receiveShadow><meshPhysicalMaterial color="#f4f1ec" roughness={0.5} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={g.cap} castShadow receiveShadow><meshPhysicalMaterial color={film.body} roughness={0.22} clearcoat={1} side={THREE.DoubleSide} /></mesh>
      </group>
      <mesh geometry={g.strap} position={[0.36, 0.1, 0.12]} rotation={[PI / 2.4, 0, 0.3]} castShadow><meshStandardMaterial color={film.dark} roughness={0.7} /></mesh>
    </group>
  );
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number; up?: [number, number, number] }> = ({ eye, look, fov, up = [0, 1, 0] }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, k = push(f) * 0.012 * (f > 119 ? 1 : 0);
  const h = (n: number) => 0.003 * (Math.sin(f * 0.11 + n * 7) + 0.6 * Math.sin(f * 0.27 + n * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2) + k, eye[2]);
  camera.up.set(...up);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4) - k, look[2]);
  camera.updateProjectionMatrix();
  return null;
};

const Says: React.FC<{ text: string; from: number; to: number; size?: number; ink?: string; style: React.CSSProperties }> = ({ text, from, to, size = 66, ink = "#fff", style }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  return (
    <div style={{ position: "absolute", left: 0, width: "100%", textAlign: "center", fontFamily: FACE, fontWeight: 500, fontSize: size, letterSpacing: "-0.045em", color: ink, ...style }}>
      {text.split(" ").map((w, i) => { const k = go(f, [from + i * 3, from + i * 3 + 9], [0, 1], out); return <span key={i} style={{ display: "inline-block", marginRight: "0.28em", opacity: k > 0 ? 1 : 0, transform: `translateY(${-(1 - k) * (1 - k) * 46}px)`, clipPath: `inset(${(1 - k) * 100}% -5% -20% -5%)` }}>{w}</span>; })}
    </div>
  );
};

export const size = { durationInFrames: 420, fps: 30, width: 1920, height: 1080 };
const Oomph: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["pan"] as const), font = useFont(), at = useMemo(() => (font ? settle() : null), [font]);
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]);
  const mix = (a: number, b: number, e = (x: number) => x) => a + (b - a) * e(Math.min(1, Math.max(0, t)));
  if (!places || !at) return <AbsoluteFill style={{ background: "#000" }} />;
  const spin = mix(-0.25, 0.3), mid = (WORD.from + WORD.to) / 2, long = WORD.to - WORD.from, far = long > 10.6 ? long / 10.15 : 1; // a longer name is seen from further away
  return (
    <AbsoluteFill style={{ background: "#8f9bb5" }}>
      <Audio src={staticFile("oomph.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 35, near: 0.02, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <Ground place={places.pan} ahead={0.545} power={1.15} tint={new THREE.Color("#ffffff").lerp(new THREE.Color().setRGB(2.35, 2.08, 1.88), [0, 0.7, mix(0, 1, inOut), 1, 0, 1][n])} />
        <mesh receiveShadow rotation-x={-PI / 2} position-y={0.003}><planeGeometry args={[60, 60]} /><shadowMaterial color="#2a1f33" opacity={0.6} /></mesh>
        <directionalLight castShadow position={SUN} intensity={3.6} color="#ffdcae" shadow-mapSize={[8192, 8192]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-far={34} shadow-radius={2.5} shadow-bias={-0.0004} shadow-normalBias={0.006} />
        <directionalLight position={[-3, 5, 6]} intensity={1.1} color="#dfe6ff" />
        <Speaker f={f} />
        {n === 0 ? <Eye eye={[mix(-2.2, -0.3, out), mix(1.25, 0.46, out), mix(7.4, 2.7, out)]} look={[0, mix(0.95, 0.36, out), 0]} fov={34} /> : null}
        {n === 1 ? <Eye eye={[mix(-0.75, -0.45), mix(0.62, 0.72), mix(1.15, 1.0)]} look={[0.02, 0.17, 0]} fov={32} /> : null}
        {n === 2 ? <Eye eye={[mix(0.5, 0, inOut), mix(0.34, 6.6, inOut), mix(2.3, 0.3, inOut)]} look={[0, mix(0.34, 0, inOut), 0]} fov={mix(46, 38)} /> : null}
        {n === 3 ? <Eye eye={[0, mix(6.2, 7.6), 0.02]} look={[0, 0, 0]} up={[Math.sin(spin), 0, -Math.cos(spin)]} fov={38} /> : null}
        {n === 4 ? <Eye eye={[mix(-0.5, 0.1), mix(0.42, 0.5), mix(2.2, 2.0)]} look={[0, mix(0.62, 0.8), 0]} fov={42} /> : null}
        {n === 5 ? <Eye eye={[mid + mix(-0.5, 0, out), mix(6.6, 7.7, out) * far, mix(4.9, 3.8, out) + (mix(4.9, 3.8, out) - 0.5) * (far - 1)]} look={[mid, 0, 0.5]} fov={41} /> : null}
        <Grains f={f} at={at} /> {/* after the camera: it leaves out what nobody sees */}
      </ThreeCanvas>
      <Says text={film.one} from={8} to={CUTS[1]} ink={film.ink} style={{ top: 100 }} />
      <Says text={film.two} from={CUTS[1] + 6} to={CUTS[2]} style={{ top: 84 }} />
      <Says text={film.line} from={352} to={LAST + 1} size={52} ink={film.ink} style={{ bottom: 96 }} />
    </AbsoluteFill>
  );
};
export default Oomph;
