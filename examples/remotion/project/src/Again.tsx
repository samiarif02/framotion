// A launch film for a writing app: bad drafts are crumpled and thrown on a road. At night they light up, and they were the runway.
// Change the drafts, the name and the lines here. The page folds along real creases, and the balls are the page, folded at random.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { go, inOut, out } from "./kit";
import { Ground, usePlaces } from "./place";

const film = {
  drafts: ["It was a dark and stormy night.", "It was a dark and stormy Tuesday.", "It was dark. Also, stormy."],
  worse: "The next twenty-eight were worse.",
  last: "The lights came on, one by one.",
  turn: "They were the runway.",
  note: "The other 31 are kept",
  line: "The writing app that keeps every draft",
  paper: "#fbfaf6",
  ink: "#17181c",
  caret: "#ff4a26",
  lamp: "#ffb052",
};

// The cuts, in frames: three drafts, the many, the last one, the sky.
const CUTS = [0, 112, 178, 348], LAST = 500, W = 1920, H = 1080, FACE = "Courier Prime, monospace";
/** When each of the first drafts comes, is typed, and is given up. */
const TRY = [{ come: -20, type: -6, end: 34 }, { come: 43, type: 50, end: 76 }, { come: 82, type: 87, end: 107 }];
const TYPE = 188, LAMPS = 222, FOLD = 256, RUN = 296;

const wait = delayRender("typeface");
new FontFace("Courier Prime", `url(${staticFile("courier-prime.woff2")})`, { weight: "700" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(wait);
}).catch(cancelRender);

const PAGE = { w: 1, h: 1.414 };
/** The page as the app shows it: the number of the draft, the words so far, the caret. */
const drawn = (n: number, words: string, caret: boolean, foot = "") => {
  const e = document.createElement("canvas"), x = e.getContext("2d")!;
  e.width = 1200;
  e.height = 1697;
  x.fillStyle = film.paper;
  x.fillRect(0, 0, e.width, e.height);
  x.fillStyle = film.ink;
  x.font = `700 74px ${FACE}`;
  x.globalAlpha = 0.6;
  x.fillText(`Draft ${n}`, 110, 170);
  if (foot) x.fillText(foot, 110, 1590);
  x.globalAlpha = 1;
  x.font = `700 134px ${FACE}`;
  x.letterSpacing = "-5px";
  // The whole line decides where it breaks, so that no word jumps while it is typed.
  const whole = [...film.drafts, film.last].find((d) => d.startsWith(words)) ?? words;
  let y = 480, line = "", at = 0, end = [110, y];
  const put = (l: string) => {
    const seen = l.slice(0, Math.max(0, words.length - at));
    x.fillText(seen, 110, y);
    if (words.length >= at) end = [110 + x.measureText(seen).width, y];
    at += l.length + 1;
    y += 172;
  };
  for (const w of whole.split(" ")) {
    if (line && x.measureText(`${line} ${w}`).width > 990) {
      put(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  put(line);
  x.fillStyle = film.caret;
  if (caret) x.fillRect(end[0] + 12, end[1] - 104, 15, 134);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};
const typed = (text: string, f: number, from: number, speed = 1) => text.slice(0, Math.max(0, Math.floor((f - from) * speed)));

const r = (k: string, i: number, a = 0, b = 1) => a + (b - a) * random(`${k}${i}`);

/** A sheet, given up: every fold is a mirror at a random place, so the paper never stretches. `k` goes from flat to ball. */
const COLS = 84, ROWS = 119;
const crumple = (g: THREE.BufferGeometry, seed: number, k: number) => {
  const p = g.attributes.position as THREE.BufferAttribute, glow = g.attributes.glow as THREE.BufferAttribute;
  const folds = Array.from({ length: 30 }, (_, i) => {
    const z = r(`z${seed}`, i, -0.75, 0.75), a = r(`a${seed}`, i, 0, 6.283), s = Math.sqrt(1 - z * z);
    return [s * Math.cos(a), s * Math.sin(a), z, i < 12 ? 0.34 - i * 0.008 + r(`d${seed}`, i, -0.03, 0.03) : r(`d${seed}`, i, 0.2, 0.25), Math.min(1, Math.max(0, k * 2 - i / 30))];
  });
  for (let j = 0, n = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++, n++) {
    let x = (i / COLS - 0.5) * PAGE.w, y = (0.5 - j / ROWS) * PAGE.h, z = 0;
    for (const [a, b, c, d, m] of folds) {
      const over = x * a + y * b + z * c - d;
      if (over > 0 && m > 0) {
        x -= 2 * over * a * m;
        y -= 2 * over * b * m;
        z -= 2 * over * c * m;
      }
    }
    p.setXYZ(n, x, y, z);
    glow.setX(n, Math.max(0, 1.25 - 3.3 * Math.hypot(x, y, z)));
  }
  p.needsUpdate = glow.needsUpdate = true;
  g.computeBoundingSphere();
  return g;
};
const sheet = () => {
  const g = new THREE.PlaneGeometry(PAGE.w, PAGE.h, COLS, ROWS);
  g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array((COLS + 1) * (ROWS + 1)), 1));
  return g;
};
/** Paper that can be lit from inside: where it is close to the lamp, it is brighter. */
const lantern = (map: THREE.Texture) => {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide, flatShading: true, emissive: film.lamp, emissiveIntensity: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow;\nvarying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= (0.35 + 1.15 * vGlow) * (0.72 + 0.28 * abs(normal.z)) * (0.4 + 0.6 * diffuseColor.rgb);");
  };
  return m;
};

/** Where every draft ends up: two rows along the road. */
const SPOT = Array.from({ length: 31 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * 2.05, z: -4.6 - (i >> 1) * 2.7, y: 0.2, spin: [r("s", i, 0, 6), r("t", i, 0, 6), r("u", i, 0, 6)] as [number, number, number] }));
const soft = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const e = document.createElement("canvas"), x = e.getContext("2d")!, g = (e.width = e.height = 256, x.createRadialGradient(128, 128, 0, 128, 128, 128));
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${(1 - i / 12) ** 2.4})`);
    x.fillStyle = "#000";
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    return (t = new THREE.CanvasTexture(e));
  };
})();
/** The light of a lamp on the road. It makes the road itself brighter, so one still sees the stones. */
const Pool: React.FC<{ at: { x: number; z: number }; on: number }> = ({ at, on }) => on <= 0 ? null : (
  <>
    {[0, 1, 2].map((i) => (
      <mesh key={i} position={[at.x, 0.008 + i * 0.002, at.z]} rotation-x={-Math.PI / 2} renderOrder={2 + i}>
        <planeGeometry args={[4.6 - i * 0.7, 4.6 - i * 0.7]} />
        <meshBasicMaterial map={soft()} color={new THREE.Color("#ffc27a").multiplyScalar(on)} transparent depthWrite={false} toneMapped={false} blending={THREE.CustomBlending} blendSrc={THREE.DstColorFactor} blendDst={THREE.OneFactor} />
      </mesh>
    ))}
    <mesh position={[at.x, 0.016, at.z]} rotation-x={-Math.PI / 2} renderOrder={6}><planeGeometry args={[2.4, 2.4]} /><meshBasicMaterial map={soft()} color={new THREE.Color("#7a3c10").multiplyScalar(on * 0.55)} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
  </>
);

type Ball = { x: number; y: number; z: number; spin: [number, number, number]; on: number; look: number };
const Balls: React.FC<{ all: Ball[] }> = ({ all }) => {
  const kit = useMemo(() => {
    const maps = [...film.drafts, film.drafts[0]].map((d, i) => drawn(i + 1, d, false));
    return { shapes: [11, 22, 33, 44, 55].map((s) => crumple(sheet(), s, 1)), mats: Array.from({ length: 31 }, (_, i) => lantern(maps[i % 4])) };
  }, []);
  return (
    <>
      {all.map((b, i) => {
        const m = kit.mats[i % 31];
        m.emissiveIntensity = b.on * 1.25;
        return <mesh key={i} geometry={kit.shapes[b.look % 5]} material={m} position={[b.x, b.y, b.z]} rotation={b.spin} castShadow receiveShadow />;
      })}
    </>
  );
};

/** One of the first drafts: it comes, it is typed, it is crumpled, it drops and rolls to its place. */
const Try: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame(), { come, type, end } = TRY[i], text = film.drafts[i], spot = SPOT[i];
  const words = typed(text, f, type, text.length / (end - type - 9)), g = useMemo(sheet, []), map = useMemo(() => drawn(i + 1, words, true), [words, i]);
  const mat = useMemo(() => lantern(map), [map]);
  if (f < come) return null;
  const k = go(f, [end, end + 9], [0, 1], (t) => t * t * (3 - 2 * t)), t = Math.max(0, f - end - 6) / 30, drop = 0.9 + 0.7 * t - 6.5 * t * t;
  const land = 0.41, late = Math.max(0, t - land), roll = go(late, [0, 0.95], [0, 1], out), y = t < land ? drop : 0.2 + 0.26 * Math.abs(Math.sin(late * 9.5)) * Math.exp(-late * 4.2);
  const inn = go(f, [come, come + 12], [1, 0], out), way = go(t, [0, land], [0, 0.2], (u) => u) + roll * 0.8;
  crumple(g, [11, 22, 33][i], k);
  return <mesh geometry={g} material={mat} castShadow receiveShadow position={[spot.x * way, y + inn * 1.7, -2.75 + (spot.z + 2.75) * way + 0.62 * go(f, [end + 2, end + 9], [0, 1], out) * (1 - roll)]} rotation={[inn * 0.5 - way * spot.spin[0] * k, (i % 2 ? -0.07 : 0.07) * (1 - k) + way * spot.spin[1], inn * (i % 2 ? 0.16 : -0.16) + way * spot.spin[2]]} />;
};
const shown = (i: number, f: number) => f >= TRY[i].come;

/** The many: they fall pair by pair, each one a bit sooner. */
const fallen = (f: number): Ball[] => SPOT.map((s, i) => {
  const hit = i < 3 ? -99 : CUTS[1] + 5 + 46 * (1 - (1 - (i - 3) / 28) ** 1.35), t = (f - hit) / 30;
  const y = t < 0 ? 0.2 + (-t) * 13 : 0.2 + 0.42 * Math.abs(Math.sin(t * 8.5)) * Math.exp(-t * 5.5), away = Math.min(0, t);
  return { ...s, x: s.x - away * (i % 2 ? 1.4 : -1.4), y, spin: [s.spin[0] + away * 9, s.spin[1], s.spin[2] - away * 6] as [number, number, number], on: 0, look: i };
}).filter((b) => b.y < 12);

/** The dart: the page is cut along its creases once, then every piece turns around them. */
type Piece = { uv: number[][]; at: number[][]; does: boolean[] };
const HI = PAGE.h, TAN = Math.tan(Math.PI / 8);
const CREASE = [{ a: [0, HI], d: [1, -1] }, { a: [0, HI], d: [TAN, -1] }, { a: [0.018, HI], d: [0.115, -HI] }].map((c) => ({ a: c.a, d: c.d.map((v) => v / Math.hypot(c.d[0], c.d[1])) }));
const side = (p: number[], c: { a: number[]; d: number[] }) => (p[0] - c.a[0]) * -c.d[1] + (p[1] - c.a[1]) * c.d[0]; // above 0: outside of the crease
const pieces = (() => {
  const p0 = [[0, 0], [0.5, 0], [0.5, HI], [0, HI]];
  let all: Piece[] = [{ uv: p0, at: p0, does: [] }];
  CREASE.forEach((c, n) => {
    const next: Piece[] = [];
    all.forEach((p) => [1, -1].forEach((want) => {
      const uv: number[][] = [], at: number[][] = [];
      p.at.forEach((v, i) => {
        const j = (i + 1) % p.at.length, w = p.at[j], sv = side(v, c) * want, sw = side(w, c) * want;
        if (sv >= -1e-9) { uv.push(p.uv[i]); at.push(v); }
        if ((sv > 1e-9 && sw < -1e-9) || (sv < -1e-9 && sw > 1e-9)) {
          const q = sv / (sv - sw);
          uv.push(p.uv[i].map((u, m) => u + (p.uv[j][m] - u) * q));
          at.push(v.map((u, m) => u + (w[m] - u) * q));
        }
      });
      if (at.length < 3) return;
      const flip = want > 0 && n < 2;
      next.push({ uv, at: flip ? at.map((v) => { const s = side(v, c); return [v[0] + 2 * s * c.d[1], v[1] - 2 * s * c.d[0]]; }) : at, does: [...p.does, want > 0] });
    }));
    all = next;
  });
  return all;
})();
const around = (p: THREE.Vector3, c: { a: number[]; d: number[] }, angle: number) => {
  const a = new THREE.Vector3(c.a[0], c.a[1], 0);
  return p.sub(a).applyAxisAngle(new THREE.Vector3(c.d[0], c.d[1], 0), angle).add(a);
};
/** `k`: how far each of the four folds is, from 0 to 1: corners, corners again, the middle, the wings. */
const dart = (k: number[]) => {
  const pos: number[] = [], uvs: number[] = [];
  for (const m of [1, -1]) for (const p of pieces) {
    const v = p.uv.map((q) => {
      const w = new THREE.Vector3(q[0], q[1], 0);
      if (p.does[0]) around(w, CREASE[0], k[0] * 3.11);
      if (p.does[1]) around(w, CREASE[1], k[1] * 3.09);
      if (p.does[2]) around(w, CREASE[2], -k[3] * 1.42);
      w.applyAxisAngle(new THREE.Vector3(0, 1, 0), -k[2] * 1.34);
      return [w.x * m, w.y, w.z];
    });
    for (let i = 1; i < v.length - 1; i++) (m > 0 ? [0, i, i + 1] : [0, i + 1, i]).forEach((n) => { pos.push(...v[n]); uvs.push(0.5 + p.uv[n][0] * m, p.uv[n][1] / HI); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
};
const Dart: React.FC<{ k: number[]; map: THREE.Texture; glow?: number }> = ({ k, map, glow = 0 }) => {
  const g = useMemo(() => dart(k), [k.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.8} side={THREE.DoubleSide} flatShading emissive={film.lamp} emissiveIntensity={glow} emissiveMap={map} shadowSide={THREE.DoubleSide} /></mesh>;
};

const Eye: React.FC<{ eye: number[]; look: number[]; fov: number; roll?: number; shake?: number }> = ({ eye, look, fov, roll = 0, shake = 1 }) => {
  const f = useCurrentFrame(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const h = (k: number) => 0.005 * shake * (Math.sin(f * 0.11 + k * 7) + 0.6 * Math.sin(f * 0.27 + k * 3));
  camera.position.set(eye[0] + h(1), eye[1] + h(2), eye[2]);
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.fov = fov;
  camera.lookAt(look[0] + h(3), look[1] + h(4), look[2]);
  camera.updateProjectionMatrix();
  return null;
};

/** The name, as a plane would write it: one stroke for each letter, and no smoke between them. */
const arc = (x: number, y: number, rad: number, from: number, to: number, ry = rad) => Array.from({ length: 25 }, (_, i) => { const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180; return [x + rad * Math.cos(a), y + ry * Math.sin(a)]; });
const bowl = arc(0.5, 0.5, 0.5, 38, 322), A = [...bowl, [0.98, 0.62], [1.0, 0.98], [1.0, 0.6], [1.0, 0.28], ...arc(1.24, 0.24, 0.24, 180, 285)];
const G = [...bowl, [0.98, 0.62], [1.0, 0.98], [1.0, 0.5], [1.0, 0], ...arc(0.52, -0.12, 0.48, 0, -150, 0.46)];
const I = [[0, 1.0], [0, 0.6], [0, 0.28], ...arc(0.24, 0.24, 0.24, 180, 285)], N = [[0, 1.0], [0, 0.5], [0, 0.02], [0, 0.45], ...arc(0.44, 0.56, 0.44, 180, 0), [0.88, 0.3], ...arc(1.12, 0.24, 0.24, 180, 285)];
const STROKES = [[A, 0], [G, 1.66], [A, 3.06], [I, 4.72], [N, 5.42]].map(([s, x]) => (s as number[][]).map((p) => new THREE.Vector3(p[0] + (x as number) - 3.35, p[1], 0)));
const DOT = new THREE.Vector3(4.72 - 3.35, 1.5, 0);
const route = (() => {
  const all: { p: THREE.Vector3; on: boolean; at: number }[] = [];
  let at = 0;
  const add = (p: THREE.Vector3, on: boolean) => { if (all.length) at += p.distanceTo(all[all.length - 1].p) * (on ? 1 : 0.55); all.push({ p, on, at }); };
  const link = (pts: THREE.Vector3[]) => new THREE.CatmullRomCurve3(pts, false, "centripetal").getSpacedPoints(36);
  link([new THREE.Vector3(-0.3, -1.5, 6.4), new THREE.Vector3(-0.9, -0.5, 3.6), new THREE.Vector3(-2.0, 0.1, 1.0), STROKES[0][0]]).forEach((p) => add(p, false));
  STROKES.forEach((s, i) => {
    const c = new THREE.CatmullRomCurve3(s, false, "centripetal");
    c.getSpacedPoints(Math.round(c.getLength() * 45)).forEach((p) => add(p, true));
    const e = s[s.length - 1], n = STROKES[i + 1]?.[0];
    link(n ? [e, new THREE.Vector3((e.x + n.x) / 2 + 0.05, (e.y + n.y) / 2, 0.45), n] : [e, new THREE.Vector3(e.x + 0.8, 0.7, 0.5), new THREE.Vector3(e.x + 1.6, 2.4, 1.6), new THREE.Vector3(e.x + 1.2, 5.2, 3)]).forEach((p) => add(p, false));
  });
  return all;
})();
const TOTAL = route[route.length - 1].at;
const where = (d: number) => {
  let i = route.findIndex((q) => q.at >= d);
  if (i < 1) i = d <= 0 ? 1 : route.length - 1;
  const a = route[i - 1], b = route[i], q = b.at > a.at ? Math.min(1, Math.max(0, (d - a.at) / (b.at - a.at))) : 0;
  return { p: a.p.clone().lerp(b.p, q), on: b.on };
};
const flown = (f: number) => go(f, [CUTS[3] - 4, CUTS[3] + 92], [0, TOTAL], (t) => t + 0.05 * Math.sin(t * Math.PI * 2) * -1);

const PUFFS = 1500;
const Smoke: React.FC<{ f: number }> = ({ f }) => {
  const kit = useMemo(() => {
    const spots = route.filter((q) => q.on), len: { p: THREE.Vector3; at: number }[] = [];
    for (let i = 0; i < PUFFS; i++) { const q = spots[Math.floor((i / PUFFS) * spots.length)]; len.push({ p: q.p, at: q.at }); }
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaMap: soft(), color: "#fff", transparent: true, opacity: 0.58, depthWrite: false, toneMapped: false }), PUFFS);
    m.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < PUFFS; i++) m.setColorAt(i, c.set("#ffffff").lerp(new THREE.Color("#ffd9d2"), r("c", i, 0, 0.6)));
    return { m, len };
  }, []);
  const o = new THREE.Object3D(), d = flown(f);
  kit.len.forEach((q, i) => {
    const age = Math.max(0, d - q.at - 0.25), s = age > 0 ? (0.13 + 0.21 * (1 - Math.exp(-age * 0.8)) + 0.012 * age * 0.3) * r("w", i, 0.75, 1.25) : 0, w = 0.05 * (1 - Math.exp(-age * 0.5));
    o.position.set(q.p.x + r("x", i, -w, w), q.p.y + r("y", i, -w, w), q.p.z - 0.02 + i * 1e-5);
    o.rotation.z = r("q", i, 0, 6);
    o.scale.setScalar(s);
    o.updateMatrix();
    kit.m.setMatrixAt(i, o.matrix);
  });
  kit.m.instanceMatrix.needsUpdate = true;
  return <primitive object={kit.m} />;
};

const Sky: React.FC<{ map: THREE.Texture; turn: number }> = ({ map, turn }) => <mesh rotation-y={turn} scale={[-1, 1, 1]}><sphereGeometry args={[100, 96, 64]} /><meshBasicMaterial map={map} side={THREE.BackSide} toneMapped={false} depthWrite={false} color="#c9cfe0" /></mesh>;

/** Words that are typed, like everything here. */
const Says: React.FC<{ text: string; from: number; to: number; size?: number; style: React.CSSProperties; speed?: number }> = ({ text, from, to, size = 72, style, speed = 1.3 }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  const now = typed(text, f, from, speed);
  return (
    <div style={{ position: "absolute", left: 0, width: "100%", display: "flex", justifyContent: "center", fontFamily: FACE, fontWeight: 700, fontSize: size, letterSpacing: "-0.035em", color: "#fff", whiteSpace: "pre", ...style }}>
      <span style={{ position: "relative" }}><span style={{ opacity: 0 }}>{text}</span><span style={{ position: "absolute", left: 0, top: 0 }}>{now}<span style={{ display: "inline-block", width: size * 0.09, height: size * 0.92, marginLeft: size * 0.08, verticalAlign: "-0.14em", background: film.caret, opacity: now.length < text.length || Math.floor((f - from) / 9) % 2 === 0 ? 1 : 0 }} /></span></span>
    </div>
  );
};

export const size = { durationInFrames: 500, fps: 30, width: 1920, height: 1080 };
const Again: React.FC = () => {
  const f = useCurrentFrame(), places = usePlaces(["runway", "dawn"] as const);
  const n = CUTS.filter((c) => c <= f).length - 1, end = CUTS[n + 1] ?? LAST, t = (f - CUTS[n]) / (end - CUTS[n]);
  const mix = (a: number, b: number, e = (x: number) => x) => a + (b - a) * e(Math.min(1, Math.max(0, t)));
  const words = typed(film.last, f, TYPE, 1.25), page = useMemo(() => drawn(32, words, f < FOLD, f >= TYPE + 28 ? film.note : ""), [words, f < FOLD, f >= TYPE + 28]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!places) return <AbsoluteFill style={{ background: "#000" }} />;

  // Evening comes while the drafts fall, and it is night when the last one is written.
  const day = new THREE.Color().setRGB(1.5, 1.42, 1.32), eve = new THREE.Color().setRGB(0.62, 0.46, 0.5), night = new THREE.Color().setRGB(0.12, 0.15, 0.27);
  const e1 = go(f, [CUTS[1], CUTS[2]], [0, 1], (x) => x), e2 = go(f, [CUTS[2], LAMPS], [0.35, 1], (x) => x), tint = f < CUTS[2] ? day.lerp(eve, e1) : eve.lerp(night, e2), bright = f < CUTS[2] ? 1 - 0.5 * e1 : 0.5 - 0.34 * e2;

  // The plane: it folds, tips over, waits for a moment, and runs.
  const k = [go(f, [FOLD, FOLD + 9], [0, 1], inOut), go(f, [FOLD + 8, FOLD + 17], [0, 1], inOut), go(f, [FOLD + 17, FOLD + 28], [0, 1], inOut), go(f, [FOLD + 23, FOLD + 34], [0, 1], out)];
  const tip = go(f, [FOLD + 14, FOLD + 38], [0, 1], inOut), s = Math.max(0, f - RUN) / 30, gone = 3.4 * s + 9.5 * s * s, up = Math.max(0, s - 0.75), high = 0.72 + 6.2 * up * up, climb = Math.min(0.75, up * 0.95);
  const z = -2.75 - gone, follow = go(f, [RUN - 6, RUN + 16], [0, 1], inOut), eyeZ = -gone * 0.96 * follow + 0.1 * tip - 0.5 * follow;
  const d = flown(f), at = where(d), next = where(d + 0.12);
  return (
    <AbsoluteFill style={{ background: "#0b1020" }}>
      <Audio src={staticFile("again.m4a")} />
      <ThreeCanvas key={n < 3 ? "road" : "sky"} width={W} height={H} shadows="soft" dpr={1} camera={{ fov: 35, near: 0.05, far: 300 }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        {n < 3 ? (
          <>
            <Ground place={places.runway} ahead={0.289} power={0.85 * bright} tint={tint} />
            <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[60, 160]} /><shadowMaterial color="#0a0d18" opacity={0.62 * (n === 2 ? 0.4 * (1 - e2) + 0.12 : 1)} /></mesh>
            <directionalLight castShadow position={[3.6, 12, 3.4]} intensity={2.5 * (n === 2 ? 0.28 * (1 - e2) + 0.06 : bright)} color={n === 2 ? "#aebcff" : "#fff3df"} shadow-mapSize={[4096, 4096]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={14} shadow-camera-bottom={-30} shadow-camera-far={70} shadow-radius={5} shadow-bias={-0.0006} shadow-normalBias={0.02} />
          </>
        ) : null}
        {n === 0 ? <><directionalLight position={[-2, 3, 8]} intensity={2.3} color="#f1f4ff" /><Eye eye={[mix(-0.3, 0.3), mix(0.84, 0.66), mix(-0.1, 0.3)]} look={[mix(-0.04, 0.05), mix(1.0, 0.95), -2.75]} fov={29.5} />{[0, 1, 2].map((i) => shown(i, f) ? <Try key={i} i={i} /> : null)}</> : null}
        {n === 1 ? <><Eye eye={[mix(-0.6, 0.35), mix(0.55, 2.0, inOut), mix(-0.6, -7)]} look={[mix(0.1, 0), mix(0.95, 0.5, inOut), mix(-14, -24)]} fov={46} roll={mix(-0.03, 0.015)} /><Balls all={fallen(f)} /></> : null}
        {n === 2 ? (
          <>
            <Eye eye={[mix(0.3, 0), 0.86 + 0.78 * tip + Math.max(0, high - 0.72) * 0.8, eyeZ]} look={[0, 0.86 + (high - 0.72) * 1.05 - 0.02 * tip, z - 0.2 - 3 * tip - 2.2 * follow]} fov={35 + 17 * follow} roll={0.03 * Math.sin(up * 2)} />
            <Balls all={SPOT.map((b, i) => { const a = LAMPS + (i >> 1) * 2.1 + (i % 2) * 1.05, u = f - a; return { ...b, look: i, on: u < 0 ? 0 : Math.min(1, 1.5 * Math.exp(-u / 3) * (u > 1 && u < 3 ? 0.3 : 1) + (1 - Math.exp(-u / 4))) }; })} />
            {SPOT.map((b, i) => <Pool key={i} at={b} on={go(f, [LAMPS + (i >> 1) * 2.1 + (i % 2) * 1.05, LAMPS + (i >> 1) * 2.1 + 9], [0, 1])} />)}
            {f > LAMPS ? <><pointLight position={[-1.6, 0.35, z - 0.3]} intensity={2.4 * go(f, [LAMPS, LAMPS + 14], [0, 1])} color="#ffb765" distance={7} /><pointLight position={[1.6, 0.35, z - 0.3]} intensity={2.4 * go(f, [LAMPS, LAMPS + 14], [0, 1])} color="#ffb765" distance={7} /></> : null}
            <pointLight position={[0.2, high + 1.1, eyeZ + 0.2]} intensity={8.5} color="#eef1ff" distance={9} />
            <group position={[0, high + 0.12 * (1 - tip) + (tip > 0 ? 0.02 * Math.sin(f * 0.5) * tip : 0), z]} rotation={[-tip * (Math.PI / 2) + climb, 0.12 * Math.sin(s * 5) * follow, 0]}>
              <group position={[0, -PAGE.h / 2, 0]}><Dart k={k} map={page} /></group>
            </group>
          </>
        ) : null}
        {n === 3 ? (
          <>
            <Eye eye={[mix(-0.5, 0.15, out), mix(-0.5, 0.1, out), mix(7.9, 8.8)]} look={[mix(-0.35, 0, out), mix(0.55, 0.28, out), 0]} fov={36} shake={2} />
            <group rotation-x={-0.46}><Sky map={places.dawn.sky} turn={mix(6.45, 6.85)} /></group>
            <hemisphereLight args={["#fff4ee", "#8fa0d8", 2.2]} /><directionalLight position={[4, 3, 5]} intensity={1.7} color="#ffe0cc" />
            <Smoke f={f} />
            <Wing at={at.p} to={next.p} map={page} />
            <Dot f={f} />
          </>
        ) : null}
      </ThreeCanvas>
      <Says text={film.worse} from={CUTS[1] + 6} to={CUTS[2]} style={{ top: 92 }} />
      <Says text={film.turn} from={FOLD + 22} to={RUN + 36} style={{ top: 92 }} speed={1.1} />
      <Says text={film.line} from={CUTS[3] + 96} to={LAST + 1} size={58} style={{ bottom: 104 }} speed={1.4} />
    </AbsoluteFill>
  );
};

const Wing: React.FC<{ at: THREE.Vector3; to: THREE.Vector3; map: THREE.Texture }> = ({ at, to, map }) => {
  const dir = to.clone().sub(at);
  if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0);
  dir.normalize();
  // The top of the plane looks to us, and a little to the inside of the curve.
  const top = new THREE.Vector3(0.1, 0.35, 1).addScaledVector(dir, -new THREE.Vector3(0.1, 0.35, 1).dot(dir)).normalize(), m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, top), dir, top);
  return <group position={[at.x, at.y, at.z + 0.18]} quaternion={new THREE.Quaternion().setFromRotationMatrix(m)} scale={0.62}><group position={[0, -PAGE.h * 0.3, 0]}><Dart k={[1, 1, 1, 1]} map={map} /></group></group>;
};
/** The first draft comes back, as the dot on the i. */
const Dot: React.FC<{ f: number }> = ({ f }) => {
  const g = useMemo(() => crumple(sheet(), 44, 1), []), mat = useMemo(() => lantern(drawn(1, film.drafts[0], false)), []), t = go(f, [CUTS[3] + 74, CUTS[3] + 92], [0, 1], (x) => x);
  if (t <= 0) return null;
  mat.emissiveIntensity = 0.35;
  const hit = f - CUTS[3] - 92, s = 1.05 * (1 + (hit >= 0 ? 0.3 * Math.exp(-hit / 3) * Math.cos(hit * 0.9) : 0));
  const p = new THREE.Vector3(3.4, -4.4, 5).lerp(DOT.clone().setZ(0.15), t).add(new THREE.Vector3(0, 2.3 * Math.sin(t * Math.PI), 0));
  return <mesh geometry={g} material={mat} position={p} scale={s} rotation={[(1 - t) * 7 + 0.4 + f * 0.004, (1 - t) * 5 + f * 0.006, 0.3]} />;
};
export default Again;
