// A tall reel that keeps its own three rules: it starts in the middle, it says one thing, and it stops too early. Its end meets its start.
// Change the rules, the colours and the places here. Every line of a rule is made as wide as the others.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import shoulders from "./big-shoulders.json";
import { go, inOut, into, out } from "./kit";
import { Ground, usePlaces } from "./place";

const film = {
  promise: "Three rules for a short film",
  rules: [["Start", "in the", "middle."], ["Say", "one", "thing."], ["Stop", "before", "they", "do."]],
  plane: "#ff3b1f",
  letters: ["#ffffff", "#12235c", "#ffffff"],
};

// The cuts, in frames. In the last rule the last line has no time to stand up.
const CUTS = [0, 116, 234], LAST = 334, W = 1080, H = 1920, WIDE = 3.7;

// Big Shoulders Display, as outlines for the letters that stand in the picture and as a typeface for the line above it.
const font = new Font(shoulders as unknown as ConstructorParameters<typeof Font>[0]);
const wait = delayRender("typeface");
new FontFace("Shoulders", `url(${staticFile("big-shoulders.ttf")})`).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

/** A sheet of paper, folded five times. The nose points to -z. */
const paper = () => {
  const N = [0, 0, -1], K = [0, -0.24, 0.52], L = [-0.035, 0.0, 0.6], R = [0.035, 0.0, 0.6], l = [-0.6, 0.13, 0.62], r = [0.6, 0.13, 0.62], a = [-0.3, 0.078, 0.615], b = [0.3, 0.078, 0.615], up = (p: number[]) => [p[0], p[1] + 0.012, p[2]];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([N, L, l, N, r, R, N, K, L, N, R, K, N, up(L), up(a), N, up(b), up(R)].flat(), 3));
  g.computeVertexNormals();
  return g;
};
const sheet = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, side: THREE.DoubleSide, sheen: 0.4, sheenRoughness: 0.6, emissive: color, emissiveIntensity: color === "#ffffff" ? 0.18 : 0.3 });

/** Turns a plane along its way: the nose ahead, and leaning into the curve. */
const along = (o: THREE.Object3D, at: (t: number) => THREE.Vector3, t: number, lean = 1) => {
  const e = 0.012, p = at(t), q = at(Math.min(1, t + e)), n = at(Math.max(0, t - e)), d = q.clone().sub(n), bend = q.clone().add(n).sub(p.clone().multiplyScalar(2));
  if (d.lengthSq() < 1e-9) d.set(0, 0, -1);
  d.normalize();
  o.position.copy(p);
  o.up.set(0, 1, 0);
  // Object3D looks along +z, the nose lies at -z.
  o.lookAt(p.clone().sub(d));
  o.rotateZ(Math.max(-1.1, Math.min(1.1, new THREE.Vector3().crossVectors(d, bend).y * 90 * lean)));
};
const curve = (p: number[][]) => {
  const c = new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...(v as [number, number, number]))), false, "centripetal");
  return (t: number) => c.getPoint(Math.min(1, Math.max(0, t)));
};
const Plane: React.FC<{ way: (t: number) => THREE.Vector3; t: number; size?: number }> = ({ way, t, size = 0.78 }) => {
  const f = useCurrentFrame(), m = useMemo(() => { const x = new THREE.Mesh(paper(), sheet(film.plane)); x.castShadow = true; x.receiveShadow = true; return x; }, []);
  along(m, way, t);
  m.rotateZ(0.06 * Math.sin(f * 0.21));
  m.rotateX(0.03 * Math.sin(f * 0.17 + 1));
  m.scale.setScalar(size);
  return <primitive object={m} />;
};

/** A rule as a sign of paper letters. Its lines stand up one after the other. */
const Sign: React.FC<{ lines: string[]; up: number[]; z: number; foot: number; colour: string }> = ({ lines, up, z, foot, colour }) => {
  const f = useCurrentFrame();
  const all = useMemo(() => {
    const made = lines.map((text) => {
      const shapes = font.generateShapes(text.toUpperCase(), 1), g = new THREE.ExtrudeGeometry(shapes, { depth: 0.1, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 14 });
      g.computeBoundingBox();
      const b = g.boundingBox!, w = b.max.x - b.min.x, tall = font.generateShapes("H", 1)[0].getPoints().reduce((m, p) => Math.max(m, p.y), 0), k = Math.min(WIDE / w, 1.62 / tall);
      g.translate(-(b.min.x + b.max.x) / 2, 0, -0.05).scale(k, k, 1.6);
      return { g, high: tall * k };
    });
    let y = foot;
    return made.map((m, i) => ({ ...m, y: (y = i ? y : foot) + made.slice(i + 1).reduce((s, n) => s + n.high + 0.2, 0) }));
  }, [lines, foot]);
  return (
    <group position-z={z}>
      {all.map((l, i) => {
        const t = f - up[i];
        if (t < 0) return null;
        const a = -1.5 * Math.exp(-t * 0.2) * Math.cos(t * 0.34);
        return <mesh key={i} geometry={l.g} position-y={l.y} rotation-x={a} castShadow receiveShadow><meshPhysicalMaterial color={colour} roughness={0.6} emissive={colour} emissiveIntensity={0.16} /></mesh>;
      })}
    </group>
  );
};

/** All the other things one could say. They come from everywhere, and leave at once. */
const MANY = 300;
const Flock: React.FC<{ s: number; go: number; centre: THREE.Vector3 }> = ({ s, go: leave, centre }) => {
  const m = useMemo(() => { const x = new THREE.InstancedMesh(paper(), sheet("#ffffff"), MANY); x.frustumCulled = false; x.castShadow = true; return x; }, []);
  const o = new THREE.Object3D();
  for (let i = 0; i < MANY; i++) {
    const r = (k: string) => random(`${k}${i}`), a = r("a") * Math.PI * 2, far = 0.8 + 3.1 * r("r") ** 0.7, late = r("l") * 20, spin = 0.017 + 0.012 * r("s");
    const at = (t: number) => {
      const q = t * 118, come = Math.exp(-Math.max(0, q - late) * 0.085), gone = Math.max(0, q - leave - r("g") * 7) / 30, w = a + q * spin, out_ = far * (1 + 5 * come) + 26 * gone ** 1.9;
      return new THREE.Vector3(centre.x + Math.cos(w) * out_ * 0.72, centre.y + Math.sin(w) * out_ * 1.05 + 0.2 * Math.sin(q * 0.1 + i), centre.z + (r("z") - 0.55) * 6 + 9 * come * (r("c") - 0.3) + 9 * gone * (r("h") - 0.4));
    };
    along(o, at, s / 118, 0.35);
    o.scale.setScalar(0.26 + 0.22 * r("k"));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
  return <primitive object={m} />;
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov?: number; roll?: number }> = ({ eye, look, fov = 52, roll = 0 }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, h = (k: number) => 0.012 * (Math.sin(f * 0.13 + k * 7) + 0.6 * Math.sin(f * 0.29 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4), look[2]);
  camera.updateProjectionMatrix();
  return null;
};
const Sun: React.FC<{ from: [number, number, number]; power: number; dark: number }> = ({ from, power, dark }) => (
  <>
    <directionalLight castShadow position={from} intensity={power} color="#fff1da" shadow-mapSize={[4096, 4096]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={13} shadow-camera-bottom={-11} shadow-camera-far={70} shadow-radius={2.5} shadow-bias={-0.0004} shadow-normalBias={0.02} />
    <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[120, 120]} /><shadowMaterial color="#14100c" opacity={dark} /></mesh>
  </>
);

// The ways of the red plane, from the lens into the picture and back to the lens.
const ONE = curve([[0.25, 1.85, 2.4], [-0.1, 2.0, 0.6], [-1.15, 2.5, -3.0], [-2.25, 3.9, -6.6], [-0.7, 5.9, -9.0], [1.9, 5.2, -7.6], [1.75, 3.6, -4.4], [0.6, 2.2, -0.2], [0.05, 1.74, 3.1]]);
const TWO = curve([[0, 2.0, 2.75], [0.3, 2.7, 0.6], [0.7, 4.2, -3.0], [0.15, 5.0, -4.6], [-0.75, 5.2, -4.9], [-0.3, 4.9, -4.4], [0.5, 4.0, -2.4], [0.3, 2.75, 0.4], [0.02, 2.0, 2.9]]);
const THREE_ = curve([[0, 1.95, 2.7], [-0.4, 2.3, 0.4], [-1.4, 3.2, -3.6], [-2.2, 4.9, -7.2], [0.2, 6.6, -9.2], [2.2, 4.6, -7.0], [1.5, 2.2, -4.0], [1.0, 0.95, -1.9], [-0.2, 0.32, -1.2]]);

const Scene: React.FC<{ places: NonNullable<ReturnType<typeof usePlaces<"road" | "clouds" | "hills">>> }> = ({ places }) => {
  const f = useCurrentFrame(), n = CUTS.filter((c) => c <= f).length - 1, s = f - CUTS[n], long = (CUTS[n + 1] ?? LAST) - CUTS[n], t = s / long, mix = (a: number, b: number, e = inOut) => a + (b - a) * e(t);
  if (n === 0) {
    return (
      <>
        <Eye eye={[mix(-0.35, 0.35), mix(1.45, 1.75), mix(4.1, 3.0)]} look={[mix(0.1, -0.05), mix(2.55, 2.75), -7]} roll={mix(-0.05, 0.03)} />
        <Ground place={places.road} ahead={0.155} power={0.75} />
        <Sun from={[-7, 13, 12]} power={2.9} dark={0.55} />
        <Sign lines={film.rules[0]} up={[-7, 10, 24]} z={-7} foot={0.05} colour={film.letters[0]} />
        <Plane way={ONE} t={0.04 + 0.96 * t} />
      </>
    );
  }
  if (n === 1) {
    return (
      <>
        <Eye eye={[mix(0.25, -0.2), 1.6, mix(3.5, 3.1)]} look={[0, mix(5.3, 5.0), -7]} roll={mix(0.05, -0.03)} />
        <Ground place={places.clouds} ahead={0.4} power={0.8} />
        <Sun from={[6, 14, 9]} power={2.6} dark={0.4} />
        <Flock s={s} go={52} centre={new THREE.Vector3(0, 4.8, -5.2)} />
        {s > 54 ? <Sign lines={film.rules[1]} up={[CUTS[1] + 57, CUTS[1] + 65, CUTS[1] + 73]} z={-7.4} foot={2.75} colour={film.letters[1]} /> : null}
        <Plane way={TWO} t={t < 0.86 ? 0.02 + 0.76 * (t / 0.86) ** 0.8 : 0.78 + 0.22 * ((t - 0.86) / 0.14) ** 1.5} />
      </>
    );
  }
  return (
    <>
      <Eye eye={[mix(-0.2, 0.3), mix(1.7, 1.1), mix(3.7, 3.1)]} look={[0, mix(2.95, 2.75), -7]} roll={mix(-0.03, 0.02)} />
      <Ground place={places.hills} ahead={0.3} power={0.75} />
      <Sun from={[8, 13, 9]} power={3.0} dark={0.5} />
      <Sign lines={film.rules[2]} up={[CUTS[2] + 10, CUTS[2] + 24, CUTS[2] + 38, LAST - 3]} z={-7.8} foot={0.05} colour={film.letters[2]} />
      <Plane way={THREE_} t={0.02 + 0.98 * t} />
    </>
  );
};

export const size = { durationInFrames: 334, fps: 30, width: 1080, height: 1920 };
const Short: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["road", "clouds", "hills"] as const);
  if (!places) return <AbsoluteFill style={{ background: "#2a5ea8" }} />;
  const a = go(f, [62, 72], [1, 0], into);
  return (
    <AbsoluteFill style={{ background: "#2a5ea8" }}>
      <Audio src={staticFile("short.m4a")} />
      <ThreeCanvas width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 52, near: 0.03, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <Scene places={places} />
      </ThreeCanvas>
      <div style={{ position: "absolute", width: "100%", top: 150, textAlign: "center", fontFamily: "Shoulders", fontSize: 84, letterSpacing: "0.005em", color: "#fff", opacity: a }}>{film.promise}</div>
    </AbsoluteFill>
  );
};
export default Short;
