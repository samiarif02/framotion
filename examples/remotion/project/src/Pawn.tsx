// A film in 3D that shows moves with a real camera and says their names: the smallest piece on the board becomes the queen, and the end is the start.
// The chess set and the room are CC0, from Poly Haven. The camera runs through KEYS, everything else through `pose`.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Shoot } from "./fx";
import { go, inOut, into, out } from "./kit";
import { heat, land, Say, type Heard } from "./moves";
import words from "./pawn.json";

const heard = words as unknown as Heard, W = 1080, H = 1920, RED = "#f0301c";
const say = ["The *smallest piece* on the board,", "it *hops,*", "and every square it touches *glows.*", "*Whip* over to the clock,", "one minute left,", "*flip,*", "now *none.*", "*Pull focus,*", "and there's the king.", "*Freeze,*", "walk all the way around it,", "then *slam,*", "last square,", "*rise.*", "The smallest piece is a *queen* now.", "*Topple* the rest,", "and *loop,*", "back to the smallest piece."];
const hit = (w: string, n = 0) => Math.round(heard.filter(([x]) => x.toLowerCase().replace(/\W/g, "") === w)[n][1] * 30);
const HOP = hit("hops") - 8, EVERY = 13, GLOW = hit("glows"), WHIP = hit("whip") + 2, FLIP = hit("flip") + 3, NONE = hit("none"), PULL = hit("pull") - 8, KING = hit("king"), STEP = KING + 1, QUICK = 11, FREEZE = hit("freeze") + 1, SLAM = hit("slam") + 4, LAST = hit("last") + 2, RISE = hit("rise") + 2, TOPPLE = hit("topple") + 4, LOOP = hit("loop") + 1, END = hit("piece", 2) + 26;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const TOP = 0.1739, S = 0.5788, sq = (file: number, rank: number) => V((file - 3.5) * S, TOP, (rank - 4.5) * S); // files 0 to 7, ranks 1 to 8
const LANE = 3, X = sq(LANE, 1).x, CLOCK = V(4.7, 0, -1.4), GOAL = sq(LANE, 8);

// ---------------------------------------------------------------- the camera
type Key = { t: number; eye: THREE.Vector3; look: THREE.Vector3; fov: number; sharp: THREE.Vector3 | "hero"; wide?: number; by?: (k: number) => number };
const line = (k: number) => k, soft = (k: number) => k * k * (3 - 2 * k), START = { eye: V(0.5, 0.36, 0.36), look: V(X + 0.03, 0.52, -1.5), fov: 38 }, START2 = { eye: V(0.22, 0.4, 0.02), look: V(X, 0.53, -1.5), fov: 38 };
const KEYS: Key[] = [
  { t: 0, ...START, sharp: "hero", wide: 0.03 }, { t: HOP - 14, ...START2, sharp: "hero", wide: 0.03, by: line },
  { t: HOP + 8, eye: V(1.75, 1.2, 0.35), look: V(X, 0.62, -1.05), fov: 40, sharp: "hero", wide: 0.018, by: inOut }, { t: HOP + 4 * EVERY, eye: V(1.95, 1.6, 2.2), look: V(X, 0.5, 0.72), fov: 40, sharp: "hero", wide: 0.018, by: soft },
  { t: GLOW + 4, eye: V(1.55, 2.6, 2.95), look: V(X - 0.02, 0.3, 0.12), fov: 42, sharp: V(X, TOP, 0), wide: 0.012, by: inOut }, { t: WHIP - 3, eye: V(1.35, 2.65, 2.85), look: V(X - 0.02, 0.3, 0.1), fov: 42, sharp: V(X, TOP, 0), wide: 0.012, by: line },
  { t: WHIP + 8, eye: V(3.1, 1.25, 3.1), look: V(4.68, 0.84, -1.4), fov: 38, sharp: V(4.7, 0.6, -1.1), wide: 0.02, by: inOut }, { t: PULL - 6, eye: V(5.5, 0.62, 2.35), look: V(4.7, 0.8, -1.4), fov: 38, sharp: V(4.7, 0.6, -1.1), wide: 0.02, by: line },
  { t: PULL + 5, eye: V(-0.13, 0.5, -1.15), look: V(-0.05, 0.66, 2.0), fov: 36, sharp: "hero", wide: 0.045, by: inOut }, { t: PULL + 15, eye: V(-0.13, 0.5, -1.11), look: V(-0.05, 0.66, 2.0), fov: 36, sharp: "hero", wide: 0.045, by: line },
  { t: PULL + 29, eye: V(-0.13, 0.52, -1.02), look: V(-0.02, 0.67, 2.0), fov: 35, sharp: V(0.289, 0.7, 2.03), wide: 0.045, by: inOut }, { t: FREEZE - 12, eye: V(-0.14, 0.56, -0.8), look: V(0.0, 0.7, 2.0), fov: 36, sharp: V(0.289, 0.7, 2.03), wide: 0.03, by: line },
];
const MID = V(X, 1.02, 1.74), R0 = V(-0.15, 0.62, -0.25);
/** What comes after the leap: once around, then the hit. */
const LATER: Key[] = [
  { t: SLAM + 1, eye: V(0.05, 0.62, -0.1), look: V(X + 0.05, 0.5, 2.03), fov: 40, sharp: "hero", wide: 0.02 }, { t: LAST - 2, eye: V(0.2, 0.75, 0.05), look: V(X + 0.05, 0.5, 2.03), fov: 40, sharp: "hero", wide: 0.02, by: out },
  { t: RISE - 6, eye: V(0.62, 1.05, 0.72), look: V(X, 0.42, 2.03), fov: 40, sharp: GOAL, wide: 0.024, by: inOut }, { t: RISE + 30, eye: V(0.2, 0.42, 0.28), look: V(X, 0.72, 2.03), fov: 40, sharp: "hero", wide: 0.024, by: inOut },
  { t: TOPPLE - 7, eye: V(-1.15, 0.5, 0.4), look: V(X, 0.72, 2.03), fov: 40, sharp: "hero", wide: 0.024, by: soft }, { t: TOPPLE + 9, eye: V(-1.7, 2.9, -1.7), look: V(X + 0.12, 0.5, 1.75), fov: 47, sharp: "hero", wide: 0.008, by: inOut },
  { t: LOOP - 1, eye: V(-1.25, 3.0, -1.85), look: V(X + 0.12, 0.45, 1.75), fov: 47, sharp: "hero", wide: 0.008, by: line },
];
const RESET = LOOP + 5;
const between = (keys: Key[], t: number, hero: THREE.Vector3) => {
  const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((k) => t < k.t) - 1 < 0 ? (t < keys[0].t ? 0 : keys.length - 2) : keys.findIndex((k) => t < k.t) - 1)), a = keys[i], b = keys[i + 1], k = (b.by ?? inOut)(clamp((t - a.t) / (b.t - a.t))), at = (s: Key["sharp"]) => (s === "hero" ? hero : s);
  return { eye: a.eye.clone().lerp(b.eye, k), look: a.look.clone().lerp(b.look, k), fov: a.fov + (b.fov - a.fov) * k, sharp: at(a.sharp).clone().lerp(at(b.sharp), k), wide: (a.wide ?? 0) + ((b.wide ?? 0) - (a.wide ?? 0)) * k };
};
const view = (t: number, hero: THREE.Vector3): ReturnType<typeof between> => {
  if (t < FREEZE - 12) return between(KEYS, t, hero);
  if (t < SLAM + 1) { // around what hangs in the air
    const k = clamp((t - FREEZE + 4) / (SLAM - 7 - FREEZE + 4)), a = Math.PI + 0.06 + inOut(clamp(k * 0.86 + 0.07)) * Math.PI * 2 - inOut(0.07) * Math.PI * 2, r = 2.02 - 0.3 * Math.sin(k * Math.PI), eye = V(MID.x + Math.sin(a) * r, 0.95 + 0.45 * Math.sin(k * Math.PI), MID.z + Math.cos(a) * r), come = soft(clamp((t - FREEZE + 12) / 14)), go_ = inOut(clamp((t - SLAM + 9) / 10));
    const first = between(KEYS, FREEZE - 12.01, hero), last = LATER[0];
    return { eye: first.eye.lerp(eye, come).lerp(last.eye, go_), look: first.look.lerp(MID.clone().setY(1.0), come).lerp(last.look, go_), fov: 36 + 6 * come - 2 * go_, sharp: hero.clone(), wide: 0.02 };
  }
  if (t < LOOP - 1) return between(LATER, t, hero);
  const back = between([{ t: -40, eye: V(0.64, 0.33, 0.52), look: START.look, fov: 38, sharp: "hero", wide: 0.03 }, { ...KEYS[0], by: line }], t - END, hero), k = inOut(clamp((t - LOOP + 1) / 13)), from = LATER[LATER.length - 1];
  return { eye: from.eye.clone().lerp(back.eye, k), look: from.look.clone().lerp(back.look, k), fov: from.fov + (back.fov - from.fov) * k, sharp: hero.clone(), wide: 0.008 + 0.022 * k };
};

// ---------------------------------------------------------------- the pieces
type Piece = { o: THREE.Object3D; home: THREE.Vector3; dark: boolean; far: number; n: number; away: THREE.Vector3; foot: number; turn: number };
type Set = { all: THREE.Group; pieces: Piece[]; hero: THREE.Group; pawn: THREE.Object3D; queen: THREE.Object3D };
const useSet = () => {
  const [set, done] = useState<{ set: Set; light: THREE.Texture } | null>(null), [wait] = useState(() => delayRender("chess", { timeoutInMilliseconds: 90000 }));
  useEffect(() => {
    Promise.all([new GLTFLoader().loadAsync(staticFile("chess/chess.gltf")), new HDRLoader().loadAsync(staticFile("places/library.hdr"))]).then(([{ scene }, light]) => {
      light.mapping = THREE.EquirectangularReflectionMapping;
      const all = new THREE.Group(), get = (n: string) => { const o = scene.getObjectByName(n)!.clone(); o.scale.setScalar(10); o.position.set(0, 0, 0); o.traverse((x) => { x.castShadow = x.receiveShadow = true; const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.map) { m.map.anisotropy = 8; if (n === "board") { m.roughness = 3; m.envMapIntensity = 0.12; } } }); const g = new THREE.Group(); g.add(o); return g; };
      all.add(get("board"));
      const row = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"], pieces: Piece[] = [], put = (kind: string, color: string, file: number, rank: number) => {
        const two = kind === "king" || kind === "queen" ? "" : `_0${file > 3 && kind !== "pawn" ? 2 : 1}`, o = get(`piece_${kind}_${color}${two}`), home = sq(file, rank), away = home.clone().sub(GOAL).setY(0);
        o.position.copy(home); all.add(o); pieces.push({ o, home, dark: color === "black", far: away.length(), n: pieces.length, away: away.normalize(), foot: kind === "pawn" ? 0.13 : 0.18, turn: (random(`r${file}${rank}`) - 0.5) * 0.3 });
      };
      row.forEach((k, i) => { put(k, "white", i, 1); if (i !== LANE) put("pawn", "white", i, i === 5 ? 3 : i === 0 ? 4 : 2); if (i !== LANE) { put(k, "black", i, 8); put("pawn", "black", i, i === 6 ? 6 : i === 1 ? 5 : 7); } });
      const red = new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25 }), hero = new THREE.Group(), pawn = get("piece_pawn_white_01"), queen = get("piece_queen_white");
      [pawn, queen].forEach((p) => { p.traverse((x) => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).material = red; }); hero.add(p); });
      all.add(hero);
      done({ set: { all, pieces, hero, pawn, queen }, light });
    }).catch(cancelRender);
  }, []);
  useEffect(() => { if (set) continueRender(wait); }, [set, wait]);
  return set;
};
const ranks = [2, 3, 4, 5, 6];
/** Where the red one is, and how flat it is pressed. */
const heroAt = (t: number) => {
  if (t >= RESET) return { p: sq(LANE, 2), flat: 0, lean: 0 };
  if (t < STEP - 2) { const q = clamp((t - HOP) / EVERY, 0, 4), i = Math.min(3, Math.floor(q)), k = q - i, p = sq(LANE, ranks[i]).lerp(sq(LANE, ranks[i + 1]), k); p.y += 4 * k * (1 - k) * 0.4; const since = (t - HOP) - Math.round(q) * EVERY; return { p, flat: t > HOP - 5 && t < HOP + 4 * EVERY + 9 ? Math.exp(-(since ** 2) / 5) : 0, lean: q > 0 && q < 4 ? Math.sin(k * Math.PI * 2) * 0.16 : 0 }; }
  if (t < FREEZE - 12) { const k = clamp((t - STEP) / QUICK), p = sq(LANE, 6).lerp(sq(LANE, 7), k); p.y += 4 * k * (1 - k) * 0.42; return { p, flat: Math.exp(-((t - STEP - QUICK) ** 2) / 5), lean: Math.sin(k * Math.PI * 2) * 0.14 }; }
  const up = out(clamp((t - FREEZE + 11) / 13)), down = into(clamp((t - SLAM + 8) / 8)), p = sq(LANE, 7).lerp(GOAL, 0.5 * up + 0.5 * down); p.y += (0.62 + 0.03 * Math.sin(t * 0.06)) * up * (1 - down);
  return { p, flat: t >= SLAM ? Math.exp(-(t - SLAM) / 3) : Math.exp(-((t - FREEZE + 12) ** 2) / 5), lean: 0.34 * up * (1 - down) };
};
const MARKS = [3, 4, 5, 6].map((r, i) => ({ p: sq(LANE, r), at: HOP + (i + 1) * EVERY, big: false })).concat([{ p: sq(LANE, 7), at: STEP + QUICK, big: false }, { p: GOAL, at: SLAM, big: true }]);

/** The clock: its right half turns over, as in an old station. */
const face = (text: string, dim: boolean) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const x = c.getContext("2d")!; x.fillStyle = "#141318"; x.fillRect(0, 0, 1024, 640); x.fillStyle = dim ? "#77737e" : "#f6f3ea"; x.font = "800 430px Archivo"; x.textAlign = "center"; x.textBaseline = "middle"; x.letterSpacing = "-18px"; x.fillText(text, 505, 345); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const half = (t: THREE.Texture, top: boolean) => { const g = new THREE.PlaneGeometry(1, 0.31), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) / 2 + (top ? 0.5 : 0)); g.translate(0, top ? 0.158 : -0.158, 0); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: 0.55, roughness: 0.42, side: THREE.DoubleSide })); };
const useClock = () => useMemo(() => {
  const g = new THREE.Group(), add = (m: THREE.Object3D, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }, body = new THREE.MeshPhysicalMaterial({ color: "#1d3fd6", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }), brass = new THREE.MeshStandardMaterial({ color: "#e0a63f", metalness: 1, roughness: 0.24 });
  add(new THREE.Mesh(new RoundedBoxGeometry(1.34, 1.02, 0.5, 8, 0.12), body), 0, 0.54, 0); add(new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.76, 0.06, 6, 0.03), new THREE.MeshStandardMaterial({ color: "#0b0a10", roughness: 0.6 })), 0, 0.54, 0.235);
  const L = add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 48), brass), -0.38, 1.1, 0), R = add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 48), brass), 0.38, 1.06, 0);
  [-0.45, 0.45].forEach((x) => add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.06, 32), brass), x, 0.02, 0.08));
  const one = face("1:00", false), none = face("0:00", false), dial = new THREE.Group(); dial.position.set(0, 0.54, 0.285); g.add(dial);
  const topNew = half(none, true), lowOld = half(one, false), leafOld = half(one, true), leafNew = half(none, false); lowOld.position.z = 0; leafNew.rotation.x = Math.PI; const leaf = new THREE.Group(); leafOld.position.z = 0.003; leaf.add(leafOld); const other = new THREE.Group(); other.add(leafNew); leafNew.rotation.x = 0; leafNew.position.z = 0.006; dial.add(topNew, lowOld, leaf, other);
  [-0.47, 0.47].forEach((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 16), brass); m.rotation.z = Math.PI / 2; m.position.set(x * 1.08, 0, 0.01); dial.add(m); });
  g.position.copy(CLOCK); g.rotation.y = -0.1;
  return { g, L, R, leaf, other };
}, []);

const Light: React.FC<{ map: THREE.Texture }> = ({ map }) => {
  const { gl, scene } = useThree(), env = useMemo(() => new THREE.PMREMGenerator(gl).fromEquirectangular(map).texture, [gl, map]);
  scene.environment = env; scene.environmentIntensity = 0.42; scene.background = map; scene.backgroundIntensity = 0.27; scene.environmentRotation.set(0, 2.2, 0); scene.backgroundRotation.set(0, 2.2, 0);
  return null;
};
const BITS = 170;

export const Pawn: React.FC = () => {
  const f = useCurrentFrame(), got = useSet(), clock = useClock(), cam = useMemo(() => new THREE.PerspectiveCamera(38, W / H, 0.02, 200), []);
  const more = useMemo(() => {
    const tile = new THREE.PlaneGeometry(S * 0.965, S * 0.965), marks = MARKS.map((m) => { const o = new THREE.Mesh(tile, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.copy(m.p).setY(TOP + 0.003); return o; });
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!, g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, "rgba(255,255,255,.32)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const halo = new THREE.CanvasTexture(c);
    const glows = MARKS.map((m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(S * 3.4, S * 3.4), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.copy(m.p).setY(TOP + 0.005); return o; });
    const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.008), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 }), BITS), col = ["#ffcf3f", RED, "#fff4de", "#ffcf3f", "#2f55ff"]; for (let i = 0; i < BITS; i++) bits.setColorAt(i, new THREE.Color(col[i % col.length])); bits.castShadow = true; bits.frustumCulled = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(GOAL).setY(TOP + 0.01);
    return { marks, glows, bits, ring };
  }, []);
  if (!got) return <AbsoluteFill style={{ background: "#000" }} />;
  const { set, light } = got, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler();
  const pose = (t: number, c: THREE.PerspectiveCamera) => {
    const king = set.pieces.find((p) => p.dark && p.home.distanceTo(sq(4, 8)) < 0.01), fresh = t >= RESET, h = heroAt(t), up = fresh ? 0 : go(t, [RISE - 7, RISE + 20], [0, 1]), sunk = fresh ? 0 : go(t, [RISE - 15, RISE - 4], [0, 1], into);
    set.hero.position.copy(h.p); set.hero.rotation.set(h.lean, 0, 0);
    set.pawn.visible = fresh || t < RISE - 4; set.pawn.position.y = -0.62 * sunk; set.pawn.scale.set(1 + 0.16 * h.flat, 1 - 0.2 * h.flat, 1 + 0.16 * h.flat);
    set.queen.visible = !fresh && t >= RISE - 7; set.queen.position.y = -1.0 * (1 - up); set.queen.rotation.y = (1 - up) * 7 + (t - RISE) * 0.006;
    set.pieces.forEach((p) => {
      const o = p.o; o.position.copy(p.home); o.rotation.set(0, p.turn, 0); o.quaternion.setFromEuler(o.rotation);
      if (fresh) return;
      const r = (s: string) => random(`${s}${p.n}`);
      if (p === king) { const q = (t - KING + 9) / 13; if (q > 0 && q < 1) { o.position.y += 4 * q * (1 - q) * 0.24; eu.set(0, p.turn + inOut(q) * Math.PI * 2, 0); o.quaternion.setFromEuler(eu); } } // here he is
      if (p.dark) { // it all jumps when the red one does, hangs, and comes down together
        const rise = out(clamp((t - FREEZE + 9 - p.far) / 12)), down = into(clamp((t - SLAM + 8) / 8)), k = rise * (1 - down) * clamp((p.far - 0.35) / 1.1, 0.12);
        o.position.y += (0.1 + 0.5 * r("h") * Math.exp(-p.far * 0.28) + 0.02 * Math.sin(t * 0.07 + p.n)) * k; eu.set((r("a") - 0.5) * 0.9 * k, p.turn + (r("b") - 0.5) * 1.2 * k, (r("c") - 0.5) * 0.9 * k); o.quaternion.setFromEuler(eu);
      }
      const j = (t - SLAM - p.far * 1.3) / 9; if (j > 0 && j < 1) { o.position.y += 4 * j * (1 - j) * 0.3 * Math.exp(-p.far * 0.55); }
      const fall = clamp((t - TOPPLE - p.far * 5) / 13); if (p.dark && fall > 0) { const back = t - TOPPLE - p.far * 5 - 13, a = 1.5 * fall ** 2.2 - (back > 0 ? 0.16 * Math.abs(Math.sin(back * 0.42)) * Math.exp(-back / 6) : 0), axis = V(0, 1, 0).cross(p.away).normalize(), edge = p.away.clone().multiplyScalar(p.foot); qt.setFromAxisAngle(axis, a); o.quaternion.premultiply(qt); o.position.copy(p.home).add(edge).sub(edge.clone().applyQuaternion(qt)); }
    });
    MARKS.forEach((m, i) => { const q = heat(t, m.at, "#7a1f66", m.big ? 120 : 70), a = more.marks[i].material as THREE.MeshBasicMaterial, b = more.glows[i].material as THREE.MeshBasicMaterial, on = !fresh && t >= m.at ? 1 : 0, old = clamp((t - m.at - 110) / 40), again = m.big ? Math.exp(-(((t - RISE) / 16) ** 2)) : 0; a.color.set(again > 0.02 ? "#ffd27a" : q.color); a.opacity = on * (0.3 + 0.62 * Math.max(q.glow, again)) * (1 - old * (m.big ? 0.4 : 1)); b.color.set(again > 0.02 ? "#ffae3d" : q.color); b.opacity = on * Math.min(1, q.glow * 1.1 + again); });
    const w = (t - SLAM) / 20; more.ring.visible = !fresh && w > 0 && w < 1; more.ring.scale.setScalar(0.2 + 1.9 * out(clamp(w))); (more.ring.material as THREE.MeshBasicMaterial).opacity = (1 - clamp(w)) ** 1.5 * 0.9;
    for (let i = 0; i < BITS; i++) {
      const r = (s: string) => random(`${s}${i}`), a = r("a") * Math.PI * 2, second = i % 2 === 1; let p: THREE.Vector3, sc = 1;
      if (!second) { const e = out(clamp((t - FREEZE + 11) / 13)), d = into(clamp((t - SLAM + 8) / 12)), far = 0.25 + r("d") * 1.25; p = V(MID.x + Math.cos(a) * far * e, TOP + 0.02 + (0.1 + r("h") * 1.5) * e * (1 - d), MID.z - 0.1 + Math.sin(a) * far * e); sc = e * (1 - clamp((t - SLAM - 4) / 10)); }
      else { const q = t - RISE - 3, slow = (1 - Math.exp(-Math.max(0, q) * 0.1)) / 0.1, v = 0.025 + r("v") * 0.085; p = V(GOAL.x + Math.cos(a) * v * slow, Math.max(TOP + 0.01, TOP + 0.3 + (0.09 + r("h") * 0.11) * slow - 0.0011 * q * q), GOAL.z + Math.sin(a) * v * slow); sc = q > 0 ? 1 - clamp((q - 80) / 20) : 0; }
      eu.set(t * 0.1 * (second || t > SLAM - 8 || t < FREEZE ? 1 : 0.08) + i, i * 2.1 + (second ? t * 0.14 : 0), i); qt.setFromEuler(eu); m4.compose(p, qt, V(1, 1, 1).multiplyScalar(fresh ? 0.0001 : Math.max(0.0001, sc * (0.6 + 0.7 * r("s"))))); more.bits.setMatrixAt(i, m4);
    }
    more.bits.instanceMatrix.needsUpdate = true;
    const turn = land(t, FLIP - 5, 16, 0.5) * Math.PI; clock.leaf.rotation.x = Math.min(turn, Math.PI / 2); clock.leaf.visible = turn < Math.PI / 2; clock.other.rotation.x = Math.min(0, turn - Math.PI); clock.other.visible = turn >= Math.PI / 2; clock.R.position.y = 1.09 - 0.05 * go(t, [FLIP - 8, FLIP - 4], [0, 1]); clock.L.position.y = 1.05 + 0.05 * go(t, [FLIP - 8, FLIP - 4], [0, 1]);
    // It ticks with its whole body, and at nothing it jumps.
    const beat = (t - WHIP - 10) % 15, tick = t > WHIP + 9 && t < FLIP ? Math.exp(-beat / 2) * 0.02 * (Math.floor((t - WHIP - 10) / 15) % 2 ? 1 : -1) : 0, ring = t > NONE ? Math.exp(-(t - NONE) / 16) : 0; clock.g.rotation.z = tick + ring * 0.07 * Math.sin((t - NONE) * 2.2); clock.g.position.y = ring * 0.13 * Math.abs(Math.sin((t - NONE) * 0.55));
    const v = view(t, h.p.clone().add(V(0, 0.3, 0))), q = t - SLAM, k = q > 0 && !fresh ? 0.05 * Math.exp(-q / 4) : 0;
    c.fov = v.fov; c.position.copy(v.eye).add(V(Math.sin(q * 2.3) * k, Math.cos(q * 2.9) * k, 0)); c.up.set(0, 1, 0); c.lookAt(v.look.add(V(Math.sin(q * 2.1) * k, Math.cos(q * 2.6) * k, 0)));
    return v.sharp;
  };
  const wide = view(f, V(0, 0, 0)).wide, race = (f > WHIP - 4 && f < WHIP + 9) || (f > PULL - 7 && f < PULL + 6) || (f > LOOP - 2 && f < LOOP + 13);
  const sun = V(-6, 5.6, 1.1);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile("pawn.m4a")} />
      <ThreeCanvas width={W} height={H} style={{ position: "absolute" }} shadows="soft" dpr={1} camera={{ fov: 38, near: 0.02, far: 200 }} gl={{ antialias: false, alpha: true, toneMapping: THREE.NoToneMapping }}>
        <Light map={light} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[9, 96]} /><meshPhysicalMaterial color="#0f4a46" roughness={0.72} clearcoat={0.12} clearcoatRoughness={0.5} envMapIntensity={0.3} /></mesh>
        <directionalLight castShadow position={sun} intensity={4.3} color="#ffd6a0" shadow-mapSize={[4096, 4096]} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={0.1} shadow-camera-far={24} shadow-radius={5} shadow-bias={-0.0006} shadow-normalBias={0.01} />
        <directionalLight position={[5, 3, 4]} intensity={0.8} color="#8fb0ff" /><directionalLight position={[2, 3, -6]} intensity={0.5} color="#ffb27a" />
        {/* The bars of a window that nobody sees: only their shadow is in the picture. */}
        <group position={sun.clone().multiplyScalar(0.62)} onUpdate={(g) => g.lookAt(0, 0, 0)}>{[-2.1, -0.7, 0.7, 2.1].map((x) => <mesh key={x} castShadow position={[x, 0, 0]}><boxGeometry args={[0.16, 9, 0.05]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}{[-2.6, -0.9, 0.8, 2.5].map((y) => <mesh key={`y${y}`} castShadow position={[0, y, 0]}><boxGeometry args={[9, 0.16, 0.05]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}</group>
        <primitive object={set.all} /><primitive object={clock.g} />
        {more.marks.map((o, i) => <primitive key={i} object={o} />)}{more.glows.map((o, i) => <primitive key={i} object={o} />)}<primitive object={more.bits} /><primitive object={more.ring} />
        <Shoot frame={f} pose={pose} hero={set.hero} open={race ? 1.0 : 0.5} times={race ? 44 : wide > 0.028 ? 72 : f > FREEZE - 12 && f < SLAM ? 64 : 40} blur={wide} look={{ curve: 0.7 }} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(8,5,4,.82), rgba(8,5,4,.5) 18%, rgba(8,5,4,0) 34%)" }} />
      <Say texts={say} heard={heard} line={RED} size={88} style={{ top: 210 }} />
    </AbsoluteFill>
  );
};
export const size = { durationInFrames: END, fps: 30, width: W, height: H };
export default Pawn;
