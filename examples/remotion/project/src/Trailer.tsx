// Director style: a trailer in cinema format, cut in five shots. A train crosses red dunes under a huge sun.
// Change the title, the lines and the colours here. Each shot is a place for the camera; reorder them as you like.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { fit, FONT, go, out } from "./kit";

const film = {
  title: ["LAST", "TRAIN", "OUT"],
  lines: ["Nobody was meant to be on it.", "Everybody was.", "It does not stop."],
  by: "A film by your name",
  when: "This winter",
  high: "#2a1a5e",
  mid: "#e2436b",
  low: "#ffb03b",
  sun: "#fff0b8",
  sand: "#c4472b",
  far: "#f07a45",
  train: "#141124",
  lamp: "#ffd27a",
  paper: "#fff3dc",
};

// The cuts, in frames.
const CUTS = [0, 84, 138, 186, 246], LAST = 348;
const W = 1920, H = 1080, BAR = 138;

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  draw(e.getContext("2d")!);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Smooth hills from a few waves. The valley in the middle stays low, there lies the track. */
const hill = (x: number, z: number) => {
  const wave = Math.sin(x * 0.11 + z * 0.05) * 1.6 + Math.sin(x * 0.047 - z * 0.13 + 2) * 2.2 + Math.sin(x * 0.23 + z * 0.19 + 4) * 0.55;
  const away = Math.min(1, Math.max(0, (Math.abs(z) - 2.2) / 12));
  // On the side of the camera the hills stay low, so that nothing hides the train.
  return (wave + 2.4) * away * away * (3 - 2 * away) * (z > 0 ? 0.3 : 1) - 0.02;
};

const Dunes: React.FC = () => {
  const g = useMemo(() => {
    const p = new THREE.PlaneGeometry(240, 150, 480, 300).rotateX(-Math.PI / 2), a = p.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i);
      // Fine ripples, as wind leaves them.
      a.setY(i, hill(x, z) + 0.035 * Math.sin(x * 2.6 + Math.sin(z * 0.5) * 2 + z * 1.2) * Math.min(1, Math.abs(z) / 5));
    }
    p.computeVertexNormals();
    return p;
  }, []);
  return <mesh geometry={g} receiveShadow castShadow><meshStandardMaterial color={film.sand} roughness={1} /></mesh>;
};

const CARS = 9, LONG = 3.5;
const Train: React.FC<{ x: number }> = ({ x }) => {
  const f = useCurrentFrame();
  const windows = useMemo(() => paint(1024, 160, (c) => {
    c.fillStyle = film.train;
    c.fillRect(0, 0, 1024, 160);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i === 4 ? "#ffe7ab" : film.lamp;
      c.beginPath();
      c.roundRect(48 + i * 136, 26, 104, 92, 14);
      c.fill();
    }
    // Someone sits at the fifth window.
    c.fillStyle = film.train;
    c.beginPath();
    c.arc(48 + 4 * 136 + 54, 70, 19, 0, 7);
    c.fill();
    c.fillRect(48 + 4 * 136 + 26, 92, 58, 40);
  }), []);
  const puff = useMemo(() => paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 4, 128, 128, 126);
    g.addColorStop(0, "rgba(255,226,206,.85)");
    g.addColorStop(0.55, "rgba(255,200,176,.42)");
    g.addColorStop(1, "rgba(255,180,150,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  }), []);
  const body = <meshStandardMaterial color={film.train} roughness={0.45} metalness={0.35} />;
  return (
    <group position={[x, 0.12, 0]}>
      {Array.from({ length: CARS }, (_, i) => {
        const at = -i * (LONG + 0.16), shake = 0.012 * Math.sin(f * 1.7 + i * 2);
        return (
          <group key={i} position={[at, shake, 0]}>
            <mesh castShadow position={[0, 0.72, 0]}><boxGeometry args={[LONG, 0.84, 0.92]} />{body}</mesh>
            <mesh castShadow position={[0, 1.13, 0]} scale={[0.36, 1, 1]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.46, 0.46, LONG, 24]} />{body}</mesh>
            {i > 0 ? [1, -1].map((s) => (
              <mesh key={s} position={[0, 0.82, s * 0.466]} rotation-y={s > 0 ? 0 : Math.PI}><planeGeometry args={[LONG * 0.96, 0.5]} /><meshBasicMaterial map={windows} toneMapped={false} /></mesh>
            )) : null}
            {[-1.25, -0.8, 0.8, 1.25].map((w) => <mesh key={w} castShadow position={[w, 0.16, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.17, 0.17, 0.86, 20]} />{body}</mesh>)}
          </group>
        );
      })}
      <mesh castShadow position={[LONG / 2 + 0.24, 0.6, 0]}><boxGeometry args={[0.62, 0.6, 0.88]} />{body}</mesh>
      <mesh castShadow position={[0.9, 1.5, 0]}><cylinderGeometry args={[0.17, 0.12, 0.5, 20]} />{body}</mesh>
      <mesh position={[LONG / 2 + 0.57, 0.66, 0]} rotation-y={Math.PI / 2}><circleGeometry args={[0.15, 32]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      <pointLight position={[LONG / 2 + 1.6, 0.9, 0]} intensity={34} distance={16} color={film.lamp} />
      {Array.from({ length: 34 }, (_, i) => {
        // Smoke: every puff is born at the chimney, stays behind and grows.
        const age = (f * 0.5 + i) % 34, k = age / 34;
        return (
          <sprite key={i} position={[0.9 - age * 0.62, 1.82 + Math.sqrt(age) * 0.36 + random(`s${i}`) * 0.2, (random(`z${i}`) - 0.5) * 0.7 * k]} scale={0.6 + k * 3.4}>
            <spriteMaterial map={puff} rotation={random(`r${i}`) * 6 + k} transparent opacity={0.8 * (1 - k)} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

const Track: React.FC = () => (
  <>
    {[-0.38, 0.38].map((z) => <mesh key={z} position={[0, 0.1, z]}><boxGeometry args={[240, 0.07, 0.06]} /><meshStandardMaterial color="#7b4a48" metalness={0.8} roughness={0.3} /></mesh>)}
    <Many n={300} at={(i) => [-120 + i * 0.8, 0.04, 0]} size={[0.26, 0.08, 1.3]} />
    <Many n={34} at={(i) => [-119 + i * 7, 1.9, -1.75]} size={[0.1, 3.8, 0.1]} />
    <Many n={34} at={(i) => [-119 + i * 7, 3.45, -1.75]} size={[0.08, 0.08, 1.1]} />
  </>
);

const Many: React.FC<{ n: number; at: (i: number) => [number, number, number]; size: [number, number, number] }> = ({ n, at, size }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: "#2c1a2e", roughness: 0.9 }), n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(...at(i));
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <primitive object={mesh} />;
};

type Shot = { eye: number[]; look: number[]; fov: number; train: number; sun: [number, number, number, number]; roll?: number };
/** What each shot sees at its own time `t` (0 to 1). */
const shot = (f: number): Shot & { n: number; t: number } => {
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]);
  const mix = (a: number, b: number) => a + (b - a) * t;
  const all: Shot[] = [
    // Far away: a small train before a large sun.
    { eye: [0, 4.6, 46], look: [0, mix(6.6, 7.2), 0], fov: mix(25, 23.4), train: mix(-9, 21), sun: [0, 9.5, -62, 13] },
    // Beside the windows, at its speed, a little slower.
    { eye: [mix(1.5, -2.6), 1.25, 3.7], look: [mix(0.9, -3.0), 0.98, 0], fov: 38, train: 10, sun: [-22, 7, -60, 8], roll: 0.02 },
    // It comes straight at us.
    { eye: [21, 0.62, 1.25], look: [0, 1.25, 0.1], fov: 24, train: mix(-26, 14.5), sun: [-62, 6.5, 0, 11] },
    // From above: a dark line through the red.
    { eye: [mix(-7, 5), 25, 7], look: [mix(-4, 8), 0, -0.6], fov: 34, train: mix(1, 23), sun: [-40, 9, -50, 4], roll: mix(-0.34, -0.24) },
    // The title stands in the sun and the train runs through under it.
    { eye: [0, 3.4, 40], look: [0, mix(6.2, 6.5), 0], fov: mix(26, 24), train: mix(-24, 44), sun: [0, 8.6, -62, mix(15.5, 17)] },
  ];
  return { ...all[n], n, t };
};

const Eye: React.FC<{ s: Shot }> = ({ s }) => {
  const f = useCurrentFrame(), camera = useThree((x) => x.camera) as THREE.PerspectiveCamera;
  // A hand holds the camera.
  const h = (k: number) => 0.018 * (Math.sin(f * 0.13 + k * 7) + 0.6 * Math.sin(f * 0.31 + k * 3));
  camera.position.set(s.eye[0] + h(1), s.eye[1] + h(2), s.eye[2]);
  camera.up.set(Math.sin(s.roll ?? 0), Math.cos(s.roll ?? 0), 0);
  camera.lookAt(s.look[0] + h(3), s.look[1] + h(4), s.look[2]);
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  return null;
};

const Sky: React.FC<{ s: Shot }> = ({ s }) => {
  const sky = useMemo(() => paint(16, 1024, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 1024);
    [[0, film.high], [0.3, "#7a2a72"], [0.42, film.mid], [0.485, film.far], [0.5, film.low], [1, film.far]].forEach(([k, c]) => g.addColorStop(k as number, c as string));
    x.fillStyle = g;
    x.fillRect(0, 0, 16, 1024);
  }), []);
  const glow = useMemo(() => paint(512, 512, (x) => {
    const g = x.createRadialGradient(256, 256, 20, 256, 256, 256);
    g.addColorStop(0, "rgba(255,226,150,.95)");
    g.addColorStop(0.4, "rgba(255,180,90,.42)");
    g.addColorStop(1, "rgba(255,120,80,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 512);
  }), []);
  const [x, y, z, r] = s.sun, turn = Math.atan2(s.eye[0] - x, s.eye[2] - z);
  return (
    <>
      <mesh position={[s.eye[0], 0, s.eye[2]]}><sphereGeometry args={[150, 48, 48]} /><meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} toneMapped={false} depthWrite={false} /></mesh>
      <group position={[x, y, z]} rotation-y={turn}>
        <mesh renderOrder={1}><planeGeometry args={[r * 6.4, r * 6.4]} /><meshBasicMaterial map={glow} transparent fog={false} toneMapped={false} depthWrite={false} /></mesh>
        <mesh position-z={0.5} renderOrder={2}><circleGeometry args={[r, 96]} /><meshBasicMaterial color={film.sun} fog={false} toneMapped={false} /></mesh>
      </group>
    </>
  );
};

const Title: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 236, display: "flex", justifyContent: "center", gap: 58, fontFamily: FONT, fontWeight: 900, fontStretch: "62%", fontSize: fit(film.title.join("").replace(/[MW]/gi, "MM"), 262, 1700, 0.54), lineHeight: 1, color: film.train, letterSpacing: `${go(f, [from, LAST], [0.05, 0.085], (t) => t)}em` }}>
      {film.title.map((w, i) => {
        const k = go(f, [from + i * 9, from + i * 9 + 26], [0, 1], out);
        return <span key={i} style={{ opacity: Math.min(1, k * 1.6), filter: `blur(${(1 - k) * 22}px)`, transform: `scale(${1.22 - 0.22 * k})` }}>{w}</span>;
      })}
    </div>
  );
};

export const size = { durationInFrames: 348, fps: 30, width: 1920, height: 1080 };
const Trailer: React.FC = () => {
  const f = useCurrentFrame(), s = shot(f), since = f - CUTS[s.n], line = film.lines[s.n - 0];
  const says = s.n === 0 ? [30, 80] : s.n === 1 ? [10, 50] : s.n === 3 ? [12, 56] : null;
  const text = s.n === 3 ? film.lines[2] : line;
  const dark = Math.max(go(f, [0, 12], [1, 0]), go(f, [CUTS[4] - 5, CUTS[4]], [0, 1]) * (f < CUTS[4] ? 1 : 0), f >= CUTS[4] ? go(f, [CUTS[4], CUTS[4] + 14], [1, 0]) : 0);
  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: FONT }}>
      <Audio src={staticFile("trailer.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: s.fov, near: 0.1, far: 400 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }} onCreated={({ scene }) => { scene.fog = new THREE.Fog(film.far, 26, 108); }}>
        <Eye s={s} />
        <Sky s={s} />
        <hemisphereLight args={["#c04a86", "#ff9a55", 1.15]} />
        <directionalLight castShadow position={[s.sun[0] * 0.5 + s.look[0], s.n === 3 ? 9 : 13, s.sun[2] * 0.4 - 6]} target-position={[s.look[0], 0, 0]} intensity={3.1} color="#ffb566" shadow-mapSize={[4096, 4096]} shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-far={110} shadow-radius={3} shadow-bias={-0.0008} shadow-normalBias={0.05} />
        <Dunes />
        <Track />
        <Train x={s.train} />
      </ThreeCanvas>
      {s.n === 4 ? <Title from={CUTS[4] + 10} /> : null}
      {says && since >= says[0] && since < says[1] ? <div style={{ position: "absolute", width: "100%", bottom: 44, zIndex: 1, textAlign: "center", fontSize: 46, fontWeight: 600, letterSpacing: "0.01em", color: film.paper, textShadow: "0 2px 18px #3a0d2a" }}>{text}</div> : null}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 52%, #1a062a8c 100%)" }} />
      <AbsoluteFill style={{ background: "#000", opacity: dark * 0.96 }} />
      <Grain seed={f} />
      <div style={{ position: "absolute", top: 0, width: "100%", height: BAR, background: "#000" }} />
      <div style={{ position: "absolute", bottom: 0, width: "100%", height: BAR, background: "#000", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 96px", boxSizing: "border-box", color: film.paper, fontSize: 38, fontWeight: 600 }}>
        <span style={{ opacity: go(f, [CUTS[4] + 44, CUTS[4] + 60], [0, 1]) }}>{film.by}</span>
        <span style={{ opacity: go(f, [CUTS[4] + 52, CUTS[4] + 68], [0, 1]) }}>{film.when}</span>
      </div>
    </AbsoluteFill>
  );
};

/** Film grain: a few small pictures of noise, a new one for every frame. */
const Grain: React.FC<{ seed: number }> = ({ seed }) => {
  const all = useMemo(() => Array.from({ length: 6 }, (_, k) => {
    const e = document.createElement("canvas");
    e.width = e.height = 256;
    const x = e.getContext("2d")!, d = x.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const v = Math.floor(random(`g${k}-${i}`) * 255);
      d.data.set([v, v, v, 255], i * 4);
    }
    x.putImageData(d, 0, 0);
    return e.toDataURL();
  }), []);
  return <AbsoluteFill style={{ backgroundImage: `url(${all[seed % 6]})`, backgroundPosition: `${(seed * 97) % 256}px ${(seed * 53) % 256}px`, opacity: 0.11, mixBlendMode: "overlay" }} />;
};
export default Trailer;
