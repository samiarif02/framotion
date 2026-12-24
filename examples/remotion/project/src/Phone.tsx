// A phone app for Reels, TikTok and Shorts: messages burst out of the phone as balls, one tap, and they all go back in.
// Change the words, the signs on the balls and the colours here. Words stay inside what the apps leave free.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, interpolateColors, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { FONT, go, inOut, into, Rise } from "./kit";

const film = {
  one: "Your phone wants you.",
  two: ["Again.", "And again."],
  button: "Hush",
  quiet: "Quiet until 6 pm",
  name: "Hush",
  line: "One tap, one free hour",
  day: "#2fc46b",
  night: "#0d2b22",
  ink: "#07130d",
  paper: "#ffffff",
  moon: "#ffe27a",
  balls: [["#ff4b2b", "3"], ["#ffffff", "!"], ["#2447ff", "@"], ["#ffc91f", "1"], ["#ff8fc4", "9+"], ["#0b0f14", "?"], ["#ff4b2b", "+1"], ["#ffffff", "#"]] as [string, string][],
};

// The beats, in frames.
const TAP = 146, HOME = 190, NAME = 206, LAST = 300;
const W = 1080, H = 1920, COUNT = 46, EVERY = 2.6;

type Ball = { born: number; r: number; look: number; at: THREE.Vector3[]; turn: THREE.Quaternion[] };

/** Every ball at every frame until the tap, worked out once. The same on each computer: no real chance in it. */
const balls: Ball[] = (() => {
  const all = Array.from({ length: COUNT }, (_, i) => ({
    born: Math.round(i * EVERY) - 14, r: 0.25 + 0.2 * random(`r${i}`), look: i % film.balls.length,
    p: new THREE.Vector3((random(`x${i}`) - 0.5) * 0.7, 2.2 + random(`y${i}`) * 1.2, 0.2),
    v: new THREE.Vector3((random(`u${i}`) - 0.5) * 7.4, 2.2 + random(`v${i}`) * 4.4, 2.4 + random(`w${i}`) * 3.4),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(random(`a${i}`) - 0.5, -Math.PI / 2 + (random(`b${i}`) - 0.5), random(`c${i}`) - 0.5)),
    at: [] as THREE.Vector3[], turn: [] as THREE.Quaternion[],
  }));
  const PARTS = 6, dt = 1 / 30 / PARTS;
  for (let f = -14; f <= TAP; f++) {
    for (let s = 0; s < PARTS; s++) {
      const live = all.filter((b) => f >= b.born);
      for (const b of live) {
        b.v.y -= 14 * dt;
        b.p.addScaledVector(b.v, dt);
        const wall = (axis: "x" | "y" | "z", at: number, side: 1 | -1, keep: number) => {
          if ((b.p[axis] - at) * side < b.r) {
            b.p[axis] = at + side * b.r;
            if (b.v[axis] * side < 0) b.v[axis] *= -keep;
          }
        };
        const falling = b.v.y;
        wall("y", 0, 1, falling < -1.2 ? 0.58 : 0);
        wall("x", -2.35, 1, 0.6);
        wall("x", 2.35, -1, 0.6);
        wall("z", 4.4, -1, 0.5);
        if (f > b.born + 8) wall("z", 0.32, 1, 0.5);
        if (b.p.y <= b.r + 0.002) b.v.multiply(new THREE.Vector3(0.992, 1, 0.992));
        const axis = new THREE.Vector3(b.v.z, 0, -b.v.x), speed = axis.length();
        if (speed > 0.01) b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.normalize(), (speed * dt) / b.r));
      }
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const [a, b] = [live[i], live[j]], gap = b.p.clone().sub(a.p), far = gap.length(), want = a.r + b.r;
        if (far >= want || far === 0) continue;
        gap.divideScalar(far);
        a.p.addScaledVector(gap, -(want - far) / 2);
        b.p.addScaledVector(gap, (want - far) / 2);
        const push = b.v.clone().sub(a.v).dot(gap);
        if (push < 0) {
          a.v.addScaledVector(gap, push * 0.75);
          b.v.addScaledVector(gap, -push * 0.75);
        }
      }
    }
    if (f >= 0) for (const b of all) {
      b.at.push(b.p.clone());
      b.turn.push(b.q.clone());
    }
  }
  return all.map(({ born, r, look, at, turn }) => ({ born, r, look, at, turn }));
})();

const sign = ([colour, text]: [string, string]) => {
  const e = document.createElement("canvas");
  e.width = 1024;
  e.height = 512;
  const x = e.getContext("2d")!;
  x.fillStyle = colour;
  x.fillRect(0, 0, 1024, 512);
  x.fillStyle = ["#ffffff", "#ffc91f", "#ff8fc4"].includes(colour) ? film.ink : "#ffffff";
  x.font = `850 ${text.length > 1 ? 150 : 210}px ${FONT}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  [256, 768].forEach((at) => x.fillText(text, at, 268));
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** What the phone shows: a number that grows and one button, later the moon. */
const screen = (count: number, press: number, dark: number) => {
  const e = document.createElement("canvas");
  e.width = 620;
  e.height = 1320;
  const x = e.getContext("2d")!;
  x.fillStyle = dark > 0.5 ? "#06140f" : film.paper;
  x.fillRect(0, 0, 620, 1320);
  x.textAlign = "center";
  if (dark > 0.5) {
    x.fillStyle = film.moon;
    x.beginPath();
    x.arc(310, 520, 150 * dark, 0, 7);
    x.fill();
    x.fillStyle = "#06140f";
    x.beginPath();
    x.arc(310 + 74, 520 - 46, 128 * dark, 0, 7);
    x.fill();
    x.fillStyle = "#ffffff";
    x.font = `700 58px ${FONT}`;
    x.fillText(film.quiet, 310, 830);
  } else {
    x.fillStyle = film.ink;
    x.font = `850 ${count > 99 ? 250 : 300}px ${FONT}`;
    x.fillText(String(count), 310, 560);
    x.font = `650 52px ${FONT}`;
    x.fillText("new messages", 310, 650);
    const s = 1 - press * 0.09;
    x.translate(310, 1040);
    x.scale(s, s);
    x.fillStyle = press > 0.4 ? film.day : film.ink;
    x.beginPath();
    x.roundRect(-240, -110, 480, 220, 110);
    x.fill();
    x.fillStyle = "#ffffff";
    x.font = `850 116px ${FONT}`;
    x.fillText(film.button, 0, 40);
  }
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

const rounded = (w: number, h: number, r: number) => {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b).lineTo(a - r, -b).absarc(a - r, -b + r, r, -Math.PI / 2, 0, false).lineTo(a, b - r).absarc(a - r, b - r, r, 0, Math.PI / 2, false)
    .lineTo(-a + r, b).absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false).lineTo(-a, -b + r).absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

const Phone: React.FC<{ dark: number }> = ({ dark }) => {
  const f = useCurrentFrame(), loud = f < TAP;
  const count = Math.min(217, 12 + Math.floor(Math.max(0, f) * 1.4)), press = go(f, [TAP - 5, TAP - 1], [0, 1]) - go(f, [TAP + 3, TAP + 12], [0, 1]);
  const map = useMemo(() => screen(count, press, dark), [count, press, dark]);
  const [body, glass] = useMemo(() => {
    const g = new THREE.ShapeGeometry(rounded(1.9, 4.05, 0.26), 24), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.9 + 0.5, p.getY(i) / 4.05 + 0.5);
    return [new THREE.ExtrudeGeometry(rounded(2.06, 4.21, 0.33), { depth: 0.2, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 6, curveSegments: 24 }), g];
  }, []);
  // It kicks back each time something leaves it.
  const kick = loud ? 0.05 * Math.sin(f * 2.2) : 0.12 * Math.exp(-((f - HOME) ** 2) / 60) + (f > HOME ? 0.05 * Math.exp(-(f - HOME) / 8) * Math.sin(f - HOME) : 0);
  return (
    <group position={[loud ? 0.018 * Math.sin(f * 3.1) : 0, 2.2, -0.1]} rotation={[-0.09 - kick * 0.35, go(f, [HOME, LAST], [0, -0.16], (t) => t), loud ? 0.02 * Math.sin(f * 2.7) : 0]}>
      <mesh geometry={body} castShadow position-z={-0.22}><meshStandardMaterial color="#14181a" roughness={0.35} metalness={0.4} /></mesh>
      <mesh geometry={glass} position-z={0.022}><meshBasicMaterial map={map} toneMapped={false} /></mesh>
    </group>
  );
};

const Balls: React.FC = () => {
  const f = useCurrentFrame(), signs = useMemo(() => film.balls.map(sign), []);
  return (
    <>
      {balls.map((b, i) => {
        if (f < b.born) return null;
        // After the tap time runs backwards, each ball on its own clock, into the phone.
        const back = go(f, [TAP + 2 + (i % 9), HOME - 4 + (i % 9) * 0.6], [0, 1], (t) => t * t * (3 - 2 * t)), born = Math.max(0, b.born);
        const at = f <= TAP ? f : TAP + (born - TAP) * back, low = Math.floor(at), k = at - low;
        if (back >= 1) return null;
        const p = b.at[low].clone().lerp(b.at[Math.min(TAP, low + 1)], k);
        p.lerp(new THREE.Vector3(0, 2.3, 0), into(back));
        const s = Math.min(1, (f - b.born + 2) / 6) * (1 - into(Math.max(0, back * 1.25 - 0.25)));
        return (
          <mesh key={i} castShadow receiveShadow position={p} quaternion={b.turn[low]} scale={b.r * s}>
            <sphereGeometry args={[1, 40, 28]} />
            <meshStandardMaterial map={signs[b.look]} roughness={0.32} />
          </mesh>
        );
      })}
    </>
  );
};

const eye = (f: number) => {
  const shake = f < TAP ? 0.012 : 0;
  return [go(f, [0, TAP], [0.7, -0.5], (t) => t) * (1 - go(f, [TAP, HOME], [0, 1], inOut)) + shake * Math.sin(f * 2), 3.6 - go(f, [TAP, HOME], [0, 0.6], inOut), 13.9 - go(f, [NAME - 20, LAST], [0, 0.7], inOut)] as const;
};
const LOOK = [0, 3.3, 0] as const;

const Eye: React.FC = () => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera);
  camera.position.set(...eye(f));
  camera.lookAt(...LOOK);
  return null;
};

/** Where the button of the phone stands in the picture, so the finger always meets it. */
const button = (f: number) => {
  const lens = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
  lens.position.set(...eye(f));
  lens.lookAt(...LOOK);
  lens.updateMatrixWorld();
  const p = new THREE.Vector3(0, 1.03, 0).project(lens);
  return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
};

export const PhoneFilm: React.FC = () => {
  const f = useCurrentFrame(), dark = go(f, [HOME - 22, HOME + 4], [0, 1], inOut), ground = interpolateColors(dark, [0, 1], [film.day, film.night]);
  const touch = go(f, [TAP - 26, TAP - 4], [0, 1], inOut), gone = go(f, [TAP + 2, TAP + 16], [0, 1]);
  const words: React.CSSProperties = { position: "absolute", left: 72, width: 940, top: 292, fontSize: 150 };
  return (
    <AbsoluteFill style={{ background: ground, fontFamily: FONT }}>
      <Audio src={staticFile("phone.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 34 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping }}>
        <Eye />
        <hemisphereLight args={["#ffffff", ground, 1.7 - dark * 0.7]} />
        <directionalLight castShadow position={[-5, 11, 8]} intensity={1.9 - dark * 1.1} shadow-mapSize={[2048, 2048]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={9} shadow-camera-bottom={-5} shadow-radius={6} shadow-bias={-0.0006} shadow-normalBias={0.03} />
        <mesh receiveShadow rotation-x={-Math.PI / 2}><planeGeometry args={[80, 80]} /><shadowMaterial color="#04361a" opacity={0.42} /></mesh>
        <Phone dark={dark} />
        <Balls />
      </ThreeCanvas>
      <Rise text={film.one} from={-8} to={64} style={{ ...words, color: film.ink }} />
      {film.two.map((t, i) => <Rise key={t} text={t} from={78 + i * 7} to={TAP - 10} style={{ ...words, top: words.top as number + i * 144, color: film.ink }} />)}
      {touch > 0 && gone < 1 ? <div style={{ position: "absolute", left: button(f)[0] - 62, top: button(f)[1] - 62 + (1 - touch) * 700, width: 124, height: 124, borderRadius: 62, background: "#ffffffb0", border: `8px solid ${film.ink}`, boxSizing: "border-box", transform: `scale(${1 + gone * 1.6 - 0.25 * go(f, [TAP - 5, TAP], [0, 1])})`, opacity: 1 - gone }} /> : null}
      <Rise text={film.name} from={NAME} style={{ position: "absolute", width: "100%", textAlign: "center", top: 286, fontSize: 300, fontStretch: "125%", color: film.paper }} />
      <Rise text={film.line} from={NAME + 12} step={2} style={{ position: "absolute", width: "100%", textAlign: "center", top: 610, fontSize: 64, fontWeight: 650, letterSpacing: "-0.02em", color: film.moon }} />
    </AbsoluteFill>
  );
};
