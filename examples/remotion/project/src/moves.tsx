// The moves: what films do again and again, each with a name. `at` is always the frame in which it happens, so a sound or a word can sit on it.
// What each one looks like: https://framotion.vercel.app/moves, and in the films Parcel.tsx (flat) and Pawn.tsx (3D). They only depend on the frame, nothing plays by itself.
//   Changes, from one picture to the next:  whip flip dive iris unveil peel slice pinch          <Change by="whip" at={60} from={<A />} to={<B />} />
//   Things, for whatever you put in them:   pop slam hop dock deal pick colour drop orbit rise   <Move by="pop" at={30}>...</Move>, or the function of the same name
//   Extras, on top of a picture:            tap ring ripple burst sweep link heat shake
//   Words:                                  Say (word by word, a box around what counts), Count, Typed
import React, { useId } from "react";
import { interpolateColors, random, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, go, inOut, into, out } from "./kit";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Arrives too fast, goes a little too far and comes back. 0 before `at`. `bounce`: how far. */
export const land = (f: number, at: number, long = 14, bounce = 1) => { const t = clamp((f - at) / long); return t <= 0 ? 0 : 1 - Math.cos(t * Math.PI * 2.1) * Math.exp(-t * 5.2) * (1 - t) * (0.55 + 0.45 * bounce) - (1 - t) ** 6 * (0.45 - 0.45 * bounce); };

/** A picture that moves fast is smeared in its direction. `x` and `y` in pixels for each frame. */
export const Smear: React.FC<{ x?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = 0, y = 0, children, style }) => {
  const id = `s${useId().replace(/[^a-z0-9]/gi, "")}`, [a, b] = [Math.min(160, Math.abs(x) * 0.26), Math.min(160, Math.abs(y) * 0.26)], on = a + b > 0.8;
  return <>
    {on ? <svg width={0} height={0} style={{ position: "absolute" }}><filter id={id} x="-40%" y="-40%" width="180%" height="180%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${a} ${b}`} /></filter></svg> : null}
    <div style={{ position: "absolute", inset: 0, ...style, filter: on ? `url(#${id})` : style?.filter }}>{children}</div>
  </>;
};

// ---------------------------------------------------------------- changes
export type ChangeName = "whip" | "flip" | "dive" | "iris" | "unveil" | "peel" | "slice" | "pinch";
/** How many frames a change takes before and after `at`. */
export const LONG: Record<ChangeName, [number, number]> = { whip: [5, 9], flip: [7, 10], dive: [12, 9], iris: [0, 15], unveil: [6, 15], peel: [0, 18], slice: [0, 15], pinch: [6, 11] };
type ChangeProps = {
  by: ChangeName; at: number; from?: React.ReactNode; to: React.ReactNode;
  way?: "up" | "down" | "left" | "right"; // whip, slice, flip
  point?: [number, number]; // dive, iris: where, 0 to 1
  color?: string; // iris: the ring, peel: the back of the page, unveil: the cloth
  depth?: number; // flip: how near the eye is, in pixels
};
const full: React.CSSProperties = { position: "absolute", inset: 0 };

/** One picture becomes the next. Before it only `from` is drawn, after it only `to`. */
export const Change: React.FC<ChangeProps> = ({ by, at, from, to, way = "up", point = [0.5, 0.5], color = "#2b4bff", depth = 2200 }) => {
  const f = useCurrentFrame(), { width: W, height: H } = useVideoConfig(), [a, b] = LONG[by], t = f - at;
  if (by === "unveil") return <div style={full}>{to}<Cloth at={at} color={color} style={{ left: "-6%", top: "-3%", width: "112%", height: "108%" }} /></div>; // the cloth is the first picture
  if (t < -a) return <div style={full}>{from}</div>;
  if (t >= b) return <div style={full}>{to}</div>;
  const [px, py] = point, side = way === "left" || way === "right", sign = way === "up" || way === "left" ? -1 : 1, L = side ? W : H;
  const origin = `${px * 100}% ${py * 100}%`;
  if (by === "whip") {
    // Both pictures hang together like two floors, and the eye races from one to the other.
    const where = (q: number) => (q < 0 ? into(clamp((q + a) / a)) * 0.5 : 1 - (1 - out(clamp(q / b))) * 0.5), p = where(t), v = (where(t + 0.5) - where(t - 0.5)) * L;
    const one = (node: React.ReactNode, k: number) => <Smear x={side ? v : 0} y={side ? 0 : v} style={{ transform: `translate${side ? "X" : "Y"}(${sign * k * L}px)` }}>{node}</Smear>;
    return <div style={{ ...full, overflow: "hidden" }}>{one(from, p)}{p > 0.02 ? one(to, p - 1) : null}</div>;
  }
  if (by === "flip") {
    const turn = t < 0 ? 82 * into(clamp((t + a) / (a - 1))) : -82 * (1 - land(f + 1, at, b, 0.5)), fast = t < 0 ? clamp((t + a) / a) ** 3 : (1 - clamp(t / b)) ** 4;
    return <div style={{ ...full, perspective: depth, perspectiveOrigin: origin }}><Smear x={way === "up" || way === "down" ? 0 : fast * 70} y={way === "up" || way === "down" ? fast * 70 : 0} style={{ transformOrigin: origin, transform: `rotate${way === "up" || way === "down" ? "X" : "Y"}(${turn * (sign > 0 ? 1 : -1)}deg)` }}>{t < 0 ? from : to}</Smear></div>;
  }
  if (by === "dive") {
    const k = into(clamp((t + a) / (a + 2))), n = out(clamp((t + 3) / (b + 2)));
    return <div style={{ ...full, overflow: "hidden" }}>
      {t < 2 ? <div style={{ ...full, transformOrigin: origin, transform: `scale(${1 + 8 * k})`, filter: k > 0.04 ? `blur(${k * 5}px)` : undefined }}>{from}</div> : null}
      {t > -3 ? <div style={{ ...full, opacity: clamp((t + 3) / 4), transformOrigin: origin, transform: `scale(${0.74 + 0.26 * n})`, filter: n < 0.97 ? `blur(${(1 - n) * 18}px)` : undefined, maskImage: n < 0.99 ? `radial-gradient(circle at ${origin}, #000 ${n * 90 - 10}%, transparent ${n * 115 + 6}%)` : undefined }}>{to}</div> : null}
    </div>;
  }
  if (by === "iris") {
    const r = inOut(clamp(t / b)) * 118, lead = inOut(clamp((t + 1.7) / b)) * 118;
    return <div style={full}>{from}<div style={{ ...full, background: color, clipPath: `circle(${lead}% at ${origin})` }} /><div style={{ ...full, clipPath: `circle(${r}% at ${origin})` }}><div style={{ ...full, transformOrigin: origin, transform: `scale(${1.14 - 0.14 * out(clamp(t / b))})` }}>{to}</div></div></div>;
  }
  if (by === "peel") {
    // The corner comes up and the page turns over the diagonal.
    const k = inOut(clamp(t / b)), D = (W + H) * k * 1.12, c = W + H - D, curl = Math.min(D * 0.5, W * 0.42), pct = (x: number) => `${(x / (W + H)) * 100}%`;
    return <div style={full}>{to}
      <div style={{ ...full, background: `linear-gradient(135deg, transparent ${pct(c)}, rgba(0,0,0,.42) ${pct(c + 1)}, transparent ${pct(c + 190)})`, opacity: clamp(k * 12) }} />
      <div style={{ ...full, clipPath: `polygon(0 0, ${W}px 0, ${W}px ${H - D}px, ${W - D}px ${H}px, 0 ${H}px)` }}>{from}</div>
      <div style={{ ...full, filter: "drop-shadow(-14px -14px 22px rgba(0,0,0,.34))" }}><div style={{ ...full, clipPath: `polygon(${W - D}px ${H}px, ${W}px ${H - D}px, ${W - curl}px ${H - D}px, ${W - D}px ${H - curl}px)`, background: `linear-gradient(135deg, ${color} ${pct(c - curl)}, #fff ${pct(c - curl * 0.45)}, ${color} ${pct(c - curl * 0.12)}, rgba(40,44,70,1) ${pct(c + 30)})` }} /></div>
    </div>;
  }
  if (by === "slice") {
    const n = 7;
    return <div style={{ ...full, overflow: "hidden" }}>{to}{Array.from({ length: n }, (_, i) => {
      const k = into(clamp((t - i * 0.7) / (b - n * 0.7))), v = k * 90, c = i % 2 ? 1 : -1;
      return <div key={i} style={{ ...full, clipPath: side ? `inset(0 ${100 - ((i + 1) * 100) / n}% 0 ${(i * 100) / n}%)` : `inset(${(i * 100) / n}% -100% ${100 - ((i + 1) * 100) / n - 0.05}% -100%)`, transform: side ? `translateY(${c * k * H * 1.1}px)` : `translateX(${c * k * W * 1.1}px)` }}><Smear x={side ? 0 : v} y={side ? v : 0}>{from}</Smear></div>;
    })}</div>;
  }
  const k = t < 0 ? into(clamp((t + a) / a)) : 1 - land(f, at, b, 0.4); // pinch: it snaps to a line and opens again
  return <div style={{ ...full, overflow: "hidden" }}><div style={{ ...full, transformOrigin: origin, transform: `scale(${1 + 0.12 * k}, ${Math.max(0.004, 1 - k)})`, filter: `brightness(${1 + clamp(k) * 1.6})` }}>{t < 0 ? from : to}</div></div>;
};

/** A cloth over something. At `at` a hand you don't see takes it at the top and pulls it away. */
export const Cloth: React.FC<{ at: number; color?: string; style?: React.CSSProperties }> = ({ at, color = "#2b4bff", style }) => {
  const f = useCurrentFrame(), t = f - at, id = `c${useId().replace(/[^a-z0-9]/gi, "")}`;
  if (t > 15) return null;
  const grip = go(t, [-6, 0], [0, 1], inOut), up = into(clamp(t / 13)), N = 22, lag = Math.sin(clamp(t / 13) * Math.PI) * 190, tight = 1 - 0.5 * up;
  // The top is pulled, the hem comes later and swings.
  const wave = (i: number, y: number) => Math.sin(i * 1.9 + f * 0.05 + y) * (7 + 20 * grip), X = (x: number) => 500 + (x - 500) * tight, top = 60 - grip * 46 - up * 1500, hem = 940 - grip * 34 - up * 1500 + lag;
  const low = Array.from({ length: N + 1 }, (_, i) => `${X(1000 - (i * 940) / N - 30).toFixed(1)},${(hem + wave(i, 0) + (i % 2 ? 13 : -9)).toFixed(1)}`);
  const body = `M${X(110)},${top + 26} Q${X(118)},${top} ${X(160)},${top - 3} L${X(470)},${top - 8 - grip * 70} Q${X(500)},${top - 14 - grip * 96} ${X(530)},${top - 8 - grip * 70} L${X(840)},${top - 3} Q${X(882)},${top} ${X(890)},${top + 26} Q${X(905)},${(top + hem) / 2} L${low.join(" L")} Q${X(95)},${(top + hem) / 2} ${X(110)},${top + 26}Z`.replace(/ Q([\d.-]+),([\d.-]+) L([\d.-]+),([\d.-]+)/, " Q$1,$2 $3,$4");
  return <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ position: "absolute", overflow: "visible", filter: `drop-shadow(0 26px 30px rgba(0,0,0,.4)) blur(${up * 7}px)`, ...style }}>
    <defs><clipPath id={id}><path d={body} /></clipPath>
      <linearGradient id={`${id}g`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".38" /><stop offset=".3" stopColor="#fff" stopOpacity=".16" /><stop offset=".55" stopColor="#000" stopOpacity=".04" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></linearGradient></defs>
    <path d={body} fill={color} />
    <g clipPath={`url(#${id})`}>
      {Array.from({ length: 15 }, (_, i) => { const x = 70 + i * 62 + random(`x${i}`) * 26, w = 9 + random(`w${i}`) * 20, s = (x - 500) * 0.05; return <path key={i} d={`M${X(500 + (x - 500) * (0.86 - grip * 0.5))},${top - 20} C${X(x)},${top + 200} ${X(x + s)},${(top + hem) / 2} ${X(x + s * 2) + wave(i, 1)},${hem + 30}`} stroke={i % 2 ? "#000" : "#fff"} strokeOpacity={i % 2 ? 0.24 : 0.15} strokeWidth={w} fill="none" strokeLinecap="round" style={{ filter: "blur(5px)" }} />; })}
      <rect x={-200} y={top - 200} width={1400} height={1500} fill={`url(#${id}g)`} />
      <rect x={-200} y={top - 120} width={1400} height={180} fill="#fff" opacity={0.1} />
    </g>
  </svg>;
};

// ---------------------------------------------------------------- things
export type Pose = { x: number; y: number; scale: number; turn: number; opacity: number; wide?: number; high?: number; blur?: [number, number] };
const still: Pose = { x: 0, y: 0, scale: 1, turn: 0, opacity: 1 };
/** A pose as a style. What moves keeps its middle. */
export const css = (p: Pose): React.CSSProperties => ({ opacity: p.opacity, transform: `translate(${p.x}px, ${p.y}px) rotate(${p.turn}deg) scale(${p.scale * (p.wide ?? 1)}, ${p.scale * (p.high ?? 1)})` });

/** Comes out of nothing, a little too large, and settles. */
export const pop = (f: number, at: number, turn = -14): Pose => { const k = land(f, at, 15); return { ...still, scale: Math.max(0, k), turn: turn * (1 - k), opacity: f < at ? 0 : 1 }; };
/** Falls onto the picture from the eye's side. It touches at `at`; `shake` belongs to it. */
export const slam = (f: number, at: number, turn = -9): Pose => { const k = into(clamp((f - at + 6) / 6)), q = Math.exp(-Math.max(0, f - at) / 3) * (f >= at ? 1 : 0); return { ...still, scale: mix(3.4, 1, k) * (1 - 0.07 * q), turn: turn + (1 - k) * 22, opacity: clamp((f - at + 7) / 3) }; };
/** From place to place, always with a bow. It touches `stops[i]` at `at + i * every`. */
export const hop = (f: number, at: number, stops: [number, number][], every = 12, high = 130): Pose => {
  const q = clamp((f - at) / every, 0, stops.length - 1), i = Math.min(stops.length - 2, Math.floor(q)), t = stops.length < 2 ? 0 : q - i, [a, b] = [stops[Math.max(0, i)], stops[Math.max(0, i) + 1] ?? stops[0]];
  const on = f >= at && q < stops.length - 1, flat = Math.exp(-((t * every) ** 2) / 5) * (f >= at && i >= 0 ? 1 : 0) + (q >= stops.length - 1 ? Math.exp(-((f - at - (stops.length - 1) * every) ** 2) / 8) : 0), e = t * t * (3 - 2 * t) * 0.6 + t * 0.4;
  return { ...still, x: mix(a[0], b[0], e), y: mix(a[1], b[1], e) - (on ? 4 * t * (1 - t) * high : 0), wide: 1 + 0.18 * Math.min(1, flat), high: 1 - 0.22 * Math.min(1, flat) + (on ? 0.08 * Math.sin(t * Math.PI) : 0), turn: on ? Math.sin(t * Math.PI * 2) * 4 * Math.sign(b[0] - a[0]) : 0 };
};
/** Flies in a bow from one place into another and gets its size. It arrives at `at`. */
export const dock = (f: number, at: number, from: { x: number; y: number; scale?: number; turn?: number }, to: { x: number; y: number; scale?: number; turn?: number }, long = 13, bow = 120): Pose => {
  const t = clamp((f - at + long) / long), k = inOut(t), v = Math.sin(t * Math.PI) ** 2, [dx, dy] = [to.x - from.x, to.y - from.y], d = Math.hypot(dx, dy) || 1, q = f >= at ? Math.exp(-(f - at) / 3) * Math.cos((f - at) * 0.9) : 0;
  return { ...still, x: from.x + dx * k + (dy / d) * bow * v, y: from.y + dy * k - (Math.abs(dx) / d) * bow * v, scale: mix(from.scale ?? 1, to.scale ?? 1, k) * (1 + 0.1 * q), turn: mix(from.turn ?? 0, to.turn ?? 0, k) + v * 8 * Math.sign(dx || 1), blur: [Math.abs(dx) * v * 0.06, Math.abs(dy) * v * 0.06] };
};
/** One card after the other from a pile to its place. Number `i` arrives at `at + i * every`. */
export const deal = (f: number, i: number, at: number, from: [number, number], to: [number, number], every = 3, size = 1): Pose => { const p = dock(f, at + i * every, { x: from[0], y: from[1], turn: 0 }, { x: to[0], y: to[1], scale: size, turn: (random(`d${i}`) - 0.5) * 12 + 360 * (i % 2 ? 1 : -1) }, 11, 70); return { ...p, opacity: f < at + i * every - 11 ? 0 : 1 }; };
/** One of many counts: it grows, the others step back. */
export const pick = (f: number, at: number, mine: boolean, grow = 1.45): Pose => { const k = land(f, at, 15, 0.7), q = go(f, [at, at + 10], [0, 1]); return mine ? { ...still, scale: 1 + (grow - 1) * k } : { ...still, scale: 1 - 0.16 * q, opacity: 1 - 0.74 * q }; };
/** Falls in from above and swings until it hangs straight. `tilt`: how it hangs at the end. */
export const drop = (f: number, at: number, from = -700, tilt = -3): Pose => { const k = out(clamp((f - at + 7) / 11)), q = Math.max(0, f - at), swing = Math.exp(-q / 7) * Math.sin(q * 0.55) * (f >= at ? 1 : 0); return { ...still, y: from * (1 - k) + swing * 16, turn: tilt + (1 - k) * 13 + swing * 4, opacity: f < at - 7 ? 0 : 1, blur: [0, (1 - k) * 60] }; };
/** Number `i` of `n` on a ring that turns. They come in one after the other from `at`. `deep` below 1 lays the ring down. */
export const orbit = (f: number, i: number, n: number, at: number, r: number, turns = 0.0025, deep = 1): Pose & { front: number } => { const k = land(f, at + i * 2, 18, 0.6), a = (i / n) * Math.PI * 2 - Math.PI / 2 + (f - at) * turns * Math.PI * 2 - (1 - clamp(k)) * 1.3; return { ...still, x: Math.cos(a) * r * k, y: Math.sin(a) * r * deep * k, scale: clamp(k, 0, 1.2) * (deep < 1 ? 1 + 0.2 * Math.sin(a) : 1), opacity: f < at + i * 2 ? 0 : 1, front: Math.sin(a) }; };
/** How tall column `i` is now, 0 to 1 of its height, for bars, piles and stairs. */
export const rise = (f: number, i: number, at: number, every = 3) => Math.max(0, land(f, at + i * every, 20, 0.5));
/** Grey until `at`, then in colour. A style for a picture of any kind. */
export const colour = (f: number, at: number): React.CSSProperties => { const k = go(f, [at, at + 8], [0, 1]); return { filter: k < 1 ? `grayscale(${1 - k}) brightness(${0.62 + 0.38 * k + 0.5 * k * (1 - k)})` : undefined }; };
/** What was touched is hot, and cools: the colour and how strongly it glows. */
export const heat = (f: number, at: number, cold = "#ffffff", long = 34): { color: string; glow: number } => { const t = f - at; return t < 0 ? { color: cold, glow: 0 } : { color: interpolateColors(Math.min(t, long), [0, long * 0.2, long * 0.55, long], ["#fff1b8", "#ff8a1f", "#e0218a", cold]), glow: Math.exp(-t / (long * 0.45)) }; };
/** The whole picture trembles after a hit. In pixels. */
export const shake = (f: number, at: number, hard = 26): { x: number; y: number } => { const t = f - at, k = t < 0 ? 0 : hard * Math.exp(-t / 3.4); return { x: k * Math.sin(t * 2.3 + 1), y: k * Math.cos(t * 2.9) }; };
/** Never quite still, so that a picture that waits stays alive. */
export const sway = (f: number, seed = 0, far = 6): Pose => ({ ...still, x: Math.sin(f * 0.041 + seed * 2.1) * far, y: Math.sin(f * 0.057 + seed * 1.3) * far, turn: Math.sin(f * 0.035 + seed) * far * 0.16 });

export type MoveName = "pop" | "slam" | "drop" | "sway";
/** A move for whatever you put into it. Moves with places (`hop`, `dock`, `deal`, `orbit`) are functions: style={css(hop(...))}. */
export const Move: React.FC<{ by: MoveName; at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ by, at, children, style }) => { const f = useCurrentFrame(), p = by === "sway" ? sway(f, at) : { pop, slam, drop }[by](f, at); return <div style={{ position: "absolute", ...style, ...css(p) }}>{p.blur ? <Smear x={p.blur[0]} y={p.blur[1]} style={{ position: "relative" }}>{children}</Smear> : children}</div>; };

// ---------------------------------------------------------------- extras
/** A ring that runs away from a point. `n`: several, one after the other. */
export const Ripple: React.FC<{ at: number; x: number; y: number; r?: number; n?: number; color?: string; long?: number; line?: number }> = ({ at, x, y, r = 420, n = 1, color = "#fff", long = 20, line = 7 }) => {
  const f = useCurrentFrame();
  return <>{Array.from({ length: n }, (_, i) => { const t = (f - at - i * 4) / long; if (t <= 0 || t >= 1) return null; const R = r * out(t); return <div key={i} style={{ position: "absolute", left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderRadius: "50%", border: `${line * (1 - t) + 0.5}px solid ${color}`, opacity: (1 - t) ** 1.4 }} />; })}</>;
};
/** A ring that closes while something fills up. `to`: 0 to 1, or a function of the frame. */
export const Ring: React.FC<{ at: number; x: number; y: number; r: number; long?: number; color?: string; rest?: string; line?: number }> = ({ at, x, y, r, long = 30, color = "#fff", rest = "rgba(255,255,255,.14)", line = 12 }) => {
  const f = useCurrentFrame(), k = go(f, [at, at + long], [0, 1], inOut), C = 2 * Math.PI * r, q = f - at - long, hit = q >= 0 ? Math.exp(-q / 4) : 0;
  return <svg width={2 * r + 60} height={2 * r + 60} style={{ position: "absolute", left: x - r - 30, top: y - r - 30, overflow: "visible", transform: `scale(${1 + 0.04 * hit})` }}><g transform={`translate(${r + 30} ${r + 30}) rotate(-90)`} fill="none" strokeWidth={line}><circle r={r} stroke={rest} opacity={clamp((f - at + 6) / 6)} /><circle r={r} stroke={color} strokeLinecap="round" strokeDasharray={`${C * k} ${C}`} opacity={k > 0 ? 1 : 0} strokeWidth={line * (1 + hit * 0.7)} /></g></svg>;
};
/** Paper flies, slows down in the air and sinks. */
export const Burst: React.FC<{ at: number; x: number; y: number; colors: string[]; n?: number; power?: number; long?: number }> = ({ at, x, y, colors, n = 70, power = 1, long = 60 }) => {
  const f = useCurrentFrame(), t = f - at;
  if (t < 0 || t > long) return null;
  return <svg width={1} height={1} style={{ position: "absolute", left: x, top: y, overflow: "visible", opacity: clamp((long - t) / 10) }}>{Array.from({ length: n }, (_, i) => {
    const r = (s: string) => random(`${s}${i}`), a = r("a") * Math.PI * 2, v = (26 + r("v") * 62) * power, slow = (1 - Math.exp(-t * 0.13)) / 0.13, px = Math.cos(a) * v * slow + Math.sin(t * 0.14 + r("p") * 6) * 14 * Math.min(1, t / 12), py = Math.sin(a) * v * 0.9 * slow - 9 * power * slow + 0.32 * t * t * 0.62, w = 12 + r("w") * 16, spin = t * (0.18 + r("s") * 0.3) + r("q") * 6;
    return <g key={i} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(r("t") * 360 + t * (r("u") - 0.5) * 26).toFixed(1)}) scale(1 ${Math.cos(spin).toFixed(3)})`}>{i % 4 ? <rect x={-w / 2} y={-w * 0.3} width={w} height={w * 0.6} rx={2} fill={colors[i % colors.length]} /> : <circle r={w * 0.36} fill={colors[i % colors.length]} />}</g>;
  })}</svg>;
};
/** Light runs once over what it lies on. Put it into something with overflow: hidden. */
export const Sweep: React.FC<{ at: number; long?: number; strong?: number }> = ({ at, long = 18, strong = 0.5 }) => { const f = useCurrentFrame(), k = (f - at) / long; return k <= 0 || k >= 1 ? null : <div style={{ position: "absolute", inset: "-20%", background: `linear-gradient(112deg, transparent 38%, rgba(255,255,255,${strong}) 50%, transparent 62%)`, transform: `translateX(${mix(-85, 85, inOut(k))}%)`, mixBlendMode: "screen" }} />; };
/** A dotted bow from one point to another, and what travels along it. */
export const Link: React.FC<{ at: number; from: [number, number]; to: [number, number]; long?: number; bow?: number; color?: string; line?: number; children?: React.ReactNode }> = ({ at, from, to, long = 20, bow = 160, color = "#fff", line = 7, children }) => {
  const f = useCurrentFrame(), k = go(f, [at, at + long], [0, 1], inOut), id = `l${useId().replace(/[^a-z0-9]/gi, "")}`, [cx, cy] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - bow], P = (t: number) => [0, 1].map((q) => (1 - t) ** 2 * from[q] + 2 * t * (1 - t) * [cx, cy][q] + t * t * to[q]), far = Math.hypot(to[0] - from[0], to[1] - from[1]) + Math.abs(bow) * 1.3, d = `M${from} Q${cx},${cy} ${to}`, [x, y] = P(k);
  if (f < at) return null;
  return <><svg width={1} height={1} style={{ position: "absolute", overflow: "visible" }}><mask id={id} maskUnits="userSpaceOnUse" x={-4000} y={-4000} width={9000} height={9000}><path d={d} fill="none" stroke="#fff" strokeWidth={line * 4} pathLength={1} strokeDasharray={`${k} 2`} /></mask><path d={d} mask={`url(#${id})`} fill="none" stroke={color} strokeWidth={line} strokeLinecap="round" strokeDasharray={`0 ${line * 2.6}`} data-far={far} /></svg>{children && k < 1 ? <div style={{ position: "absolute", left: x, top: y }}>{children}</div> : null}</>;
};
/** A soft ball is the finger: it comes, presses at `at`, and goes. */
export const Tap: React.FC<{ at: number; x: number; y: number; from?: [number, number]; r?: number; color?: string }> = ({ at, x, y, from = [300, 420], r = 62, color = "#fff" }) => {
  const f = useCurrentFrame(), k = out(clamp((f - at + 16) / 14)), press = Math.exp(-((f - at) ** 2) / 7), gone = go(f, [at + 7, at + 16], [0, 1], inOut);
  if (f < at - 16 || gone >= 1) return null;
  const s = (1 - 0.3 * press) * (1 - 0.5 * gone);
  return <><Ripple at={at} x={x} y={y} r={r * 4.4} n={2} color={color} /><div style={{ position: "absolute", left: x - r + from[0] * (1 - k), top: y - r + from[1] * (1 - k), width: 2 * r, height: 2 * r, borderRadius: "50%", opacity: clamp((f - at + 16) / 5) * (1 - gone), transform: `scale(${s})`, background: "radial-gradient(circle at 34% 28%, rgba(255,255,255,.98), rgba(226,230,240,.86) 42%, rgba(150,158,180,.78) 100%)", boxShadow: `0 ${34 * s}px ${44 * s}px rgba(10,12,30,.34), inset 0 -8px 16px rgba(60,70,110,.22)` }} /></>;
};

// ---------------------------------------------------------------- words
export type Heard = [word: string, second: number][];
/** Words as they are said. `*stars*` make what counts: a line with four corners grows around it. Each text stands from its first word to the next text. `heard` has every word with its second, in the same order. */
export const Say: React.FC<{ texts: string[]; heard: Heard; size?: number; color?: string; line?: string; width?: number; style?: React.CSSProperties; lead?: number }> = ({ texts, heard, size = 74, color = "#fff", line = "#ff4f2e", width = 900, style, lead = 2 }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  let n = 0;
  const all = texts.map((t) => { let key = false, group = -1; return t.split(" ").map((raw) => { if (raw.startsWith("*")) { key = true; group++; } const w = { text: raw.replace(/\*/g, ""), key, group: key ? group : -1, at: Math.round((heard[n]?.[1] ?? 1e6) * fps) - lead }; n++; if (/\*[^\w]*$/.test(raw.slice(1)) || raw.endsWith("*")) key = false; return w; }); });
  const now = all.findIndex((t, i) => f >= t[0].at && f < (all[i + 1]?.[0].at ?? 1e9));
  if (now < 0) return null;
  const words = all[now], parts: (typeof words)[] = []; words.forEach((w) => { const last = parts[parts.length - 1]; if (last && w.key && last[0].key && last[0].group === w.group) last.push(w); else parts.push([w]); });
  const word = (w: (typeof words)[number], i: number, part: typeof words) => { const k = go(f, [w.at, w.at + 6], [0, 1]), next = words[words.indexOf(w) + 1]?.at ?? 1e9; return <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: k, filter: k < 1 ? `blur(${(1 - k) * 12}px)` : undefined, transform: `translateY(${(1 - k) * 12}px)`, fontWeight: w.key ? 800 : f < next ? 640 : 380 }}>{w.text}{i < part.length - 1 ? " " : ""}</span>; };
  return <div style={{ position: "absolute", left: "50%", width, marginLeft: -width / 2, textAlign: "center", fontFamily: FONT, fontSize: size, letterSpacing: "-0.035em", lineHeight: 1.28, color, textWrap: "balance", ...style }}>{parts.map((p, i) => {
    const last = p[p.length - 1].at, k = p[0].key ? go(f, [last + 3, last + 12], [0, 1]) : 0, c = size * 0.17;
    return <React.Fragment key={i}><span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap", margin: p[0].key ? "0 0.1em" : 0 }}>{p.map(word)}
      {k > 0 ? <span style={{ position: "absolute", left: "-0.14em", top: "0.06em", width: `calc(${k * 100}% + ${0.28 * k}em)`, height: "1.18em", border: `${size * 0.035}px solid ${line}` }}>{[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => <span key={`${x}${y}`} style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: c, height: c, margin: -c / 2, background: "#fff", border: `${size * 0.035}px solid ${line}`, boxSizing: "border-box", transform: `scale(${go(f, [last + 3, last + 8], [0, 1])})` }} />)}</span> : null}</span>{" "}</React.Fragment>;
  })}</div>;
};
/** A number that runs and then hits. */
export const Count: React.FC<{ at: number; from?: number; to: number; long?: number; style?: React.CSSProperties; unit?: string }> = ({ at, from = 0, to, long = 24, style, unit = "" }) => { const f = useCurrentFrame(), v = go(f, [at, at + long], [from, to]), q = f - at - long, hit = q >= 0 ? Math.exp(-q / 4) : 0; return <div style={{ fontFamily: FONT, fontWeight: 800, letterSpacing: "-0.05em", fontVariantNumeric: "tabular-nums", transform: `scale(${1 + 0.1 * hit})`, ...style }}>{Math.round(v).toLocaleString("en-US")}{unit}</div>; };
/** Typed letter by letter, with a cursor. */
export const Typed: React.FC<{ at: number; text: string; each?: number; style?: React.CSSProperties }> = ({ at, text, each = 2, style }) => { const f = useCurrentFrame(), n = clamp(Math.floor((f - at) / each) + 1, 0, text.length); return <span style={{ fontFamily: FONT, whiteSpace: "pre", ...style }}>{text.slice(0, n)}<span style={{ display: "inline-block", width: "0.07em", height: "0.95em", marginLeft: "0.05em", verticalAlign: "-0.12em", background: "currentColor", opacity: n < text.length || Math.floor(f / 14) % 2 ? 1 : 0 }} /></span>; };
