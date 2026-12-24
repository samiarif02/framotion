// A product in 3D: it types its own name, one key comes apart, then the whole board moves like water.
// Change the words, the name (letters A-Z) and the colours here.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { FONT, go, inOut, into, Rise } from "./kit";

const film = {
  name: "THOCK",
  line: "The keyboard you hear first",
  parts: ["Cap", "Stem", "Spring", "Base"],
  ground: "#e4472b",
  caps: "#f6ead6",
  accent: "#1c2f7c",
  ink: "#1d1210",
};

const ROWS = ["1234567890-+", "QWERTYUIOP[]", "ASDFGHJKL;'#", "ZXCVBNM,./?!"];
const typed = film.name.split("").map((c, i) => ({ c, at: 14 + i * 11 }));
const place = (row: number, col: number) => new THREE.Vector3(col - 5.9 + [0, 0.32, 0.55, 0.95][row], 0, (row - 1.5) * 1.02);
const heroRow = ROWS.findIndex((r) => r.includes(film.name.slice(-1)));
const hero = place(heroRow, ROWS[heroRow].indexOf(film.name.slice(-1)));

/** A cap: a rounded square that gets narrower towards the top. */
const capShape = (size: number, height: number, taper: number) => {
  const r = 0.13, s = size / 2 - 0.05, p = new THREE.Shape();
  p.moveTo(-s + r, -s).lineTo(s - r, -s).quadraticCurveTo(s, -s, s, -s + r).lineTo(s, s - r).quadraticCurveTo(s, s, s - r, s)
    .lineTo(-s + r, s).quadraticCurveTo(-s, s, -s, s - r).lineTo(-s, -s + r).quadraticCurveTo(-s, -s, -s + r, -s);
  const g = new THREE.ExtrudeGeometry(p, { depth: height - 0.1, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 8, steps: 6 });
  g.rotateX(-Math.PI / 2);
  const v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const k = 1 - taper * Math.max(0, v.getY(i) / height);
    v.setX(i, v.getX(i) * k);
    v.setZ(i, v.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

const letter = (c: string, colour: string) => {
  const e = document.createElement("canvas");
  e.width = e.height = 256;
  const x = e.getContext("2d")!;
  x.fillStyle = colour;
  x.font = `700 118px ${FONT}`;
  x.fillText(c, 30, 122);
  const t = new THREE.CanvasTexture(e);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** The dark plate under the keys, with round corners. */
const plate = (() => {
  const w = 6.95, d = 2.5, r = 0.4, p = new THREE.Shape();
  p.moveTo(-w + r, -d).lineTo(w - r, -d).quadraticCurveTo(w, -d, w, -d + r).lineTo(w, d - r).quadraticCurveTo(w, d, w - r, d).lineTo(-w + r, d).quadraticCurveTo(-w, d, -w, d - r).lineTo(-w, -d + r).quadraticCurveTo(-w, -d, -w + r, -d);
  return new THREE.ExtrudeGeometry(p, { depth: 0.3, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 }).rotateX(-Math.PI / 2);
})();

const spring = (() => {
  class Coil extends THREE.Curve<THREE.Vector3> {
    getPoint(t: number) {
      return new THREE.Vector3(Math.cos(t * Math.PI * 12) * 0.17, t * 0.62, Math.sin(t * Math.PI * 12) * 0.17);
    }
  }
  return new THREE.TubeGeometry(new Coil(), 220, 0.022, 8);
})();

const OPEN: [number, number] = [84, 112], SHUT: [number, number] = [166, 180], WAVE = 178, END = 226;

/** How far a key is pushed down (negative) or lifted by the wave. */
const height = (f: number, c: string, at: THREE.Vector3) => {
  let y = 0;
  for (const t of typed) if (t.c === c) y -= 0.24 * (go(f, [t.at - 3, t.at], [0, 1], into) - go(f, [t.at + 2, t.at + 11], [0, 1]));
  const far = at.distanceTo(hero), since = f - WAVE - far * 2.6;
  if (since > 0) y += 1.15 * Math.sin(since * 0.3) * Math.exp(-since * 0.06) * Math.exp(-far * 0.05);
  return y;
};

const Board: React.FC = () => {
  const f = useCurrentFrame();
  const cap = useMemo(() => capShape(0.98, 0.5, 0.2), []);
  const legends = useMemo(() => new Map(ROWS.join("").split("").map((c) => [c, [letter(c, film.ink), letter(c, "#fff")]])), []);
  const open = go(f, OPEN, [0, 1], inOut) - go(f, SHUT, [0, 1], into);
  return (
    <group>
      <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={-0.42}>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial color={film.ground} roughness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[0.08, -0.4, 0]}>
        <primitive object={plate} attach="geometry" />
        <meshStandardMaterial color={film.ink} roughness={0.55} />
      </mesh>
      {ROWS.map((row, r) =>
        row.split("").map((c, i) => {
          const at = place(r, i), mine = at.distanceTo(hero) < 0.01, named = film.name.includes(c);
          const y = height(f, c, at) + (mine ? open * 3.15 : 0);
          const pushed = typed.some((t) => t.c === c && f >= t.at - 2);
          return (
            <group key={c} position={[at.x, 0, at.z]}>
              <group position-y={y + 0.05} rotation-y={mine ? open * 0.5 : 0} rotation-x={mine ? open * 0.16 : 0}>
                <mesh geometry={cap} castShadow receiveShadow>
                  <meshStandardMaterial color={named && pushed ? film.accent : film.caps} roughness={0.5} />
                </mesh>
                <mesh position-y={0.507} rotation-x={-Math.PI / 2}>
                  <planeGeometry args={[0.7, 0.7]} />
                  <meshBasicMaterial map={legends.get(c)![named && pushed ? 1 : 0]} transparent />
                </mesh>
              </group>
              {mine && open > 0.001 ? (
                <>
                  <group position-y={open * 2.2 - 0.1}>
                    <mesh castShadow><boxGeometry args={[0.36, 0.34, 0.12]} /><meshStandardMaterial color="#ffb52e" roughness={0.4} /></mesh>
                    <mesh castShadow><boxGeometry args={[0.12, 0.34, 0.36]} /><meshStandardMaterial color="#ffb52e" roughness={0.4} /></mesh>
                    <mesh castShadow position-y={-0.2}><boxGeometry args={[0.5, 0.12, 0.5]} /><meshStandardMaterial color="#ffb52e" roughness={0.4} /></mesh>
                  </group>
                  <mesh geometry={spring} castShadow position-y={open * 1.12 - 0.3} rotation-y={open * 3}><meshStandardMaterial color="#e9e4dc" metalness={0.9} roughness={0.25} /></mesh>
                  <mesh castShadow receiveShadow position-y={open * 0.62 - 0.3}><boxGeometry args={[0.8, 0.42, 0.8]} /><meshStandardMaterial color="#2b2322" roughness={0.35} /></mesh>
                </>
              ) : null}
            </group>
          );
        }),
      )}
    </group>
  );
};

/** Where the camera is and what it looks at, as stops that melt into each other. */
const eye = (f: number) => {
  const first = new THREE.Vector3(...[-1, 1.7, 5.4]), near = new THREE.Vector3(hero.x + 2.6, 3.5, hero.z + 7.6), high = new THREE.Vector3(0.1, 15.5, 7.4);
  const a = go(f, [58, 112], [0, 1], inOut), b = go(f, [174, 226], [0, 1], inOut);
  const pos = first.clone().add(new THREE.Vector3(go(f, [0, 80], [-3.4, 1.4], (t) => t), 0, 0)).lerp(near.clone().add(new THREE.Vector3(go(f, [100, 178], [0, -1.1], (t) => t), 0, 0)), a).lerp(high, b);
  const look = new THREE.Vector3(go(f, [0, 80], [-1.6, 1.2], (t) => t), 0, 0.2).lerp(new THREE.Vector3(hero.x + 1.7, 1.72, hero.z), a).lerp(new THREE.Vector3(0.05, 0, -1.75), b);
  return { pos, look, fov: 36 };
};

export const Keyboard: React.FC = () => {
  const f = useCurrentFrame(), { width, height: h } = useVideoConfig();
  const { pos, look, fov } = eye(f);
  const lens = new THREE.PerspectiveCamera(fov, width / h, 0.1, 100);
  lens.position.copy(pos);
  lens.lookAt(look);
  lens.updateMatrixWorld();
  const screen = (v: THREE.Vector3) => {
    const p = v.clone().project(lens);
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * h];
  };
  const shown = f > OPEN[1] - 14 && f < SHUT[0];
  const heights = [3.45, 2.2, 1.45, 0.4];
  return (
    <AbsoluteFill style={{ background: film.ground, color: "#fff", fontFamily: FONT }}>
      <Audio src={staticFile("keyboard.m4a")} />
      <ThreeCanvas width={width} height={h} shadows="soft" dpr={1} camera={{ fov, position: pos.toArray() }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
        onCreated={({ scene }) => { scene.fog = new THREE.Fog(film.ground, 16, 42); }}>
        <Eye pos={pos} look={look} />
        <hemisphereLight args={["#fff3e6", film.ground, 1.15]} />
        <directionalLight castShadow position={[-8, 9, 3.5]} intensity={2.15} color="#fff4e2" shadow-mapSize={[4096, 4096]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-radius={7} shadow-bias={-0.0006} shadow-normalBias={0.02} />
        <Board />
      </ThreeCanvas>
      {shown ? film.parts.map((p, i) => {
        const [x, y] = screen(new THREE.Vector3(hero.x + 0.62, heights[i], hero.z)), at = OPEN[1] - 12 + i * 4;
        return (
          <div key={p} style={{ position: "absolute", left: x, top: y, height: 0 }}>
            <div style={{ position: "absolute", top: -2, width: go(f, [at, at + 14], [0, 190]) * go(f, [SHUT[0] - 8, SHUT[0]], [1, 0], into), height: 5, background: film.ink }} />
            <Rise text={p} from={at + 5} to={SHUT[0] - 10} style={{ position: "absolute", left: 212, top: -40, fontSize: 76, color: film.ink, whiteSpace: "nowrap" }} />
          </div>
        );
      }) : null}
      <Rise text={film.name[0] + film.name.slice(1).toLowerCase()} from={END - 14} style={{ position: "absolute", left: 0, width: "100%", textAlign: "center", top: 54, fontSize: 330, fontStretch: "125%" }} />
      <Rise text={film.line} from={END - 4} step={2} style={{ position: "absolute", left: 0, width: "100%", textAlign: "center", top: 402, fontSize: 62, fontWeight: 600, letterSpacing: "-0.02em" }} />
    </AbsoluteFill>
  );
};

const Eye: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3 }> = ({ pos, look }) => {
  const camera = useThree((s) => s.camera);
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  return null;
};
