// A web app shown as a thing: unpaid invoices stand like dominoes, one click sends the first reminder, and they all fall into "Paid".
// Change the words, the clients, the amounts and the colours here.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { FONT, go, inOut, into, Rise } from "./kit";

const film = {
  one: "Everyone owes you.",
  two: "Nobody pays.",
  button: "Remind them all",
  total: "Paid this week",
  name: "Topple",
  line: "Reminders that get you paid",
  currency: "$",
  clients: ["Harlow Studio", "Bright & Co", "Ferry Lane", "Oakmoor", "Tin House", "Lumen", "Marlowe", "Kestrel", "Page Nine", "Sundry", "Northgate", "Ostrich", "Fable", "Quill", "Bramble", "Union Row", "Anchor", "Mint Bakery", "Old Pier", "Foxglove", "Cable St", "Juniper", "Halfway", "Zest"],
  amounts: [1240, 480, 960, 2100, 350, 1800, 720, 640, 1500, 290, 880, 1120, 430, 1960, 540, 760, 1310, 620, 990, 1450, 380, 830, 1170, 2230],
  ground: "#3db4ee",
  card: "#ffffff",
  paid: "#ffd21f",
  late: "#e5341d",
  ink: "#0b1220",
};

// The beats, in frames.
const REVEAL = 40, CLICK = 112, STEP = 3.3, FALL = 15, HIGH = 208, NAME = 262;
const W = 1920, H = 1080, N = film.clients.length;
const SIZE = { w: 1.5, h: 2.1, d: 0.13 };

/** The line the invoices stand on is a tick. Nobody can tell until the camera is above it. */
const A = new THREE.Vector3(-8.2, 0, -3.6), B = new THREE.Vector3(-3.2, 0, 2.2), C = new THREE.Vector3(8.6, 0, -9.8);
const down = B.clone().sub(A).normalize(), rise = C.clone().sub(B).normalize();
const line = new THREE.CurvePath<THREE.Vector3>();
const before = B.clone().addScaledVector(down, -1.5), after = B.clone().addScaledVector(rise, 1.5);
line.add(new THREE.LineCurve3(A, before));
line.add(new THREE.QuadraticBezierCurve3(before, B, after));
line.add(new THREE.LineCurve3(after, C));
const spots = Array.from({ length: N }, (_, i) => {
  const u = i / (N - 1), t = line.getTangentAt(u);
  return { at: line.getPointAt(u), turn: Math.atan2(-t.x, -t.z) };
});
const start = (i: number) => CLICK + 5 + i * STEP;

/** One invoice, before and after. */
const face = (i: number, paid: boolean) => {
  const e = document.createElement("canvas");
  e.width = 600;
  e.height = 840;
  const x = e.getContext("2d")!;
  const say = (text: string, at: [number, number], size: number, weight = 700, colour = film.ink) => {
    x.fillStyle = colour;
    x.font = `${weight} ${size}px ${FONT}`;
    x.fillText(text, ...at);
  };
  x.fillStyle = paid ? film.paid : film.card;
  x.fillRect(0, 0, 600, 840);
  say(`Invoice ${String(214 + i)}`, [48, 92], 36, 600, paid ? film.ink : "#5d6675");
  say(film.clients[i], [46, 168], film.clients[i].length > 11 ? 58 : 66, 800);
  x.fillStyle = paid ? "#0b122026" : "#c9d1dc";
  [[48, 250, 330], [48, 300, 420], [48, 350, 250]].forEach(([a, b, c]) => x.fillRect(a, b, c, 20));
  [[470, 250], [488, 300], [452, 350]].forEach(([a, b]) => x.fillRect(a, b, 552 - a, 20));
  x.fillStyle = film.ink;
  x.fillRect(48, 430, 504, 5);
  say(`${film.currency}${film.amounts[i].toLocaleString("en-US")}`, [42, 566], 132, 800);
  x.fillStyle = paid ? film.ink : film.late;
  x.beginPath();
  x.roundRect(48, 652, 504, 132, 66);
  x.fill();
  x.textAlign = "center";
  say(paid ? "Paid" : `${9 + ((i * 7) % 34)} days late`, [300, 740], 62, 800, paid ? film.paid : "#fff");
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

const Invoices: React.FC = () => {
  const f = useCurrentFrame();
  const faces = useMemo(() => film.clients.map((_, i) => [face(i, false), face(i, true)]), []);
  return (
    <>
      {spots.map(({ at, turn }, i) => {
        const k = go(f, [start(i), start(i) + FALL], [0, 1], (t) => t * t * t), last = i === N - 1;
        // It stops on the back of the next one, which then sinks away under it.
        const rest = last ? Math.PI / 2 : 1.33, after = f - start(i) - FALL;
        const hop = after > 0 ? 0.05 * Math.exp(-after / 4) * Math.abs(Math.sin(after * 0.9)) : 0;
        const breath = f < CLICK ? 0.012 * Math.sin(f * 0.13 + i) : 0;
        const done = k > 0.55;
        return (
          <group key={i} position={at} rotation-y={turn}>
            <group rotation-x={-(k * rest - hop) + breath}>
              <mesh castShadow receiveShadow position={[0, SIZE.h / 2, 0]}>
                <boxGeometry args={[SIZE.w, SIZE.h, SIZE.d]} />
                <meshStandardMaterial color={done ? film.paid : "#dfe6ee"} roughness={0.6} />
              </mesh>
              <mesh receiveShadow position={[0, SIZE.h / 2, SIZE.d / 2 + 0.002]}>
                <planeGeometry args={[SIZE.w, SIZE.h]} />
                <meshStandardMaterial map={faces[i][done ? 1 : 0]} emissiveMap={faces[i][done ? 1 : 0]} emissive="#ffffff" emissiveIntensity={0.2} roughness={0.65} />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
};

const up3 = new THREE.Vector3(0, 1, 0);
/** A place seen from `at`: so far back along the way, so far to the right, so high. */
const from = (at: THREE.Vector3, way: THREE.Vector3, back: number, right: number, high: number) =>
  at.clone().addScaledVector(way, -back).addScaledVector(way.clone().cross(up3), right).addScaledVector(up3, high);

/** The camera: in front of one invoice, up to see them all, along with the fall, and high above the tick. */
const eye = (f: number) => {
  const wave = Math.min(1, Math.max(0, (f - CLICK - 10) / (N * STEP))), ahead = line.getPointAt(Math.min(1, wave * 0.93 + 0.07));
  const bend = go(wave * 100, [18, 48], [0, 1], (t) => t * t * (3 - 2 * t));
  const beside = from(ahead, down, 5.4, -1.2, 3).lerp(from(ahead, rise, 5.2, 2.9, 2.9), bend);
  const stops: [THREE.Vector3, THREE.Vector3][] = [
    [from(A, down, 5 + f * 0.006, 0.5 - f * 0.016, 1.45), from(A, down, 0, -0.85, 1.42)],
    [from(A, down, 7.4 - f * 0.01, -2.6, 6.4), from(B, down, 1.6, -1.9, 0.9)],
    [beside, from(ahead, rise, 0, -1.15 * bend, 0.75)],
    [new THREE.Vector3(2.9, 30 - Math.max(0, f - HIGH) * 0.016, -1.9), new THREE.Vector3(2.9, 0, -3.2)],
  ];
  const moves: [number, number][] = [[REVEAL, REVEAL + 40], [CLICK + 2, CLICK + 32], [HIGH, HIGH + 44]];
  const [pos, look] = [stops[0][0].clone(), stops[0][1].clone()];
  moves.forEach((m, i) => {
    const k = go(f, m, [0, 1], inOut);
    pos.lerp(stops[i + 1][0], k);
    look.lerp(stops[i + 1][1], k);
  });
  return { pos, look };
};

const Eye: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3 }> = ({ pos, look }) => {
  const camera = useThree((s) => s.camera);
  camera.position.copy(pos);
  camera.lookAt(look);
  return null;
};

export const Dominoes: React.FC = () => {
  const f = useCurrentFrame(), { pos, look } = eye(f);
  const press = go(f, [CLICK - 2, CLICK + 1], [0, 1]) - go(f, [CLICK + 3, CLICK + 12], [0, 1]);
  const up = go(f, [REVEAL + 34, REVEAL + 50], [0, 1]) - go(f, [CLICK + 8, CLICK + 20], [0, 1], into);
  const sum = film.amounts.reduce((a, b, i) => a + (f >= start(i) + FALL * 0.8 ? b : 0), 0);
  const count = go(f, [CLICK + 44, CLICK + 56], [0, 1]) - go(f, [NAME - 14, NAME - 4], [0, 1], into);
  const mouse = [go(f, [REVEAL + 44, CLICK - 4], [1690, 1190], inOut), go(f, [REVEAL + 44, CLICK - 4], [1180, 922], inOut)];
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.copy(look).setY(0);
  target.updateMatrixWorld();
  const big: React.CSSProperties = { position: "absolute", left: 96, color: film.ink };
  return (
    <AbsoluteFill style={{ background: film.ground, fontFamily: FONT }}>
      <Audio src={staticFile("dominoes.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 32 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }} onCreated={({ scene }) => { scene.fog = new THREE.Fog(film.ground, 22, 60); }}>
        <Eye pos={pos} look={look} />
        <hemisphereLight args={["#ffffff", "#9fdcff", 1.7]} />
        <primitive object={target} />
        <directionalLight castShadow target={target} position={[look.x - 8, 13, look.z + 1.5]} intensity={1.35} color="#fff6e0" shadow-mapSize={[4096, 4096]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-far={50} shadow-radius={5} shadow-bias={-0.0005} shadow-normalBias={0.02} />
        <mesh receiveShadow rotation-x={-Math.PI / 2}><planeGeometry args={[160, 160]} /><meshStandardMaterial color={film.ground} roughness={1} /></mesh>
        <Invoices />
      </ThreeCanvas>
      <Rise text={film.one} from={-6} to={REVEAL - 2} style={{ ...big, top: 44, width: 1700, fontSize: 178 }} />
      <Rise text={film.two} from={REVEAL + 22} to={CLICK - 2} style={{ ...big, top: 44, width: 1500, fontSize: 178 }} />
      {up > 0 ? (
        <>
          <div style={{ position: "absolute", left: 640, top: 838, width: 640, height: 148, borderRadius: 74, background: film.ink, color: "#fff", display: "grid", placeItems: "center", fontSize: 62, fontWeight: 800, letterSpacing: "-0.03em", transform: `translateY(${(1 - up) * 320}px) scale(${1 - press * 0.07})`, boxShadow: `0 ${26 - press * 20}px 50px -14px #06314a99` }}>{film.button}</div>
          <svg width={84} height={102} viewBox="0 0 60 76" style={{ position: "absolute", left: mouse[0], top: mouse[1], transform: `translateY(${(1 - Math.min(1, up * 1.4)) * 320}px) scale(${1 - press * 0.16})` }}><path d="M6 5V58L19 46L28 68L39 63L30 42H48Z" fill="#fff" stroke={film.ink} strokeWidth={5} strokeLinejoin="round" /></svg>
        </>
      ) : null}
      {count > 0 ? (
        <div style={{ position: "absolute", left: 96, top: 72, transform: `translateY(${(1 - count) * -330}px)`, color: film.ink }}>
          <div style={{ fontSize: 50, fontWeight: 700, letterSpacing: "-0.02em" }}>{film.total}</div>
          <div style={{ fontSize: 176, fontWeight: 850, letterSpacing: "-0.055em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{film.currency}{sum.toLocaleString("en-US")}</div>
        </div>
      ) : null}
      <Rise text={film.name} from={NAME} style={{ position: "absolute", right: 44, textAlign: "right", top: 668, fontSize: 248, fontStretch: "120%", whiteSpace: "nowrap", color: film.ink }} />
      <Rise text={film.line} from={NAME + 10} step={2} style={{ position: "absolute", right: 76, textAlign: "right", top: 940, fontSize: 62, whiteSpace: "nowrap", fontWeight: 600, letterSpacing: "-0.02em", color: film.ink }} />
    </AbsoluteFill>
  );
};
