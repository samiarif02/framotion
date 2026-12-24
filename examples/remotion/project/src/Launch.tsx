// A launch film for an app: one box carries the story from the doorstep, through the app, to the name.
// Change the words, the people and the colours here. The app is drawn in <App/>; put screenshots there if you have them.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { FONT, go, inOut, into, Rise } from "./kit";

const film = {
  one: "Your parcel is here.",
  two: "You are not.",
  three: "Ask the street.",
  four: "Ada has it.",
  name: "Porchlight",
  line: "Parcels wait with a neighbour",
  people: [
    { name: "Omar", home: "No. 9", says: "Out until six" },
    { name: "Ada", home: "No. 14", says: "Home all day" },
    { name: "Mrs Lind", home: "No. 18", says: "Home from three" },
  ],
  night: "#14213d",
  day: "#ffc533",
  yes: "#0f7a55",
  paper: "#fff9ec",
  ink: "#16130f",
  card: "#c98d4f",
};

// The beats, in frames.
const LAND = 13, TURN = 58, DIVE = 92, APP = 112, PICK = 168, YES = 182, OUT = 236, NAME = 262;
const W = 1920, H = 1080;

const cardboard = () => {
  const e = document.createElement("canvas");
  e.width = e.height = 512;
  const x = e.getContext("2d")!;
  x.fillStyle = film.card;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const k = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1, l = Math.abs(Math.sin(i * 311.7) * 24634.6345) % 1;
    x.fillStyle = i % 2 ? "rgba(90,50,15,.10)" : "rgba(255,225,180,.10)";
    x.fillRect(k * 512, l * 512, 10 + 26 * ((k * 7) % 1), 1.5);
  }
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** The label on the box. The camera dives into it and it becomes the app. */
const label = () => {
  const e = document.createElement("canvas");
  e.width = 960;
  e.height = 540;
  const x = e.getContext("2d")!;
  x.fillStyle = film.day;
  x.fillRect(0, 0, 960, 540);
  x.fillStyle = film.ink;
  x.font = `800 150px ${FONT}`;
  x.fillText("No. 12", 60, 190);
  x.font = `600 58px ${FONT}`;
  x.fillText("Nobody home", 64, 290);
  for (let i = 0, at = 64; at < 860; i++) {
    const w = [6, 14, 8, 22, 10][(i * 7) % 5];
    x.fillRect(at, 360, w, 120);
    at += w + [8, 12, 7][(i * 5) % 3];
  }
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

const Box: React.FC<{ open: number }> = ({ open }) => {
  const skin = useMemo(cardboard, []), tag = useMemo(label, []);
  const wall = <meshStandardMaterial map={skin} roughness={0.92} side={THREE.DoubleSide} />;
  const [w, h, d, t] = [3.2, 2.2, 2.4, 0.05];
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, h / 2, d / 2]}><boxGeometry args={[w, h, t]} />{wall}</mesh>
      <mesh castShadow receiveShadow position={[0, h / 2, -d / 2]}><boxGeometry args={[w, h, t]} />{wall}</mesh>
      <mesh castShadow receiveShadow position={[w / 2, h / 2, 0]}><boxGeometry args={[t, h, d]} />{wall}</mesh>
      <mesh castShadow receiveShadow position={[-w / 2, h / 2, 0]}><boxGeometry args={[t, h, d]} />{wall}</mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, h, (s * d) / 2]} rotation-x={s * open * 2.15}>
          <mesh castShadow receiveShadow position={[0, 0, (-s * d) / 4]}><boxGeometry args={[w, t, d / 2]} />{wall}</mesh>
          <mesh position={[0, 0.03, -s * (d / 2 - 0.12)]}><boxGeometry args={[w + 0.01, 0.012, 0.24]} /><meshStandardMaterial color="#e9d6b4" roughness={0.35} /></mesh>
        </group>
      ))}
      <mesh position={[0, 1.05, d / 2 + 0.03]}><planeGeometry args={[1.92, 1.08]} /><meshBasicMaterial map={tag} toneMapped={false} /></mesh>
      {open > 0.01 ? <pointLight position={[0, 1.6, 0]} intensity={open * 60} distance={12} color="#ffd98a" /> : null}
    </group>
  );
};

const Eye: React.FC<{ at: number[]; to: number[] }> = ({ at, to }) => {
  const camera = useThree((s) => s.camera);
  camera.position.set(at[0], at[1], at[2]);
  camera.lookAt(to[0], to[1], to[2]);
  return null;
};

/** The doorstep: a box drops out of the dark, turns its label to us, and we fall into it. */
const Doorstep: React.FC = () => {
  const f = useCurrentFrame();
  const drop = go(f, [-9, LAND], [3.3, 0], (t) => t * t), after = f - LAND;
  const hop = after > 0 && after < 16 ? 0.55 * Math.sin((after / 16) * Math.PI) : 0;
  const lean = after > 0 ? 0.16 * Math.exp(-after / 7) * Math.sin(after * 0.5) : 0.35 - f * 0.012;
  const turn = -0.72 + go(f, [TURN - 8, TURN + 26], [0, 0.72], inOut);
  const dive = go(f, [DIVE - 8, APP], [0, 1], into);
  const shake = after > 0 && after < 10 ? Math.sin(after * 2.4) * 0.09 * Math.exp(-after / 4) : 0;
  const z = 9.6 - go(f, [0, DIVE], [0, 0.8], (t) => t);
  return (
    <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 34 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }} onCreated={({ scene }) => { scene.fog = new THREE.Fog(film.night, 13, 30); }}>
      <Eye at={[2.6 * (1 - dive), 2.7 - 1.65 * dive + shake, z + (2.985 - z) * dive]} to={[-1.7 * (1 - go(f, [TURN, DIVE + 6], [0, 1], inOut)), 1.7 - 0.65 * go(f, [TURN, DIVE + 6], [0, 1], inOut) + shake, 0]} />
      <hemisphereLight args={["#8fa6e8", "#20304f", 1.1]} />
      <spotLight castShadow position={[-4.5, 9, 6]} angle={0.42} penumbra={0.9} intensity={620} color="#ffdf9e" shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0004} />
      <mesh receiveShadow rotation-x={-Math.PI / 2}><planeGeometry args={[80, 80]} /><meshStandardMaterial color="#2b3f6e" roughness={0.95} /></mesh>
      <group position-y={drop + hop} rotation={[0, turn, lean]}><Box open={0} /></group>
    </ThreeCanvas>
  );
};

const Face: React.FC<{ colour: string; size: number; children: string }> = ({ colour, size, children }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.3, background: colour, color: "#fff", font: `800 ${size * 0.44}px ${FONT}`, display: "grid", placeItems: "center", flex: "none" }}>{children}</div>
);

/** The street seen from above, and the three homes that are asked. */
const Street: React.FC = () => {
  const f = useCurrentFrame() - APP;
  const homes = Array.from({ length: 12 }, (_, i) => ({ x: 70 + (i % 6) * 152, y: i < 6 ? 60 : 452, n: i < 6 ? 5 + i * 2 : 6 + (i - 6) * 2 + 4 }));
  const asked: Record<number, number> = { 9: 26, 14: 32, 18: 38 };
  const van = go(f, [0, 34], [-220, 520]);
  const path = go(f, [YES - APP, YES - APP + 24], [0, 1], inOut);
  return (
    <div style={{ position: "relative", width: 990, height: 660, borderRadius: 44, background: "#e6ddc6", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 262, width: "100%", height: 136, background: "#cfc4a8" }} />
      {Array.from({ length: 9 }, (_, i) => <div key={i} style={{ position: "absolute", top: 326, left: 30 + i * 118, width: 54, height: 8, background: film.paper }} />)}
      {homes.map((h, i) => {
        const up = go(f, [i * 1.5, i * 1.5 + 18], [0, 1]), on = i === 8 || asked[h.n] !== undefined, at = asked[h.n] ?? 0;
        const lit = on && i !== 8 ? go(f, [at, at + 8], [0, 1]) : 0, mine = h.n === 14;
        return (
          <div key={i} style={{ position: "absolute", left: h.x, top: h.y, width: 104, height: 148, transform: `scale(${up})`, borderRadius: 18, background: mine && f > YES - APP ? film.yes : lit > 0.5 ? film.day : film.paper, boxShadow: "0 10px 0 #0000001a", font: `800 40px ${FONT}`, color: mine && f > YES - APP ? "#fff" : film.ink, display: "grid", placeItems: "center" }}>
            {h.n}
            {lit > 0 && f < at + 26 ? <div style={{ position: "absolute", inset: -8 - go(f, [at, at + 26], [0, 60]), border: `7px solid ${film.day}`, borderRadius: 60, opacity: 1 - go(f, [at, at + 26], [0, 1]) }} /> : null}
          </div>
        );
      })}
      <svg viewBox="0 0 990 660" style={{ position: "absolute", inset: 0 }}><path d="M520 330 H 425 V 440" pathLength={1} fill="none" stroke={film.yes} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${path} 2`} opacity={path > 0 ? 1 : 0} /></svg>
      <div style={{ position: "absolute", top: 286, left: van, width: 150, height: 84, borderRadius: 20, background: film.night }}>
        <div style={{ position: "absolute", right: 14, top: 12, width: 30, height: 60, borderRadius: 8, background: "#9fc0ff" }} />
        <div style={{ position: "absolute", left: 24, top: 22, width: 44, height: 40, borderRadius: 6, background: film.card }} />
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const f = useCurrentFrame(), g = f - APP;
  const near = go(f, [PICK - 26, PICK + 4], [0, 1], inOut), back = go(f, [YES + 16, YES + 44], [0, 1], inOut), z = near - back;
  const press = go(f, [PICK, PICK + 4], [0, 1]) - go(f, [PICK + 5, PICK + 13], [0, 1]);
  const enter = go(f, [APP - 6, APP + 26], [0, 1]);
  const mouse = [go(f, [APP + 20, PICK - 4], [1500, 1455], inOut), go(f, [APP + 20, PICK - 4], [1250, 655], inOut)];
  return (
    <AbsoluteFill style={{ perspective: 2400 }}>
      <div style={{ position: "absolute", inset: 0, transformOrigin: "1400px 590px", transform: `translate(${-250 * z}px, ${-40 * z}px) scale(${1 + 0.62 * z}) rotateX(${(1 - enter) * 34 + 7 * (1 - z)}deg) rotateY(${-9 * (1 - z) + 3 * go(f, [APP, OUT], [0, 1], (t) => t)}deg) translateY(${(1 - enter) * 300}px)` }}>
        <div style={{ position: "absolute", left: 160, top: 236, width: 1600, height: 780, borderRadius: 60, background: film.paper, boxShadow: "0 60px 90px -20px #5c3d0066, 0 6px 0 #ffffff", padding: 60, boxSizing: "border-box", display: "flex", gap: 50 }}>
          <Street />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 24, fontFamily: FONT, color: film.ink }}>
            <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: "-0.03em", marginBottom: 6 }}>Who is home?</div>
            {film.people.map((p, i) => {
              const at = 28 + i * 6, y = go(g, [at, at + 18], [0, 1]), ada = i === 1, done = ada && f >= YES - 6;
              return (
                <div key={p.name} style={{ transform: `translateY(${(1 - y) * 90}px) scale(${ada ? 1 - press * 0.05 : 1})`, opacity: y, borderRadius: 34, padding: 24, display: "flex", gap: 22, alignItems: "center", background: done ? film.yes : "#fff", color: done ? "#fff" : film.ink, boxShadow: "0 12px 26px -10px #5c3d0040" }}>
                  <Face colour={done ? "#ffffff33" : ["#d8492b", "#3557c9", "#7a4bb0"][i]} size={92}>{done ? "✓" : p.name[0]}</Face>
                  <div><div style={{ fontSize: 38, fontWeight: 800, letterSpacing: "-0.03em" }}>{p.name}</div><div style={{ fontSize: 27, fontWeight: 500, opacity: 0.75, whiteSpace: "nowrap" }}>{done ? "Got it. Come by tonight" : `${p.home}. ${p.says}`}</div></div>
                </div>
              );
            })}
          </div>
        </div>
        <svg width={76} height={92} viewBox="0 0 60 76" style={{ position: "absolute", left: mouse[0], top: mouse[1], transform: `scale(${1 - press * 0.18})`, opacity: go(f, [APP + 20, APP + 26], [0, 1]) - go(f, [YES + 12, YES + 20], [0, 1]) }}><path d="M6 5V58L19 46L28 68L39 63L30 42H48Z" fill={film.ink} stroke="#fff" strokeWidth={5} strokeLinejoin="round" /></svg>
      </div>
    </AbsoluteFill>
  );
};

/** The name: the box again, open, with the light on. */
const Close: React.FC = () => {
  const f = useCurrentFrame(), up = go(f, [OUT + 4, OUT + 34], [-7, 0]), open = go(f, [NAME - 8, NAME + 20], [0, 1]);
  return (
    <AbsoluteFill style={{ background: film.night }}>
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 34 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <color attach="background" args={[film.night]} />
        <Eye at={[0, 5.4, 15.5]} to={[0, 2.15, 0]} />
        <hemisphereLight args={["#8fa6e8", "#20304f", 1.0]} />
        <spotLight castShadow position={[-4.5, 10, 7]} angle={0.4} penumbra={0.9} intensity={620} color="#ffdf9e" shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0004} />
        <group position-y={up} rotation-y={-0.5 + go(f, [OUT, 330], [0, 0.42], (t) => t)}>
          <Box open={open} />
          <mesh position-y={1.7 + open * 1.15} scale={0.001 + open * 0.5}><sphereGeometry args={[1, 48, 32]} /><meshBasicMaterial color="#ffe9ae" toneMapped={false} /></mesh>
        </group>
      </ThreeCanvas>
      <Rise text={film.name} from={NAME + 4} style={{ position: "absolute", width: "100%", textAlign: "center", top: 40, fontSize: 262, fontStretch: "118%", color: film.paper }} />
      <Rise text={film.line} from={NAME + 14} step={2} style={{ position: "absolute", width: "100%", textAlign: "center", top: 944, fontSize: 60, fontWeight: 600, letterSpacing: "-0.02em", color: film.day }} />
    </AbsoluteFill>
  );
};

export const Launch: React.FC = () => {
  const f = useCurrentFrame();
  const said: React.CSSProperties = { position: "absolute", left: 160, top: 74, fontSize: 122, color: film.ink };
  // The green of Ada's yes runs out over everything and carries us to the name.
  const flood = go(f, [OUT - 16, OUT + 4], [0, 1], into), leave = go(f, [OUT + 4, OUT + 24], [0, 1], inOut);
  return (
    <AbsoluteFill style={{ background: f < APP ? film.night : film.day, fontFamily: FONT }}>
      <Audio src={staticFile("launch.m4a")} />
      {f < APP ? <Doorstep /> : f < OUT + 4 ? <App /> : <Close />}
      <Rise text={film.one} from={LAND + 4} to={TURN - 10} style={{ position: "absolute", left: 110, top: 90, width: 760, fontSize: 168, color: film.paper }} />
      <Rise text={film.two} from={TURN + 6} to={DIVE - 6} style={{ position: "absolute", left: 110, top: 90, width: 1500, fontSize: 168, color: film.day }} />
      <Rise text={film.three} from={APP + 6} to={YES - 8} style={{ ...said, opacity: 1 - go(f, [PICK - 24, PICK - 12], [0, 1]) }} />
      <Rise text={film.four} from={YES + 26} to={OUT - 20} style={said} />
      {flood > 0 && leave < 1 ? <AbsoluteFill style={{ background: film.yes, clipPath: leave > 0 ? `inset(0 0 ${leave * 100}% 0)` : `circle(${flood * 115}% at 78% 62%)` }} /> : null}
    </AbsoluteFill>
  );
};

