// A logo film: one long balloon fills with air and writes the name, "eel", in a single line.
// Change the colours and the words here. LOOPS holds the letters: a low loop is an e, a tall one an l.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { FONT, go, inOut, Rise } from "./kit";

const film = { line: "Batteries that go on and on", ground: "#ffa6cf", balloon: "#e4002b", ink: "#3d0014" };

const LOOPS = [2.3, 2.3, 4.7];
const THICK = 0.44, THIN = 0.055, FULL = 74;
const W = 1920, H = 1080;

/** Handwriting as a rolling wheel: every turn is a loop, and a loop passes in front of its own start. */
const path = (t: number) => {
  const k = Math.min(LOOPS.length - 1, Math.max(0, Math.floor(t / (2 * Math.PI)))), h = LOOPS[k];
  return new THREE.Vector3(0.47 * t + (h > 3 ? 1.18 : 1.1) * Math.sin(t), (h * (1 - Math.cos(t))) / 2, 0.52 * Math.sin(t));
};

const LONG = 620, ROUND = 40;
const rope = (() => {
  const from = -1.05, to = LOOPS.length * 2 * Math.PI + 1.15;
  const raw = Array.from({ length: 1600 }, (_, i) => path(from + ((to - from) * i) / 1599));
  const mid = new THREE.Box3().setFromPoints(raw).getCenter(new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(raw.map((p) => p.sub(new THREE.Vector3(mid.x, 0, 0))));
  curve.arcLengthDivisions = 3000;
  const points = curve.getSpacedPoints(LONG);
  const ways = points.map((_, i) => points[Math.min(LONG, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize());
  // Carry one direction along the line, so the balloon does not twist.
  let n = new THREE.Vector3(0, 0, 1);
  const sides = ways.map((w) => {
    n = n.clone().addScaledVector(w, -n.dot(w)).normalize();
    return [n, w.clone().cross(n)] as const;
  });
  const index: number[] = [];
  for (let i = 0; i < LONG; i++) for (let j = 0; j < ROUND; j++) {
    const a = i * (ROUND + 1) + j, b = a + ROUND + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return { points, ways, sides, index };
})();

/** How thick the balloon is at `u` (0 to 1) when the air has come as far as `air`. */
const thick = (u: number, air: number, f: number) => {
  const k = Math.min(1, Math.max(0, (air - u) / 0.085 + 0.5)), body = THIN + (THICK - THIN) * (1 - (1 - k) ** 2) * k ** 0.5;
  const ends = Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / 0.022)) ** 2))) * Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, (1 - u) / 0.022)) ** 2)));
  // Air that arrives makes a small bulge that runs back.
  const since = f - FULL, wave = since > 0 ? 0.05 * Math.exp(-since / 16) * Math.sin(u * 26 + since * 0.55) : 0;
  return Math.max(0.004, body * (0.12 + 0.88 * ends) + wave * ends);
};

const Balloon: React.FC = () => {
  const f = useCurrentFrame();
  const air = go(f, [2, FULL], [0.06, 1.08], (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
  const shape = useMemo(() => {
    const g = new THREE.BufferGeometry(), pos: number[] = [], nor: number[] = [];
    const r = rope.points.map((_, i) => thick(i / LONG, air, f));
    rope.points.forEach((p, i) => {
      const [n, b] = rope.sides[i], slope = ((r[Math.min(LONG, i + 1)] - r[Math.max(0, i - 1)]) * LONG) / 2 / 34;
      // The empty part hangs and trembles a little.
      const loose = Math.max(0, i / LONG - air), dy = -0.35 * Math.min(1, loose * 5) + loose * 0.12 * Math.sin(f * 0.6 + i * 0.05);
      for (let j = 0; j <= ROUND; j++) {
        const a = (j / ROUND) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const o = new THREE.Vector3().addScaledVector(n, c).addScaledVector(b, s);
        pos.push(p.x + o.x * r[i], p.y + o.y * r[i] + dy, p.z + o.z * r[i]);
        o.addScaledVector(rope.ways[i], -slope).normalize();
        nor.push(o.x, o.y, o.z);
      }
    });
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(rope.index);
    return g;
  }, [f, air]);
  const since = f - FULL, squash = since > 0 ? 0.075 * Math.exp(-since / 9) * Math.sin(since * 0.62) : 0;
  const lift = go(f, [FULL + 4, FULL + 60], [0, 0.42], inOut) + (since > 0 ? 0.08 * Math.sin(since * 0.075) : 0);
  return (
    <group position-y={0.5 + lift} scale={[1 + squash, 1 - squash, 1 + squash]} rotation-z={since > 0 ? 0.012 * Math.sin(since * 0.06) : 0}>
      <mesh geometry={shape} castShadow receiveShadow>
        <meshPhysicalMaterial color={film.balloon} roughness={0.16} metalness={0} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={1.15} />
      </mesh>
      <mesh castShadow position={rope.points[0].clone().addScaledVector(rope.ways[0], -0.1).toArray()} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), rope.ways[0])}>
        <coneGeometry args={[0.17, 0.24, 24]} />
        <meshPhysicalMaterial color={film.balloon} roughness={0.3} clearcoat={0.6} />
      </mesh>
    </group>
  );
};

/** What the balloon reflects: a pink room with three large lamps. */
const Studio: React.FC = () => {
  const { gl, scene } = useThree();
  useMemo(() => {
    const room = new THREE.Scene();
    room.background = new THREE.Color("#ffb9d8").multiplyScalar(0.62);
    const lamp = (w: number, h: number, at: [number, number, number], power: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
      m.position.set(...at);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    lamp(9, 4, [-4, 9, 5], 9);
    lamp(2.4, 9, [10, 3, 5], 6);
    lamp(2, 8, [-11, 2, 2], 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: "#d9688f" }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -5;
    room.add(floor);
    const maker = new THREE.PMREMGenerator(gl);
    scene.environment = maker.fromScene(room, 0.012).texture;
  }, [gl, scene]);
  return null;
};

const Eye: React.FC = () => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera);
  const k = go(f, [0, FULL + 22], [0, 1], inOut), drift = go(f, [FULL, 165], [0, 1], (t) => t);
  camera.position.set(-9.5 * (1 - k) + 0.9 * drift, 1.9 + 1.4 * k, 9.5 + 6.6 * k - 0.5 * drift);
  camera.lookAt(-2.9 * (1 - k), 1.75 + 0.25 * k + 0.5 * Math.sin(k * Math.PI), 0);
  return null;
};

export const Balloon3D: React.FC = () => (
  <AbsoluteFill style={{ background: film.ground, fontFamily: FONT }}>
    <Audio src={staticFile("balloon.m4a")} />
    <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 30 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }} onCreated={({ scene }) => { scene.background = new THREE.Color(film.ground); }}>
      <Eye />
      <Studio />
      <directionalLight castShadow position={[-4, 12, 7]} intensity={1.5} shadow-mapSize={[4096, 4096]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-radius={9} shadow-bias={-0.0006} shadow-normalBias={0.03} />
      <mesh receiveShadow rotation-x={-Math.PI / 2}><planeGeometry args={[120, 120]} /><shadowMaterial color="#b3224f" opacity={0.42} /></mesh>
      <Balloon />
    </ThreeCanvas>
    <Rise text={film.line} from={FULL + 16} step={2} style={{ position: "absolute", width: "100%", textAlign: "center", top: 930, fontSize: 74, fontWeight: 700, letterSpacing: "-0.03em", color: film.ink }} />
  </AbsoluteFill>
);
