// Things of today, for the moments when a talk names one: each is about 1 high around its middle, and does something when its word is said.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { continueRender, delayRender, random, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const PI = Math.PI, WHITE = "#f1f1ef", GREY = "#a9abae", DARK = "#222327";
type P = { accent: string; t: number }; // t: frames since the word is said, negative before it
const ease = (x: number) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q); };
const pop = (x: number) => { const q = Math.min(1, Math.max(0, x)); return 1 - (1 - q) ** 3 * Math.cos(q * 6); };
const Mat: React.FC<{ color?: string; rough?: number; metal?: number }> = ({ color = WHITE, rough = 0.42, metal = 0 }) => <meshPhysicalMaterial color={color} roughness={rough} metalness={metal} clearcoat={0.5} clearcoatRoughness={0.3} />;
type V = [number, number, number];
const Box: React.FC<{ at?: V; size: V; r?: number; color?: string; turn?: V; rough?: number }> = ({ at = [0, 0, 0], size, r = 0.03, color, turn = [0, 0, 0], rough }) => {
  const g = useMemo(() => new RoundedBoxGeometry(...size, 5, Math.min(r, Math.min(...size) / 2.01)), [size.join(), r]);
  return <mesh geometry={g} position={at} rotation={turn} castShadow receiveShadow><Mat color={color} rough={rough} /></mesh>;
};
/** A flat outline made thick. */
const Thick: React.FC<{ shape: THREE.Shape; deep: number; bevel?: number; front?: string; side?: string }> = ({ shape, deep, bevel = 0.02, front = WHITE, side = front }) => {
  const g = useMemo(() => { const x = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 40 }); x.translate(0, 0, -deep / 2); return x; }, [shape, deep, bevel]);
  return <mesh geometry={g} castShadow receiveShadow><meshPhysicalMaterial attach="material-0" color={front} roughness={0.4} clearcoat={0.5} /><meshPhysicalMaterial attach="material-1" color={side} roughness={0.45} clearcoat={0.4} /></mesh>;
};
const outline = (p: [number, number][]) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
/** A picture drawn with code, on a flat face. */
const Print: React.FC<{ at?: V; size: [number, number]; draw: (c: CanvasRenderingContext2D, w: number, h: number) => void; key_?: unknown[]; turn?: V; both?: boolean }> = ({ at = [0, 0, 0], size: [w, h], draw, key_ = [], turn = [0, 0, 0], both }) => {
  const tex = useMemo(() => { const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round((1024 * h) / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, [w, h]);
  useMemo(() => { const c = tex.image as HTMLCanvasElement, x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height); tex.needsUpdate = true; }, [tex, ...key_]);
  return <mesh position={at} rotation={turn}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} roughness={0.6} transparent side={both ? THREE.DoubleSide : THREE.FrontSide} /></mesh>;
};
const FONT = '"Host Grotesk"';
const bar = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = h / 2) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

const ARROW = outline([[0, 0], [0, -1], [0.235, -0.775], [0.385, -1.12], [0.55, -1.05], [0.4, -0.71], [0.71, -0.71]]);
/** The pointer of a mouse. Its tip is at 0, 0. */
const Pointer: React.FC<{ s?: number; press?: number; front?: string }> = ({ s = 1, press = 0, front }) => <group scale={s * (1 - 0.14 * press)} rotation={[0.1 * press, 0, 0.12]}><Thick shape={ARROW} deep={0.13} bevel={0.028} front={front ?? WHITE} side={DARK} /></group>;
const Ring: React.FC<{ k: number; r: number; color: string }> = ({ k, r, color }) => (k <= 0 || k >= 1 ? null : <mesh scale={0.15 + r * (1 - (1 - k) ** 2.4)}><ringGeometry args={[0.88, 1, 72]} /><meshBasicMaterial color={color} transparent opacity={(1 - k) ** 1.4} side={THREE.DoubleSide} /></mesh>);
const pressed = (t: number, at: number) => Math.max(0, 1 - Math.abs(t - at) / 3.2);
const Cursor: React.FC<P> = ({ accent, t }) => <group position={[-0.24, 0.5, 0]}><Pointer press={Math.max(pressed(t, 1), pressed(t, 11))} s={0.95} /><group position={[0, 0, -0.12]}><Ring k={(t - 1) / 16} r={0.55} color={accent} /><Ring k={(t - 11) / 16} r={0.75} color={accent} /></group></group>;

/** An ad as it stands on top of a search. */
const adOn = (accent: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
  bar(c, 0, 0, w, h, "#ffffff", 46); c.fillStyle = "#17181b"; c.font = `700 74px ${FONT}`; c.letterSpacing = "-2px"; c.fillText("Sponsored", 64, 128);
  bar(c, 64, 190, w * 0.72, 44, "#2b2c30"); bar(c, 64, 262, w * 0.5, 44, "#2b2c30"); [0.86, 0.8].forEach((k, i) => bar(c, 64, 350 + i * 50, (w - 128) * k, 22, "#c9cacd"));
  bar(c, 64, h - 150, 360, 96, accent, 48); c.fillStyle = "#15151a"; c.font = `700 48px ${FONT}`; c.textAlign = "center"; c.fillText("Visit site", 244, h - 86); c.textAlign = "left";
};
const Ad: React.FC<P & { press?: number }> = ({ accent, press = 0 }) => <group scale={1 - 0.02 * press}><Box size={[1.5, 1, 0.07]} r={0.034} /><Print at={[0, 0, 0.037]} size={[1.48, 0.98]} draw={adOn(accent)} key_={[accent]} /></group>;
/** Everybody clicks on it, and nobody buys. */
const Clicks: React.FC<P> = ({ accent, t }) => {
  const all = useMemo(() => Array.from({ length: 15 }, (_, i) => { const a = i * 2.4, r = 0.08 + 0.04 * i; return { x: -0.2 + Math.cos(a) * r * 1.25, y: -0.12 + Math.sin(a) * r * 0.82, z: 0.16 + 0.035 * (i % 5), from: a, at: -8 + i * 2.1, s: 0.3 + 0.12 * random(`s${i}`) }; }), []);
  return <group><Ad accent={accent} t={t} press={Math.max(...all.map((p) => pressed(t, p.at + 9)))} />{all.map((p, i) => { const k = ease((t - p.at) / 9), again = p.at + 9 + ((t - p.at - 9) > 14 ? 14 : 0); return t < p.at ? null : <group key={i} position={[p.x + Math.cos(p.from) * 1.9 * (1 - k), p.y + Math.sin(p.from) * 1.5 * (1 - k), p.z + 0.5 * (1 - k)]}><Pointer s={p.s} press={pressed(t, again)} front={i % 4 === 1 ? DARK : WHITE} /><group position={[0, 0, -0.03]}><Ring k={(t - again) / 13} r={0.17} color={DARK} /></group></group>; })}</group>;
};

const Robot: React.FC<P & { nr?: number }> = ({ accent, t, nr = 0 }) => {
  const look = 0.25 * Math.sin((t + nr * 9) / 11), blink = Math.abs(((t + nr * 13 + 400) % 46) - 3) < 2.2 ? 0.12 : 1, tap = Math.max(0, Math.sin((t + nr * 4) * 0.55)) * (t > -2 ? 1 : 0);
  return (
    <group position-y={-0.03}>
      <group position={[0, 0.24, 0]} rotation-y={look}>
        <Box size={[0.68, 0.5, 0.5]} r={0.14} /><Box at={[0, -0.005, 0.225]} size={[0.54, 0.34, 0.08]} r={0.09} color={DARK} rough={0.15} />
        {[-0.12, 0.12].map((x) => <mesh key={x} position={[x, 0.01, 0.268]} scale={[1, blink, 1]}><circleGeometry args={[0.056, 40]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>)}
        {[-1, 1].map((x) => <mesh key={x} position={[x * 0.36, 0, 0]} rotation-z={PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 0.07, 40]} /><Mat color={GREY} /></mesh>)}
        <mesh position={[0, 0.31, 0]} castShadow><cylinderGeometry args={[0.014, 0.014, 0.14, 16]} /><Mat color={DARK} /></mesh><mesh position={[0, 0.4, 0]} castShadow><sphereGeometry args={[0.045, 32, 20]} /><Mat color={accent} /></mesh>
      </group>
      <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.09, 0.09, 0.12, 32]} /><Mat color={DARK} /></mesh>
      <Box at={[0, -0.29, 0]} size={[0.56, 0.4, 0.38]} r={0.12} /><mesh position={[0, -0.26, 0.192]}><circleGeometry args={[0.06, 40]} /><Mat color={accent} /></mesh>
      <group position={[-0.34, -0.17, 0]} rotation={[-0.2, 0, -0.18]}><Box at={[0, -0.13, 0]} size={[0.12, 0.34, 0.13]} r={0.06} color={GREY} /></group>
      <group position={[0.34, -0.17, 0.02]} rotation={[-1.15 + 0.3 * tap, 0, 0.12]}><Box at={[0, -0.14, 0]} size={[0.12, 0.36, 0.13]} r={0.06} color={GREY} /><Box at={[0, -0.35, 0]} size={[0.06, 0.12, 0.06]} r={0.03} color={DARK} /></group>
    </group>
  );
};
const Robots: React.FC<P> = ({ accent, t }) => <group>{[[0, 0, 0.35, 1], [-0.62, 0.06, -0.25, 0.86], [0.62, 0.06, -0.25, 0.86], [-1.08, 0.12, -0.8, 0.74], [1.08, 0.12, -0.8, 0.74]].map(([x, y, z, s], i) => { const k = pop((t + 9 - i * 2.5) / 10); return k <= 0 ? null : <group key={i} position={[x, y - (1 - k) * 0.6, z]} scale={s * Math.max(0.001, k)} rotation-y={-x * 0.3}><Robot accent={accent} t={t} nr={i} /></group>; })}</group>;

const note = (accent: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = "#eceae4"; c.fillRect(0, 0, w, h); c.strokeStyle = "#3a3b3f"; c.lineWidth = 10; c.strokeRect(34, 34, w - 68, h - 68); c.lineWidth = 3; c.strokeRect(54, 54, w - 108, h - 108);
  c.lineWidth = 2; c.strokeStyle = "#8b8c90"; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(w / 2, h / 2, 150 + i * 13, 70 + i * 6, 0, 0, PI * 2); c.stroke(); }
  c.fillStyle = "#2b2c30"; c.beginPath(); c.arc(w / 2, h / 2, 132, 0, PI * 2); c.fill(); c.fillStyle = accent; c.font = `800 210px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("$", w / 2, h / 2 + 12);
  c.fillStyle = "#2b2c30"; c.font = `800 84px ${FONT}`; [[130, 112], [w - 130, 112], [130, h - 104], [w - 130, h - 104]].forEach(([x, y]) => c.fillText("100", x, y));
};
const Note: React.FC<{ accent: string; bend?: number }> = ({ accent, bend = 0 }) => {
  const g = useMemo(() => new THREE.PlaneGeometry(1.3, 0.58, 24, 1), []), tex = useMemo(() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 457; note(accent)(c.getContext("2d")!, 1024, 457); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, [accent]);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.2 + 0.6) * bend); p.needsUpdate = true; g.computeVertexNormals();
  return <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial map={tex} roughness={0.75} side={THREE.DoubleSide} /></mesh>;
};
/** Bundles of money. `gone` lets the notes fly away, one after the other. */
const Cash: React.FC<P & { gone?: boolean }> = ({ accent, t, gone }) => {
  const bundle = (n: number) => <group>{Array.from({ length: n }, (_, i) => <mesh key={i} position={[(random(`a${i}`) - 0.5) * 0.02, i * 0.014, (random(`b${i}`) - 0.5) * 0.02]} rotation-y={(random(`c${i}`) - 0.5) * 0.02} castShadow receiveShadow><boxGeometry args={[1.3, 0.011, 0.58]} /><meshStandardMaterial color={i % 2 ? "#dddbd4" : "#bfbdb6"} roughness={0.8} /></mesh>)}<group position-y={n * 0.014 + 0.002} rotation-x={-PI / 2}><Note accent={accent} /></group><Box at={[0, (n * 0.014) / 2 - 0.004, 0]} size={[0.2, n * 0.014 + 0.018, 0.6]} r={0.004} color={accent} /></group>;
  const left = gone ? Math.max(1, 3 - Math.floor(Math.max(0, t) / 9)) : 3;
  return <group rotation={[0.52, -0.42, 0.04]} position-y={-0.28}>{[[0, 0, 0, 0], [0.04, 0.235, 0.02, 0.09], [-0.02, 0.47, -0.02, -0.16]].slice(0, left).map(([x, y, z, r], i) => <group key={i} position={[x, y, z]} rotation-y={r}>{bundle(16)}</group>)}
    {gone && Array.from({ length: 16 }, (_, i) => { const s = t + 3 - i * 1.9, k = s / 26; return s < 0 || k > 1.5 ? null : <group key={i} scale={Math.max(0.001, 1 - 0.62 * k)} position={[(random(`x${i}`) - 0.32) * 3.4 * k, 0.5 + (0.35 + 0.5 * random(`y${i}`)) * Math.sin(Math.min(1, k) * PI * 0.62), (random(`z${i}`) - 0.6) * 1.4 * k]} rotation={[-PI / 2 + 2.6 * k * (random(`r${i}`) + 0.3), 1.8 * k * (random(`q${i}`) - 0.5), 2.4 * k * (random(`p${i}`) - 0.5)]}><Note accent={accent} bend={0.1 * Math.min(1, k * 4)} /></group>; })}</group>;
};
const Card: React.FC<P> = ({ accent }) => <group rotation={[0.1, -0.15, 0.14]}><Box size={[1.56, 0.98, 0.035]} r={0.017} color={DARK} /><Print at={[0, 0, 0.019]} size={[1.54, 0.96]} draw={(c, w, h) => { bar(c, 0, 0, w, h, "#202126", 60); c.fillStyle = accent; c.beginPath(); c.arc(w * 0.98, h * 0.05, 420, 0, PI * 2); c.save(); c.clip(); c.beginPath(); c.roundRect(0, 0, w, h, 60); c.fill(); c.restore(); bar(c, 80, 200, 150, 112, "#d9d9d6", 20); c.strokeStyle = "#77787b"; c.lineWidth = 5; [235, 275].forEach((y) => { c.beginPath(); c.moveTo(80, y); c.lineTo(230, y); c.stroke(); }); c.fillStyle = "#f1f1ef"; c.font = `600 74px ${FONT}`; c.letterSpacing = "6px"; c.fillText("4000 1234 5678", 80, 460); }} key_={[accent]} /></group>;

const SHIELD = (() => { const s = new THREE.Shape(); s.moveTo(0, 0.56); s.bezierCurveTo(0.16, 0.45, 0.32, 0.4, 0.46, 0.39); s.lineTo(0.46, 0.02); s.bezierCurveTo(0.46, -0.3, 0.22, -0.48, 0, -0.58); s.bezierCurveTo(-0.22, -0.48, -0.46, -0.3, -0.46, 0.02); s.lineTo(-0.46, 0.39); s.bezierCurveTo(-0.32, 0.4, -0.16, 0.45, 0, 0.56); return s; })();
const CHECK = outline([[-0.22, 0.02], [-0.135, 0.105], [-0.05, 0.02], [0.17, 0.24], [0.255, 0.155], [-0.05, -0.15]]);
/** A shield. False clicks come flying and bounce off. */
const Shield: React.FC<P> = ({ accent, t }) => {
  const k = pop((t + 2) / 11), hit = Math.max(0, ...[6, 13, 20].map((a) => pressed(t, a)));
  return <group><group rotation-y={-0.08 * hit} position-z={-0.05 * hit}><Thick shape={SHIELD} deep={0.12} bevel={0.035} front={WHITE} side={GREY} /><group position-z={0.075} scale={[0.82, 0.82, 1]}><Thick shape={SHIELD} deep={0.05} bevel={0.012} front={accent} side={accent} /></group><group position={[-0.015, -0.03, 0.14]} scale={Math.max(0.001, k)}><Thick shape={CHECK} deep={0.06} bevel={0.014} front={DARK} side={DARK} /></group></group>
    {[[1, 0.5, 6], [1.1, -0.45, 13], [0.9, 0.05, 20]].map(([x, y, a], i) => { const s = t - a, inn = ease((s + 9) / 9), out = Math.max(0, s) / 16; return s < -9 || out > 1.2 ? null : <group key={i} position={[x * (1 - inn) * 1.2 + 0.12 + out * 1.2, y * (1 - inn) * 1.2 + (i - 1) * -0.14 + out * (0.9 - i * 0.6) - out * out * 0.5, 0.3 + out * 0.5]} rotation={[0, 0, out * (i % 2 ? 5 : -5)]}><Pointer s={0.27} /></group>; })}</group>;
};
const Chart: React.FC<P> = ({ accent, t }) => <group position-y={-0.48}>{[0.28, 0.4, 0.36, 0.62, 1].map((h, i) => { const k = Math.max(0.02, pop((t + 9 - i * 3) / 12)), y = h * k; return <group key={i} position={[(i - 2) * 0.27, 0, 0]} scale-y={1}><Box at={[0, y / 2, 0]} size={[0.2, Math.max(0.03, Math.round(y * 200) / 200), 0.2]} r={0.03} color={i === 4 ? accent : i % 2 ? GREY : WHITE} /></group>; })}<Box at={[0, -0.02, 0]} size={[1.5, 0.035, 0.34]} r={0.015} color={DARK} /></group>;
/** A board that shows what comes in, second by second. What is marked is false. */
const Live: React.FC<P> = ({ accent, t }) => <group><Box size={[1.62, 1.02, 0.08]} r={0.04} color={DARK} rough={0.25} /><Print at={[0, 0, 0.042]} size={[1.56, 0.96]} key_={[accent, t]} draw={(c, w, h) => {
  bar(c, 0, 0, w, h, "#17181c", 44); c.fillStyle = "#f1f1ef"; c.font = `700 64px ${FONT}`; c.letterSpacing = "-1px"; c.fillText("Live", 118, 112); c.fillStyle = accent; c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 0.5); c.beginPath(); c.arc(80, 90, 19, 0, PI * 2); c.fill(); c.globalAlpha = 1;
  const step = 46, off = ((t + 600) * 5) % step, first = Math.floor(((t + 600) * 5) / step); for (let i = 0; i < 22; i++) { const n = first + i, x = 50 + i * step - off, v = 0.16 + 0.84 * random(`v${n}`) ** 1.4, bad = random(`w${n}`) > 0.72; if (x < 46 || x > w - 74) continue; bar(c, x, h - 60 - v * 390, 28, v * 390, bad ? accent : "#6d6f75", 10); }
}} /></group>;
const Lock: React.FC<P> = ({ accent, t }) => { const k = pop((t + 1) / 8); return <group position-y={-0.16}><group position={[0, 0.3 + 0.2 * (1 - k), -0.01]}><mesh castShadow><torusGeometry args={[0.24, 0.062, 28, 60, PI]} /><Mat color={GREY} rough={0.2} metal={0.7} /></mesh>{[-0.24, 0.24].map((x) => <mesh key={x} position={[x, -0.11, 0]} castShadow><cylinderGeometry args={[0.062, 0.062, 0.24, 32]} /><Mat color={GREY} rough={0.2} metal={0.7} /></mesh>)}</group><Box at={[0, -0.05, 0]} size={[0.82, 0.62, 0.28]} r={0.1} color={accent} /><mesh position={[0, 0.0, 0.142]}><circleGeometry args={[0.07, 40]} /><meshBasicMaterial color={DARK} /></mesh><Box at={[0, -0.1, 0.13]} size={[0.05, 0.18, 0.03]} r={0.012} color={DARK} /></group>; };
const gear = (n: number, r: number) => { const s = new THREE.Shape(), N = n * 4; for (let i = 0; i <= N; i++) { const a = (i / N) * PI * 2, q = i % 4 === 0 || i % 4 === 1 ? r : r * 0.8; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } const h = new THREE.Path(); h.absarc(0, 0, r * 0.32, 0, PI * 2, true); s.holes.push(h); return s; };
const GEARS = [gear(12, 0.5), gear(9, 0.375), gear(7, 0.29)];
const Gears: React.FC<P> = ({ accent, t }) => { const a = t * 0.045 + 0.02 * Math.max(0, t); return <group position={[-0.05, -0.05, 0]}><group position={[-0.2, -0.1, 0]} rotation-z={a}><Thick shape={GEARS[0]} deep={0.16} front={WHITE} side={GREY} /></group><group position={[0.5, 0.28, 0]} rotation-z={-a * (12 / 9) + 0.2}><Thick shape={GEARS[1]} deep={0.16} front={accent} side={accent} /></group><group position={[0.47, -0.42, 0]} rotation-z={-a * (12 / 7) + 0.42}><Thick shape={GEARS[2]} deep={0.16} front={DARK} side={DARK} /></group></group>; };
const Lens: React.FC<{ accent: string }> = ({ accent }) => <group><mesh castShadow><torusGeometry args={[0.33, 0.05, 28, 90]} /><Mat color={DARK} rough={0.25} /></mesh><mesh><circleGeometry args={[0.32, 80]} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.22} roughness={0.02} clearcoat={1} /></mesh><group rotation-z={PI / 4}><mesh position={[0, -0.6, 0]} castShadow><capsuleGeometry args={[0.062, 0.36, 12, 32]} /><Mat color={accent} /></mesh><mesh position={[0, -0.375, 0]}><cylinderGeometry args={[0.04, 0.04, 0.08, 24]} /><Mat color={GREY} metal={0.7} rough={0.25} /></mesh></group></group>;
/** A magnifying glass goes over the clicks and finds the false one. */
const Search: React.FC<P> = ({ accent, t }) => { const k = ease((t + 10) / 13); return <group><group>{Array.from({ length: 15 }, (_, i) => { const x = (i % 5) * 0.34 - 0.68, y = 0.34 - Math.floor(i / 5) * 0.34, bad = i === 6; return <group key={i} position={[x - 0.06, y + 0.12, 0]}><Pointer s={bad ? 0.235 + 0.09 * k : 0.235} front={bad && k > 0.9 ? accent : WHITE} /></group>; })}</group><group position={[-0.85 + 0.55 * k + 0.02, 0.6 - 0.62 * k + 0.02, 0.32]} scale={0.92}><Lens accent={accent} /></group></group>; };
const Laptop: React.FC<P> = ({ accent, t }) => { const k = ease((t + 12) / 13), p = pressed(t, 3); return (
  <group position-y={-0.3} rotation-x={0.12}>
    <Box at={[0, 0, 0.36]} size={[1.5, 0.05, 0.98]} r={0.024} color={GREY} /><Box at={[0, 0.026, 0.27]} size={[1.3, 0.008, 0.46]} r={0.003} color={DARK} /><Box at={[0, 0.026, 0.68]} size={[0.44, 0.006, 0.24]} r={0.003} color="#8f9194" />
    <group position={[0, 0.02, -0.13]} rotation-x={-0.24}><Box at={[0, 0.48, 0]} size={[1.5, 0.96, 0.035]} r={0.017} color={DARK} /><Print at={[0, 0.48, 0.0185]} size={[1.42, 0.88]} key_={[accent, p > 0.2]} draw={(c, w, h) => {
      c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); bar(c, 60, 44, w * 0.62, 70, "#e9e9ea"); c.strokeStyle = "#77787b"; c.lineWidth = 7; c.beginPath(); c.arc(104, 77, 14, 0, PI * 2); c.moveTo(114, 88); c.lineTo(126, 100); c.stroke();
      bar(c, 44, 150, w - 88, 232, p > 0.2 ? accent : "#f3f3f2", 26); c.strokeStyle = accent; c.lineWidth = 10; c.beginPath(); c.roundRect(44, 150, w - 88, 232, 26); c.stroke(); c.fillStyle = "#17181b"; c.font = `700 46px ${FONT}`; c.fillText("Sponsored", 80, 216); bar(c, 80, 246, 560, 34, "#2b2c30"); bar(c, 80, 302, 760, 18, "#a9aaad"); bar(c, 80, 334, 660, 18, "#a9aaad");
      [430, 540].forEach((y) => { bar(c, 80, y, 430, 26, "#8d8e92"); bar(c, 80, y + 44, 740, 14, "#d5d6d8"); bar(c, 80, y + 70, 640, 14, "#d5d6d8"); });
    }} /><group position={[0.95 - 0.9 * k, -0.05 + 0.64 * k, 0.12]}><Pointer s={0.26} press={p} /><Ring k={(t - 3) / 14} r={0.13} color={DARK} /></group></group>
  </group>); };
const Mail: React.FC<P> = ({ accent, t }) => { const k = ease((t + 6) / 12); return <group rotation={[0.05, -0.1, 0.05]}><Box size={[1.4, 0.92, 0.07]} r={0.03} /><group position={[0, 0.44, 0.045]} rotation-x={-2.4 * k * 0}><Thick shape={outline([[-0.68, 0], [0.68, 0], [0, -0.52]])} deep={0.03} bevel={0.012} front="#dcdcda" side={GREY} /></group><group position={[0.68, 0.44, 0.09]} scale={Math.max(0.001, pop((t + 1) / 9))}><mesh rotation-x={PI / 2}><cylinderGeometry args={[0.19, 0.19, 0.07, 56]} /><Mat color={accent} /></mesh><Print at={[0, 0, 0.037]} size={[0.26, 0.26]} draw={(c, w, h) => { c.fillStyle = "#15151a"; c.font = `800 820px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("1", w / 2, h * 0.54); }} /></group></group>; };
const bubble = (w: number, h: number, left: boolean) => { const s = new THREE.Shape(), r = Math.min(0.17, h / 2), x = w / 2, y = h / 2; s.moveTo(-x + r, y); s.lineTo(x - r, y); s.absarc(x - r, y - r, r, PI / 2, 0, true); if (left) { s.lineTo(x, -y + r); s.absarc(x - r, -y + r, r, 0, -PI / 2, true); s.lineTo(-x + 0.24, -y); s.lineTo(-x - 0.02, -y - 0.14); s.lineTo(-x, -y + r); } else { s.lineTo(x, -y + r); s.lineTo(x + 0.02, -y - 0.14); s.lineTo(x - 0.24, -y); s.lineTo(-x + r, -y); s.absarc(-x + r, -y + r, r, -PI / 2, -PI, true); } s.lineTo(-x, y - r); s.absarc(-x + r, y - r, r, PI, PI / 2, true); return s; };
const BUBBLES = [bubble(1.0, 0.46, true), bubble(0.86, 0.42, false)];
const Chat: React.FC<P> = ({ accent, t }) => <group>{[[-0.18, 0.26, 0, 0], [0.24, -0.32, 0.12, 9]].map(([x, y, z, d], i) => { const k = pop((t + 7 - d) / 10); return k <= 0 ? null : <group key={i} position={[x, y, z]} scale={k}><Thick shape={BUBBLES[i]} deep={0.12} bevel={0.03} front={i ? accent : WHITE} side={i ? accent : GREY} />{i ? [-0.2, 0, 0.2].map((q, n) => <mesh key={q} position={[q, 0.03 * Math.sin(t * 0.4 - n), 0.1]}><sphereGeometry args={[0.048, 32, 20]} /><Mat color={DARK} /></mesh>) : [[0.08, 0.72], [-0.08, 0.46]].map(([q, w]) => <Box key={q} at={[-0.36 + w / 2, q, 0.1]} size={[w, 0.06, 0.02]} r={0.01} color={DARK} />)}</group>; })}</group>;
const Calendar: React.FC<P> = ({ accent, t }) => { const n = Math.min(17, Math.max(0, Math.floor((t + 8) * 0.9))); return <group rotation={[0, -0.12, 0.03]}><Box size={[1.1, 1.06, 0.09]} r={0.04} /><Box at={[0, 0.41, 0.012]} size={[1.1, 0.24, 0.092]} r={0.04} color={accent} />{[-0.3, 0.3].map((x) => <Box key={x} at={[x, 0.55, 0]} size={[0.07, 0.2, 0.15]} r={0.03} color={DARK} />)}{Array.from({ length: 20 }, (_, i) => <Box key={i} at={[(i % 5) * 0.195 - 0.39, 0.16 - Math.floor(i / 5) * 0.185, 0.05]} size={[0.14, 0.13, 0.02]} r={0.01} color={i < n ? DARK : "#d3d4d6"} />)}</group>; };
const Target: React.FC<P> = ({ accent, t }) => { const k = ease((t + 7) / 7), shake = t > 0 ? Math.exp(-t / 6) * Math.sin(t * 1.7) * 0.05 : 0; return <group><group rotation-y={-0.25 + shake}>{[0.55, 0.42, 0.29, 0.15].map((r, i) => <mesh key={r} position-z={i * 0.022} rotation-x={PI / 2} castShadow receiveShadow><cylinderGeometry args={[r, r, 0.06, 96]} /><Mat color={i % 2 ? (i === 3 ? DARK : accent) : i ? WHITE : DARK} /></mesh>)}{t > -7 && <group position={[1.6 * (1 - k), 0.75 * (1 - k), 0.1 + 2.2 * (1 - k)]} rotation={[-0.32, 0.6, 0]}><mesh position-z={0.42} rotation-x={PI / 2} castShadow><cylinderGeometry args={[0.018, 0.018, 0.8, 20]} /><Mat color={WHITE} /></mesh>{[0, PI / 2].map((a) => <mesh key={a} position-z={0.76} rotation-z={a}><boxGeometry args={[0.17, 0.008, 0.18]} /><Mat color={accent} /></mesh>)}</group>}</group></group>; };
const Cart: React.FC<P> = ({ accent, t }) => { const roll = Math.min(0, t) * 0; return <group position={[roll, 0, 0]} rotation-y={-0.35}>{Array.from({ length: 7 }, (_, i) => <group key={i}><Box at={[-0.32 + i * 0.125 + 0.0, 0.05, 0.27]} size={[0.022, 0.46 - i * 0.012, 0.022]} r={0.01} color={GREY} turn={[0, 0, 0.12 - i * 0.03]} /><Box at={[-0.32 + i * 0.125, 0.05, -0.27]} size={[0.022, 0.46 - i * 0.012, 0.022]} r={0.01} color={GREY} turn={[0, 0, 0.12 - i * 0.03]} /></group>)}{[0.27, 0.05, -0.17].map((y, i) => <group key={y}>{[0.27, -0.27].map((z) => <Box key={z} at={[0.06, y, z]} size={[0.92 - i * 0.06, 0.03, 0.03]} r={0.013} color={i ? GREY : accent} />)}{[-0.39 + i * 0.03, 0.5 - i * 0.03].map((x) => <Box key={x} at={[x, y, 0]} size={[0.03, 0.03, 0.56]} r={0.013} color={i ? GREY : accent} />)}</group>)}<Box at={[-0.52, 0.36, 0]} size={[0.3, 0.04, 0.04]} r={0.018} color={DARK} turn={[0, 0, -0.5]} /><Box at={[-0.63, 0.43, 0]} size={[0.06, 0.06, 0.6]} r={0.03} color={accent} /><Box at={[0.0, -0.3, 0]} size={[0.8, 0.035, 0.05]} r={0.016} color={DARK} />{[-0.3, 0.32].flatMap((x) => [0.22, -0.22].map((z) => <mesh key={`${x}${z}`} position={[x, -0.42, z]} rotation-x={PI / 2} castShadow><cylinderGeometry args={[0.075, 0.075, 0.05, 36]} /><Mat color={DARK} /></mesh>))}</group>; };

const ALL = { cursor: [Cursor, 0.75], clicks: [Clicks, 1.75], ad: [Ad, 1.5], robot: [Robot, 0.85], robots: [Robots, 2.75], cash: [Cash, 1.5], "cash-gone": [(p: P) => <Cash {...p} gone />, 1.7], card: [Card, 1.6], shield: [Shield, 0.85], chart: [Chart, 1.5], live: [Live, 1.6], lock: [Lock, 0.82], gears: [Gears, 1.55], search: [Search, 1.5], laptop: [Laptop, 1.62], mail: [Mail, 1.5], chat: [Chat, 1.6], calendar: [Calendar, 1.2], target: [Target, 1.0], cart: [Cart, 1.5] } satisfies Record<string, [React.FC<P>, number]>;
export type ObjectName = keyof typeof ALL;
export const OBJECTS = Object.keys(ALL);
/** How wide it is when it is 1 high. */
export const wideness = (n: string) => (ALL as Record<string, [React.FC<P>, number]>)[n]?.[1] ?? 1.1;
export const isOwn = (n: string) => n in ALL;

/** A real model from a file (talk/thing.py), brought to the same size. */
const Model: React.FC<{ src: string; onWide?: (w: number) => void }> = ({ src }) => {
  const [m, set] = useState<THREE.Group | null>(null), [wait] = useState(() => delayRender(`model ${src}`)), [bad, fail] = useState<Error | null>(null);
  useEffect(() => { new GLTFLoader().loadAsync(staticFile(src)).then(({ scene }) => {
    const b = new THREE.Box3().setFromObject(scene), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = 1 / Math.max(s.y, Math.max(s.x, s.z) / 1.35);
    scene.position.copy(c).multiplyScalar(-k); scene.scale.setScalar(k); scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; });
    const g = new THREE.Group(); g.add(scene); if (s.y < 0.45 * Math.max(s.x, s.z)) g.rotation.x = 0.85; set(g); // what lies flat is shown from above
  }).catch(() => fail(new Error(`${src} is not there. Get it with talk/thing.py`))); }, [src]);
  useLayoutEffect(() => { if (m) continueRender(wait); }, [m, wait]);
  if (bad) throw bad;
  return m ? <primitive object={m} /> : null;
};
export const Obj: React.FC<P & { name: string; folder: string }> = ({ name, folder, ...p }) => { const own = (ALL as Record<string, [React.FC<P>, number]>)[name]; if (!own) return <Model src={`${folder}${name}/${name}.gltf`} />; const X = own[0]; return <X {...p} />; };
