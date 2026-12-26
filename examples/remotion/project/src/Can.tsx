// A product for Reels, TikTok and Shorts: one can, three flavours, and with each of them the whole world changes.
// Change the name, the flavours and the colours here. The label is drawn in label(); put your own picture there if you have one.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { fit, FONT, go, inOut, into, out, Rise } from "./kit";

type Flavour = { word: string; ground: string; label: string; second: string; ink: string; fruit: "slice" | "cherry"; rind: string; flesh: string };
const film = {
  name: "Pow",
  line: "Three ways to wake up",
  small: "sparkling, 330 ml",
  ink: "#1a0b12",
  flavours: [
    { word: "Lemon", ground: "#ffcf1a", label: "#ff5b2e", second: "#fff3c4", ink: "#ffffff", fruit: "slice", rind: "#ffb300", flesh: "#ffe45c" },
    { word: "Cherry", ground: "#ff86b8", label: "#c4002f", second: "#ffd3e4", ink: "#ffffff", fruit: "cherry", rind: "#d4002c", flesh: "#d4002c" },
    { word: "Lime", ground: "#18c98b", label: "#0b2fd6", second: "#c9ffe0", ink: "#ffffff", fruit: "slice", rind: "#2b9e1f", flesh: "#c4f06a" },
  ] as Flavour[],
};

// When each flavour begins, and when all three stand together.
const TURNS = [0, 78, 156], ALL = 232;
const W = 1080, H = 1920;

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  draw(e.getContext("2d")!);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};

const label = (k: Flavour) => paint(2048, 1180, (x) => {
  x.fillStyle = k.label;
  x.fillRect(0, 0, 2048, 1180);
  // The name goes round twice, on a band that climbs.
  for (const at of [0, 1024]) {
    x.save();
    x.translate(at + 512, 560);
    x.rotate(-0.16);
    x.fillStyle = k.second;
    x.beginPath();
    x.ellipse(0, 0, 440, 330, 0, 0, 7);
    x.fill();
    x.fillStyle = k.label;
    x.font = `900 356px ${FONT}`;
    x.textAlign = "center";
    x.letterSpacing = "-18px";
    const small = Math.min(1, 780 / x.measureText(film.name).width);
    x.scale(small, small);
    x.fillText(film.name, -6, 116 / (0.5 + small / 2));
    x.restore();
    x.fillStyle = k.ink;
    x.font = `750 82px ${FONT}`;
    x.textAlign = "center";
    x.fillText(k.word, at + 512, 1040);
    x.font = `650 46px ${FONT}`;
    x.fillText(film.small, at + 512, 1108);
  }
});

/** A slice of fruit seen from the front. */
const slice = (k: Flavour) => paint(512, 512, (x) => {
  const disc = (r: number, c: string) => { x.fillStyle = c; x.beginPath(); x.arc(256, 256, r, 0, 7); x.fill(); };
  disc(256, k.rind);
  disc(232, "#fffbe6");
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, b = ((i + 1) / 9) * Math.PI * 2, m = (a + b) / 2, gap = 0.055;
    x.fillStyle = k.flesh;
    x.beginPath();
    x.moveTo(256 + Math.cos(m) * 24, 256 + Math.sin(m) * 24);
    x.arc(256, 256, 210, a + gap, b - gap);
    x.closePath();
    x.fill();
  }
});

const RADIUS = 0.66;
const Can: React.FC<{ flavour: number; wet?: boolean }> = ({ flavour, wet = true }) => {
  const { skin, metal, ring } = useMemo(() => {
    const pt = (r: number, y: number) => new THREE.Vector2(r, y);
    const top = [pt(RADIUS, 1.02), pt(0.655, 1.09), pt(0.6, 1.2), pt(0.555, 1.28), pt(0.565, 1.31), pt(0.555, 1.335), pt(0.53, 1.33), pt(0.51, 1.26), pt(0.0, 1.25)];
    const low = [pt(0, -1.2), pt(0.46, -1.21), pt(0.5, -1.25), pt(0.53, -1.24), pt(0.6, -1.13), pt(0.65, -1.05), pt(RADIUS, -1.0)];
    return {
      skin: film.flavours.map(label),
      metal: [new THREE.LatheGeometry(top, 96), new THREE.LatheGeometry(low, 96)],
      ring: new THREE.TorusGeometry(0.115, 0.028, 12, 40),
    };
  }, []);
  const drops = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, transparent: true, opacity: 0.34, clearcoat: 1, envMapIntensity: 1.6 }), 230), d = new THREE.Object3D();
    for (let i = 0; i < 230; i++) {
      const a = random(`a${i}`) * Math.PI * 2, y = -0.98 + random(`y${i}`) * 1.98, r = 0.008 + 0.034 * random(`r${i}`) ** 3 + (i % 11 === 0 ? 0.014 : 0);
      d.position.set(Math.sin(a) * RADIUS, y, Math.cos(a) * RADIUS);
      d.rotation.set(0, a, 0);
      d.scale.set(r, r * (1 + random(`l${i}`) * 0.5), r * 0.55);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    return m;
  }, []);
  const steel = <meshPhysicalMaterial color="#dfe3ea" metalness={1} roughness={0.22} side={THREE.DoubleSide} />;
  return (
    <group>
      <mesh castShadow receiveShadow rotation-y={-Math.PI / 2}><cylinderGeometry args={[RADIUS, RADIUS, 2.02, 128, 1, true]} /><meshPhysicalMaterial map={skin[flavour]} roughness={0.24} metalness={0.25} clearcoat={0.9} clearcoatRoughness={0.12} /></mesh>
      {metal.map((g, i) => <mesh key={i} geometry={g} castShadow>{steel}</mesh>)}
      <mesh geometry={ring} position={[0, 1.275, 0.16]} rotation-x={Math.PI / 2} scale={[1, 1.35, 1]}>{steel}</mesh>
      {wet ? <primitive object={drops} /> : null}
    </group>
  );
};

/** Fruit around the can: it pops out from behind it, floats, and is thrown away when the next one comes. */
const Fruit: React.FC<{ n: number }> = ({ n }) => {
  const f = useCurrentFrame(), k = film.flavours[n], from = TURNS[n], to = TURNS[n + 1] ?? ALL, map = useMemo(() => slice(k), [k]);
  if (f < from || f > to + 14) return null;
  const side = <meshPhysicalMaterial color={k.rind} roughness={0.5} clearcoat={0.4} />, front = <meshPhysicalMaterial map={map} roughness={0.35} clearcoat={0.7} />;
  return (
    <>
      {Array.from({ length: 13 }, (_, i) => {
        const r = (s: string) => random(`${s}${n}-${i}`), a = i * 2.4 + r("a") * 0.5, far = 1.02 + r("f") * 0.95, deep = i % 3 === 0 ? 1.35 : -0.5 - r("z") * 1.5;
        const come = go(f, [from + 2 + (i % 5) * 1.6, from + 24 + (i % 5) * 1.6], [0, 1], out), leave = go(f, [to - 4, to + 12], [0, 1], into);
        const reach = come * (1 + leave * 2.6), size = (0.23 + r("s") * 0.17) * Math.min(1, come * 1.5);
        const p: [number, number, number] = [Math.cos(a) * far * reach, 0.05 + Math.sin(a) * far * 1.75 * reach + 0.09 * Math.sin(f * 0.07 + i), deep * come];
        const turn: [number, number, number] = [r("x") * 6 + f * 0.024 * (r("u") - 0.3), r("y") * 6 + f * 0.036 * (r("v") - 0.4) + leave * 5, r("w") * 6 + f * 0.012];
        return (
          <group key={i} position={p} rotation={k.fruit === "slice" ? [Math.PI / 2 + (r("x") - 0.5) * 1.5, turn[1], (r("w") - 0.5) * 1.5 + f * 0.012] : turn} scale={size}>
            {k.fruit === "slice"
              ? <mesh castShadow><cylinderGeometry args={[1, 1, 0.26, 64]} />{React.cloneElement(side, { attach: "material-0" })}{React.cloneElement(front, { attach: "material-1" })}{React.cloneElement(front, { attach: "material-2" })}</mesh>
              : <>
                  {[-0.62, 0.62].map((x) => <mesh key={x} castShadow position={[x, -0.4, x * 0.2]}><sphereGeometry args={[0.62, 48, 32]} /><meshPhysicalMaterial color={k.rind} roughness={0.12} clearcoat={1} clearcoatRoughness={0.03} /></mesh>)}
                  {[-1, 1].map((s) => <mesh key={s} castShadow><tubeGeometry args={[new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.62 * s, 0.12, 0.12 * s), new THREE.Vector3(0.5 * s, 1, 0), new THREE.Vector3(0, 1.45, 0)), 20, 0.045, 8]} /><meshStandardMaterial color="#3c7a1c" roughness={0.6} /></mesh>)}
                </>}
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
    room.background = new THREE.Color(0.5, 0.5, 0.5);
    const lamp = (w: number, h: number, at: [number, number, number], power: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
      m.position.set(...at);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    lamp(2.4, 14, [-8, 1, 5], 9);
    lamp(1, 14, [8, 1, 4], 7);
    lamp(8, 4, [0, 10, 3], 6);
    lamp(3, 14, [7, 0, -6], 0.1);
    scene.environment = new THREE.PMREMGenerator(gl).fromScene(room, 0.01).texture;
  }, [gl, scene]);
  return null;
};

const Eye: React.FC = () => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera), k = go(f, [ALL - 6, ALL + 26], [0, 1], inOut);
  camera.position.set(0.5 * Math.sin(f * 0.018) * (1 - k), 0.35 + 0.35 * k, 10.2 + 8.6 * k - 0.0035 * f);
  camera.lookAt(0, 0.05 + 0.2 * k, 0);
  return null;
};

export const size = { durationInFrames: 306, fps: 30, width: 1080, height: 1920 };
const CanFilm: React.FC = () => {
  const f = useCurrentFrame(), n = TURNS.filter((t) => t <= f).length - 1, since = f - TURNS[n], end = go(f, [ALL, ALL + 26], [0, 1], out);
  // At every change it jumps, turns round fast, and lands in the new flavour.
  const jump = n > 0 ? 0.62 * Math.sin(Math.min(1, since / 17) * Math.PI) : 0;
  const land = since > 17 && n > 0 ? 0.075 * Math.exp(-(since - 17) / 5) * Math.cos((since - 17) * 0.8) : 0;
  // The label sways, but always comes back to us.
  const spin = 0.3 * Math.sin(f * 0.042 - 0.9) * (1 - end) + TURNS.slice(1).reduce((a, t) => a + go(f, [t - 7, t + 20], [0, Math.PI * 2], inOut), 0) + go(f, [ALL - 6, ALL + 24], [0, Math.PI * 2], inOut);
  const first = go(f, [-4, 16], [-4.4, 0], out);
  return (
    <AbsoluteFill style={{ background: film.flavours[0].ground, fontFamily: FONT, overflow: "hidden" }}>
      <Audio src={staticFile("can.m4a")} />
      {film.flavours.map((k, i) => {
        if (i > n) return null;
        const open = i === 0 ? 1 : go(f, [TURNS[i], TURNS[i] + 17], [0, 1], inOut);
        const up = go(f, [TURNS[i] + 3, TURNS[i] + 22], [0, 1], out), away = go(f, [ALL - 6, ALL + 8], [0, 1], into);
        return (
          <AbsoluteFill key={k.word} style={{ background: k.ground, clipPath: open < 1 ? `circle(${open * 118}% at 50% 52%)` : undefined }}>
            {/* The word is as wide as the picture and stands behind the can, three times. */}
            {[0, 1, 2].map((r) => (
              <div key={r} style={{ position: "absolute", left: 0, right: 0, top: 300 + r * 452, height: 440, overflow: "hidden" }}>
                <svg viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ width: "100%", height: "100%", transform: `translateY(${((1 - go(f, [TURNS[i] + 3 + r * 3, TURNS[i] + 22 + r * 3], [0, 1], out)) - away) * 105}%)` }}>
                  <text x={500} y={286} textAnchor="middle" textLength={950} lengthAdjust="spacingAndGlyphs" fontFamily={FONT} fontWeight={900} fontSize={384} fill={r === 1 ? k.second : k.label} opacity={up > 0 ? 1 : 0}>{k.word.toUpperCase()}</text>
                </svg>
              </div>
            ))}
          </AbsoluteFill>
        );
      })}
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 24 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping }}>
        <Eye />
        <Studio />
        <directionalLight castShadow position={[-4, 7, 6]} intensity={1.5} shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-radius={6} shadow-bias={-0.0005} shadow-normalBias={0.02} />
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={-1.255}><planeGeometry args={[40, 40]} /><shadowMaterial color="#000000" opacity={0.24 * end} /></mesh>
        <group position={[0, first + jump, 0]} rotation={[0.1 * (1 - end), spin, 0.13 * Math.sin(f * 0.045) * (1 - end)]} scale={[1 + land, 1 - land, 1 + land]}><Can flavour={n} /></group>
        {[0, 1].map((i) => {
          const at = go(f, [ALL + 2 + i * 5, ALL + 17 + i * 5], [4.2, 0], (t) => t * t), after = f - ALL - 17 - i * 5, hop = after > 0 ? 0.2 * Math.exp(-after / 5) * Math.abs(Math.sin(after * 0.42)) : 0;
          return f > ALL ? <group key={i} position={[i ? 1.46 : -1.46, at + hop, -0.12]} rotation-y={i ? -0.16 : 0.16}><Can flavour={i} wet={false} /></group> : null;
        })}
        {film.flavours.map((_, i) => <Fruit key={i} n={i} />)}
      </ThreeCanvas>
      <Rise text={film.name} from={ALL + 14} style={{ position: "absolute", width: "100%", textAlign: "center", top: 350, fontSize: fit(film.name.split(" "), 340, 1010, 0.86), fontStretch: "125%", color: film.ink }} />
      <Rise text={film.line} from={ALL + 26} step={2} style={{ position: "absolute", width: "100%", textAlign: "center", top: 1352, fontSize: 88, fontWeight: 750, color: film.ink }} />
    </AbsoluteFill>
  );
};
export default CanFilm;
