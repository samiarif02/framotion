// A launch for Reels, TikTok and Shorts: three, two, one, and the one is the rocket.
// Change the lines, the name and the colours here.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, interpolateColors, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import digits from "./digits.json";
import { FONT, go, inOut, Rise } from "./kit";

const film = {
  lines: ["Three years.", "Two rewrites.", "One button."],
  shout: "It's out",
  name: "Orbit 2",
  line: "Get it today",
  three: "#ff3b23",
  two: "#ffd21f",
  one: "#eef1fb",
  fins: "#ff3b23",
  floor: "#1f3dff",
  sky: ["#58c8ff", "#2b55e0", "#0b1038"],
  ink: "#0b1038",
};

// The beats, in frames: each number lands, the button is pressed, the rocket leaves, the words come.
const LAND = [7, 68, 126], FINS = 146, FIRE = 168, GO = 180, WORDS = 226, LAST = 312;
const W = 1080, H = 1920, TALL = 3.1;

/** Our own one: a round nose, no foot, so that it can fly. */
const rocket = () => {
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0).lineTo(0.46, 0).lineTo(0.46, 2.5).quadraticCurveTo(0.46, 3.1, 0.06, 3.1).quadraticCurveTo(-0.24, 2.62, -1.16, 2.44).lineTo(-1.16, 1.74).quadraticCurveTo(-0.76, 1.78, -0.46, 1.98).lineTo(-0.46, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelThickness: 0.24, bevelSize: 0.13, bevelOffset: -0.1, bevelSegments: 18, curveSegments: 28 }).translate(0, 0, -0.2);
};

const number = (c: "2" | "3") => {
  const p = new THREE.ShapePath();
  for (const [op, ...a] of digits[c] as [string, ...number[]][]) {
    if (op === "M") p.moveTo(a[0], a[1]);
    else if (op === "L") p.lineTo(a[0], a[1]);
    else if (op === "Q") p.quadraticCurveTo(a[0], a[1], a[2], a[3]);
    else p.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]);
  }
  const g = new THREE.ExtrudeGeometry(p.toShapes(), { depth: 0.12, bevelThickness: 0.12, bevelSize: 0.05, bevelOffset: -0.042, bevelSegments: 16, curveSegments: 20 });
  g.computeBoundingBox();
  const b = g.boundingBox!, s = TALL / (b.max.y - b.min.y);
  return g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -0.06).scale(s, s, s * 1.15);
};

/** A number that is hit from above goes flat and is gone; what is left of it flies away as balls. */
const Burst: React.FC<{ at: number; colour: string; second: string; seed: string }> = ({ at, colour, second, seed }) => {
  const f = useCurrentFrame(), t = (f - at) / 30;
  const kit = useMemo(() => [new THREE.SphereGeometry(1, 28, 20), ...[colour, second].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }))] as const, [colour, second]);
  if (t < 0 || t > 1.9) return null;
  return (
    <>
      {Array.from({ length: 64 }, (_, i) => {
        const r = (k: string) => random(`${seed}${k}${i}`), a = r("a") * Math.PI * 2, v = 2.6 + r("v") * 4.8, up = 2.4 + r("u") * 6.4, size = 0.07 + r("s") * 0.17;
        // Thrown, with one bounce from the floor.
        const hit = (up + Math.sqrt(up * up + 2 * 13 * 0.8)) / 13, y = t < hit ? 0.8 + up * t - 6.5 * t * t : Math.max(size, size + 2.4 * (t - hit) - 6.5 * (t - hit) ** 2);
        return <mesh key={i} castShadow geometry={kit[0]} material={kit[i % 3 ? 1 : 2]} position={[Math.cos(a) * v * t * 0.75, y, 0.35 + Math.sin(a) * v * t * 0.62]} scale={size * Math.min(1, (1.9 - t) * 3)} />;
      })}
    </>
  );
};

const Digit: React.FC<{ n: 0 | 1 | 2; children?: React.ReactNode }> = ({ n, children }) => {
  const f = useCurrentFrame(), g = useMemo(() => (n === 2 ? rocket() : number(n ? "2" : "3")), [n]);
  const land = LAND[n], next = LAND[n + 1] ?? 1e6, y = go(f, [land - 15, land], [11, 0], (t) => t * t), after = f - land;
  if (f < land - 15 || f > next + 2) return null;
  const soft = after >= 0 ? 0.3 * Math.exp(-after / 5.5) * Math.cos(after * 0.62) : -0.1;
  const crush = go(f, [next - 2, next + 2], [0, 0.94], (t) => t);
  // It sees what comes and ducks.
  const duck = go(f, [next - 12, next - 3], [0, 0.13], inOut), flat = Math.min(0.97, Math.max(-0.2, soft + crush + duck));
  return (
    <group position-y={y} rotation-y={0.2 * Math.sin((f - land) * 0.05 - 0.4)} scale={[1 + flat * 0.42, 1 - flat, 1 + flat * 0.42]}>
      <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial color={[film.three, film.two, film.one][n]} roughness={0.16} clearcoat={1} clearcoatRoughness={0.04} envMapIntensity={n === 2 ? 0.55 : 0.85} /></mesh>
      {children}
    </group>
  );
};

/** What makes a rocket of the one: fins, a window, and fire. */
const Parts: React.FC = () => {
  const f = useCurrentFrame(), fin = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.1).quadraticCurveTo(0.62, 0.02, 0.86, -0.62).quadraticCurveTo(0.45, -0.3, 0, -0.34);
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 6, curveSegments: 20 }).translate(0, 0, -0.06);
  }, []);
  const pop = (d: number) => { const t = f - FINS - d; return t < 0 ? 0 : 1 - Math.exp(-t / 3.5) * Math.cos(t * 0.75); };
  const fire = go(f, [FIRE, FIRE + 8], [0, 1]) * (1 + 0.16 * Math.sin(f * 2.3) + 0.1 * Math.sin(f * 3.9)) * (1 + go(f, [GO, GO + 20], [0, 0.9]) - go(f, [WORDS - 20, WORDS + 10], [0, 0.8]));
  return (
    <group>
      {[1, -1].map((s) => <group key={s} position={[0.36 * s, 0.78, 0]} scale={[s * Math.max(0.001, pop(s > 0 ? 0 : 4)) * 1.15, Math.max(0.001, pop(s > 0 ? 0 : 4)) * 1.15, 1.15]}><mesh geometry={fin} castShadow><meshPhysicalMaterial color={film.fins} roughness={0.2} clearcoat={1} side={THREE.DoubleSide} /></mesh></group>)}
      <group position={[0, 1.5, 0.46]} scale={Math.max(0.001, pop(8))}>
        <mesh castShadow><torusGeometry args={[0.215, 0.062, 20, 48]} /><meshPhysicalMaterial color={film.fins} roughness={0.2} clearcoat={1} /></mesh>
        <mesh><circleGeometry args={[0.2, 48]} /><meshPhysicalMaterial color="#123dc9" roughness={0.05} clearcoat={1} /></mesh>
      </group>
      {fire > 0 ? [[0.44, 2.3, "#ff5a1f"], [0.31, 1.7, "#ffb01f"], [0.18, 1.1, "#fff3c0"]].map(([r, l, c], i) => (
        <mesh key={i} position={[0, -((l as number) * fire) / 2 + 0.06, 0.34 * i]} rotation-x={Math.PI} scale={[1, fire, 1]}><coneGeometry args={[r as number, l as number, 40]} /><meshBasicMaterial color={c as string} toneMapped={false} /></mesh>
      )) : null}
    </group>
  );
};

/** The rocket shakes, then leaves faster and faster, and in space it leans into its course. */
const flight = (f: number) => {
  const t = Math.max(0, f - GO), y = 0.0052 * t ** 2.36;
  return { y, lean: go(f, [WORDS - 22, WORDS + 26], [0, -0.62], inOut), shake: f > FIRE && f < GO + 30 ? 0.03 * Math.sin(f * 2.9) : 0 };
};
/** The camera goes along and gives the rocket its place in the picture. */
const height = (f: number) => flight(f).y * go(f, [GO, GO + 26], [0.25, 1], inOut);

const Smoke: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useMemo(() => [new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 })] as const, []);
  if (f < FIRE) return null;
  return (
    <>
      {Array.from({ length: 58 }, (_, i) => {
        const r = (k: string) => random(`m${k}${i}`), t = f - FIRE - r("t") * 26;
        if (t < 0) return null;
        const a = r("a") * Math.PI * 2, far = (1 - Math.exp(-t / 15)) * (0.9 + r("f") * 3.6), s = (1 - Math.exp(-t / 7)) * (0.3 + r("s") * 0.62) * Math.max(0, 1 - t / 74);
        return <mesh key={i} castShadow receiveShadow geometry={kit[0]} material={kit[1]} position={[Math.cos(a) * far, s * 0.7 + t * 0.008, 0.2 + Math.sin(a) * far * 0.8]} scale={Math.max(0.001, s)} />;
      })}
    </>
  );
};

const Clouds: React.FC = () => {
  const kit = useMemo(() => [new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 })] as const, []);
  return (
    <>
      {Array.from({ length: 13 }, (_, i) => {
        const r = (k: string) => random(`c${k}${i}`), side = i % 2 ? 1 : -1, near = i % 4 === 1;
        return (
          <group key={i} position={[side * (1.7 + r("x") * 1.9), 7.5 + i * 2.1, near ? 2.2 : -1.6 - r("z") * 2]} scale={0.62 + r("s") * 0.5}>
            {[[0, 0, 0.62], [0.72, -0.12, 0.46], [-0.7, -0.1, 0.5], [0.3, 0.34, 0.42], [1.2, -0.22, 0.28]].map(([x, y, s], k) => <mesh key={k} geometry={kit[0]} material={kit[1]} position={[x, y, 0]} scale={s} />)}
          </group>
        );
      })}
    </>
  );
};

const Studio: React.FC = () => {
  const { gl, scene } = useThree();
  useMemo(() => {
    const room = new THREE.Scene();
    room.background = new THREE.Color(0.52, 0.6, 0.72);
    const lamp = (w: number, h: number, at: [number, number, number], power: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
      m.position.set(...at);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    lamp(8, 2.6, [-2, 9, 8], 11);
    lamp(1.6, 10, [9, 2, 8], 7);
    lamp(1.4, 10, [-10, 2, 6], 6);
    scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, 0.012).texture;
  }, [gl, scene]);
  return null;
};

const Eye: React.FC = () => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera), up = height(f);
  // Every landing shakes the floor.
  const hit = LAND.reduce((a, l) => a + (f >= l ? 0.15 * Math.exp(-(f - l) / 4) * Math.cos((f - l) * 1.9) : 0), 0) + (f > FIRE && f < GO + 24 ? 0.035 * Math.sin(f * 3.3) : 0);
  camera.position.set(0.35 * Math.sin(f * 0.02), 2.35 + hit + up, 14.6 + go(f, [WORDS - 14, WORDS + 24], [0, 7.6], inOut));
  camera.lookAt(0, 1.92 + hit * 0.6 + up + go(f, [WORDS - 14, WORDS + 24], [0, -0.7], inOut), 0);
  return null;
};

export const Liftoff: React.FC = () => {
  const f = useCurrentFrame(), fly = flight(f), high = go(f, [GO + 8, WORDS + 4], [0, 1], (t) => t);
  const top = interpolateColors(high, [0, 0.5, 1], [film.sky[0], film.sky[1], film.sky[2]]), low = interpolateColors(high, [0, 0.5, 1], ["#bdeaff", film.sky[0], film.sky[1]]);
  const words: React.CSSProperties = { position: "absolute", width: "100%", textAlign: "center", top: 296, fontSize: 142, color: film.ink };
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${top}, ${low})`, fontFamily: FONT }}>
      <Audio src={staticFile("liftoff.m4a")} />
      <AbsoluteFill style={{ opacity: go(f, [GO + 26, WORDS], [0, 1], (t) => t) }}>
        {Array.from({ length: 90 }, (_, i) => {
          const s = 3 + random(`q${i}`) * 7, y = (random(`y${i}`) * 2200 + height(f) * (6 + s * 3.2)) % 2200 - 140;
          return <div key={i} style={{ position: "absolute", left: random(`x${i}`) * W, top: y, width: s, height: s + Math.min(60, Math.max(0, height(f) - height(f - 1)) * 60) * go(f, [WORDS, WORDS + 26], [1, 0]), borderRadius: s, background: "#fff" }} />;
        })}
      </AbsoluteFill>
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 27 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping }}>
        <Eye />
        <Studio />
        <hemisphereLight args={["#ffffff", film.floor, 0.7]} />
        <directionalLight castShadow position={[-4, 11, 7]} intensity={1.7} shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={9} shadow-camera-bottom={-5} shadow-radius={5} shadow-bias={-0.0006} shadow-normalBias={0.03} />
        <mesh receiveShadow position-y={-0.3}><cylinderGeometry args={[4.6, 4.6, 0.6, 128]} /><meshPhysicalMaterial color={film.floor} roughness={0.5} envMapIntensity={0.18} /></mesh>
        <Digit n={0} />
        <Digit n={1} />
        <group position={[fly.shake, fly.y, 0]} rotation-z={fly.lean}><Digit n={2}><Parts /></Digit></group>
        <Burst at={LAND[1]} colour={film.three} second="#ff8fc4" seed="a" />
        <Burst at={LAND[2]} colour={film.two} second="#ffffff" seed="b" />
        <Smoke />
        {f > GO ? <Clouds /> : null}
      </ThreeCanvas>
      {film.lines.map((t, i) => <Rise key={t} text={t} from={LAND[i] + 2} to={i < 2 ? LAND[i + 1] - 9 : FIRE - 4} style={words} />)}
      <Rise text={film.shout} from={WORDS} style={{ ...words, top: 268, fontSize: 246, fontStretch: "112%", color: "#fff" }} />
      <Rise text={film.name} from={WORDS + 14} style={{ ...words, top: 1430, fontSize: 176, color: "#ffd21f" }} />
      <Rise text={film.line} from={WORDS + 22} step={2} style={{ ...words, top: 1622, fontSize: 74, fontWeight: 650, letterSpacing: "-0.02em", color: "#fff" }} />
    </AbsoluteFill>
  );
};

