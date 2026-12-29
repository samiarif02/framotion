// Turns a plain video of someone talking into a finished edit. `talk/prepare.py` listens, cuts the person out and writes a plan; the plan says what each phrase becomes.
// Only words stand in a plan, never seconds: every caption, picture and sound finds its time in the voice.
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Field, Thing, type ThingName } from "./clay";
import { Shoot } from "./fx";
import { go, inOut } from "./kit";

/** In `say`, `*word*` is a key word. Two key words side by side need their own stars: `*rocks* and *drills*`. `near` is how close the camera is: 1 far, 1.5 close. */
export type Beat = { say: string; near?: number } & (
  | { as: "low" | "side" } // words below, or large in the free space beside the face
  | { as: "behind"; count?: boolean; light?: boolean } // the key word stands large behind the person; `count` counts up to it, `light` puts both into the bright room
  | { as: "tags" } // every key word becomes a label beside the person
  | { as: "card"; title: string; from: number; to: number; unit?: string } // a number beside the person that moves when the key word is said
  | { as: "things"; show: ThingName[] } // the bright room, with one object for each key word
  | { as: "many"; of?: "sign" | "person" } // one becomes hundreds at the key word
  | { as: "list"; items: string[] } // a list that gets ticked from the key word on
  | { as: "map"; items: string[] } // the person in the middle, lines to everything they talk about
  | { as: "knot" } // a tangled line that becomes straight at the key word
);
export type Plan = { clip: string; shape: "landscape" | "portrait"; accent: string; paper: string; beats: Beat[] };
type Heard = { width: number; height: number; fps: number; frames: number; words: (string | number)[][]; cut: boolean; face: { x: number[]; y: number[]; h: number[] } };

const SANS = "Host Grotesk, sans-serif", SERIF = "Newsreader, serif";
const wait = delayRender("typefaces");
Promise.all([new FontFace("Host Grotesk", `url(${staticFile("host-grotesk.woff2")})`, { weight: "300 800" }).load(), new FontFace("Newsreader", `url(${staticFile("newsreader-italic.woff2")})`, { weight: "300 600", style: "italic" }).load()])
  .then((f) => { f.forEach((x) => (document.fonts as unknown as Set<FontFace>).add(x)); continueRender(wait); }).catch(cancelRender);

type Word = { text: string; at: number; key: number; nr: number }; // key: 0, or the number of the key word; nr: its place in the whole talk
const plain = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const BRIGHT = ["things", "many", "list", "map", "knot"], INK = "#17181b", glow = "0 0.03em 0.5em rgba(0,0,0,0.55)";
const bare = (t: string) => t.replace(/[.,!?;:]$/, "");
type Pose = (t: number, c: THREE.PerspectiveCamera) => THREE.Vector3;

/** Lays the plan over the voice and says at once what does not fit. */
const lay = (plan: Plan, heard: Heard) => {
  const { fps, frames } = heard, problems: string[] = [];
  let next = 0;
  const beats: Ready[] = plan.beats.map((b, n) => {
    let key = 0, open = false;
    const words: Word[] = b.say.trim().split(/\s+/).map((raw) => {
      if (raw.startsWith("*")) { open = true; key++; }
      const text = raw.replace(/\*/g, ""), h = heard.words[next] as [string, number] | undefined;
      if (!h || plain(h[0]) !== plain(text)) throw new Error(`beat ${n + 1} ("${b.say}"): the plan says "${text}", the voice says "${h ? h[0] : "nothing more"}". Every word of the voice stands in the plan once, in the same order.`);
      next++;
      const w = { text, at: Math.round(h[1] * fps), key: open ? key : 0, nr: next };
      if (/\*[.,!?;:]*$/.test(raw.slice(1))) open = false;
      return w;
    });
    return { ...b, ...(b.as === "card" ? { from_: b.from, to_: b.to } : {}), words, keys: Array.from({ length: key }, (_, i) => words.filter((w) => w.key === i + 1)), from: 0, to: frames } as unknown as Ready;
  });
  if (next < heard.words.length) throw new Error(`the plan ends before the voice. Missing: "${heard.words.slice(next).map((w) => w[0]).join(" ")}"`);
  beats.forEach((b, i) => { if (i) { b.from = b.words[0].at - 2; beats[i - 1].to = b.from; } });
  beats.forEach((b, i) => {
    const say = (t: string) => problems.push(`beat ${i + 1} ("${b.say}"): ${t}`), last = b.keys[b.keys.length - 1];
    if (!last && b.as !== "low" && b.as !== "side") return say(`"${b.as}" needs a *key word*`);
    if (b.as !== "low" && last && b.to - last[0].at < 0.45 * fps) say(`"${last.map((w) => w.text).join(" ")}" stands for ${((b.to - last[0].at) / fps).toFixed(1)} s only, nobody can read that. Take the next words into this beat, or make it "low"`);
    if (b.as === "things" && b.show.length !== b.keys.length) say(`${b.show.length} things for ${b.keys.length} key words`);
    if (b.as === "behind" && b.keys.length > 1) say("only one word can stand behind the person");
    if (b.as === "behind" && b.count && !(parseFloat(last.map((w) => w.text).join("").replace(/,/g, "")) > 0)) say("count needs a number written in digits as the key word");
    if (["behind", "map"].includes(b.as) && !heard.cut) say(`"${b.as}" needs the person cut out, and this talk was prepared without it`);
    if (b.as === "map" && (b.items.length < 2 || b.items.length > 6)) say("a map has two to six items");
    if (b.as === "list" && (b.items.length < 2 || b.items.length > 6)) say("a list has two to six items");
  });
  if (problems.length) throw new Error(problems.join("\n"));
  return beats;
};
type Ready = Omit<Beat, "from" | "to"> & { as: Beat["as"]; words: Word[]; keys: Word[][]; from: number; to: number; items: string[]; show: ThingName[]; light?: boolean; count?: boolean; of?: "sign" | "person"; title: string; unit?: string; from_: number; to_: number };
type As<T extends Beat["as"]> = Ready & { as: T };

/** Sound where something happens: [file, frame, how loud]. */
const hits = (beats: Ready[]) => beats.flatMap((b, i): [string, number, number][] => {
  const at = b.keys.map((k) => k[0].at), light = (x?: Ready) => !!x && (BRIGHT.includes(x.as) || (x.as === "behind" && !!x.light));
  const own: [string, number, number][] = b.as === "behind" ? [["thump", at[0] - 1, 0.6]] : b.as === "things" ? landing(b).map((t) => ["land", t + 1, 0.8]) : b.as === "many" ? [["pop", b.from + 1, 0.4], ["grow", at[0] - 8, 0.7]]
    : b.as === "tags" ? at.map((t) => ["pop", t, 0.5]) : b.as === "list" ? b.items.map((_, n) => ["tick", at[0] + 2 + n * 4, 0.6]) : b.as === "map" ? b.items.map((_, n) => ["pop", mapAt(b, n), 0.32])
    : b.as === "card" ? [["thump", at[0], 0.4], ...[0, 3, 6, 9, 12].map((n): [string, number, number] => ["tick", at[0] + n, 0.35])] : b.as === "knot" ? [["whoosh", at[0] - 5, 0.5], ["thump", at[0] + 6, 0.45]] : at.slice(0, 1).map((t) => ["tick", t, 0.3]);
  return i && light(b) !== light(beats[i - 1]) ? [["whoosh", b.from - 7, 0.45], ...own] : own;
});
/** Things land on their word. Only the first one comes earlier when its word is far away: nobody looks at an empty room. */
const landing = (b: Ready) => b.keys.map((k, i) => (i === 0 && k[0].at - b.from > 14 ? b.from + 7 : k[0].at));
const mapAt = (b: Ready, n: number) => b.from + 4 + Math.round((n * Math.max(12, Math.min(40, b.to - b.from - 24))) / 6);

// ---- words
/** One word: a moment before it is said it is there in grey, then it lights up. */
const One: React.FC<{ w: Word; style?: React.CSSProperties }> = ({ w, style }) => {
  const f = useCurrentFrame() - w.at;
  return <span style={{ display: "inline-block", whiteSpace: "pre", opacity: f < -4 ? 0 : go(f, [-4, -1], [0, 0.35]) + go(f, [-1, 3], [0, 0.65]), transform: `translateY(${go(f, [-4, 5], [0.16, 0])}em)`, ...style }}>{w.text}</span>;
};

const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, "rgba(20,22,28,.62)"); g.addColorStop(0.45, "rgba(20,22,28,.3)"); g.addColorStop(1, "rgba(20,22,28,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
/** The dark where a thing touches the floor. */
const Touch: React.FC<{ wide?: number; k: number }> = ({ wide = 1.9, k }) => <mesh rotation-x={-Math.PI / 2} position-y={0.004}><planeGeometry args={[wide * (1.6 - 0.6 * k), wide * (1.6 - 0.6 * k)]} /><meshBasicMaterial map={soft} transparent opacity={0.8 * k} depthWrite={false} /></mesh>;

const Tick: React.FC<{ on: number; color: string; em: number }> = ({ on, color, em }) => (
  <svg width={em} height={em} viewBox="0 0 40 40" style={{ flex: "none" }}><circle cx="20" cy="20" r="17" fill="none" stroke="#c4c7ca" strokeWidth="3" /><circle cx="20" cy="20" r={18.5 * Math.min(1, on * 1.4)} fill={color} /><path d="M12 20.5l5.6 5.6L28.4 14.6" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="26" strokeDashoffset={26 * (1 - Math.max(0, on * 1.6 - 0.6))} /></svg>
);

/** The film: `const film = talk(heard, plan)`, then `film.Film` and `film.size`. */
export const talk = (heard: Heard, plan: Plan) => {
  const TALL = plan.shape === "portrait", W = TALL ? 1080 : 1920, H = TALL ? 1920 : 1080, FPS = heard.fps, LAST = heard.frames, { accent, paper } = plan;
  const size = { durationInFrames: LAST, fps: FPS, width: W, height: H };
  let beats: Ready[] = [];
  // A plan that does not fit stops its own film only, not all the others in this folder.
  try { beats = lay(plan, heard); } catch (e) { const Stop: React.FC = () => { useLayoutEffect(() => cancelRender(e), []); return null; }; return { Film: Stop, size }; }
  const sounds = hits(beats);

  const Text: React.FC<{ words: Word[]; em: number; keyEm?: number; keyColor?: string; style?: React.CSSProperties }> = ({ words, em, keyEm = 1.14, keyColor, style }) => (
    <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: em, letterSpacing: "-0.022em", lineHeight: 1.16, textWrap: "balance", ...style }}>
      {words.map((w, i) => <React.Fragment key={i}><One w={w} style={w.key ? { fontFamily: SERIF, fontStyle: "italic", fontWeight: 460, fontSize: `${keyEm}em`, lineHeight: 0.95, letterSpacing: "-0.03em", color: keyColor } : undefined} />{w.key && keyEm > 2 ? "\u2002" : " "}</React.Fragment>)}
    </div>
  );
  /** Few words at a time. A new page after a comma, a pause or a word that stands somewhere else, and long ones are halved. */
  const pages = (words: Word[]) => {
    const most = TALL ? 4 : 6, parts: Word[][] = [];
    words.forEach((w, i) => { const last = words[i - 1]; if (!last || w.nr !== last.nr + 1 || /[.,!?;:]$/.test(last.text) || w.at - last.at > 0.75 * FPS) parts.push([w]); else parts[parts.length - 1].push(w); });
    return parts.flatMap((p) => { const n = Math.ceil(p.length / most), each = Math.ceil(p.length / n); return Array.from({ length: n }, (_, i) => p.slice(i * each, (i + 1) * each)); });
  };

  /** Captions below, a page at a time. */
  const Low: React.FC<{ words: Word[]; dark?: boolean; top?: boolean }> = ({ words, dark, top }) => {
    const f = useCurrentFrame(), all = pages(words), now = all.filter((p) => f >= p[0].at - 4).pop() ?? all[0];
    if (!now) return null;
    return <div style={{ position: "absolute", left: "8%", right: "8%", ...(top ? { top: H * (TALL ? 0.13 : 0.09) } : { bottom: H * (TALL ? 0.21 : 0.085) }), textAlign: "center", color: dark ? INK : "#fff", textShadow: dark ? undefined : glow }}><Text words={now} em={TALL ? 76 : 62} /></div>;
  };
  /** The words of a bright room: small, then the key words large. */
  const Title: React.FC<{ beat: Ready; em?: number; style?: React.CSSProperties }> = ({ beat, em = TALL ? 64 : 62, style }) => {
    const first = beat.words.findIndex((w) => w.key), last = beat.words.length - 1 - [...beat.words].reverse().findIndex((w) => w.key), key = beat.words.slice(first, last + 1);
    const long = key.map((w) => w.text).join(" ").length, big = Math.min(3.7, (W * (TALL ? 0.86 : 0.42)) / ((TALL && beat.as !== "many" && beat.as !== "map" ? long : Math.min(long, Math.max(9, ...key.map((w) => w.text.length)))) * 0.44 * em));
    return <div style={{ position: "absolute", left: W * 0.07, right: W * 0.07, top: H * (TALL ? 0.12 : 0.09), color: INK, ...style }}><Text words={beat.words.slice(0, first)} em={em} /><Text words={key.map((w) => ({ ...w, key: 1 }))} em={em} keyEm={big} keyColor={accent} style={{ margin: `${0.2 * em}px 0`, lineHeight: 1.0 }} /><Text words={beat.words.slice(last + 1)} em={em} /></div>;
  };

  // ---- the camera on the person
  const face = heard.face, SW = heard.width, SH = heard.height, cover = Math.max(W / SW, H / SH);
  const view = (f: number, b: Ready) => {
    const i = Math.min(LAST - 1, Math.max(0, Math.round(f))), mid = Math.round((b.from + b.to) / 2), free = b.as === "map", near = b.near ?? (free ? 0.8 : 1.15), high = (TALL ? 0.19 : 0.25) * H;
    const come = b.from ? go(f, [b.from, b.from + 9], [1.07, 1]) : 1, z = Math.min(cover * 2.4, Math.max(free ? 0 : cover * 1.02, (near * high) / (face.h[mid] * SH))) * come * (1 + 0.045 * ((f - b.from) / Math.max(60, b.to - b.from)));
    const wantX = TALL || free ? 0.5 : face.x[mid] > 0.5 ? 0.67 : 0.33, wantY = free ? (TALL ? 0.5 : 0.45) : TALL ? (b.as === "side" ? 0.58 : ["behind", "card", "tags"].includes(b.as) ? 0.5 : 0.42) : 0.4;
    let x = wantX * W - face.x[i] * SW * z, y = wantY * H - face.y[i] * SH * z;
    // Someone who is cut out may stand beside the edge of their own picture: the dark room behind them goes on. Not where that edge cuts through a shoulder.
    const gapX = heard.cut && !TALL && Math.abs(face.x[mid] - 0.5) < 0.22 ? 0.2 * W : 0, gapY = heard.cut ? (TALL ? 0.4 : 0.12) * H : 0;
    if (!free) { x = Math.min(gapX, Math.max(W - SW * z - gapX, x)); y = Math.min(gapY, Math.max(H - SH * z, y)); }
    return { x, y, z, fx: x + face.x[i] * SW * z, fy: y + face.y[i] * SH * z, fh: face.h[i] * SH * z, end: y + SH * z };
  };
  const still = (b: Ready) => view((b.from + b.to) / 2, b);

  const Speaker: React.FC<{ beat: Ready; light?: boolean; children?: React.ReactNode }> = ({ beat, light, children }) => {
    const f = useCurrentFrame(), v = view(f, beat), back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null);
    const part = useMemo(() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c.getContext("2d", { willReadFrequently: true })!; }, []);
    const draw = useCallback((img: CanvasImageSource) => {
      const b = back.current?.getContext("2d"), p = front.current?.getContext("2d", { willReadFrequently: true });
      if (b) {
        const w = SW * v.z, h = SH * v.z, r = v.x + w, e = 6;
        b.fillStyle = "#0c0c0e"; b.fillRect(0, 0, W, H); b.drawImage(img, 0, 0, SW, SH, v.x, v.y, w, h);
        // Beside the picture its edge goes on, and gets dark.
        if (v.x > 0) b.drawImage(img, 2, 0, e, SH, 0, v.y, v.x + 2, h);
        if (r < W) b.drawImage(img, SW - e - 2, 0, e, SH, r - 2, v.y, W - r + 2, h);
        if (v.y > 0) { b.drawImage(img, 0, 2, SW, e, v.x, 0, w, v.y + 2); const g = b.createLinearGradient(0, 0, 0, v.y); g.addColorStop(0, "rgba(6,6,8,0.85)"); g.addColorStop(1, "rgba(6,6,8,0)"); b.fillStyle = g; b.fillRect(0, 0, W, v.y); }
      }
      if (!p) return;
      p.clearRect(0, 0, W, H); p.drawImage(img, 0, 0, SW, SH, v.x, v.y, SW * v.z, SH * v.z);
      part.fillStyle = "#000"; part.fillRect(0, 0, W, H); part.drawImage(img, 0, SH, SW, SH, v.x, v.y, SW * v.z, SH * v.z);
      const m = part.getImageData(0, 0, W, H), c = p.getImageData(0, 0, W, H);
      for (let i = 0; i < m.data.length; i += 4) { const a = Math.min(1, Math.max(0, (m.data[i] - 88) / 140)); c.data[i + 3] = a * a * (3 - 2 * a) * 255; }
      p.putImageData(c, 0, 0);
    }, [v.x, v.y, v.z, part]);
    const fade = light ? `linear-gradient(to top, transparent ${H - Math.min(H, v.end)}px, #000 ${H - Math.min(H, v.end) + H * 0.16}px)` : undefined;
    return (
      <AbsoluteFill style={{ background: light ? paper : "#0c0c0e" }}>
        <OffthreadVideo src={staticFile(plan.clip)} muted onVideoFrame={draw} style={{ position: "absolute", width: 2, height: 2, opacity: 0 }} />
        {light ? <Shine /> : <>
          <canvas ref={back} width={W} height={H} style={{ position: "absolute", transform: "scale(1.012)", filter: heard.cut ? "brightness(0.42) saturate(0.6) contrast(1.06) blur(3px)" : "brightness(0.8) contrast(1.05)" }} />
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 85% at ${v.fx}px ${v.fy}px, transparent 30%, rgba(8,8,11,0.62) 100%)` }} /></>}
        {children}
        {heard.cut && <canvas ref={front} width={W} height={H} style={{ position: "absolute", filter: light ? "grayscale(1) contrast(1.12) brightness(1.04)" : "contrast(1.05) saturate(1.02)", maskImage: fade }} />}
        {!light && <AbsoluteFill style={{ background: `linear-gradient(to top, rgba(8,8,11,0.78) 0%, rgba(8,8,11,0.4) ${TALL ? 28 : 18}%, transparent ${TALL ? 50 : 40}%)` }} />}
      </AbsoluteFill>
    );
  };

  const Side: React.FC<{ beat: Ready }> = ({ beat }) => {
    const v = still(beat), left = v.fx > W / 2, room = (left ? v.fx - v.fh * 0.95 : W - v.fx - v.fh * 0.95) - W * 0.07;
    const place: React.CSSProperties = TALL ? { left: "8%", right: "8%", textAlign: "center", ...(v.fy - v.fh * 0.95 > H * 0.24 ? { top: H * 0.11 } : { bottom: H * 0.2 }) } : { top: v.fy, transform: "translateY(-50%)", width: room, [left ? "left" : "right"]: W * 0.07 };
    return <div style={{ position: "absolute", color: "#fff", textShadow: glow, ...place }}><Text words={beat.words} em={TALL ? 80 : 76} keyEm={1.9} style={{ textWrap: TALL ? "balance" : "wrap", lineHeight: 1.1 }} /></div>;
  };

  /** The key word as large as the room allows, behind the person. The rest of the phrase stays small. */
  const Behind: React.FC<{ beat: As<"behind"> }> = ({ beat }) => {
    const f = useCurrentFrame(), v = still(beat), text = bare(beat.keys[0].map((w) => w.text).join(" ")), left = v.fx > W / 2, at = beat.keys[0][0].at;
    const em = TALL ? Math.min(H * 0.24, (W * 0.95) / (text.length * 0.53)) : Math.min(H * 0.5, ((left ? v.fx : W - v.fx) - W * 0.05 + v.fh * 0.1) / (text.length * 0.53));
    const n = parseFloat(text.replace(/[^\d.]/g, "")), shown = beat.count ? text.replace(/[\d.,]*\d/, Math.round(n * go(f, [at - 6, at + 16], [0, 1])).toLocaleString("en-US")) : text;
    return (
      <div style={{ position: "absolute", ...(TALL ? { left: 0, right: 0, textAlign: "center", top: Math.max(H * (beat.light ? 0.2 : 0.1) + em * 0.4, v.fy - v.fh * 0.86 - em * 0.12) } : { top: v.fy + v.fh * 0.1, [left ? "left" : "right"]: W * 0.05 }), transform: `translateY(-50%) scale(${go(f, [at - 4, at + 14], [1.12, 1]) + (f - at) * 0.0006})`, transformOrigin: TALL ? "50% 50%" : left ? "0% 50%" : "100% 50%",
        fontFamily: SANS, fontWeight: 700, fontSize: em, letterSpacing: "-0.06em", lineHeight: 0.9, whiteSpace: "pre", fontVariantNumeric: "tabular-nums", color: beat.light ? accent : "#f3f2ee", opacity: go(f, [at - 4, at + 2], [0, 1]), filter: `blur(${go(f, [at - 4, at + 6], [22, 0])}px)` }}>{shown}</div>
    );
  };

  /** Labels that stick beside the person when their word is said. */
  const Tags: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), v = still(beat), far = v.fh * (TALL ? 0.86 : 1.15), spots = TALL ? [[-1, -1.2], [1, -0.95], [-1, 1], [1, 1.25]] : [[-1, -0.35], [1, 0.05], [1, -0.75], [-1, 0.5]];
    return <>{beat.keys.map((k, i) => {
      const [sx, sy] = spots[i % 4], t = f - k[0].at, s = go(t, [-2, 7], [0.5, 1], (q) => 1 - (1 - q) ** 3 * Math.cos(q * 6)), text = bare(k.map((w) => w.text).join(" ")), wide = text.length * 30 + 60, x = Math.min(W * 0.95 - wide / 2, Math.max(W * 0.05 + wide / 2, v.fx + sx * (far + wide * 0.32)));
      if (t < -2) return null;
      return <div key={i} style={{ position: "absolute", left: x, top: v.fy + sy * v.fh + Math.sin((f + i * 20) / 22) * 5, transform: `translate(-50%, -50%) rotate(${sx * (i % 2 ? 2.5 : -2.5)}deg) scale(${s})`, opacity: go(t, [-2, 1], [0, 1]), background: i % 2 ? accent : "#fff", color: i % 2 ? "#fff" : INK, padding: "0.26em 0.5em 0.3em", borderRadius: 14, fontFamily: SANS, fontWeight: 650, fontSize: 60, letterSpacing: "-0.03em", whiteSpace: "nowrap", boxShadow: "0 16px 44px rgba(0,0,0,0.35)" }}>{text}</div>;
    })}</>;
  };

  /** A number that changes when it is spoken about. */
  const Card: React.FC<{ beat: As<"card"> }> = ({ beat }) => {
    const f = useCurrentFrame(), v = still(beat), left = v.fx > W / 2, at = beat.keys[0][0].at, k = go(f, [at - 2, at + 20], [0, 1], inOut), n = beat.from_ + (beat.to_ - beat.from_) * k, top = Math.max(beat.from_, beat.to_) || 1, inn = go(f, [beat.from + 3, beat.from + 15], [0, 1]), wide = TALL ? 720 : 620;
    return (
      <div style={{ position: "absolute", width: wide, ...(TALL ? { left: (W - wide) / 2, top: H * 0.13 } : { top: v.fy - 170, [left ? "left" : "right"]: Math.max(W * 0.06, ((left ? v.fx : W - v.fx) - v.fh * 0.95 - wide) / 2) }), opacity: inn, transform: `perspective(1400px) rotateY(${(left ? 1 : -1) * (TALL ? 0 : 11) + (1 - inn) * 30}deg) translateY(${(1 - inn) * 50}px)`, background: "#fff", borderRadius: 30, padding: "36px 44px 42px", color: INK, fontFamily: SANS, boxShadow: "0 40px 90px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 36, fontWeight: 500, opacity: 0.62, letterSpacing: "-0.01em" }}>{beat.title}</div>
        <div style={{ fontSize: 124, fontWeight: 600, letterSpacing: "-0.055em", lineHeight: 1.12, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{(beat.unit ?? "").startsWith("+") ? "" : /^[$€£₹]/.test(beat.unit ?? "") ? beat.unit : ""}{Math.round(n).toLocaleString("en-US")}{/^[$€£₹]/.test(beat.unit ?? "") ? "" : <span style={{ fontSize: 58, letterSpacing: "-0.03em", opacity: 0.8 }}> {beat.unit}</span>}</div>
        <div style={{ height: 11, borderRadius: 9, background: "#e3e5e6", marginTop: 20 }}><div style={{ height: 11, borderRadius: 9, width: `${Math.max(0, (n / top) * 100)}%`, background: accent }} /></div>
      </div>
    );
  };

  // ---- the bright room
  const shade = (c: string, k: number) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
  const Room: React.FC = () => {
    const { scene, gl } = useThree();
    useLayoutEffect(() => { const p = new THREE.PMREMGenerator(gl), t = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = t; scene.environmentIntensity = 0.3; gl.toneMapping = THREE.NoToneMapping; scene.background = new THREE.Color(paper); scene.fog = new THREE.Fog(paper, 9, 26); return () => { p.dispose(); }; }, [scene, gl]);
    return (
      <>
        <directionalLight position={[-3.2, 6.5, 4.2]} intensity={2.5} castShadow shadow-mapSize={[4096, 4096]} shadow-radius={9} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[200, 200]} /><shadowMaterial color={shade(paper, 0.1)} opacity={0.55} /></mesh>
      </>
    );
  };

  const Shine: React.FC = () => <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 80% at 42% 38%, rgba(255,255,255,0.34), transparent 55%, rgba(30,32,40,0.2) 115%)" }} />;
  const Light: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill style={{ background: paper }}>{children}</AbsoluteFill>;
  const Stage: React.FC<{ pose: Pose; blur?: number; children: (t: number) => React.ReactNode; move?: (t: number) => void }> = ({ pose, blur = 0.02, children, move }) => {
    const f = useCurrentFrame(), hero = useMemo(() => new THREE.Group(), []);
    return <><ThreeCanvas width={W} height={H} shadows="soft" camera={{ fov: 30, near: 0.1, far: 80 }} gl={{ antialias: true }}><Room />{children(f)}<Shoot frame={f} hero={hero} open={0.7} times={16} blur={blur} look={{ curve: 0.18 }} pose={(t, c) => { move?.(t); return pose(t, c); }} /></ThreeCanvas><Shine /></>;
  };
  const spot = (p: THREE.Vector3, pose: Pose, t: number) => { const c = new THREE.PerspectiveCamera(30, W / H, 0.1, 80); pose(t, c); c.updateMatrixWorld(); const q = p.clone().project(c); return { x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H }; };

  /** One object for each key word. The camera goes along, then steps back and shows them all. */
  const Things: React.FC<{ beat: As<"things"> }> = ({ beat }) => {
    const f = useCurrentFrame(), groups = useRef<(THREE.Group | null)[]>([]), gap = 2.05, n = beat.show.length, at = landing(beat), x = (i: number) => (i - (n - 1) / 2) * gap, lead = beat.words.filter((w) => !w.key), far = TALL ? 1.75 : 1;
    const pose: Pose = (t, c) => {
      let px = x(0); for (let i = 1; i < n; i++) px += gap * go(t, [at[i] - 7, at[i] + 9], [0, 1], inOut);
      const wide = n > 1 && !TALL && beat.to - at[n - 1] > 22 ? go(t, [at[n - 1] + 12, at[n - 1] + 34], [0, 1], inOut) : 0, aim = new THREE.Vector3(px * (1 - wide), lead.length > 1 && !TALL ? 0.5 : 0.4, 0);
      c.position.set(aim.x * 0.94 + 0.25, 1.55 + 0.35 * wide + (TALL ? 0.5 : 0), (5.0 + (0.9 + 1.3 * (n - 1)) * wide) * far - (t - beat.from) * 0.005); c.lookAt(aim); return new THREE.Vector3(aim.x, 0.5, 0.1);
    };
    const move = (t: number) => groups.current.forEach((g, i) => { if (!g) return; const k = go(t, [at[i] - 7, at[i] + 2], [1, 0], (q) => 1 - (1 - q) ** 2), hop = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - at[i] - 2) / 7)) * Math.PI)) * 0.06; g.position.y = k * 3.6 + hop; g.rotation.y = -0.35 + (t - at[i]) * 0.006 + k * 1.2; g.visible = t > at[i] - 7; });
    return (
      <Light>
        <Stage pose={pose} move={move} blur={0.035}>{(t) => beat.show.map((s, i) => <group key={i} position-x={x(i)}><Touch k={go(t, [at[i] - 7, at[i] + 2], [0, 1])} wide={s === "pin" || s === "person" || s === "bulb" ? 1 : s === "team" || s === "coins" ? 2.4 : 1.8} /><group ref={(g) => { groups.current[i] = g; }}><Thing name={s} accent={accent} t={t - at[i]} /></group></group>)}</Stage>
        {beat.keys.map((k, i) => { const s = spot(new THREE.Vector3(x(i), 0, 0.75), pose, f); return <div key={i} style={{ position: "absolute", left: s.x, top: s.y + (TALL ? 24 : 0), transform: "translateX(-50%)", color: INK, whiteSpace: "nowrap" }}><Text words={k.map((w) => ({ ...w, text: bare(w.text) }))} em={n === 1 ? 108 : TALL ? 92 : 84} keyEm={1} keyColor={n === 1 ? accent : undefined} style={{ textWrap: "nowrap" }} /></div>; })}
        {lead.length > 1 && <Low words={lead} dark top />}
      </Light>
    );
  };

  /** One, then hundreds. */
  const Many: React.FC<{ beat: As<"many"> }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at;
    const field = useMemo(() => { const p: [number, number][] = []; for (let r = -3; r < 24; r++) for (let c = -15; c <= 15; c++) p.push([c * 0.98 + (r % 2 ? 0.49 : 0) + 0.12 * Math.sin(c * 7 + r * 3), -r * 0.95 + 0.12 * Math.sin(c * 5 + r)]); return p.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); }, []);
    const grown = (i: number) => { const s = i === 0 ? beat.from - 4 : at - 6 + Math.hypot(...field[i]) * 1.35; return go(f, [s, s + 9], [0, 1], (q) => 1 - (1 - q) ** 3 * Math.cos(q * 5)); };
    const off = TALL ? 0 : 0.75, pose: Pose = (t, c) => { const k = go(t, [at - 9, at + 26], [0, 1], inOut), aim = new THREE.Vector3(-off * (1 - k), (TALL ? 0.95 : 0.62) + 0.5 * k, -3.2 * k); c.position.set(-off * (1 - k) + (t - beat.from) * 0.004, 1.0 + 3.0 * k, (TALL ? 5.4 : 3.6) + 5.2 * k); c.lookAt(aim); return new THREE.Vector3(0, 0.7, -1.5 * k); };
    return <Light><Stage pose={pose}>{() => <Field of={beat.of ?? "sign"} at={field} grown={grown} accent={accent} />}</Stage><Title beat={beat} /></Light>;
  };

  const List: React.FC<{ beat: As<"list"> }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at, high = TALL ? 138 : Math.min(132, (H * 0.74) / beat.items.length), k = go(f, [beat.from, beat.to + 30], [0, 1], (q) => q);
    return (
      <Light><Shine />
        <div style={{ position: "absolute", ...(TALL ? { left: "9%", right: "9%", top: H * 0.4 } : { right: W * 0.08, width: W * 0.36, top: "50%", marginTop: (-high * beat.items.length) / 2 }), transform: `perspective(1800px) rotateY(${TALL ? 0 : -13 + 5 * k}deg) rotateX(${TALL ? 9 - 5 * k : 3}deg)` }}>
          {beat.items.map((t, i) => { const e = go(f, [beat.from + 1 + i * 2.5, beat.from + 15 + i * 2.5], [0, 1]), on = go(f, [at + 1 + i * 4, at + 9 + i * 4], [0, 1]); return <div key={i} style={{ height: high - 22, marginBottom: 22, background: "#fff", borderRadius: 24, display: "flex", alignItems: "center", gap: 30, padding: "0 34px", fontFamily: SANS, fontWeight: 600, fontSize: TALL ? 50 : 44, letterSpacing: "-0.03em", color: INK, whiteSpace: "nowrap", opacity: e, transform: `translateY(${(1 - e) * 130}px) scale(${1 + 0.025 * Math.sin(on * Math.PI)})`, boxShadow: "0 2px 3px rgba(20,22,30,0.09), 0 24px 46px rgba(20,22,30,0.15)" }}><Tick on={on} color={accent} em={50} />{t}</div>; })}
        </div>
        <Title beat={beat} style={TALL ? undefined : { right: W * 0.5, top: "50%", transform: "translateY(-50%)" }} />
      </Light>
    );
  };

  /** The person in black and white, and lines to everything they talk about. */
  const Lines: React.FC<{ beat: As<"map"> }> = ({ beat }) => {
    const f = useCurrentFrame(), v = still(beat), n = beat.items.length, ox = v.fx, oy = v.fy + v.fh * 0.5;
    const ends = beat.items.map((_, i) => { const left = i % 2 === 0, row = Math.floor(i / 2), rows = Math.ceil((left ? n : n - 1) / 2); return { left, x: W * (left ? (TALL ? 0.2 : 0.16) : TALL ? 0.8 : 0.84), y: TALL ? H * (0.3 + 0.36 * ((row + 0.5) / rows)) : H * (0.2 + 0.68 * ((row + 0.5) / rows)) }; });
    return (
      <>
        <Speaker beat={beat} light><svg width={W} height={H} style={{ position: "absolute" }}>{ends.map((e, i) => <path key={i} d={`M${ox} ${oy} C${(ox + e.x) / 2} ${oy} ${(ox * 0.8 + e.x * 1.2) / 2} ${e.y} ${e.x} ${e.y}`} fill="none" stroke={accent} strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - go(f, [mapAt(beat, i) - 9, mapAt(beat, i) + 2], [0, 1])} strokeLinecap="butt" />)}</svg></Speaker>
        {ends.map((e, i) => { const t = f - mapAt(beat, i), s = go(t, [-2, 8], [0.6, 1], (q) => 1 - (1 - q) ** 3 * Math.cos(q * 6)); return t < -2 ? null : <div key={i} style={{ position: "absolute", left: e.x, top: e.y + Math.sin((f + i * 17) / 20) * 5, transform: `translate(-50%, -50%) scale(${s})`, opacity: go(t, [-2, 1], [0, 1]), background: "#fff", color: INK, borderRadius: 22, padding: "0.42em 0.7em 0.48em", fontFamily: SANS, fontWeight: 600, fontSize: TALL ? 42 : 46, letterSpacing: "-0.03em", whiteSpace: "nowrap", boxShadow: "0 2px 3px rgba(20,22,30,0.1), 0 22px 44px rgba(20,22,30,0.18)" }}>{beat.items[i]}</div>; })}
        {TALL ? <Title beat={beat} em={58} style={{ textAlign: "center" }} /> : <Low words={beat.words} dark top />}
      </>
    );
  };

  /** A tangle that is pulled straight at the key word. */
  const Knot: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at, N = 420, drawn = go(f, [beat.from, Math.max(beat.from + 10, at - 5)], [0.12, 1], (q) => q), k = go(f, [at - 5, at + 15], [0, 1], inOut), cx = W * (TALL ? 0.5 : 0.28), cy = H * (TALL ? 0.55 : 0.55), R = TALL ? 300 : 250, x0 = W * 0.08, x1 = W * 0.92;
    const pts = Array.from({ length: Math.round(N * drawn) }, (_, i) => {
      const u = i / (N - 1), a = u * 56, r = R * (0.62 + 0.38 * Math.sin(u * 37 + 1)), tx = cx + r * Math.sin(a * 1.03 + 0.8 * Math.sin(u * 21)) * 1.15, ty = cy + r * Math.cos(a * 0.79 + 1.1 * Math.sin(u * 16)) * 0.86, own = Math.min(1, Math.max(0, k * 1.7 - (1 - u) * 0.7)), s = own * own * (3 - 2 * own);
      return [tx + (x0 + (x1 - x0) * u - tx) * s, ty + (cy - ty) * s + Math.sin(u * 30 + f) * 26 * Math.sin(s * Math.PI)];
    });
    const tip = go(f, [at + 10, at + 18], [0, 1]), mix = new THREE.Color(INK).lerp(new THREE.Color(accent), k).getStyle();
    return (
      <Light><Shine /><svg width={W} height={H} style={{ position: "absolute" }}><path d={pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")} fill="none" stroke={mix} strokeWidth={7 + 5 * k} strokeLinejoin="round" strokeLinecap="round" /><path d={`M${x1 - 46 * tip} ${cy - 46 * tip}L${x1} ${cy}L${x1 - 46 * tip} ${cy + 46 * tip}`} fill="none" stroke={accent} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={tip} /></svg>
        {TALL ? <Title beat={beat} /> : <><div style={{ position: "absolute", left: W * 0.08, top: H * 0.1, color: INK }}><Text words={beat.words.filter((w) => w.nr < beat.keys[0][0].nr)} em={62} /></div><div style={{ position: "absolute", left: W * 0.55, bottom: H - cy + 26, color: INK }}><Text words={beat.keys[0]} em={62} keyEm={Math.min(3.4, 12.5 / bare(beat.keys[0].map((w) => w.text).join(" ")).length + 1.2)} keyColor={accent} style={{ lineHeight: 1, textWrap: "nowrap" }} /></div><div style={{ position: "absolute", left: W * 0.55, right: W * 0.08, top: cy + 60, color: INK }}><Text words={beat.words.filter((w) => w.nr > beat.keys[0][beat.keys[0].length - 1].nr)} em={62} style={{ textWrap: "wrap" }} /></div></>}
      </Light>
    );
  };

  const Part: React.FC<{ b: Ready }> = ({ b }) => {
    if (b.as === "things") return <Things beat={b as As<"things">} />;
    if (b.as === "many") return <Many beat={b as As<"many">} />;
    if (b.as === "list") return <List beat={b as As<"list">} />;
    if (b.as === "map") return <Lines beat={b as As<"map">} />;
    if (b.as === "knot") return <Knot beat={b} />;
    if (b.as === "behind") return <><Speaker beat={b} light={b.light}><Behind beat={b as As<"behind">} /></Speaker><Low words={b.words.filter((w) => !w.key)} dark={b.light} top={b.light} /></>;
    return <><Speaker beat={b} />{b.as === "side" ? <Side beat={b} /> : <Low words={b.words} />}{b.as === "tags" ? <Tags beat={b} /> : b.as === "card" ? <Card beat={b as As<"card">} /> : null}</>;
  };
  const Film: React.FC = () => {
    const f = useCurrentFrame(), b = beats.find((x) => f >= x.from && f < x.to) ?? beats[beats.length - 1];
    return <AbsoluteFill style={{ background: "#0c0c0e" }}><Audio src={staticFile(plan.clip)} />{sounds.map(([s, at, v], i) => <Sequence key={i} from={Math.max(0, at)}><Audio src={staticFile(`talk/${s}.wav`)} volume={v} /></Sequence>)}<Part key={b.from} b={b} /></AbsoluteFill>;
  };
  return { Film, size };
};
