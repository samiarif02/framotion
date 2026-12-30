// Things made of clay, for the moments when a talk needs to show what it says. Each one is about 1 high and stands on the floor.
import React, { useMemo } from "react";
import * as THREE from "three";
import { random } from "remotion";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const PI = Math.PI;
const Clay: React.FC<{ color?: string }> = ({ color = "#b4b6b9" }) => <meshStandardMaterial color={color} roughness={0.82} metalness={0} />;

const useRock = (seed: number, r = 0.5) => useMemo(() => {
  const g = new THREE.IcosahedronGeometry(r, 24), p = g.attributes.position, v = new THREE.Vector3();
  // Flat faces cut off a ball, as a stone breaks.
  const cuts = Array.from({ length: 26 }, (_, i) => ({ n: new THREE.Vector3(random(`a${seed}${i}`) - 0.5, random(`b${seed}${i}`) - 0.5, random(`c${seed}${i}`) - 0.5).normalize(), d: r * (0.66 + 0.26 * random(`d${seed}${i}`)) }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) { const o = v.dot(c.n) - c.d; if (o > 0) v.addScaledVector(c.n, -o * 0.93); }
    const s = Math.sin(v.x * 23 + seed) * Math.sin(v.y * 19) * Math.sin(v.z * 21); v.multiplyScalar(1 + s * 0.012);
    p.setXYZ(i, v.x * 1.18, v.y * 0.92, v.z);
  }
  g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -g.boundingBox!.min.y - r * 0.36, 0);
  return g;
}, [seed, r]);

const Rock: React.FC<{ seed?: number }> = ({ seed = 3 }) => {
  const big = useRock(seed, 0.6), small = useRock(seed + 4, 0.2);
  return <group><mesh geometry={big} castShadow receiveShadow><Clay /></mesh><mesh geometry={small} position={[0.74, 0, 0.34]} rotation-y={1} castShadow receiveShadow><Clay /></mesh></group>;
};

/** A drill over a block of stone. `turn` in turns, `deep` from 0 to 1. */
const Drill: React.FC<{ turn?: number; deep?: number; accent: string }> = ({ turn = 0, deep = 0, accent }) => {
  const [bit, block] = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.115, 0.115, 0.8, 60, 160), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.01) continue;
      const a = Math.atan2(z, x), wave = Math.max(0, Math.cos(a * 2 + y * 17)) ** 0.6, tip = Math.min(1, (y + 0.4) / 0.12), k = (0.62 + 0.38 * wave) * (0.12 + 0.88 * tip);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    const s = new THREE.Shape(); s.moveTo(-0.5, -0.38); s.lineTo(0.46, -0.42); s.lineTo(0.52, 0.34); s.lineTo(-0.44, 0.4); s.closePath();
    const h = new THREE.Path(); h.absarc(0, 0, 0.135, 0, PI * 2, true); s.holes.push(h);
    const b = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 48 }); b.rotateX(-PI / 2); b.translate(0, 0.035, 0);
    return [g, b];
  }, []);
  return (
    <group>
      <mesh geometry={block} castShadow receiveShadow><Clay /></mesh>
      <mesh rotation-x={-PI / 2} position-y={0.012}><circleGeometry args={[0.14, 40]} /><meshStandardMaterial color="#2a2b2d" roughness={1} /></mesh>
      <group position-y={0.72 - 0.34 * deep} rotation-y={-turn * PI * 2}>
        <mesh geometry={bit} castShadow receiveShadow><meshStandardMaterial color="#c9cbce" roughness={0.38} metalness={0.25} /></mesh>
        <mesh position-y={0.47} castShadow><cylinderGeometry args={[0.15, 0.13, 0.16, 48]} /><meshStandardMaterial color={accent} roughness={0.55} /></mesh>
        <mesh position-y={0.62} castShadow><cylinderGeometry args={[0.07, 0.07, 0.16, 6]} /><Clay /></mesh>
      </group>
    </group>
  );
};

const Pin: React.FC<{ accent: string }> = ({ accent }) => {
  const g = useMemo(() => {
    const pts: THREE.Vector2[] = [], R = 0.3, y0 = 0.78;
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(0.012 + (R * Math.cos(0.42) - 0.012) * t ** 1.25, (y0 - R * Math.sin(0.42)) * t)); }
    for (let i = 1; i <= 40; i++) { const a = -0.42 + (PI / 2 + 0.42) * (i / 40); pts.push(new THREE.Vector2(Math.max(0, R * Math.cos(a)), y0 + R * Math.sin(a))); }
    return new THREE.LatheGeometry(pts, 80);
  }, []);
  return (
    <group>
      <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial color={accent} roughness={0.5} /></mesh>
      <mesh position={[0, 0.78, 0.2]} castShadow><sphereGeometry args={[0.145, 48, 32]} /><Clay color="#f4f4f2" /></mesh>
      <mesh rotation-x={-PI / 2} position-y={0.006}><ringGeometry args={[0.26, 0.31, 80]} /><Clay color="#8f9194" /></mesh>
    </group>
  );
};


/** A figure like a piece in a board game. */
const figure = () => {
  const pts: [number, number][] = [[0, 0], [0.25, 0], [0.27, 0.02], [0.27, 0.05], [0.235, 0.09], [0.2, 0.2], [0.175, 0.36], [0.17, 0.48], [0.185, 0.58], [0.175, 0.66], [0.12, 0.72], [0.07, 0.745], [0, 0.75]];
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return [new THREE.LatheGeometry(c.getPoints(70).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y))), 56), new THREE.SphereGeometry(0.155, 48, 32).translate(0, 0.9, 0)];
};
const Person: React.FC<{ accent?: string }> = ({ accent }) => { const [a, b] = useMemo(figure, []); return <group><mesh geometry={a} castShadow receiveShadow><Clay /></mesh><mesh geometry={b} castShadow receiveShadow><Clay color={accent} /></mesh></group>; };
const Box: React.FC<{ at: [number, number, number]; size: [number, number, number]; color?: string; r?: number; turn?: number }> = ({ at, size, color, r = 0.02, turn = 0 }) => {
  const g = useMemo(() => new RoundedBoxGeometry(...size, 4, Math.min(r, Math.min(...size) / 2.01)), [size.join(), r]);
  return <mesh geometry={g} position={at} rotation-y={turn} castShadow receiveShadow><Clay color={color} /></mesh>;
};
const Tower: React.FC<{ accent: string }> = ({ accent }) => <group>{Array.from({ length: 11 }, (_, i) => <group key={i}><Box at={[(random(`x${i}`) - 0.5) * 0.09, 0.08 + i * 0.135, (random(`z${i}`) - 0.5) * 0.09]} size={[0.56 - 0.012 * i, 0.105, 0.56 - 0.012 * i]} color={i === 8 ? accent : undefined} /><Box at={[0, 0.147 + i * 0.135, 0]} size={[0.4, 0.05, 0.4]} color="#6f7174" /></group>)}</group>;
const Papers: React.FC<{ accent: string }> = ({ accent }) => <group>{Array.from({ length: 46 }, (_, i) => <Box key={i} at={[(random(`p${i}`) - 0.5) * 0.08, 0.014 + i * 0.027, (random(`q${i}`) - 0.5) * 0.07]} size={[0.62, 0.02, 0.8]} r={0.004} turn={(random(`r${i}`) - 0.5) * 0.22} color={i === 33 ? accent : i % 3 ? "#dcddde" : "#c3c5c8"} />)}</group>;
const Coins: React.FC<{ accent: string }> = ({ accent }) => <group>{[[-0.38, 0.1, 5], [0.12, -0.12, 10], [0.48, 0.28, 3]].map(([x, z, n], k) => Array.from({ length: n }, (_, i) => <mesh key={`${k}${i}`} position={[x + (random(`c${k}${i}`) - 0.5) * 0.035, 0.035 + i * 0.072, z + (random(`d${k}${i}`) - 0.5) * 0.035]} castShadow receiveShadow><cylinderGeometry args={[0.215, 0.215, 0.062, 56]} /><Clay color={k === 1 && i === n - 1 ? accent : undefined} /></mesh>))}</group>;
const Clock: React.FC<{ accent: string; turn: number }> = ({ accent, turn }) => (
  <group position-y={0.6}>
    <mesh rotation-x={PI / 2} castShadow receiveShadow><cylinderGeometry args={[0.55, 0.55, 0.18, 96]} /><Clay /></mesh>
    <mesh position-z={0.094}><circleGeometry args={[0.47, 96]} /><Clay color="#f4f4f2" /></mesh>
    {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.sin((i * PI) / 6) * 0.39, Math.cos((i * PI) / 6) * 0.39, 0.1]} rotation-z={(-i * PI) / 6}><boxGeometry args={[0.022, i % 3 ? 0.05 : 0.09, 0.012]} /><Clay color="#3a3b3e" /></mesh>)}
    {[[0.24, 0.05, turn / 12 + 0.82, "#2b2c2f", 0.12], [0.36, 0.034, turn, accent, 0.135]].map(([l, w, a, c, z], i) => <group key={i} position-z={z as number} rotation-z={-(a as number) * PI * 2}><mesh position-y={(l as number) / 2 - 0.03} castShadow><boxGeometry args={[w as number, l as number, 0.018]} /><Clay color={c as string} /></mesh></group>)}
    {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, -0.52, 0]} rotation-z={x} castShadow><cylinderGeometry args={[0.045, 0.03, 0.2, 24]} /><Clay /></mesh>)}
  </group>
);
const Phone: React.FC<{ accent: string }> = ({ accent }) => (
  <group rotation-x={-0.1}><Box at={[0, 0.62, 0]} size={[0.6, 1.24, 0.075]} r={0.035} color="#8f9194" /><mesh position={[0, 0.62, 0.0385]}><planeGeometry args={[0.53, 1.15]} /><Clay color="#f6f6f4" /></mesh>
    <mesh position={[0, 0.86, 0.041]}><planeGeometry args={[0.44, 0.44]} /><Clay color={accent} /></mesh>{[0.52, 0.42, 0.32].map((y, i) => <mesh key={y} position={[i === 2 ? -0.08 : 0, y, 0.041]}><planeGeometry args={[i === 2 ? 0.28 : 0.44, 0.045]} /><Clay color="#bfc1c4" /></mesh>)}</group>
);
const Parcel: React.FC<{ accent: string }> = ({ accent }) => <group><Box at={[0, 0.38, 0]} size={[1, 0.76, 0.8]} /><Box at={[0, 0.38, 0]} size={[0.17, 0.772, 0.812]} r={0.004} color={accent} /></group>;
const Bulb: React.FC<{ accent: string }> = ({ accent }) => {
  const g = useMemo(() => new THREE.LatheGeometry(new THREE.SplineCurve([[0.15, 0.3], [0.17, 0.42], [0.3, 0.62], [0.36, 0.84], [0.27, 1.08], [0.1, 1.19], [0.001, 1.2]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60), 72), []);
  return <group><mesh geometry={g} castShadow receiveShadow><meshStandardMaterial color={accent} roughness={0.35} /></mesh>{[0.06, 0.13, 0.2, 0.27].map((y, i) => <mesh key={y} position-y={y} castShadow receiveShadow><cylinderGeometry args={[0.155 - (i ? 0 : 0.05), 0.155 - (i ? 0 : 0.07), 0.055, 48]} /><Clay color="#8f9194" /></mesh>)}</group>;
};

export type ThingName = "rock" | "drill" | "pin" | "person" | "team" | "tower" | "papers" | "coins" | "clock" | "phone" | "box" | "bulb";
/** `t` counts pictures since the thing landed. */
export const Thing: React.FC<{ name: ThingName; accent: string; t: number }> = ({ name, accent, t }) => {
  const deep = Math.min(1, Math.max(0, (t - 4) / 26));
  if (name === "rock") return <Rock />;
  if (name === "drill") return <Drill turn={t / 22} deep={deep * deep * (3 - 2 * deep)} accent={accent} />;
  if (name === "pin") return <Pin accent={accent} />;
  if (name === "person") return <Person accent={accent} />;
  if (name === "team") return <group>{[[-0.56, -0.1], [0, 0.16], [0.56, -0.1]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><Person accent={i === 1 ? accent : undefined} /></group>)}</group>;
  if (name === "tower") return <Tower accent={accent} />;
  if (name === "papers") return <Papers accent={accent} />;
  if (name === "coins") return <Coins accent={accent} />;
  if (name === "clock") return <Clock accent={accent} turn={t / 40} />;
  if (name === "phone") return <Phone accent={accent} />;
  if (name === "box") return <Parcel accent={accent} />;
  if (name === "bulb") return <Bulb accent={accent} />;
  throw new Error(`there is no thing called "${name}"`);
};

/** A sign or a figure, many times. `grown` says how far number i is out of the floor. The first one has the accent colour. */
export const Field: React.FC<{ of: "sign" | "person"; at: [number, number][]; grown: (i: number) => number; accent: string; tint?: (i: number) => boolean }> = ({ of, at, grown, accent, tint = (i) => !i }) => {
  const parts = useMemo(() => {
    const make = (g: THREE.BufferGeometry, color: (i: number) => string) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.8 }), at.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; at.forEach((_, i) => m.setColorAt(i, new THREE.Color(color(i)))); return m; };
    if (of === "person") { const [a, b] = figure(); return [make(a, () => "#b4b6b9"), make(b, (i) => (tint(i) ? accent : "#b4b6b9"))]; }
    const post = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 12); post.translate(0, 0.31, 0);
    const plate = new RoundedBoxGeometry(0.72, 0.26, 0.05, 4, 0.024); plate.translate(0, 0.72, 0.01);
    const word = new THREE.BoxGeometry(1, 0.05, 0.01); word.translate(0.5, 0.765, 0.034); const small = new THREE.BoxGeometry(0.62, 0.026, 0.01); small.translate(0.31, 0.685, 0.034);
    return [make(post, () => "#9b9da0"), make(plate, (i) => (i ? "#c6c8ca" : accent)), make(word, (i) => (i ? "#77797c" : "#ffffff")), make(small, (i) => (i ? "#9a9c9f" : "#ffffff"))];
  }, [at, accent, of]);
  const o = new THREE.Object3D();
  at.forEach(([x, z], i) => {
    const g = grown(i), turn = (random(`t${i}`) - 0.5) * 0.24;
    o.position.set(x, -1.1 * (1 - g), z); o.rotation.set(0, turn, 0); o.scale.setScalar(g < 0.01 ? 0.0001 : 1); o.updateMatrix();
    parts[0].setMatrixAt(i, o.matrix); parts[1].setMatrixAt(i, o.matrix);
    if (parts[2]) { o.translateX(-0.29); o.scale.x *= 0.28 + 0.2 * random(`l${i}`); o.updateMatrix(); parts[2].setMatrixAt(i, o.matrix); parts[3].setMatrixAt(i, o.matrix); }
  });
  parts.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  return <>{parts.map((m, i) => <primitive key={i} object={m} />)}</>;
};

export type Spot = { x: number; z: number; y?: number; turn?: number; on?: number };
/** Figures that move. `place(i, t)` says where number i is; `on` from 0 to 1 gives it the accent colour. Call `drive.current(t)` for every moment that is drawn. */
export const Swarm: React.FC<{ n: number; place: (i: number, t: number) => Spot; drive: React.MutableRefObject<(t: number) => void>; accent: string }> = ({ n, place, drive, accent }) => {
  const parts = useMemo(() => figure().map((g) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.8 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }), [n]);
  drive.current = (t) => {
    const o = new THREE.Object3D(), grey = new THREE.Color("#b4b6b9"), full = new THREE.Color(accent), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const p = place(i, t); o.position.set(p.x, p.y ?? 0, p.z); o.rotation.set(0.9 * (p.y ?? 0), p.turn ?? 0, 0); o.updateMatrix(); c.copy(grey).lerp(full, p.on ?? 0); parts.forEach((m) => { m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); }); }
    parts.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; });
  };
  return <>{parts.map((m, i) => <primitive key={i} object={m} />)}</>;
};

export type PileName = "papers" | "coins" | "tower";
const PILES = { papers: { n: 300, step: 0.027 }, coins: { n: 112, step: 0.072 }, tower: { n: 118, step: 0.0685 } };
export const PILE = 8.1; // how high a full pile is
/** A pile that grows piece by piece, eight times as high as the other things. `grown` from 0 to 1. */
export const Pile: React.FC<{ of: PileName; grown: number; accent: string }> = ({ of, grown, accent }) => {
  const { n, step } = PILES[of];
  const mesh = useMemo(() => {
    const g = of === "papers" ? new RoundedBoxGeometry(1.24, 0.021, 1.6, 2, 0.004) : of === "coins" ? new THREE.CylinderGeometry(0.62, 0.62, 0.062, 72) : new RoundedBoxGeometry(1.3, 0.092, 1.3, 3, 0.02);
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.82 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(of === "tower" ? (i % 2 ? "#6f7174" : i % 24 === 20 ? accent : "#b4b6b9") : i % (of === "papers" ? 41 : 17) === 12 ? accent : of === "papers" ? (i % 3 ? "#dcddde" : "#c3c5c8") : "#b4b6b9"));
    return m;
  }, [of, accent, n]);
  const o = new THREE.Object3D(), wild = of === "tower" ? 0 : of === "coins" ? 0.09 : 0.14;
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, Math.max(0, (grown * (n + 14) - i) / 14)), lean = Math.sin(i * step * 1.1) * (of === "tower" ? 0 : 0.07);
    o.position.set((random(`px${i}`) - 0.5) * wild + lean, (i + 0.5) * step + (1 - k) ** 2 * 1.1, (random(`pz${i}`) - 0.5) * wild); o.rotation.set(0, of === "tower" ? 0 : (random(`pr${i}`) - 0.5) * 0.24 + (1 - k) * 0.8, 0);
    o.scale.setScalar(k > 0 ? 1 : 0.0001); if (of === "tower" && i % 2) o.scale.multiply(new THREE.Vector3(0.84, 0.5, 0.84)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};
