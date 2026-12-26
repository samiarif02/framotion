// A launch film in real places: your meetings stand in the fog, as tall as they are long. One tap, and they leave. What stays has room.
// Change the words, the meetings and the name here. The places are in public/places; any 360 degree picture works.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { go, inOut, into, out } from "./kit";
import { Ground, usePlaces } from "./place";

const film = {
  one: "This is Tuesday.",
  two: "Fourteen meetings. No lunch.",
  three: "Now it is three.",
  four: "And the sea.",
  card: ["Tuesday", "14 meetings"],
  button: "Make room",
  unit: "min",
  line: "A calendar that leaves room",
  meetings: [["9:00", "Stand-up", 15], ["9:15", "Quick sync", 30], ["9:45", "Sync follow-up", 30], ["10:30", "Alignment", 45], ["11:00", "Realignment", 60], ["11:30", "Numbers", 30], ["12:00", "Lunch, moved", 15], ["12:30", "Working lunch", 60], ["13:30", "Planning the plan", 45], ["14:15", "Review", 30], ["15:00", "Review of the review", 60], ["15:45", "Retro", 30], ["16:30", "Pre-meeting", 15], ["17:00", "One last thing", 30]] as [string, string, number][],
  stay: [["10:00", "Coffee with Ana", 30], ["13:00", "Lunch", 60], ["17:00", "Swim", 45]] as [string, string, number][],
  tints: ["#3d63f2", "#f56f52", "#149a86", "#f7b733", "#8b5fe0"],
  ink: "#1b1d22",
};

// The cuts, in frames: the road, the field, the button, up, the sea, the name.
const CUTS = [0, 100, 170, 216, 268, 384], LAST = 500, PRESS = 200;
const STAY = [1, 3, 0].map((i) => film.tints[i]);
const W = 1920, H = 1080, FACE = "Host, sans-serif";

const wait = delayRender("typeface");
new FontFace("Host", `url(${staticFile("host-grotesk.woff2")})`, { weight: "300 800" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

const S = { w: 1.24, h: 2.36, d: 0.12 }, tall = (min: number) => 1.15 + min * 0.029;
const rounded = (w: number, h: number, d: number, r = 0.07) => {
  const s = new THREE.Shape(), a = w / 2 - 0.012, b = h - 0.012;
  s.moveTo(-a + r, 0.012).lineTo(a - r, 0.012).quadraticCurveTo(a, 0.012, a, 0.012 + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, 0.012 + r).quadraticCurveTo(-a, 0.012, -a + r, 0.012);
  return new THREE.ExtrudeGeometry(s, { depth: d - 0.024, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -d / 2 + 0.012);
};

/** One block of the calendar, drawn: the time, the title, how long. With a button it is the white card of the app. */
const card = (time: string, title: string, tint: string, h: number, foot = "", button = false) => {
  const e = document.createElement("canvas"), light = tint === film.tints[3] || button, ink = light ? film.ink : "#fff";
  e.width = 744;
  e.height = Math.round(600 * h);
  const x = e.getContext("2d")!;
  x.fillStyle = tint;
  x.fillRect(0, 0, 744, e.height);
  x.fillStyle = ink;
  x.letterSpacing = "-6px";
  x.font = `500 ${button ? 150 : 168}px ${FACE}`;
  x.fillText(time, 60, 196);
  x.letterSpacing = "-3px";
  x.font = `500 88px ${FACE}`;
  let line = "", y = 330;
  for (const w of title.split(" ")) {
    if (x.measureText(`${line} ${w}`).width > 610 && line) {
      x.fillText(line, 64, y);
      y += 96;
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  x.fillText(line, 64, y);
  x.globalAlpha = 0.75;
  x.letterSpacing = "-1px";
  x.font = `500 52px ${FACE}`;
  x.fillText(foot, 64, e.height - 78);
  x.globalAlpha = 1;
  if (button) {
    x.beginPath();
    x.roundRect(64, 470, 616, 172, 86);
    x.fill();
    x.fillStyle = "#fff";
    x.letterSpacing = "-2px";
    x.font = `500 76px ${FACE}`;
    x.textAlign = "center";
    x.fillText(film.button, 372, 582);
  }
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

type One = { x: number; z: number; y: number; turn: number; tilt?: number; look: number };
const gloss = { roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.35 };
/** Many blocks. All blocks of one meeting are drawn together. */
const Slabs: React.FC<{ all: One[] }> = ({ all }) => {
  const kit = useMemo(() => film.meetings.map(([t, n, min], i) => {
    const h = tall(min), tint = film.tints[i % 5];
    const body = new THREE.InstancedMesh(rounded(S.w, h, S.d), new THREE.MeshPhysicalMaterial({ color: tint, ...gloss }), 60);
    const face = new THREE.InstancedMesh(new THREE.PlaneGeometry(S.w - 0.03, h - 0.03).translate(0, h / 2, S.d / 2 + 0.001), new THREE.MeshPhysicalMaterial({ map: card(t, n, tint, h, `${min} ${film.unit}`), ...gloss }), 60);
    body.castShadow = body.receiveShadow = face.receiveShadow = true;
    body.frustumCulled = face.frustumCulled = false;
    return [body, face];
  }), []);
  const d = new THREE.Object3D(), n = kit.map(() => 0);
  all.forEach((o) => {
    d.position.set(o.x, o.y, o.z);
    d.rotation.set(o.tilt ?? 0, o.turn, (o.tilt ?? 0) * 0.6);
    d.updateMatrix();
    kit[o.look].forEach((m) => m.setMatrixAt(n[o.look], d.matrix));
    n[o.look]++;
  });
  kit.forEach((two, i) => two.forEach((m) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; }));
  return <>{kit.flat().map((m, i) => <primitive key={i} object={m} />)}</>;
};

const r = (k: string, i: number) => random(`${k}${i}`);

/** The road: a row on each side, and rows behind them. New ones keep falling. */
const road = (f: number): One[] => {
  const out: One[] = [];
  for (let row = 0; row < 19; row++) [-6.9, -4.4, -2.05, 2.05, 4.5, 7.1].forEach((x, c) => {
    const i = row * 6 + c, near = Math.abs(x) < 3, land = near ? (row < 3 ? -20 : 4 + (row - 3) * 7.5 + (c % 2) * 4) : (i * 37) % 84 - 24;
    const t = f - land, y = t < 0 ? (t < -13 ? 99 : 13 * (t / 13) ** 2 * 1.0) : 0.05 * Math.exp(-t / 2.2) * Math.abs(Math.sin(t));
    if (y < 90) out.push({ x: x + (r("x", i) - 0.5) * 0.35, z: -1.5 - row * 2.7 + (r("z", i) - 0.5) * 0.7, y, turn: (x < 0 ? 0.24 : -0.24) + (r("t", i) - 0.5) * 0.22, look: (i * 5 + row) % 14 });
  });
  return out;
};
/** The field: as far as one can see. */
const field = (): One[] => Array.from({ length: 448 }, (_, i) => {
  const row = Math.floor(i / 28), c = i % 28; // 16 rows
  return { x: -24 + c * 1.95 + (row % 2) * 0.95 + (r("a", i) - 0.5) * 0.4, z: -11 - row * 3.1 + (r("b", i) - 0.5) * 0.9, y: 0, turn: 0.12 + (r("c", i) - 0.5) * 0.24, look: (i * 3 + row * 5) % 14 };
});
/** They leave: first the near ones, slowly, then faster than one can follow. */
const leave = (f: number): One[] => {
  const out: One[] = [];
  for (let row = 0; row < 12; row++) for (let c = 0; c < 9; c++) {
    const i = row * 9 + c, x = (c - 4) * 2.15 + (row % 2) * 0.9 + (r("d", i) - 0.5) * 0.4, z = 1 - row * 2.5 + (r("e", i) - 0.5) * 0.6;
    if (Math.hypot(x, z - 3.2) < 1.7) continue;
    const t = Math.max(0, f - CUTS[3] - 2 - Math.hypot(x, z - 2) * 1.15) / 30, y = 0.55 * t + 11.5 * t ** 3;
    if (y < 60) out.push({ x, z, y, turn: (r("f", i) - 0.5) * 0.5 + t * (r("g", i) - 0.5) * 1.1, tilt: t * (r("h", i) - 0.5) * 0.34, look: (i * 3) % 14 });
  }
  return out;
};

const Stand: React.FC<{ map: THREE.Texture; x: number; z: number; turn: number; tint?: string; blank?: number; w?: number; h?: number }> = ({ map, x, z, turn, tint = "#fff", blank = 0, w = S.w, h = S.h }) => {
  const g = useMemo(() => rounded(w, h, S.d + 0.02 + blank * 0.16), [w, h, blank]);
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color={new THREE.Color(tint).lerp(new THREE.Color("#fbf8f3"), blank)} {...gloss} /></mesh>
      {blank < 1 ? <mesh position={[0, h / 2, (S.d + 0.02 + blank * 0.16) / 2 + 0.002]}><planeGeometry args={[w - 0.03, h - 0.03]} /><meshPhysicalMaterial map={map} {...gloss} transparent opacity={1 - blank} /></mesh> : null}
    </group>
  );
};

/** The name: two slabs become an l each, one gets a foot and is the L, and the u comes up between them. */
const STEM = 0.42, GROUND = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
const Name: React.FC<{ maps: THREE.Texture[] }> = ({ maps }) => {
  const f = useCurrentFrame() - CUTS[5], k = go(f, [12, 44], [0, 1], inOut), blank = Math.min(1, go(f, [6, 26], [0, 1]));
  const u = useMemo(() => {
    const s = new THREE.Shape(), w = 0.66, h = 1.62, t = STEM;
    s.moveTo(-w, h).lineTo(-w, w).absarc(0, w, w, Math.PI, 0, false).lineTo(w, h).lineTo(w - t, h).lineTo(w - t, w).absarc(0, w, w - t, 0, Math.PI, true).lineTo(-w + t, h).lineTo(-w, h);
    return new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, -0.14);
  }, []);
  const foot = useMemo(() => rounded(1.15, STEM, 0.3), []), w = S.w + (STEM - S.w) * k;
  const mix = (a: number, b: number) => a + (b - a) * k, Z = -6.2, rise = go(f, [36, 62], [-1.75, 0], out), slide = go(f, [34, 54], [0, 1], out);
  const over = <meshPhysicalMaterial color="#fbf8f3" {...gloss} clippingPlanes={GROUND} clipShadows />;
  const white = <meshPhysicalMaterial color="#fbf8f3" {...gloss} />;
  return (
    <>
      <Stand map={maps[0]} x={mix(-1.95, -1.845)} z={Z} turn={0} blank={blank} tint={STAY[0]} w={w} h={mix(tall(film.stay[0][2]), S.h + 0.06)} />
      <Stand map={maps[1]} x={mix(0, 1.145)} z={Z} turn={0} blank={blank} tint={STAY[1]} w={w} h={mix(tall(film.stay[1][2]), S.h + 0.06)} />
      <Stand map={maps[2]} x={mix(1.95, 1.845)} z={Z} turn={0} blank={blank} tint={STAY[2]} w={w} h={mix(tall(film.stay[2][2]), S.h + 0.06)} />
      {slide > 0 ? <mesh geometry={foot} castShadow receiveShadow position={[-1.845 - STEM / 2 + 0.575 * slide, 0, Z]} scale={[Math.max(0.01, slide), 1, 1]}>{white}</mesh> : null}
      <mesh geometry={u} castShadow receiveShadow position={[0, rise, Z]}>{over}</mesh>
    </>
  );
};

/** A fingertip on the button: it lies on the slab, so it moves with it. */
const Finger: React.FC<{ press: number; on: number }> = ({ press, on }) => (
  <group position={[0.2, 1.43, 0.09]} scale={1.3 - 0.35 * press}>
    <mesh><circleGeometry args={[0.095, 48]} /><meshBasicMaterial color="#fff" transparent opacity={0.42 * on} /></mesh>
    <mesh position-z={0.001}><ringGeometry args={[0.092, 0.098, 64]} /><meshBasicMaterial color="#fff" transparent opacity={0.9 * on} /></mesh>
  </group>
);

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number; roll?: number }> = ({ eye, look, fov, roll = 0 }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const h = (k: number) => 0.006 * (Math.sin(f * 0.11 + k * 7) + 0.6 * Math.sin(f * 0.27 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3) * 3, look[1] + h(4) * 3, look[2]);
  camera.updateProjectionMatrix();
  return null;
};

const Shade: React.FC<{ dark: number; colour?: string }> = ({ dark, colour = "#000" }) => (
  <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[160, 160]} /><shadowMaterial color={colour} opacity={dark} /></mesh>
);
const Sun: React.FC<{ from: [number, number, number]; power: number; colour: string; soft?: number; wide?: number }> = ({ from, power, colour, soft = 5, wide = 16 }) => (
  <directionalLight castShadow position={from} intensity={power} color={colour} shadow-mapSize={[4096, 4096]} shadow-camera-left={-wide} shadow-camera-right={wide} shadow-camera-top={wide} shadow-camera-bottom={-wide} shadow-camera-far={120} shadow-radius={soft} shadow-bias={-0.0006} shadow-normalBias={0.03} />
);

const Says: React.FC<{ text: string; from: number; to: number; dark?: boolean; top?: boolean }> = ({ text, from, to, dark, top }) => {
  const f = useCurrentFrame();
  if (f < from || f > to) return null;
  const k = go(f, [from, from + 18], [0, 1], out), a = go(f, [to - 10, to], [1, 0], (t) => t);
  return <div style={{ position: "absolute", width: "100%", textAlign: "center", ...(top ? { top: 76 } : { bottom: 84 }), fontFamily: FACE, fontWeight: 400, fontSize: 84, letterSpacing: "-0.045em", color: dark ? film.ink : "#fff", opacity: Math.min(k * 1.4, a), filter: `blur(${(1 - k) * 12}px)`, transform: `translateY(${(1 - k) * 14}px)` }}>{text}</div>;
};

export const size = { durationInFrames: 500, fps: 30, width: 1920, height: 1080 };
const Lull: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["fog", "sea", "dusk"] as const);
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]);
  const mix = (a: number, b: number, e = (x: number) => x) => a + (b - a) * e(Math.min(1, Math.max(0, t)));
  const maps = useMemo(() => film.stay.map(([a, b, min], i) => card(a, b, STAY[i], tall(min), `${min} ${film.unit}`)), []), tap = useMemo(() => card(film.card[0], film.card[1], "#ffffff", S.h, "", true), []);
  if (!places) return <AbsoluteFill style={{ background: "#000" }} />;
  const press = go(f, [PRESS - 3, PRESS], [0, 1]) - go(f, [PRESS + 2, PRESS + 10], [0, 1]), thud = n === 0 ? 0.02 * Math.exp(-((f + 3.5) % 7.5) / 2) : 0;
  const white = n === 3 ? go(f, [CUTS[4] - 16, CUTS[4] - 1], [0, 1], into) : n === 4 ? go(f, [CUTS[4], CUTS[4] + 20], [1, 0], out) : 0;
  return (
    <AbsoluteFill style={{ background: "#c8cad6" }}>
      <Audio src={staticFile("lull.m4a")} />
      <ThreeCanvas key={n < 4 ? "fog" : n} width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 35, near: 0.05, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }} onCreated={({ scene, gl }) => { gl.localClippingEnabled = true; if (n < 4) scene.fog = new THREE.Fog("#b3b6c2", 6, 52); }}>
        {n < 4 ? <Ground place={places.fog} ahead={0.295} power={0.98} /> : n === 4 ? <Ground place={places.sea} ahead={0.585} power={0.8} /> : <Ground place={places.dusk} ahead={0.6} power={0.95} />}
        {n < 4 ? <><Shade dark={0.42} /><Sun from={[9, 22, -4]} power={0.55} colour="#ffffff" soft={16} wide={n === 1 ? 34 : 18} /></> : null}
        {n === 0 ? <><Eye eye={[mix(0.35, -0.1), 1.42 + thud, mix(5.2, 1.1)]} look={[mix(-0.2, 0.15), 1.5 + thud, -14]} fov={38} /><Slabs all={road(f)} /></> : null}
        {n === 1 ? <><Eye eye={[mix(-5.5, -2.5), mix(5.2, 6.4), 3]} look={[mix(0.5, 2.5), 0.4, -24]} fov={27} /><Slabs all={field()} /></> : null}
        {n === 2 ? (
          <>
            <Eye eye={[mix(0.62, 0.4, out), 1.62, mix(-0.3, -0.85, out)]} look={[mix(0.06, 0.02, out), mix(1.68, 1.66, out), -3]} fov={34} />
            <Slabs all={road(99).filter((o) => Math.abs(o.x) > 1.4 || o.z < -6)} />
            <group position={[0, 0, -3]} scale={1 - press * 0.006}><Stand map={tap} x={0} z={0} turn={0} /><Finger press={press} on={go(f, [PRESS - 14, PRESS - 6], [0, 1]) - go(f, [PRESS + 4, PRESS + 14], [0, 1])} /></group>
          </>
        ) : null}
        {n === 3 ? <><Eye eye={[0.2, 0.62, 3.2]} look={[mix(0, 0.3, inOut), mix(2.6, 15, into), mix(-6, -9)]} fov={56} roll={mix(0.02, -0.05)} /><Slabs all={leave(f)} /></> : null}
        {n === 4 ? (
          <>
            <Eye eye={[mix(-1.5, 0.9), mix(1.25, 1.35), mix(1.3, 0.5)]} look={[mix(0.1, 0.35), go(f, [CUTS[4], CUTS[4] + 46], [6.6, 1.42], inOut), -6]} fov={41} />
            <Shade dark={0.5} colour="#2b1420" />
            <directionalLight position={[-3, 4, 10]} intensity={1.25} color="#ffe3c8" />
            <Sun from={[5.2, 3.4, -30]} power={3.4} colour="#ffb468" soft={4} wide={14} />
            {maps.map((m, i) => <Stand key={i} map={m} tint={STAY[i]} h={tall(film.stay[i][2])} x={(i - 1) * 1.95} z={-5.4 - (i === 1 ? 0.5 : 0)} turn={[0.2, 0, -0.18][i]} />)}
          </>
        ) : null}
        {n === 5 ? (
          <>
            <Eye eye={[mix(-0.5, 0.25), mix(1.5, 1.25, inOut), mix(0.3, 2.9, inOut)]} look={[0, mix(1.35, 1.78, inOut), -6]} fov={38} />
            <Shade dark={0.42} colour="#241433" />
            <directionalLight position={[3, 5, 10]} intensity={1.35} color="#ffe6d6" />
            <Sun from={[-2, 5, -30]} power={1.5} colour="#ffc9c4" soft={12} wide={14} />
            <Name maps={maps} />
          </>
        ) : null}
      </ThreeCanvas>
      <Says text={film.one} from={14} to={88} dark top />
      <Says text={film.two} from={CUTS[1] + 8} to={CUTS[2] - 4} dark top />
      <Says text={film.three} from={CUTS[4] + 34} to={CUTS[4] + 76} />
      <Says text={film.four} from={CUTS[4] + 78} to={CUTS[5] - 2} />
      <div style={{ position: "absolute", width: "100%", textAlign: "center", bottom: 92, fontFamily: FACE, fontWeight: 400, fontSize: 60, letterSpacing: "-0.035em", color: "#fff", opacity: go(f, [CUTS[5] + 62, CUTS[5] + 82], [0, 1]) }}>{film.line}</div>
      <AbsoluteFill style={{ background: "#f3f4fb", opacity: white }} />
    </AbsoluteFill>
  );
};
export default Lull;
