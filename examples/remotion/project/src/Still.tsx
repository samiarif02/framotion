// A product film told with the tricks of a camera: everything rushes, one old camera holds still, and its flash stays.
// Change the words, the names of the parts and the red here. The full stop behind the name is the lens.
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Blocks, Look, Shoot } from "./fx";
import { fit, FONT, go, inOut, into, out } from "./kit";
import { Ground, usePlaces } from "./place";

const film = {
  rush: ["Nobody", "stands", "still."],
  but: "Except this one.",
  parts: ["Glass.", "Brass.", "Leather.", "Light."],
  sees: "It sees all of it",
  eye: ["One", "eye."],
  boxes: ["50 mm, wide open", "1/1000 of a second", "No screen"],
  hold: "Hold it.",
  name: "Still",
  line: "The camera that waits for the moment.",
  red: "#f01e14",
  ink: "#0c0504",
};

// The cuts, in frames, at 120 beats a minute (15 frames): rush, calm, four details, tracking, hits, cut-out, pop, the lens, white.
const A = 54, B = 105, C = 165, D = 225, E = 255, F = 300, G = 345, CLICK = 390, LAST = 480, W = 1920, H = 1080;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), LENS = V(0.08, 0.34, 0.42), DIAL = V(-0.42, 0.78, -0.05), FINDER = V(0.5, 0.67, -0.05);

const useHero = () => {
  const [m, set] = useState<THREE.Group | null>(null), [wait] = useState(() => delayRender("camera"));
  useEffect(() => {
    new GLTFLoader().loadAsync(staticFile("camera/camera.gltf")).then(({ scene: o }) => {
      const b = new THREE.Box3().setFromObject(o.getObjectByName("Camera_01")!), k = 1.5 / (b.max.x - b.min.x);
      o.traverse((x) => {
        const q = x as THREE.Mesh;
        if (!q.isMesh) return;
        q.castShadow = q.receiveShadow = true;
        if ((q.material as THREE.Material).name === "Camera_01_lens") q.material = new THREE.MeshPhysicalMaterial({ color: "#141a2a", roughness: 0.02, transparent: true, opacity: 0.35, envMapIntensity: 3, clearcoat: 1 });
      });
      o.position.set((-(b.min.x + b.max.x) / 2) * k, -b.min.y * k, (-(b.min.z + b.max.z) / 2) * k);
      o.scale.setScalar(k);
      const all = new THREE.Group();
      all.add(o);
      set(all);
    }).catch(cancelRender);
  }, []);
  useEffect(() => { if (m) continueRender(wait); }, [m, wait]);
  return m;
};

type View = { eye: THREE.Vector3; look: THREE.Vector3; fov: number; turn: number; sharp?: THREE.Vector3; roll?: number };
const orbit = (a: number, r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);
const mix = (t: number, a: number, b: number, x: number, y: number, e = (q: number) => q) => x + (y - x) * e(Math.min(1, Math.max(0, (t - a) / (b - a))));
/** Four close looks: where from, where to, how it drifts. */
const NEAR: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
  [V(0.55, 0.52, 1.2), V(0.1, 0.34, 0.35), V(-0.16, 0.02, 0)], [V(-0.8, 1.3, 0.62), V(-0.38, 0.72, 0), V(0.18, 0, 0)],
  [V(-0.95, 0.42, 0.85), V(-0.42, 0.34, 0.05), V(0, 0.12, 0)], [V(0.85, 0.82, 0.75), V(0.42, 0.67, 0), V(-0.12, 0, 0.04)],
];
const view = (t: number): View => {
  if (t < A) { const a = -0.9 + 5.2 * (t / 30) - 1.1 * (t / 30) ** 2; return { eye: orbit(a, 3.3, 0.5), look: V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-0.72).setY(0.52), fov: 36, turn: a - 0.25 }; }
  if (t < B) return { eye: V(mix(t, A, B, -1.9, -1.5), mix(t, A, B, 0.3, 0.36), mix(t, A, B, 3.5, 2.9)), look: V(0.12, 0.5, 0), fov: 33, turn: 0.3, sharp: V(0, 0.4, 0.4) };
  if (t < C) { const n = Math.floor((t - B) / 15), k = (t - B) / 15 - n, [e, l, d] = NEAR[n]; return { eye: e.clone().addScaledVector(d, k), look: l.clone().addScaledVector(d, k * 0.4), fov: 30, turn: 0, sharp: [V(0.1, 0.36, 0.44), V(-0.42, 0.8, 0.05), V(-0.4, 0.3, 0.2), V(0.42, 0.68, 0.18)][n] }; }
  if (t < D) { const a = mix(t, C, D, -0.75, 0.25, inOut); return { eye: orbit(a, 2.55, 0.62), look: V(0.02, 0.44, 0), fov: 34, turn: 0 }; }
  if (t < E) { const n = Math.floor((t - D) / 7.5), k = (t - D) / 7.5 - n; return { eye: orbit([0.5, -0.45, 0.15, -0.7][n], 2.4 - 0.25 * n - 0.1 * k, [0.4, 0.9, 0.3, 0.55][n]), look: V(0.05, 0.42, 0.1), fov: 34, turn: 0, roll: [0.05, -0.06, 0, 0.08][n] }; }
  if (t < F) { const a = mix(t, E, F, 1.15, 0.36, out); return { eye: orbit(a, 3.1, 0.5), look: V(Math.cos(a) * -0.66, 0.6, Math.sin(a) * 0.66), fov: 31, turn: 0 }; }
  if (t < G) { const k = Math.floor((t - F) / 15); return { eye: orbit(mix(t, F, G, -0.42, 0.05, inOut), 2.7 - 0.12 * k - 0.05 * go(t, [F + k * 15, F + k * 15 + 8], [0, 1]), 0.72), look: V(0.02, 0.46, 0), fov: 34, turn: 0 }; }
  if (t < CLICK) { const k = into(Math.min(1, (t - G) / (CLICK - G))); return { eye: V(0.08, 0.34 + 0.1 * (1 - k), 2.9 - 1.62 * k), look: V(0.08, 0.34 + 0.06 * (1 - k), 0), fov: 32, turn: 0, sharp: LENS }; }
  return { eye: orbit(mix(t, CLICK, LAST, -0.74, -0.36), 3.9, 0.75), look: V(0.62, 0.92, 0), fov: 30, turn: 0 };
};

const Word: React.FC<{ text: string; from: number; to: number; style: React.CSSProperties; x?: number }> = ({ text, from, to, style, x = 260 }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  const k = go(f, [from, from + 7], [0, 1]), gone = go(f, [to - 4, to], [0, 1], into);
  return <div style={{ position: "absolute", fontFamily: FONT, fontWeight: 900, lineHeight: 0.8, letterSpacing: "-0.035em", wordSpacing: "0.12em", textTransform: "uppercase", whiteSpace: "nowrap", transform: `translateX(${(1 - k) * x - gone * x}px) skewX(${(1 - k) * -24 + gone * 24}deg)`, ...style }}>{text}</div>;
};

export const Still: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["cobble"] as const), hero = useHero();
  const cam = useMemo(() => new THREE.PerspectiveCamera(34, W / H, 0.02, 300), []);
  /** Points that sit on the object, far enough from each other. */
  const points = useMemo(() => {
    if (!hero) return [];
    hero.rotation.y = 0;
    hero.updateMatrixWorld(true);
    const list: THREE.Mesh[] = [], all: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
    hero.getObjectByName("Camera_01")!.traverse((x) => { if ((x as THREE.Mesh).isMesh) list.push(x as THREE.Mesh); });
    const body = list.find((x) => (x.material as THREE.Material).name === "Camera_01_body");
    for (let i = 0; all.length < 130 && i < 30000; i++) {
      const m = (random(`b${i}`) < 0.75 ? body : null) ?? list[Math.floor(random(`m${i}`) * list.length)], g = m.geometry, at = g.attributes, n = Math.floor((random(`v${i}`) * g.index!.count) / 3) * 3, [u, w] = [random(`u${i}`), random(`w${i}`)], q = Math.sqrt(u);
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at.position, g.index!.getX(n + k))), p = m.localToWorld(a.multiplyScalar(1 - q).addScaledVector(b, q * (1 - w)).addScaledVector(c, q * w));
      if (all.every((o) => o.p.distanceTo(p) > 0.115)) all.push({ p, n: new THREE.Vector3().fromBufferAttribute(at.normal, g.index!.getX(n)).transformDirection(m.matrixWorld) });
    }
    return all;
  }, [hero]);
  if (!places || !hero) return <AbsoluteFill style={{ background: "#000" }} />;
  places.cobble.sky.anisotropy = 4; // the ground is mostly soft here, and this is a lot faster without a graphics card
  const pose = (t: number, c: THREE.PerspectiveCamera) => {
    // The shutter never opens over a cut.
    const cut = [0, A, B, B + 15, B + 30, B + 45, C, D, D + 7.5, D + 15, D + 22.5, E, F, G, CLICK, LAST + 9].filter((x) => x <= f + 0.01).pop()!, v = view(Math.max(cut, t));
    c.fov = v.fov;
    c.position.copy(v.eye);
    c.up.set(Math.sin(v.roll ?? 0), Math.cos(v.roll ?? 0), 0);
    c.lookAt(v.look);
    hero.rotation.y = v.turn;
    return v.sharp ?? v.look;
  };
  pose(f, cam); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const to = (v: THREE.Vector3): [number, number] => { const p = v.clone().project(cam); return [((p.x + 1) * W) / 2, ((1 - p.y) * H) / 2]; };
  const red = film.red, ink = film.ink, hit = D <= f && f < E ? Math.floor((f - D) / 7.5) : -1;
  const look: Look = f < D ? {} : hit === 0 || hit === 2 ? { invert: 1 } : hit > 0 ? { duo: 1, light: red, dark: ink } : f < F ? { cut: 1, back: "none", solid: go(f, [E + 28, E + 31], [1, 0], (t) => t), ink } : f < G ? { duo: 1, keep: 1, line: 7, light: `#${new THREE.Color(red).lerp(new THREE.Color("#fff"), 0.06).getHexString()}`, dark: `#${new THREE.Color(red).lerp(new THREE.Color("#000"), 0.97).getHexString()}`, zoom: 1 + 0.05 * (1 - go(f, [F, F + 9], [0, 1])) } : f < CLICK ? { split: 10 * go(f, [CLICK - 12, CLICK], [0, 1], into) } : { cut: 1, back: "none", curve: 0.5 };
  const near = f >= B && f < C, bars = 118 * (go(f, [A + 6, A + 22], [0, 1]) - go(f, [B - 1, B], [0, 1])) + 90 * (go(f, [G, G + 12], [0, 1]) - go(f, [CLICK - 1, CLICK], [0, 1]));
  const flash = f >= CLICK ? go(f, [CLICK + 2, CLICK + 16], [1, 0]) : near ? 0.9 * (1 - go(f, [B + Math.floor((f - B) / 15) * 15, B + Math.floor((f - B) / 15) * 15 + 5], [0, 1], (t) => t)) : f >= F && f < F + 6 ? 0.8 * (1 - (f - F) / 6) : 0;
  const frame = near && Math.floor((f - B) / 15) % 2 === 1 ? 34 : f >= F && f < G ? 34 : hit === 3 ? 34 : 0;
  // The lens at the click is where the full stop starts.
  const at = f >= CLICK ? (() => { const c = new THREE.PerspectiveCamera(34, W / H, 0.02, 300), v = view(CLICK - 0.01); c.fov = v.fov; c.position.copy(v.eye); c.lookAt(v.look); c.updateProjectionMatrix(); c.updateMatrixWorld(); const p = LENS.clone().project(c), q = LENS.clone().add(V(0.2, 0, 0)).project(c); return { x: ((p.x + 1) * W) / 2, y: ((1 - p.y) * H) / 2, r: ((q.x - p.x) * W) / 2 }; })() : null;
  const size = fit(film.name, 470, 1500, 0.72), dot = size * 0.105, stop = { x: 1770, y: 455 - dot }, move = go(f, [CLICK + 7, CLICK + 25], [0, 1], inOut);
  const seen = f >= C && f < D ? points.filter(({ p, n }) => n.dot(cam.position.clone().sub(p).normalize()) > 0.2).map(({ p }) => to(p)) : [];
  const show = Math.floor(go(f, [C, C + 26], [0, seen.length], (t) => t));
  const box = f >= F && f < G ? Math.floor((f - F) / 15) : -1, target = [LENS, DIAL, FINDER][box] ?? LENS, half = [235, 120, 105][box] ?? 0, [bx, by] = to(target), snap = box >= 0 ? go(f, [F + box * 15, F + box * 15 + 6], [1.7, 1]) : 1;
  return (
    <AbsoluteFill style={{ background: f >= CLICK ? "#fff" : f >= E && f < F ? red : "#000" }}>
      <Audio src={staticFile("still.m4a")} />
      {f >= E && f < F ? film.eye.map((w, i) => <Word key={w} text={w} from={E + 2 + i * 9} to={F + 9} x={i ? 500 : -500} style={{ left: 70, top: 96 + i * 350, fontSize: fit(film.eye, 390, 1030, 0.68), fontStretch: "125%", color: "#fff" }} />) : null}
      {f >= CLICK ? <div style={{ position: "absolute", right: W - stop.x + dot * 1.5, top: 455 - size * 0.86, fontFamily: FONT, fontWeight: 900, fontStretch: "125%", fontSize: size, lineHeight: 1, letterSpacing: "-0.05em", color: ink, whiteSpace: "nowrap", clipPath: `inset(-10% ${(1 - go(f, [CLICK + 12, CLICK + 30], [0, 1])) * 100}% -20% -5%)` }}>{film.name}</div> : null}
      <ThreeCanvas width={W} height={H} style={{ position: "absolute" }} shadows="soft" dpr={1} camera={{ fov: 34, near: 0.02, far: 300 }} gl={{ antialias: false, alpha: true, toneMapping: THREE.NoToneMapping }}>
        <Ground place={places.cobble} ahead={0.335} power={f >= CLICK ? 1.6 : 0.55} tint="#8d8494" />
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[40, 40]} /><shadowMaterial color="#0a0402" opacity={0.75} /></mesh>
        <directionalLight castShadow position={[-3, 4.4, 2.6]} intensity={f >= CLICK ? 7 : 4.2} color={f >= CLICK ? "#ffffff" : "#ffb870"} shadow-mapSize={[4096, 4096]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-radius={6} shadow-bias={-0.0004} />
        <directionalLight position={[4, 1.6, -3]} intensity={9} color={red} />
        <directionalLight position={[-4, 2, -4]} intensity={4} color="#7f9cff" />
        <primitive object={hero} />
        <Shoot frame={f} pose={pose} hero={hero} open={f < A ? 1.7 : 0.5} times={f < A ? 40 : f < C ? 96 : f >= G && f < CLICK ? 64 : 12} blur={f >= A && f < B ? 0.045 : near ? 0.026 : f >= G && f < CLICK ? 0.028 : 0} look={look} />
      </ThreeCanvas>
      {film.rush.map((w, i) => <Word key={w} text={w} from={i * 15} to={A - 2} x={420} style={{ left: 64, bottom: 64 + (2 - i) * 236, fontSize: fit(film.rush, 300, 1000, 0.46), fontStretch: "62%", fontStyle: "italic", color: i === 2 ? red : "#fff" }} />)}
      {bars > 0 ? <><div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bars, background: red }} /><div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bars, background: red }} /></> : null}
      {f >= A + 14 && f < B ? <div style={{ position: "absolute", right: 90, bottom: 172, fontFamily: FONT, fontWeight: 600, fontSize: 66, letterSpacing: "-0.04em", color: "#fff", clipPath: `inset(0 ${(1 - go(f, [A + 14, A + 32], [0, 1])) * 100}% 0 0)` }}>{film.but}</div> : null}
      {near ? film.parts.map((w, i) => <Word key={w} text={w} from={B + i * 15} to={B + i * 15 + 15} x={i % 2 ? -300 : 300} style={{ [i % 2 ? "left" : "right"]: 90, bottom: 90, fontSize: fit(film.parts, 210, 1000, 0.7), fontStretch: "125%", color: "#fff" }} />) : null}
      {seen.length ? (
        <svg width={W} height={H} style={{ position: "absolute" }}>
          {seen.slice(0, show).map((a, i) => seen.slice(i + 1, show).filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 118).map((b, j) => <line key={`${i}.${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#fff" strokeOpacity={0.4} strokeWidth={1.5} strokeDasharray="2 6" />))}
          {seen.slice(0, show).map(([x, y], i) => <g key={i}><rect x={x - 5} y={y - 5} width={10} height={10} fill={i % 5 ? "none" : red} stroke={i % 5 ? "#fff" : red} strokeWidth={2} />{i % 4 ? null : <text x={x + 13} y={y + 5} fill="#fff" fontFamily={FONT} fontWeight={600} fontSize={17} style={{ fontVariantNumeric: "tabular-nums" }}>{x.toFixed(1)}, {y.toFixed(1)}</text>}</g>)}
        </svg>
      ) : null}
      <Word text={film.sees} from={C + 14} to={D} x={-240} style={{ left: 80, bottom: 84, fontSize: fit(film.sees, 120, 1500, 0.46), fontStretch: "62%", fontStyle: "italic", color: "#fff" }} />
      {frame ? <AbsoluteFill style={{ border: `${frame}px solid ${red}` }} /> : null}
      {box >= 0 ? (
        <div style={{ position: "absolute", left: bx - half * snap, top: by - half * snap, width: 2 * half * snap, height: 2 * half * snap, border: "6px solid #fff" }}>
          <div style={{ position: "absolute", left: -6, top: "calc(100% + 14px)", background: "#fff", color: ink, fontFamily: FONT, fontWeight: 800, fontSize: 44, letterSpacing: "-0.03em", padding: "6px 18px 9px", whiteSpace: "nowrap" }}>{film.boxes[box]}</div>
        </div>
      ) : null}
      <Word text={film.hold} from={G + 6} to={CLICK - 4} x={200} style={{ left: 90, bottom: 140, fontSize: fit(film.hold, 170, 700, 0.46), fontStretch: "62%", fontStyle: "italic", color: "#fff" }} />
      <Blocks frame={f} at={A} color={red} />
      {f >= CLICK ? <div style={{ position: "absolute", right: W - stop.x - dot, top: 528, fontFamily: FONT, fontWeight: 600, fontSize: fit(film.line, 54, 1000, 0.5), letterSpacing: "-0.035em", color: ink, clipPath: `inset(0 0 ${(1 - go(f, [CLICK + 30, CLICK + 46], [0, 1])) * 100}% 0)` }}>{film.line}</div> : null}
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
      {at ? <div style={{ position: "absolute", left: at.x + (stop.x - at.x) * move, top: at.y + (stop.y - at.y) * move, width: 0, height: 0 }}><div style={{ position: "absolute", width: 2 * (at.r + (dot - at.r) * move), height: 2 * (at.r + (dot - at.r) * move), left: -(at.r + (dot - at.r) * move), top: -(at.r + (dot - at.r) * move), borderRadius: "50%", background: red }} /></div> : null}
    </AbsoluteFill>
  );
};
export const size = { durationInFrames: LAST, fps: 30, width: W, height: H };
export default Still;
