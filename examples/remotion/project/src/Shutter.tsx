// A film about an old camera, told with the tricks of a camera. (Test pictures.)
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Look, Shoot } from "./fx";
import { FONT } from "./kit";
import { Ground, usePlaces } from "./place";

const RED = "#f01e14", W = 1920, H = 1080;
const useCamera = () => {
  const [m, set] = useState<THREE.Group | null>(null), [wait] = useState(() => delayRender("camera"));
  useEffect(() => { new GLTFLoader().loadAsync(staticFile("camera/camera.gltf")).then((g) => {
    const o = g.scene, b = new THREE.Box3().setFromObject(o.getObjectByName("Camera_01")!), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = 1.5 / s.x;
    o.traverse((x) => { const q = x as THREE.Mesh; if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; if ((q.material as THREE.Material).name === "Camera_01_lens") q.material = new THREE.MeshPhysicalMaterial({ color: "#1a2030", roughness: 0.02, metalness: 0, transparent: true, opacity: 0.35, envMapIntensity: 3, clearcoat: 1, specularIntensity: 1 }); });
    o.position.set(-c.x * k, -b.min.y * k, -c.z * k); o.scale.setScalar(k);
    const all = new THREE.Group(); all.add(o); set(all);
  }).catch(cancelRender); }, []);
  useEffect(() => { if (m) continueRender(wait); }, [m, wait]);
  return m;
};
type Shot = { eye: (t: number) => number[]; at: number[]; fov: number; turn?: (t: number) => number; open?: number; times?: number; look?: Look };
const SHOTS: Shot[] = [
  { eye: (t) => [-1.6 + t * 0.01, 0.42, 3.1], at: [0.1, 0.62, 0], fov: 34, turn: () => 0.35 },
  { eye: () => [0.5, 0.42, 3.0], at: [0.12, 0.62, 0], fov: 32, turn: () => 0.55, look: { cut: 1, solid: 1, back: RED, ink: "#0c0504" } },
  { eye: (t) => [Math.sin(-0.5 + (t - 2) * 0.16) * 3.2, 0.5, Math.cos(-0.5 + (t - 2) * 0.16) * 3.2], at: [0, 0.6, 0], fov: 38, turn: (t) => -0.3 + (t - 2) * 0.16, open: 1.6, times: 32 },
  { eye: () => [-0.9, 0.75, 2.5], at: [0.05, 0.55, 0], fov: 36, turn: () => 0.15, look: { duo: 1, keep: 1, line: 7, light: "#ff4030", dark: "#220205" } },
];
export const Shutter: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["cobble"] as const), hero = useCamera(), s = SHOTS[Math.min(3, f)];
  const cam = useMemo(() => new THREE.PerspectiveCamera(34, W / H, 0.02, 300), []);
  if (!places || !hero) return <AbsoluteFill style={{ background: "#000" }} />;
  const pose = (t: number, c: THREE.PerspectiveCamera) => { c.fov = s.fov; c.position.fromArray(s.eye(t)); c.lookAt(s.at[0], s.at[1], s.at[2]); hero.rotation.y = s.turn?.(t) ?? 0; };
  pose(f, cam); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); hero.updateMatrixWorld(true);
  const to = (v: THREE.Vector3) => { const p = v.clone().project(cam); return [(p.x + 1) * W / 2, (1 - p.y) * H / 2]; };
  const dots: { x: number; y: number }[] = [];
  if (f === 0) { const body = hero.getObjectByName("Camera_01")!; const list: THREE.Mesh[] = []; body.traverse((x) => { if ((x as THREE.Mesh).isMesh) list.push(x as THREE.Mesh); });
    for (let i = 0; dots.length < 34 && i < 4000; i++) { const m = list[Math.floor(random(`m${i}`) * list.length)], pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal, n = Math.floor(random(`v${i}`) * pos.count);
      const p = m.localToWorld(new THREE.Vector3().fromBufferAttribute(pos, n)), q = new THREE.Vector3().fromBufferAttribute(nor, n).transformDirection(m.matrixWorld);
      if (q.dot(cam.position.clone().sub(p).normalize()) < 0.25) continue; const [x, y] = to(p); if (dots.every((d) => Math.hypot(d.x - x, d.y - y) > 62)) dots.push({ x, y }); } }
  const big: React.CSSProperties = { position: "absolute", fontFamily: FONT, fontWeight: 900, fontStretch: "62%", textTransform: "uppercase", lineHeight: 0.8, letterSpacing: "-0.03em" };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 34, near: 0.02, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <Ground place={places.cobble} ahead={0.335} power={0.55} tint="#8d8494" />
        <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[40, 40]} /><shadowMaterial color="#0a0402" opacity={0.75} /></mesh>
        <directionalLight castShadow position={[-3, 4.4, 2.6]} intensity={4.2} color="#ffb870" shadow-mapSize={[4096, 4096]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-radius={6} shadow-bias={-0.0004} />
        <directionalLight position={[4, 1.6, -3]} intensity={9} color="#ff3a1c" />
        <directionalLight position={[-4, 2, -4]} intensity={4} color="#7f9cff" />
        <primitive object={hero} />
        <Shoot frame={f} pose={pose} hero={hero} open={s.open ?? 0} times={s.times ?? 1} look={s.look} />
      </ThreeCanvas>
      {f === 0 ? <svg width={W} height={H} style={{ position: "absolute" }}>
        {dots.map((d, i) => dots.slice(i + 1).filter((e) => Math.hypot(e.x - d.x, e.y - d.y) < 150).map((e, j) => <line key={`${i}.${j}`} x1={d.x} y1={d.y} x2={e.x} y2={e.y} stroke="#fff" strokeOpacity={0.35} strokeDasharray="2 5" />))}
        {dots.map((d, i) => <g key={i}><rect x={d.x - 4} y={d.y - 4} width={8} height={8} fill="none" stroke={i % 5 ? "#fff" : RED} strokeWidth={2} />{i % 2 ? null : <text x={d.x + 11} y={d.y + 4} fill="#fff" fontFamily={FONT} fontWeight={500} fontSize={15}>{d.x.toFixed(0)} {d.y.toFixed(0)}</text>}</g>)}
      </svg> : null}
      {f === 1 ? <div style={{ ...big, left: 74, top: 74, color: "#0c0504", fontStretch: "125%", fontSize: 178 } as React.CSSProperties}>One<br />eye</div> : null}
      {f === 2 ? <div style={{ ...big, left: 70, bottom: 70, fontSize: 330, color: "#fff", fontStyle: "italic" }}>Hold<br />still</div> : null}
      {f === 3 ? <><AbsoluteFill style={{ border: `34px solid ${RED}` }} /><div style={{ position: "absolute", left: 796, top: 446, width: 500, height: 500, border: "5px solid #fff" }} /><div style={{ position: "absolute", left: 796, top: 956, background: "#fff", color: "#0c0504", fontFamily: FONT, fontWeight: 800, fontSize: 40, padding: "6px 16px 8px", letterSpacing: "-0.02em" }}>50 mm, wide open</div></> : null}
    </AbsoluteFill>
  );
};
