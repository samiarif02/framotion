// A demo of a web app, told by an old departure board: every task is late, one click on a bell, and all of them are on time.
// Change the tasks, the name and the last line here, in small or large letters. The board has 34 columns: a task has up to 19 signs, the last line up to 34.
// There are up to 8 tasks. A name with up to 7 letters is made of whole flaps, a longer one stands on a yellow board. What does not fit stops the render and is named.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { go, inOut, into, out } from "./kit";
import { bigName, onBoard, SIGNS } from "./letters";
import { Ground, usePlaces } from "./place";

const film = {
  head: "MONDAY",
  tasks: [["09:00", "WEBSITE TEXT"], ["09:30", "LOGO, FINAL"], ["10:15", "LOGO, FINAL FINAL"], ["11:00", "CONTRACT"], ["12:30", "PHOTOS FROM TOM"], ["14:00", "INVOICE 218"], ["15:45", "ONE SMALL CHANGE"], ["17:00", "LAUNCH"]],
  bad: "DELAYED",
  good: "ON TIME",
  name: "NUDGE",
  line: "IT ASKS, SO YOU DON'T",
  night: "#17181c",
  paper: "#f5f0e4",
  red: "#d8232a",
  yellow: "#ffc814",
};

// The cuts, in frames: the board, close to the flaps, the bell, the wave, the name. The bell rings at RING.
const CUTS = [0, 78, 134, 190, 268], LAST = 420, RING = 162, W = 1920, H = 1080;
const COLS = 34, ROWS = 10, CELL = { w: 0.2, h: 0.3 };

const wait = delayRender("typeface");
new FontFace("Host", `url(${staticFile("host-grotesk.woff2")})`, { weight: "300 800" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

// All signs of letters.ts, drawn into one picture.
const GRID = 8;
const signs = () => {
  const e = document.createElement("canvas"), w = 256, h = 384;
  e.width = GRID * w;
  e.height = GRID * h;
  const x = e.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, e.width, e.height);
  x.fillStyle = "#fff";
  x.font = "500 318px Host, sans-serif";
  x.textAlign = "center";
  [...SIGNS].forEach((c, i) => {
    const k = Math.min(1, 216 / Math.max(1, x.measureText(c).width));
    x.save();
    x.translate(((i % GRID) + 0.5) * w, (Math.floor(i / GRID) + 0.5) * h + 113);
    x.scale(k, 1);
    x.fillText(c, 0, 0);
    x.restore();
  });
  const t = new THREE.CanvasTexture(e);
  t.anisotropy = 16;
  return t;
};

type Look = { c: string; ink: string; back: string };
type Turn = { at: number; flips: number; to: Look };
const plain = (c: string): Look => ({ c, ink: film.paper, back: film.night }), EMPTY = plain(" ");

const wrong: string[] = [];
const words = {
  head: onBoard(film.head, 28, "head", wrong), bad: onBoard(film.bad, 8, "bad", wrong), good: onBoard(film.good, 8, "good", wrong), line: onBoard(film.line, COLS, "line", wrong),
  tasks: film.tasks.map(([time, task]) => [onBoard(time, 5, "time", wrong), onBoard(task, 19, "task", wrong)]),
  name: bigName(onBoard(film.name, COLS, "name", wrong), COLS),
};
// A long name has one flap for each letter, so the camera goes closer.
const near = words.name.flat().some((x) => x.sign !== " ") ? 1 : 0;
if (film.tasks.length > 8) wrong.push(`there are ${film.tasks.length} tasks, and there is room for 8`);

/** Everything that happens to every flap, once and for the whole film. */
const plan = (() => {
  const all: Turn[][] = Array.from({ length: COLS * ROWS }, () => []), put = (row: number, col: number, t: Turn) => all[row * COLS + col]?.push(t);
  const write = (row: number, col: number, text: string, at: number, how: { ink?: string; back?: string; step?: number; flips?: number; wide?: number } = {}) => [...text.padEnd(how.wide ?? text.length)].forEach((c, i) => put(row, col + i, { at: at + i * (how.step ?? 0.5), flips: how.flips ?? 4, to: { c, ink: how.ink ?? film.paper, back: how.back ?? film.night } }));
  // The film starts while the board is still running.
  write(0, 0, words.head, -8, { flips: 6 });
  write(0, COLS - 5, "08:59", -6, { flips: 6 });
  words.tasks.forEach(([time, task], i) => {
    write(i + 1, 0, time, -12 + i * 2.4, { flips: 7 });
    write(i + 1, 6, task, -11 + i * 2.4, { flips: 8, step: 0.7 });
    write(i + 1, COLS - 8, words.bad, i < 4 ? 26 + i * 12 : 86 + (i - 4) * 11, { back: film.red, wide: 8, step: 0.6, flips: 5 });
  });
  // The wave: it runs through every flap, from the bell outwards.
  for (let r = 1; r < 9; r++) for (let c = 0; c < COLS; c++) {
    const at = CUTS[3] + 4 + c * 0.75 + r * 1.9, now = all[(r * COLS) + c].at(-1)?.to ?? EMPTY, k = c - (COLS - 8);
    put(r, c, { at, flips: k >= 0 ? 7 : now.c === " " ? 2 : 5, to: k >= 0 ? { c: words.good.padEnd(8)[k], ink: film.night, back: film.yellow } : now });
  }
  write(0, COLS - 5, "09:00", CUTS[3] + 6);
  // The name, made of whole flaps.
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const flap = words.name[r]?.[c], from = (COLS - words.line.length) >> 1, sign = r === 9 ? words.line[c - from] ?? " " : flap?.sign ?? " ";
    put(r, c, { at: r === 9 ? 330 + Math.max(0, c - from) * 0.9 : CUTS[4] + 6 + random(`n${r}-${c}`) * 9 + Math.abs(c - COLS / 2) * 0.55, flips: 6 + Math.floor(random(`m${r}-${c}`) * 5), to: flap?.on ? { c: sign, ink: film.night, back: film.yellow } : plain(sign) });
    if (r === 9) all[r * COLS + c].splice(-1, 0, { at: CUTS[4] + 8 + random(`q${c}`) * 14, flips: 5, to: EMPTY });
  }
  return all.map((t) => t.sort((a, b) => a.at - b.at));
})();
const PACE = 2.5;
/** What a flap shows at a moment: the sign that leaves, the one that comes, and how far the leaf has fallen. */
const state = (i: number, f: number): { from: Look; to: Look; fall: number } => {
  let now = EMPTY;
  for (const [n, t] of plan[i].entries()) {
    if (f < t.at) break;
    const k = Math.floor((f - t.at) / PACE), any = (q: number) => plain(SIGNS[Math.floor(random(`${i}-${n}-${q}`) * 37)]);
    if (k < t.flips) return { from: k === 0 ? now : any(k - 1), to: k === t.flips - 1 ? t.to : any(k), fall: ((f - t.at) / PACE - k) ** 1.5 };
    now = t.to;
  }
  return { from: now, to: now, fall: 0 };
};

const half = (up: boolean) => {
  const w = CELL.w - 0.014, h = CELL.h / 2 - 0.009, g = new THREE.PlaneGeometry(w, h).translate(0, (up ? 1 : -1) * (h / 2 + 0.0022), 0), uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / CELL.w + 0.5, p.getY(i) / CELL.h + 0.5);
  return g;
};
const N = COLS * ROWS, place = (i: number) => [((i % COLS) - (COLS - 1) / 2) * CELL.w, ((ROWS - 1) / 2 - Math.floor(i / COLS)) * CELL.h];
const Flaps: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useMemo(() => {
    const map = signs();
    return [true, false, true, false].map((up) => {
      const g = half(up), m = new THREE.MeshPhysicalMaterial({ roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
      (["sign", "ink", "back"] as const).forEach((n) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(N * (n === "sign" ? 2 : 3)), n === "sign" ? 2 : 3)));
      m.onBeforeCompile = (s) => {
        s.uniforms.signs = { value: map };
        s.vertexShader = `attribute vec2 sign; attribute vec3 ink, back; varying vec2 vS; varying vec3 vI, vB;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>\nvS = vec2((sign.x + uv.x) / ${GRID}., 1. - (sign.y + 1. - uv.y) / ${GRID}.); vI = ink; vB = back;`);
        s.fragmentShader = `uniform sampler2D signs; varying vec2 vS; varying vec3 vI, vB;\n${s.fragmentShader}`.replace("#include <color_fragment>", "diffuseColor.rgb = mix(vB, vI, texture2D(signs, vS).r);").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * .42;");
      };
      m.customProgramCacheKey = () => "flap";
      m.defines = { ...m.defines, USE_UV: "" };
      const mesh = new THREE.InstancedMesh(g, m, N);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }, []);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const dress = (m: THREE.InstancedMesh, i: number, l: Look) => {
    const s = Math.max(0, SIGNS.indexOf(l.c)), a = m.geometry.attributes as unknown as Record<string, THREE.InstancedBufferAttribute>;
    a.sign.setXY(i, s % GRID, Math.floor(s / GRID));
    c.set(l.ink);
    a.ink.setXYZ(i, c.r, c.g, c.b);
    c.set(l.back);
    a.back.setXYZ(i, c.r, c.g, c.b);
  };
  for (let i = 0; i < N; i++) {
    const { from, to, fall } = state(i, f), [x, y] = place(i), a = fall * Math.PI;
    const set = (m: THREE.InstancedMesh, l: Look, turn: number, z: number, on = true) => {
      o.position.set(x, y, z);
      o.rotation.set(turn, 0, 0);
      o.scale.setScalar(on ? 1 : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      dress(m, i, l);
    };
    set(kit[0], to, 0, 0);
    set(kit[1], from, 0, 0);
    // The leaf: first its front with the old sign, then its back with the new one.
    set(kit[2], from, a, 0.006, fall > 0 && fall < 0.5);
    set(kit[3], to, a - Math.PI, 0.006, fall >= 0.5);
  }
  kit.forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    ["sign", "ink", "back"].forEach((n) => { m.geometry.attributes[n].needsUpdate = true; });
  });
  return <>{kit.map((m, i) => <primitive key={i} object={m} />)}</>;
};

const block = (w: number, h: number, d: number, r = 0.04) => {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }).translate(0, 0, -d);
};
const UP = 2.75, FAR = -6.4;
const Board: React.FC = () => {
  const g = useMemo(() => ({ box: block(COLS * CELL.w + 0.42, ROWS * CELL.h + 0.42, 0.34), post: new THREE.CylinderGeometry(0.06, 0.06, 2, 32), plate: new THREE.CylinderGeometry(0.2, 0.22, 0.04, 48) }), []);
  const iron = <meshPhysicalMaterial color="#26282d" metalness={0.5} roughness={0.42} clearcoat={0.4} />;
  return (
    <group position={[0, 0, FAR]}>
      <group position={[0, UP, 0]}>
        <mesh geometry={g.box} position-z={-0.05} castShadow receiveShadow>{iron}</mesh>
        <mesh position-z={-0.03}><planeGeometry args={[COLS * CELL.w + 0.06, ROWS * CELL.h + 0.06]} /><meshStandardMaterial color="#050506" roughness={0.9} /></mesh>
        <Flaps />
      </group>
      {[-2.7, 2.7].map((x) => <group key={x} position={[x, 0, -0.2]}><mesh geometry={g.post} position-y={0.95} castShadow>{iron}</mesh><mesh geometry={g.plate} position-y={0.02} castShadow receiveShadow>{iron}</mesh></group>)}
    </group>
  );
};

/** The bell on its table, and the pointer that clicks it. */
const Bell: React.FC = () => {
  const f = useCurrentFrame(), t = f - RING, down = go(f, [RING - 3, RING], [0, 1], into) - go(f, [RING + 3, RING + 12], [0, 1], out), hum = t > 0 ? 0.02 * Math.exp(-t * 0.13) * Math.sin(t * 2.4) : 0;
  const g = useMemo(() => {
    const dome = [[0.0, 0.215], [0.05, 0.213], [0.12, 0.198], [0.185, 0.162], [0.228, 0.105], [0.246, 0.055], [0.262, 0.04], [0.262, 0.03], [0.24, 0.036]].map((q) => new THREE.Vector2(q[0], q[1]));
    const s = new THREE.Shape();
    s.moveTo(0, 0).lineTo(0, -1).lineTo(0.235, -0.775).lineTo(0.385, -1.12).lineTo(0.535, -1.055).lineTo(0.385, -0.715).lineTo(0.71, -0.715).closePath();
    return { dome: new THREE.LatheGeometry(new THREE.SplineCurve(dome.slice(0, 7)).getPoints(60).concat(dome.slice(7)), 128), foot: new THREE.CylinderGeometry(0.29, 0.31, 0.034, 96), pin: new THREE.CylinderGeometry(0.03, 0.03, 0.06, 40), knob: new THREE.SphereGeometry(0.043, 40, 24), arrow: new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), rim: new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.062, bevelThickness: 0.01, bevelSegments: 3 }), table: new THREE.CylinderGeometry(0.62, 0.62, 0.05, 96), leg: new THREE.CylinderGeometry(0.05, 0.05, 1, 32) };
  }, []);
  const k = go(f, [CUTS[2] + 2, RING - 7], [0, 1], inOut), away = go(f, [RING + 9, RING + 26], [0, 1], inOut), top = 0.29 - 0.03 * down;
  return (
    <group position={[0, 1.0, -0.6]}>
      <mesh geometry={g.table} position-y={-0.025} receiveShadow castShadow><meshPhysicalMaterial color="#1c1d21" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.2} /></mesh>
      <mesh geometry={g.leg} position-y={-0.55}><meshStandardMaterial color="#1c1d21" roughness={0.5} /></mesh>
      <mesh geometry={g.foot} position-y={0.018} castShadow receiveShadow><meshPhysicalMaterial color="#101113" roughness={0.4} /></mesh>
      <group rotation-z={hum}>
        <mesh geometry={g.dome} position-y={0.02} castShadow><meshPhysicalMaterial color="#f0b63a" metalness={1} roughness={0.16} side={THREE.DoubleSide} envMapIntensity={1.7} /></mesh>
        <mesh geometry={g.pin} position-y={top - 0.035}><meshPhysicalMaterial color="#d9d9dc" metalness={1} roughness={0.2} envMapIntensity={1.6} /></mesh>
        <mesh geometry={g.knob} position-y={top} scale={[1, 0.62, 1]} castShadow><meshPhysicalMaterial color="#f0b63a" metalness={1} roughness={0.16} envMapIntensity={1.7} /></mesh>
      </group>
      <group position={[-0.055 + 0.62 * (1 - k) + 0.7 * away, top + 0.045 - 0.4 * (1 - k) - 0.3 * away, 0.31]} rotation={[-0.05, -0.2, 0]} scale={0.27 * (1 - 0.14 * down)}>
        <mesh geometry={g.rim} position-z={-0.012} castShadow><meshStandardMaterial color="#101113" roughness={0.6} /></mesh>
        <mesh geometry={g.arrow} position-z={0.012} castShadow><meshPhysicalMaterial color="#ffffff" roughness={0.4} clearcoat={0.4} emissive="#ffffff" emissiveIntensity={0.35} /></mesh>
      </group>
    </group>
  );
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number; roll?: number }> = ({ eye, look, fov, roll = 0 }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, h = (k: number) => 0.005 * (Math.sin(f * 0.11 + k * 7) + 0.6 * Math.sin(f * 0.26 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4), look[2]);
  camera.updateProjectionMatrix();
  return null;
};

export const size = { durationInFrames: 420, fps: 30, width: 1920, height: 1080 };
const DepartureBoard: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["station"] as const);
  if (wrong.length) cancelRender(new Error(`These words don't fit on the board. ${wrong.join(". ")}`));
  if (!places) return <AbsoluteFill style={{ background: "#000" }} />;
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]), mix = (a: number, b: number, e = (x: number) => x) => a + (b - a) * e(Math.min(1, Math.max(0, t)));
  const eye = [
    <Eye eye={[mix(-1.5, -0.9), 1.5, mix(3.3, 1.9)]} look={[mix(0.1, 0.05), 2.45, FAR]} fov={40} roll={mix(-0.012, 0)} />,
    <Eye eye={[mix(4.05, 3.75), mix(2.1, 2.0), FAR + mix(1.45, 1.3)]} look={[mix(2.0, 1.9), mix(2.35, 2.05), FAR]} fov={34} roll={mix(0.03, 0.01)} />,
    <Eye eye={[mix(-0.5, -0.32), mix(1.62, 1.52), mix(1.05, 0.72)]} look={[0.12, mix(1.36, 1.3), -0.6]} fov={38} />,
    <Eye eye={[mix(-2.6, 1.7, inOut), mix(1.75, 2.0), mix(-0.4, -0.2)]} look={[mix(-1.0, 1.1, inOut), 2.6, FAR]} fov={42} roll={mix(0.015, -0.015)} />,
    <Eye eye={[mix(0.5, 0, inOut), mix(1.9, 1.5 + 0.3 * near, inOut), mix(0.9, 3.3 - 3.9 * near, inOut)]} look={[0, mix(2.7, 2.5 - 0.1 * near, inOut), FAR]} fov={40} />,
  ][n];
  return (
    <AbsoluteFill style={{ background: "#0b0b0d" }}>
      <Audio src={staticFile("board.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 40, near: 0.05, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        {eye}
        <Ground place={places.station} ahead={0.79} power={0.95} />
        <directionalLight castShadow position={[-3, 10, 4]} intensity={2.0} color="#fff0d8" shadow-mapSize={[4096, 4096]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-far={30} shadow-radius={5} shadow-bias={-0.0004} shadow-normalBias={0.01} />
        <directionalLight position={[4, 3, 6]} intensity={0.5} color="#dfe6ff" />
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[60, 60]} /><shadowMaterial color="#0c0a08" opacity={0.5} /></mesh>
        <Board />
        {n === 2 ? <Bell /> : null}
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 62%, #0005 100%)" }} />
    </AbsoluteFill>
  );
};
export default DepartureBoard;
