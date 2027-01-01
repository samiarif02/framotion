// Turns a plain video of someone talking into a finished edit. `talk/prepare.py` listens, cuts the person out and writes a plan; the plan says what each phrase becomes.
// Only words stand in a plan, never seconds: every caption, picture and sound finds its time in the voice.
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, Img, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Field, Pile, Swarm, Thing, type PileName, type Spot, type ThingName } from "./clay";
import { cleanEdge } from "./edge";
import { Shoot } from "./fx";
import { isOwn, Obj, type ObjectName, wideness } from "./objects";
import { go, inOut } from "./kit";
import { Change, LONG, type ChangeName } from "./moves";

/** In `say`, `*word*` is a key word. Two key words side by side need their own stars: `*rocks* and *drills*`. `near` is how close the camera is: 1 far, 1.5 close. */
/** `name`: a name tag on this beat, "Ada Lovelace | Founder, Engine Co". */
/** How a beat begins. `walk`: the person walks out through the new scene (clay, print). `grid`: tile by tile, with flashes. `blur`: out of focus and back. `hard`: at once (film). */
export type Cut = "walk" | "grid" | "blur" | "hard" | Exclude<ChangeName, "unveil">;
/** The changes from moves.tsx: both pictures move, so nobody walks. */
const isMove = (c?: Cut): c is Exclude<ChangeName, "unveil"> => !!c && c in LONG;
/** `reveal`: a line runs over the picture, right of it is the plain video, left of it the finished look. */
/** `turn`: from this beat on the second colour of the palette leads, for example where the problem ends and the answer begins. */
export type Beat = { say: string; near?: number; name?: string; turn?: boolean; cut?: Cut; reveal?: boolean } & (
  | { as: "low" | "side" } // words below, or large in the free space beside the face
  | { as: "around" } // small words left and right of the face, the key word large behind the head. Nothing at the bottom
  | { as: "band" } // everything around the person gets bright, tile by tile, and their scene stays as a strip with the key word in it
  | { as: "facts" } // two key words that stay while the person talks on: a large number right (`*20 minutes*`: 20 is large), what it means left
  | { as: "punch" } // the camera jumps closer, the key word stands large in front
  | { as: "quiet"; on?: Ground } // a few small words in the middle of nothing, to breathe
  | { as: "screen"; show: string; start?: number; focus?: [number, number]; zoom?: number; ratio?: number; on?: Ground } // your own recording or picture (a file in public/talks/<name>/). At the key word the camera goes to `focus` (0 to 1, from the top left). `ratio`: how wide a film is against its height, 1.6 when you say nothing, 0.46 for a phone
  | { as: "picture"; show: string | string[]; on?: Ground; fly?: boolean } // cut-out pictures (talk/picture.py) on one flat colour, the key word behind them. Several: one for each key word. `fly`: it hovers, for a mascot
  | { as: "object"; show: ObjectName | (string & {}); on?: Ground; from?: number; label?: string } // a thing of today that acts when the key word is said (objects.tsx), or a real model (talk/thing.py). `from`: how it is turned, in degrees. `label`: what `robot-says` or `price` shows, several with | between them
  | { as: "chapter"; nr: number; on?: Ground } // the number of a new part, alone on one colour
  | { as: "behind"; count?: boolean; light?: boolean } // the key word stands large behind the person; `count` counts up to it, `light` puts both into the bright room
  | { as: "crowd"; count?: boolean } // as `behind`, and hundreds of figures rise behind the person at the key word
  | { as: "tags" } // every key word becomes a label beside the person
  | { as: "card"; title: string; from: number; to: number; unit?: string } // a number beside the person that moves when the key word is said
  | { as: "things"; show: ThingName[] } // the bright room, with one object for each key word
  | { as: "many"; of?: "sign" | "person" } // one becomes hundreds at the key word
  | { as: "form" } // hundreds of figures run together and form the key word, best a number
  | { as: "scale"; small: ThingName; large: PileName } // two key words: something small, then something that grows until the first one is tiny
  | { as: "phone"; many?: boolean } // the person inside a phone; with `many` it becomes a wall of phones at the key word
  | { as: "list"; items: string[] } // a list that gets ticked from the key word on
  | { as: "map"; items: string[] } // the person in the middle, lines to everything they talk about
  | { as: "knot" } // a tangled line that becomes straight at the key word
);
type Ground = "accent" | "paper" | "ink" | "second";
/** Pairs of colours that carry black letters. The first one leads until a beat with `turn`, then the second one. */
export const PALETTES = {
  alarm: ["#ff5a3d", "#4be08a"], // danger, then safe: fraud, loss, risk, health
  money: ["#ffcf33", "#3ddc84"], // finance, sales, saving
  night: ["#8f7bff", "#ffd84d"], // technology, learning, sleep
  ocean: ["#2fc4f0", "#c6f24e"], // software, travel, calm
  berry: ["#ff6f9f", "#ffd166"], // people, love, beauty
  citrus: ["#ffb01f", "#ff6b4a"], // food, energy, sport
  forest: ["#7ed957", "#ffe08a"], // nature, growth, home
  mint: ["#5fe3c0", "#ff9d7a"], // care, medicine, a fresh start
  steel: ["#c9d2da", "#ff5a3d"], // news, law, hard facts
} as const;
export type Plan = { clip: string; shape: "landscape" | "portrait"; accent?: string; colors?: keyof typeof PALETTES; second?: string; paper?: string; look?: "clay" | "print" | "film"; keys?: "serif" | "box"; beats: Beat[] }; // `print`: the person in black and white, one accent colour, grain. `film`: warm colours, the real room, white letters
type Heard = { width: number; height: number; fps: number; frames: number; words: (string | number)[][]; cut: boolean; light?: number; joins?: number[]; face: { x: number[]; y: number[]; h: number[] } };

/** How much brighter the person has to be: `light` is how bright their face is in the video, from 0 to 1. */
const lift = (h: Heard) => Math.min(1.75, Math.max(1, 0.56 / (h.light || 0.56)));
const SANS = "Host Grotesk, sans-serif", SERIF = "Newsreader, serif";
const wait = delayRender("typefaces");
const typefaces = Promise.all([new FontFace("Host Grotesk", `url(${staticFile("host-grotesk.woff2")})`, { weight: "300 800" }).load(), new FontFace("Newsreader", `url(${staticFile("newsreader-italic.woff2")})`, { weight: "300 600", style: "italic" }).load(), new FontFace("Roboto Serif Narrow", `url(${staticFile("roboto-serif-narrow.woff2")})`, { weight: "300 800" }).load()])
  .then((f) => { f.forEach((x) => (document.fonts as unknown as Set<FontFace>).add(x)); continueRender(wait); }).catch(cancelRender);

/** False until the typefaces are there: whoever measures letters has to wait for them. */
const useType = () => {
  const [ok, set] = useState(false), [hold] = useState(() => delayRender("typefaces to measure"));
  useLayoutEffect(() => { typefaces.then(() => set(true)); }, []);
  useLayoutEffect(() => { if (ok) continueRender(hold); }, [ok, hold]);
  return ok;
};
type Word = { text: string; at: number; key: number; nr: number }; // key: 0, or the number of the key word; nr: its place in the whole talk
const plain = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const BRIGHT = ["things", "many", "form", "scale", "phone", "list", "map", "knot", "picture", "object", "chapter", "quiet", "screen"], INK = "#17181b", glow = "0 0.03em 0.5em rgba(0,0,0,0.55)";
/** Is the person themselves in this moment, or only their voice? */
const seen = (b?: Ready) => !!b && (b.as === "map" || !BRIGHT.includes(b.as));
const lit = (b?: Ready) => !!b && (BRIGHT.includes(b.as) || (b.as === "behind" && !!b.light));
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
    return { ...b, ...(b.as === "card" ? { from_: b.from, to_: b.to } : {}), ...(b.as === "object" ? { spin: b.from } : {}), words, keys: Array.from({ length: key }, (_, i) => words.filter((w) => w.key === i + 1)), from: 0, to: frames, turned: plan.beats.slice(0, n + 1).some((x) => x.turn) } as unknown as Ready;
  });
  if (next < heard.words.length) throw new Error(`the plan ends before the voice. Missing: "${heard.words.slice(next).map((w) => w[0]).join(" ")}"`);
  beats.forEach((b, i) => { if (i) { b.from = b.words[0].at - 2; const cut = heard.joins?.find((x) => x < b.words[0].at && x > beats[i - 1].words[beats[i - 1].words.length - 1].at); if (cut) b.from = cut; b.prev = beats[i - 1]; b.prev.to = b.from; b.prev.next = b; } });
  beats.forEach((b, i) => {
    const say = (t: string) => problems.push(`beat ${i + 1} ("${b.say}"): ${t}`), last = b.keys[b.keys.length - 1];
    if (!last && !["low", "side", "around", "chapter", "quiet", "screen"].includes(b.as)) return say(`"${b.as}" needs a *key word*`);
    if (b.as !== "low" && last && b.to - last[0].at < 0.45 * fps) say(`"${last.map((w) => w.text).join(" ")}" stands for ${((b.to - last[0].at) / fps).toFixed(1)} s only, nobody can read that. Take the next words into this beat, or make it "low"`);
    if (b.as === "facts" && b.keys.length > 2) say("facts has one or two key words");
    if (b.as === "band" && b.keys.length > 1) say("only one word can stand in the strip");
    if (b.as === "band" && b.to - last[0].at < 0.95 * fps) say(`the strip needs 0.95 s from its key word on, and there are ${((b.to - last[0].at) / fps).toFixed(1)} s. Take the next words into this beat`);
    if (b.as === "screen" && b.keys.length > 1) say("a screen has one key word: that is when the camera goes to `focus`");
    if (b.as === "around" && b.keys.length > 1) say("only one word can stand behind the head");
    if (b.as === "around" && last && !heard.cut) say('"around" with a *key word* needs the person cut out, and this talk was prepared without it');
    if (b.as === "picture") { const n = ([] as string[]).concat(b.show as string | string[]).length; if (n !== b.keys.length) say(`${n} pictures for ${b.keys.length} key words`); if (n > 4) say("at most four pictures"); }
    if (b.as === "form") {
      const t = bare(last.map((w) => w.text).join(" ")), most = plan.shape === "portrait" ? 5 : 8;
      if (t.length > most) say(`"${t}" is too long for figures to form it, at most ${most} letters`);
      if (b.to - last[0].at < 0.9 * fps) say(`the figures need 0.9 s to form "${t}", and there are ${((b.to - last[0].at) / fps).toFixed(1)} s. Take the next words into this beat`);
    }
    if (b.as === "scale" && b.keys.length !== 2) say("scale needs two key words: the small thing and the large one");
    if (b.as === "things" && b.show.length !== b.keys.length) say(`${b.show.length} things for ${b.keys.length} key words`);
    if ((b.as === "behind" || b.as === "crowd") && b.keys.length > 1) say("only one word can stand behind the person");
    if ((b.as === "behind" || b.as === "crowd") && b.count && !(parseFloat(last.map((w) => w.text).join("").replace(/,/g, "")) > 0)) say("count needs a number written in digits as the key word");
    if (["behind", "crowd", "map", "band"].includes(b.as) && !heard.cut) say(`"${b.as}" needs the person cut out, and this talk was prepared without it`);
    if (b.as === "map" && (b.items.length < 2 || b.items.length > 6)) say("a map has two to six items");
    if (b.as === "list" && (b.items.length < 2 || b.items.length > 6)) say("a list has two to six items");
  });
  if (problems.length) throw new Error(problems.join("\n"));
  return beats;
};
type Ready = Omit<Beat, "from" | "to"> & { as: Beat["as"]; words: Word[]; keys: Word[][]; from: number; to: number; items: string[]; show: ThingName[] | string | string[]; light?: boolean; count?: boolean; of?: "sign" | "person"; title: string; unit?: string; from_: number; to_: number; small: ThingName; large: PileName; nr: number; name?: string; label?: string; on?: Ground; many?: boolean; turn?: boolean; turned: boolean; spin?: number; cut?: Cut; reveal?: boolean; start?: number; focus?: [number, number]; zoom?: number; ratio?: number; fly?: boolean; prev?: Ready; next?: Ready };
type As<T extends Beat["as"]> = Ready & { as: T };

/** Sound where something happens: [file, frame, how loud]. */
const hits = (beats: Ready[]) => beats.flatMap((b, i): [string, number, number][] => {
  const at = b.keys.map((k) => k[0].at), light = lit;
  const own: [string, number, number][] = b.as === "behind" ? [["thump", at[0] - 1, 0.6]] : b.as === "crowd" ? [["thump", at[0] - 1, 0.6], ["grow", at[0] - 4, 0.6]] : b.as === "form" ? [["grow", at[0] - 9, 0.7], ["land", at[0] + 14, 0.6]] : b.as === "scale" ? [["land", landing(b)[0] + 1, 0.7], ["grow", at[1] - 5, 0.8], ["thump", at[1] + 17, 0.5]] : b.as === "phone" ? [["pop", b.from + 3, 0.4], ...(b.many ? [["grow", at[0] - 6, 0.7] as [string, number, number]] : [])]
    : b.as === "band" ? [["thump", at[0] - 1, 0.4], ["snap", bandAt(b) - 1, 0.7]] : b.as === "facts" ? at.map((t) => ["thump", t - 1, 0.35]) : b.as === "punch" ? [["thump", at[0] - 1, 0.75]] : b.as === "quiet" ? [] : b.as === "screen" ? (at.length ? [["whoosh", at[0] - 8, 0.35]] : [])
    : b.as === "around" ? at.slice(0, 1).map((t) => ["thump", t - 1, 0.32]) : b.as === "picture" ? (b.keys.length > 1 ? at.map((t) => ["land", t + 2, 0.5]) : [["land", b.from + 6, 0.45], ["thump", at[0] - 1, 0.3]]) : b.as === "chapter" ? [["thump", b.from, 0.55]] : b.as === "object" ? [["land", b.from + 7, 0.4], ...(["clicks", "robots", "cash-gone"].includes(b.show as string) ? Array.from({ length: 9 }, (_, n): [string, number, number] => ["tick", at[0] + 1 + n * 2 + (n % 3), 0.4]) : b.show === "cursor" || b.show === "laptop" ? [["tick", at[0] + 1, 0.8], ["tick", at[0] + 11, 0.6]] as [string, number, number][] : [["thump", at[0], 0.35]] as [string, number, number][])]
    : b.as === "things" ? landing(b).map((t) => ["land", t + 1, 0.8]) : b.as === "many" ? [["pop", b.from + 1, 0.4], ["grow", at[0] - 8, 0.7]]
    : b.as === "tags" ? at.map((t) => ["pop", t, 0.5]) : b.as === "list" ? b.items.map((_, n) => ["tick", at[0] + 2 + n * 4, 0.6]) : b.as === "map" ? b.items.map((_, n) => ["pop", mapAt(b, n), 0.32])
    : b.as === "card" ? [["thump", at[0], 0.4], ...[0, 3, 6, 9, 12].map((n): [string, number, number] => ["tick", at[0] + n, 0.35])] : b.as === "knot" ? [["whoosh", at[0] - 5, 0.5], ["thump", at[0] + 6, 0.45]] : at.slice(0, 1).map((t) => ["tick", t, 0.3]);
  // A picture without words at the start is not silent.
  if (!i && b.words[0].at > 14) return [["whoosh", 1, 0.7], ["land", b.words[0].at - 8, 0.7], ...own];
  if (i && isMove(b.cut)) return [["whoosh", b.from - 6, 0.6], ...(b.cut === "flip" || b.cut === "pinch" ? [["land", b.from + 1, 0.4] as [string, number, number]] : []), ...own];
  if (i && b.cut === "grid") return [["snap", b.from - 3, 0.75], ...own];
  return i && b.cut !== "hard" && light(b) !== light(beats[i - 1]) ? [["whoosh", b.from - 7, 0.45], ...own] : own;
});
/** When the strip comes: a little after the word. */
const bandAt = (b: Ready) => Math.min(b.keys[0][0].at + 13, b.to - 17);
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
  const TALL = plan.shape === "portrait", W = TALL ? 1080 : 1920, H = TALL ? 1920 : 1080, FPS = heard.fps, LAST = heard.frames, PRINT = plan.look === "print", FILM = plan.look === "film", how = (b: Ready): Cut => b.cut ?? (FILM ? "hard" : "walk"), pair: readonly [string, string] = plan.colors ? [plan.accent ?? PALETTES[plan.colors][0], PALETTES[plan.colors][1]] : [plan.accent ?? "#ff4a1c", plan.second ?? plan.accent ?? "#ff4a1c"];
  const size = { durationInFrames: LAST, fps: FPS, width: W, height: H };
  let beats: Ready[] = [];
  // A plan that does not fit stops its own film only, not all the others in this folder.
  try { beats = lay(plan, heard); } catch (e) { const Stop: React.FC = () => { useLayoutEffect(() => cancelRender(e), []); return null; }; return { Film: Stop, size }; }
  const sounds = hits(beats);
  // ---- tiles: the picture changes in pieces, and each piece flashes once
  const COLS = 3, ROWS = TALL ? 4 : 3, TILES = 9;
  type Tile = { x: number; y: number; w: number; h: number; s: 0 | 1 | 2 | 3 }; // 0 before, 1 flash, 2 the flash goes, 3 after
  const tiles = (t: number, seed: string): Tile[] => Array.from({ length: COLS * ROWS }, (_, i) => { const x0 = Math.round(((i % COLS) * W) / COLS), y0 = Math.round((Math.floor(i / COLS) * H) / ROWS), k = t - random(`${seed}${i}`) * (TILES - 4.2); return { x: x0, y: y0, w: Math.round((((i % COLS) + 1) * W) / COLS) - x0, h: Math.round(((Math.floor(i / COLS) + 1) * H) / ROWS) - y0, s: k < 0 ? 0 : k < 1.6 ? 1 : k < 3.4 ? 2 : 3 }; });
  const Flash: React.FC<{ c: Tile[]; color: string }> = ({ c, color }) => <>{c.filter((x) => x.s === 1 || x.s === 2).map((x) => <div key={`${x.x}.${x.y}`} style={{ position: "absolute", left: x.x, top: x.y, width: x.w, height: x.h, background: color, opacity: x.s === 1 ? 1 : 0.5 }} />)}</>;
  /** Everything one sees, in one leading colour. */
  const world = (accent: string, second: string) => {
  const blend = (a: string, b: string, k: number) => `#${new THREE.Color().lerpColors(new THREE.Color(a), new THREE.Color(b), k).getHexString()}`;
  // White and black take a little of the colour, so that every palette has its own air.
  const bright = (() => { const c = new THREE.Color(accent); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; })(), warm = new THREE.Color(accent).r > new THREE.Color(accent).b * 2 && bright > 0.35, night = blend("#101013", accent, warm ? 0.004 : 0.035), paper = plan.paper ?? (PRINT || FILM ? blend("#f4f5f5", accent, warm ? 0 : 0.03) : "#dcdedf"); // yellow in black becomes brown, and in white cream

  const Text: React.FC<{ words: Word[]; em: number; keyEm?: number; keyColor?: string; style?: React.CSSProperties }> = ({ words, em, keyEm = 1.14, keyColor, style }) => (
    <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: em, letterSpacing: "-0.022em", lineHeight: 1.16, textWrap: "balance", ...style }}>
      {words.map((w, i) => <React.Fragment key={i}><One w={w} style={w.key ? { fontFamily: SERIF, fontStyle: "italic", fontWeight: 460, fontSize: `${keyEm}em`, lineHeight: 0.95, letterSpacing: "-0.03em", color: keyColor } : undefined} />{w.key && keyEm > 2 ? "\u2002" : " "}</React.Fragment>)}
    </div>
  );
  /** Key words in a line with four corners, as if somebody had just marked them. */
  const Boxed: React.FC<{ words: Word[]; em: number; dark?: boolean }> = ({ words, em, dark }) => {
    const f = useCurrentFrame(), parts: Word[][] = []; words.forEach((w) => { const l = parts[parts.length - 1]; if (l && w.key && l[0].key === w.key) l.push(w); else parts.push([w]); });
    return <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: em, letterSpacing: "-0.022em", lineHeight: 1.34, textWrap: "balance" }}>{parts.map((p, i) => {
      const t = p[p.length - 1].at, k = p[0].key ? go(f, [t + 2, t + 10], [0, 1]) : 0, edge = `${em * 0.04}px solid ${dark ? deep(accent) : accent}`, c = em * 0.17;
      return <React.Fragment key={i}><span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap", margin: p[0].key ? "0 0.14em" : 0, fontWeight: p[0].key ? 780 : undefined }}>{p.map((w, j) => <One key={j} w={{ ...w, text: w.text + (j < p.length - 1 ? " " : "") }} />)}
        {k > 0 ? <span style={{ position: "absolute", left: "-0.16em", top: "0.08em", width: `calc(${k * 100}% + ${0.32 * k}em)`, height: "1.2em", border: edge }}>{[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => <span key={`${x}${y}`} style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: c, height: c, margin: -c / 2, background: "#fff", border: edge, boxSizing: "border-box" }} />)}</span> : null}</span>{" "}</React.Fragment>; })}</div>;
  };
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
    return <div style={{ position: "absolute", left: "8%", right: "8%", ...(top ? { top: H * (TALL ? 0.13 : 0.09) } : { bottom: H * (TALL ? 0.21 : 0.085) }), textAlign: "center", color: dark ? INK : "#fff", textShadow: dark ? undefined : glow }}>{plan.keys === "box" ? <Boxed words={now} em={TALL ? 76 : 62} dark={dark} /> : <Text words={now} em={TALL ? 76 : 62} />}</div>;
  };
  /** The words of a bright room: small, then the key words large. */
  const Title: React.FC<{ beat: Ready; em?: number; style?: React.CSSProperties }> = ({ beat, em = TALL ? 64 : 62, style }) => {
    const first = beat.words.findIndex((w) => w.key === (beat.as === "scale" ? 2 : w.key || 1)), last = beat.words.length - 1 - [...beat.words].reverse().findIndex((w) => w.key), key = beat.words.slice(first, last + 1);
    const long = key.map((w) => w.text).join(" ").length, big = Math.min(3.7, (W * (TALL ? 0.86 : 0.42)) / ((TALL && beat.as !== "many" && beat.as !== "map" ? long : Math.min(long, Math.max(9, ...key.map((w) => w.text.length)))) * 0.44 * em));
    return <div style={{ position: "absolute", left: W * 0.07, right: W * 0.07, top: H * (TALL ? 0.12 : 0.09), color: INK, ...style }}><Text words={beat.words.slice(0, first)} em={em} /><Text words={key.map((w) => ({ ...w, key: 1 }))} em={em} keyEm={big} keyColor={bright > 0.4 ? deep(accent) : accent} style={{ margin: `${0.2 * em}px 0`, lineHeight: 1.0 }} /><Text words={beat.words.slice(last + 1)} em={em} /></div>;
  };

  // ---- words as large as they can stand
  const measure = document.createElement("canvas").getContext("2d")!;
  type Face = { font: string; weight: number; tight: number; color: string };
  /** How wide this is, in ems. */
  const wideOf = (t: string, s: Face) => { measure.font = `${s.weight} 200px "${s.font}"`; return measure.measureText(t).width / 200 + s.tight * t.length; };
  const css = (s: Face): React.CSSProperties => ({ fontFamily: s.font, fontWeight: s.weight, letterSpacing: `${s.tight}em`, color: s.color, fontFeatureSettings: '"lnum"', whiteSpace: "pre", lineHeight: 0.9 });
  /** The lettering changes from beat to beat: narrow in the accent colour, plain in white, narrow in white. */
  const faces = (color: string, plainColor = color): Face[] => FILM ? [{ font: "Host Grotesk", weight: 720, tight: -0.062, color: plainColor }, { font: "Host Grotesk", weight: 720, tight: -0.062, color: plainColor }, { font: "Host Grotesk", weight: 560, tight: -0.06, color: plainColor }] : [{ font: "Roboto Serif Narrow", weight: 680, tight: -0.045, color }, { font: "Host Grotesk", weight: 750, tight: -0.062, color: plainColor }, { font: "Roboto Serif Narrow", weight: 330, tight: -0.05, color: plainColor }];
  const nth = (b: Ready) => beats.filter((x) => x.as === b.as).indexOf(b);
  const SMALL: React.CSSProperties[] = [{ fontWeight: 500 }, { fontFamily: SERIF, fontStyle: "italic", fontWeight: 460, fontSize: "1.1em", letterSpacing: "-0.02em" }, { fontWeight: 720 }];
  const Little: React.FC<{ words: Word[]; em: number; kind: number; style?: React.CSSProperties }> = ({ words, em, kind, style }) => <div style={{ position: "absolute", fontFamily: SANS, letterSpacing: "-0.035em", lineHeight: 1.08, ...style, fontSize: em }}><div style={{ ...SMALL[kind % 3], textWrap: "balance" }}>{words.map((w, i) => <React.Fragment key={i}>{FILM ? <Step n={i}><One w={w} /></Step> : <One w={w} />}{" "}</React.Fragment>)}</div></div>;
  /** The words do not stand on one line, as if somebody had put them there by hand. */
  const Step: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => { return <span style={{ display: "inline-block", transform: `translateY(${0.11 * Math.sin(n * 1.15)}em)` }}>{children}</span>; };
  /** Letters that come out of the dark. */
  const Big: React.FC<{ text: string; s: Face; em: number; at: number; style?: React.CSSProperties }> = ({ text, s, em, at, style }) => { const f = useCurrentFrame(); return <div style={{ position: "absolute", ...css(s), fontSize: em, opacity: go(f, [at - 3, at + 5], [0, 1], (q) => q), filter: `blur(${go(f, [at - 3, at + 6], [em * 0.05, 0])}px)`, ...style }}>{text}</div>; };

  /** Nothing stands at the bottom: small words left and right of the face, and the key word behind the head. A long word opens in the middle, so that the head covers no letter. */
  const Around: React.FC<{ beat: Ready; part: "behind" | "front" }> = ({ beat, part }) => {
    const ok = useType(), f = useCurrentFrame(), v = still(beat), k = nth(beat), s = faces(accent, "#f5f4f7")[k % 3], first = beat.words.findIndex((w) => w.key), key = beat.keys[0], before = first < 0 ? beat.words : beat.words.slice(0, first), after = first < 0 ? [] : beat.words.slice(first + key.length), text = key ? bare(key.map((w) => w.text).join(" ")) : "", at = key?.[0].at ?? 0, em = (TALL ? 70 : 58) * (key ? 1 : 1.35), M = W * 0.045;
    if (!ok) return null;
    const drift = (f - at) * 0.12;
    if (TALL) {
      const full = Math.min(H * 0.25, (W * 0.855) / Math.max(0.1, wideOf(text, s))), space = text.includes(" "), line = em * 1.25, crown = v.fy - v.fh * 0.9;
      // Large in the lower part the face leaves no room under it: then the last words stand between the key word and the head.
      const low = v.fy + v.fh * 0.6 > H * 0.7, between = low && key && after.length > 0, floor = H * (before.length ? 0.135 : 0.1), size = Math.min(full, Math.max(H * 0.06, between ? (crown - line * 1.4 - floor) / 0.95 : (crown - floor) / 0.66)), top = Math.max(floor, between ? crown - size * 0.95 - line * 1.5 : crown - size * (space ? 0.8 : 0.68)), last: React.CSSProperties = between ? { textAlign: "left", top: top + size * 0.98 } : { textAlign: "center", ...(low ? { bottom: H - crown + H * 0.012 } : { top: Math.min(H * 0.76, v.fy + v.fh * 1.25) }) };
      if (part === "behind") return key ? <Big text={text} s={s} em={size} at={at} style={{ left: between ? "7.5%" : 0, right: between ? undefined : 0, textAlign: between ? "left" : "center", top, transform: `scale(${1 + drift * 0.0012})`, transformOrigin: between ? "0% 50%" : undefined }} /> : null;
      return <>{before.length > 0 && <Little words={before} em={em} kind={k} style={{ color: "#fff", textShadow: glow, ...(key ? { left: "8%", right: "8%", bottom: H - top + H * 0.012 } : { left: "8%", right: "8%", ...last }) }} />}{after.length > 0 && <Little words={after} em={em} kind={k + 1} style={{ color: "#fff", textShadow: glow, left: "8%", right: "8%", ...last }} />}</>;
    }
    // The room left and right of the head.
    const gap = v.fh * 0.6, L = v.fx - gap - M, R = W - v.fx - gap - M, under = v.fh * 0.06, space = text.indexOf(" ");
    let cut = 0, size = 0;
    for (let i = 0; i <= text.length; i++) {
      if (space > 0 && i !== space + 1) continue; // two words: one left, one right
      const a = text.slice(0, i), b = text.slice(i), whole = !a || !b, e = Math.min(H * (whole ? 0.36 : 0.4), a ? (L + under) / wideOf(a, s) : 1e9, b ? (R + under) / wideOf(b, s) : 1e9) * (whole && text.length < 7 ? 1.7 : i === 1 || i === text.length - 1 ? 0.8 : 1);
      if (e > size) { size = e; cut = i; }
    }
    const whole = !cut || cut === text.length; if (whole && text.length < 7) size /= 1.7;
    const y = v.fy + v.fh * 0.12;
    if (part === "behind") return key ? <>{cut > 0 && <Big text={text.slice(0, cut)} s={s} em={size} at={at} style={{ right: W - (v.fx - gap + under) + drift, top: y, transform: "translateY(-50%)" }} />}{cut < text.length && <Big text={text.slice(cut)} s={s} em={size} at={at + (whole ? 0 : 3)} style={{ left: v.fx + gap - under + drift, top: y, transform: "translateY(-50%)" }} />}</> : null;
    // Small words: the first ones left, the others right, at the height of the eyes. Next to a word that stands on one side only they stay on its side.
    const half = whole && key ? (cut ? before.length : 0) : before.length > 3 ? Math.ceil(before.length / 2) : before.length, high = key ? y - size * 0.44 - em * 0.2 : v.fy, room = (n: number): React.CSSProperties => ({ maxWidth: n, color: "#fff", textShadow: glow });
    const left: React.CSSProperties = key ? { bottom: H - high } : { top: high, transform: "translateY(-50%)" };
    return <>
      {half > 0 && <Little words={before.slice(0, half)} em={em} kind={k} style={{ ...room(L), ...left, right: W - (v.fx - gap - v.fh * 0.04), textAlign: "right" }} />}
      {half < before.length && <Little words={before.slice(half)} em={em} kind={k} style={{ ...room(R), ...left, left: v.fx + gap + v.fh * 0.04 }} />}
      {after.length > 0 && <Little words={after} em={em} kind={k + 1} style={{ ...room(R), top: y + size * 0.42 + em * 0.25, ...(whole && cut ? { left: M, maxWidth: L - v.fh * 0.3 } : { left: v.fx + gap + v.fh * 0.4, maxWidth: R - v.fh * 0.36 }) }} />}
    </>;
  };

  /** One flat colour, a cut-out picture, and the word behind it. Several pictures come up one after the other, each with its word. */
  const GROUND = { accent: { back: accent, ink: "#15151a", pop: "#15151a" }, paper: { back: paper, ink: "#15151a", pop: "#15151a" }, ink: { back: night, ink: "#f5f4f7", pop: accent }, second: { back: second, ink: "#15151a", pop: "#15151a" } };
  const ground = (b: Ready) => GROUND[b.on ?? (["accent", "paper", "ink"] as const)[beats.filter((x) => ["picture", "object", "chapter"].includes(x.as)).indexOf(b) % 3]];
  const Picture: React.FC<{ beat: Ready }> = ({ beat }) => {
    const ok = useType(), f = useCurrentFrame(), names = ([] as string[]).concat(beat.show as string | string[]), g = ground(beat), [dims, setDims] = useState<Record<string, number>>({}), k = nth(beat);
    const src = (n: string) => staticFile(`${plan.clip.replace(/[^/]+$/, "")}${n}.png`), full = names.every((n) => dims[n]);
    const imgs = (n: string, style: React.CSSProperties) => <Img src={src(n)} onLoad={(e) => { const i = e.currentTarget; if (!dims[n]) setDims((d) => ({ ...d, [n]: i.naturalWidth / i.naturalHeight })); }} style={{ position: "absolute", ...style }} />;
    const slow = (q: number) => 1 - (1 - q) ** 3.4;
    if (names.length > 1) {
      const n = names.length, wide = (W * (TALL ? 0.98 : 0.92)) / n, em = TALL ? 54 : 58;
      return <AbsoluteFill style={{ background: g.back }}>{names.map((name, i) => { const at = beat.keys[i][0].at, up = go(f, [at - 6, at + 7], [1, 0], slow), h = Math.min(H * (TALL ? 0.4 : 0.74), (wide * 1.12) / (dims[name] || 1)), x = W / 2 + (i - (n - 1) / 2) * wide; return f < at - 6 ? <React.Fragment key={i}>{imgs(name, { opacity: 0, width: 10 })}</React.Fragment> : <React.Fragment key={i}>{imgs(name, { height: h, left: x - (h * (dims[name] || 1)) / 2, top: H * (TALL ? 0.72 : 0.94) - h + up * H * 0.9, opacity: full ? 1 : 0, transform: `scale(${1 + (f - at) * 0.0005})`, transformOrigin: "50% 100%" })}<div style={{ position: "absolute", left: x, top: H * (TALL ? 0.735 : 0.86), transform: `translate(-50%, ${up * 60}px)`, background: g.ink, color: g.back, padding: "0.2em 0.45em 0.26em", fontSize: ok ? Math.min(em, (wide * 0.94) / (wideOf(bare(beat.keys[i].map((w) => w.text).join(" ")), { font: "Host Grotesk", weight: 700, tight: -0.04, color: "" }) + 0.95)) : em, ...css({ font: SANS.split(",")[0], weight: 700, tight: -0.04, color: g.back }), opacity: go(f, [at, at + 4], [0, 1]) }}>{bare(beat.keys[i].map((w) => w.text).join(" "))}</div></React.Fragment>; })}
        <Little words={beat.words.filter((w) => !w.key)} em={em} kind={k} style={{ color: g.ink, left: 0, right: 0, textAlign: "center", top: H * (TALL ? 0.13 : 0.06) }} /></AbsoluteFill>;
    }
    const name = names[0], ratio = dims[name] || 1, s = faces(g.pop, g.ink)[(k + 1) % 3], key = beat.keys[0], text = bare(key.map((w) => w.text).join(" ")), at = key[0].at, first = beat.words.indexOf(key[0]), before = beat.words.slice(0, first), after = beat.words.slice(first + key.length), em = TALL ? 70 : 64;
    const slim = ratio < 0.8, h = Math.min(H * (TALL ? (slim ? 0.72 : 0.56) : slim ? 1.32 : 0.86), (W * (TALL ? 0.94 : ratio > 1.25 ? 0.56 : 0.46)) / ratio), w = h * ratio, cx = TALL ? W / 2 : W * 0.93 - Math.max(w / 2, W * 0.13), come = (t: number) => go(t, [beat.from - 1, beat.from + 10], [W * 0.62, 0], slow) - (t - beat.from) * 0.35, vx = come(f + 0.5) - come(f - 0.5), y = TALL ? (slim ? H * 0.42 : H * 0.9 - h) : slim ? H * 0.05 : ratio > 1.25 ? (H - h) * 0.62 : H - h + H * 0.012;
    // The word may reach behind the picture, but not by more than a letter or so.
    const room = TALL ? W * 0.88 : cx - w * (slim ? 0.3 : 0.45) - W * 0.05, size = ok ? Math.min(H * (TALL ? 0.2 : 0.42), room / wideOf(text, s)) : 10, top = TALL ? H * 0.2 : H * 0.5 - size * 0.5;
    return (
      <AbsoluteFill style={{ background: g.back }}>
        <svg width={0} height={0} style={{ position: "absolute" }}><filter id="fast" x="-20%" width="140%"><feGaussianBlur stdDeviation={`${Math.abs(vx) * 0.25} 0`} /></filter></svg>
        {ok && full && <Big text={text} s={s} em={size} at={at} style={{ left: W * 0.05 + (f - at) * 0.1, top }} />}
        {imgs(name, { height: h, left: cx - w / 2, top: y, opacity: full ? 1 : 0, transform: beat.fly ? `translate(${come(f)}px, ${-H * 0.05 + Math.sin((f - beat.from) / 6) * H * 0.012 + go(f, [beat.from, beat.from + 16], [-H * 0.2, 0], slow)}px) rotate(${go(f, [beat.from, beat.from + 16], [14, 0], slow) + 2.5 * Math.sin((f - beat.from) / 9)}deg)` : `translateX(${come(f)}px) scale(${1.0 + (f - beat.from) * 0.0006})`, transformOrigin: beat.fly ? "50% 50%" : "50% 100%", filter: Math.abs(vx) > 5 ? "url(#fast)" : undefined })}
        {before.length > 0 && <Little words={before} em={em} kind={k} style={{ color: g.ink, left: W * 0.055, maxWidth: TALL ? W * 0.88 : room, bottom: H - top + em * 0.1 }} />}
        {after.length > 0 && <Little words={after} em={em} kind={k + 1} style={{ color: g.ink, left: W * 0.055, maxWidth: TALL ? W * 0.88 : room, top: top + size * 0.98 }} />}
      </AbsoluteFill>
    );
  };

  /** A thing that acts on its word. The word stands behind it. */
  const Thingy: React.FC<{ beat: Ready }> = ({ beat }) => {
    const ok = useType(), f = useCurrentFrame(), g = ground(beat), k = nth(beat), name = beat.show as string, own = isOwn(name), hero = useMemo(() => new THREE.Group(), []), s = faces(g.pop, g.ink)[(k + 1) % 3], key = beat.keys[0], text = bare(key.map((w) => w.text).join(" ")), at = key[0].at, first = beat.words.indexOf(key[0]), before = beat.words.slice(0, first), after = beat.words.slice(first + key.length), em = TALL ? 70 : 64;
    const wide = wideness(name), h = Math.min(H * (TALL ? 0.44 : 0.68), (W * (TALL ? 0.86 : 0.47)) / wide), w = h * wide, cx = TALL ? W / 2 : W * 0.94 - Math.max(w / 2, W * 0.17), cy = H * (TALL ? 0.64 : 0.51);
    // One unit is as high as `h`, seen from far enough that nothing is bent.
    const D = 11, seen_ = 2 * D * Math.tan((9 * Math.PI) / 180), u = seen_ / H, slow = (q: number) => 1 - (1 - q) ** 3.2, spin = ((beat.spin ?? (own ? -14 : -28)) * Math.PI) / 180;
    const pose: Pose = (t, c) => {
      const inn = go(t, [beat.from - 1, beat.from + 11], [1, 0], slow), on = t - beat.from;
      hero.position.set((cx - W / 2) * u + inn * seen_ * 1.1, (H / 2 - cy) * u + 0.02 * Math.sin(on / 14), 0); hero.scale.setScalar(h * u * (1 + on * 0.0006)); hero.rotation.set(0.1 - 0.03 * Math.sin(on / 22), spin + inn * 1.3 + on * (own ? 0.0022 : 0.008), inn * -0.25);
      c.position.set(0, 0, D); c.lookAt(0, 0, 0); return new THREE.Vector3(0, 0, 0);
    };
    const room = TALL ? W * 0.86 : cx - w * 0.5 - W * 0.055, size = ok ? Math.min(H * (TALL ? 0.2 : 0.42), room / wideOf(text, s)) : 10, top = TALL ? H * 0.2 : H * 0.5 - size * 0.5;
    return (
      <AbsoluteFill style={{ background: g.back }}>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 80% at 60% 45%, rgba(255,255,255,0.13), transparent 60%, rgba(0,0,0,0.1) 120%)" }} />
        {ok && <Big text={text} s={s} em={size} at={at} style={{ left: W * (TALL ? 0.07 : 0.05) + (f - at) * 0.1, top }} />}
        {ok && <AbsoluteFill style={{ filter: `${own ? "" : "grayscale(1) contrast(1.18) brightness(1.08) "}drop-shadow(0 ${H * 0.03}px ${H * 0.035}px rgba(0,0,0,0.28))` }}>
          <ThreeCanvas width={W} height={H} shadows="soft" camera={{ fov: 18, near: 0.5, far: 40 }} gl={{ antialias: true, alpha: true }}>
            <Studio back={g.back} /><primitive object={hero}><Obj name={name} folder={plan.clip.replace(/[^/]+$/, "")} accent={beat.on === "accent" || g.back === accent ? second : accent} t={f - at} label={beat.label} /></primitive>
            <Shoot frame={f} hero={hero} open={0.6} times={12} look={{ cut: 1, back: "none", edge: g.back, curve: 0.25 }} pose={pose} />
          </ThreeCanvas></AbsoluteFill>}
        {before.length > 0 && <Little words={before} em={em} kind={k} style={{ color: g.ink, left: W * (TALL ? 0.075 : 0.055), maxWidth: TALL ? W * 0.86 : room, bottom: H - top + em * 0.1 }} />}
        {after.length > 0 && <Little words={after} em={em} kind={k + 1} style={{ color: g.ink, left: W * (TALL ? 0.075 : 0.055), maxWidth: TALL ? W * 0.86 : room, top: top + size * 0.98 }} />}
      </AbsoluteFill>
    );
  };
  const Studio: React.FC<{ back: string }> = ({ back }) => {
    const { scene, gl } = useThree();
    useLayoutEffect(() => { const p = new THREE.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.62; gl.toneMapping = THREE.NoToneMapping; scene.background = new THREE.Color(back); return () => { p.dispose(); }; }, [scene, gl, back]);
    return <><directionalLight position={[-4, 6, 6]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} /><directionalLight position={[5, 2, -4]} intensity={1.6} /></>;
  };

  /** The scene shrinks to a strip behind the person, and around it everything is bright. */
  const Band: React.FC<{ beat: Ready }> = ({ beat }) => {
    const ok = useType(), f = useCurrentFrame(), v = still(beat), key = beat.keys[0], text = bare(key.map((w) => w.text).join(" ")), at = key[0].at, first = beat.words.indexOf(key[0]), before = beat.words.slice(0, first), after = beat.words.slice(first + key.length), s = faces("#f7f6f4")[nth(beat) % (FILM ? 1 : 3)], S = bandAt(beat), c = tiles(f - S, `b${beat.from}`), done = f >= S + TILES;
    const em = TALL ? 70 : 60, wide = ok ? wideOf(text, s) : 1, space = text.indexOf(" ");
    // Beside the head the word opens, so that it can be read; upright it stands above the head.
    let cut = 0, size = 10, y = 0; const gap = v.fh * 0.56, L = v.fx - gap - W * 0.06, R = W - v.fx - gap - W * 0.06, under = v.fh * 0.07;
    if (ok && TALL) { size = Math.min(H * 0.19, (W * 0.88) / wide); y = Math.max(H * 0.15 + size * 0.5, v.fy - v.fh * 0.92 - size * 0.5); }
    else if (ok) { y = v.fy + v.fh * 0.1; for (let i = 1; i < text.length; i++) { if (space > 0 && i !== space + 1) continue; const e = Math.min(H * 0.34, (L + under) / wideOf(text.slice(0, i), s), (R + under) / wideOf(text.slice(i), s)); if (e > size) { size = e; cut = i; } } }
    const high = Math.max(size * 1.45, H * (TALL ? 0.17 : 0.3)), top = y - high / 2 - size * 0.02, edge = W * (TALL ? 0.045 : 0.035);
    const bright = c.filter((x) => x.s >= 2), clip = done ? undefined : `path("${bright.map((x) => `M${x.x} ${x.y}h${x.w}v${x.h}h${-x.w}Z`).join("") || "M0 0Z"}")`;
    const strip = done || bright.length > c.length / 2, near = strip ? "#15151a" : "#fff";
    return (
      <Speaker beat={beat} clean={strip}>
        <AbsoluteFill style={{ clipPath: clip }}>{[[0, 0, W, top], [0, top + high, W, H - top - high], [0, top, edge, high], [W - edge, top, edge, high]].map(([x, yy, w, h], i) => <div key={i} style={{ position: "absolute", left: x, top: yy, width: w + 1, height: h + 1, background: paper }} />)}</AbsoluteFill>
        {ok && (TALL ? <Big text={text} s={s} em={size} at={at} style={{ left: 0, right: 0, textAlign: "center", top: y, transform: "translateY(-50%)" }} /> : <><Big text={text.slice(0, cut).trimEnd()} s={s} em={size} at={at} style={{ right: W - (v.fx - gap + under), top: y, transform: "translateY(-50%)" }} /><Big text={text.slice(cut)} s={s} em={size} at={at + 2} style={{ left: v.fx + gap - under, top: y, transform: "translateY(-50%)" }} /></>)}
        {before.length > 0 && <Little words={before} em={em} kind={0} style={{ color: near, textShadow: strip ? undefined : glow, left: edge + 6, maxWidth: TALL ? W * 0.86 : L, bottom: H - top + em * 0.3 }} />}
        {after.length > 0 && <Little words={after} em={em} kind={0} style={{ color: near, textShadow: strip ? undefined : glow, ...(TALL ? { right: edge + 6, maxWidth: W * 0.5, bottom: H - top + em * 0.3, textAlign: "right" } : { left: edge + 6, maxWidth: L * 0.8, top: top + high + em * 0.3 }) }} />}
        {!done && f >= S && <div style={{ position: "absolute", inset: 0, zIndex: 3 }}><Flash c={c} color="#ffffff" /></div>}
      </Speaker>
    );
  };

  /** What stays on the picture while the person talks on. */
  const Facts: React.FC<{ beat: Ready }> = ({ beat }) => {
    const ok = useType(), f = useCurrentFrame(), v = still(beat), rest = pages(beat.words.filter((w) => !w.key)), now = rest.filter((p) => f >= p[0].at - 4).pop(), [one, two] = beat.keys, at = one[0].at, big = bare(one[0].text), small = one.slice(1), em = TALL ? 62 : 52, s = faces(FILM ? "#fff" : accent, FILM ? "#fff" : accent)[FILM ? 0 : 1];
    if (!ok) return <Speaker beat={beat} />;
    const gap = v.fh * 0.66, room = TALL ? W * 0.4 : W - v.fx - gap - W * 0.05, size = Math.min(H * (TALL ? 0.15 : 0.32), room / wideOf(big, s)), crown = v.fy - v.fh * 0.95, y = TALL ? Math.max(H * 0.13, crown - size * 1.35) : v.fy - size * 0.3;
    const come = (t: number): React.CSSProperties => ({ opacity: go(f, [t - 2, t + 5], [0, 1]), filter: `blur(${go(f, [t - 2, t + 6], [14, 0])}px)`, transform: `translateY(${go(f, [t - 2, t + 9], [24, 0])}px)` });
    const L = v.fx - gap - W * 0.05, say2 = two?.map((w) => bare(w.text)) ?? [], last = say2[say2.length - 1] ?? "", w2 = { font: "Host Grotesk", weight: 720, tight: -0.05, color: "#fff" }, size2 = last ? Math.min(TALL ? 104 : 108, (TALL ? W * 0.42 : L) / wideOf(last, w2)) : 0;
    return (
      <><Speaker beat={beat} />
        <div style={{ position: "absolute", ...(TALL ? { left: W * 0.075 } : { left: v.fx + gap }), top: y, ...come(at) }}><div style={{ ...css(s), fontSize: size, lineHeight: 0.84, textShadow: glow }}>{big}</div>{small.length > 0 && <div style={{ marginTop: size * 0.1, width: "fit-content", background: "#15151a", color: "#fff", fontFamily: SANS, fontWeight: 650, fontSize: em * 0.8, letterSpacing: "-0.02em", padding: "0.2em 0.5em 0.26em", opacity: go(f, [small[0].at - 1, small[0].at + 4], [0, 1]) }}>{small.map((w) => bare(w.text)).join(" ")}</div>}</div>
        {two && <div style={{ position: "absolute", ...(TALL ? { left: W * 0.51, textAlign: "left", width: W * 0.42 } : { right: W - (v.fx - gap), textAlign: "right" }), top: y + (TALL ? size * 0.02 : size * 0.16), color: "#fff", fontFamily: SANS, letterSpacing: "-0.05em", lineHeight: 0.94, textShadow: glow, ...come(two[0].at) }}><div style={{ fontWeight: 560, fontSize: size2 * 0.62 }}>{say2.slice(0, -1).join(" ")}</div><div style={{ fontWeight: 720, fontSize: size2, opacity: go(f, [two[two.length - 1].at - 2, two[two.length - 1].at + 3], [0.25, 1]) }}>{last}</div></div>}
        {now && <Little words={now} em={em} kind={0} style={{ color: "#fff", textShadow: glow, ...(TALL ? { left: "7.5%", right: "7.5%", bottom: H - y + em * 0.35 } : { right: W - (v.fx - gap), textAlign: "right", maxWidth: L, bottom: H - y + em * 0.1 }) }} />}
      </>
    );
  };

  /** Closer, with one word in front. */
  const Punch: React.FC<{ beat: Ready }> = ({ beat }) => {
    const ok = useType(), f = useCurrentFrame(), v = still(beat), key = beat.keys[0], text = bare(key.map((w) => w.text).join(" ")), at = key[0].at, first = beat.words.indexOf(key[0]), before = beat.words.slice(0, first), after = beat.words.slice(first + key.length), s = faces(FILM ? "#fff" : accent, FILM ? "#fff" : accent)[FILM ? 0 : 1], em = TALL ? 70 : 60, z = 1 + 0.2 * go(f, [at - 3, at + 5], [0, 1], (q) => 1 - (1 - q) ** 4) + (f - at) * 0.0007 * (f > at ? 1 : 0);
    const size = ok ? Math.min(H * (TALL ? 0.13 : 0.23), (W * (TALL ? 0.86 : 0.6)) / wideOf(text, s)) : 10, y = Math.min(H * (TALL ? 0.77 : 0.82), v.fy + v.fh * 1.12) - (beat.name ? H * 0.07 : 0);
    return <AbsoluteFill><AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: `${v.fx}px ${v.fy}px` }}><Speaker beat={beat} /></AbsoluteFill>
      {ok && <div style={{ position: "absolute", left: 0, right: 0, top: y, transform: `translateY(-50%) scale(${go(f, [at - 3, at + 6], [0.82, 1])})`, textAlign: "center", opacity: go(f, [at - 3, at + 1], [0, 1]), ...css(s), fontSize: size, textShadow: "0 0.04em 0.35em rgba(0,0,0,0.5)" }}>{text}</div>}
      {before.length > 0 && <Little words={before} em={em} kind={0} style={{ color: "#fff", textShadow: glow, ...(TALL ? { left: "8%", right: "8%", textAlign: "center", bottom: Math.min(H * 0.88, H - v.fy + v.fh * 1.22) } : { right: W - v.fx + v.fh * 0.72, maxWidth: v.fx - v.fh * 0.72 - W * 0.05, textAlign: "right", top: v.fy - v.fh * 0.2 }) }} />}
      {after.length > 0 && <Little words={after} em={em} kind={0} style={{ color: "#fff", textShadow: glow, left: 0, right: 0, textAlign: "center", top: y + size * 0.5 }} />}</AbsoluteFill>;
  };

  /** The plain video, right of a line that runs over the picture. */
  const Raw: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), v = view(f, beat), c = useRef<HTMLCanvasElement>(null), x = go(f, [beat.from + 5, beat.from + 30], [0, W], inOut);
    const draw = useCallback((img: CanvasImageSource) => { const p = c.current?.getContext("2d"); if (!p) return; p.fillStyle = "#0c0c0e"; p.fillRect(0, 0, W, H); p.drawImage(img, 0, 0, SW, SH, v.x, v.y, SW * v.z, SH * v.z); }, [v.x, v.y, v.z]);
    if (f > beat.from + 30) return null;
    return <><AbsoluteFill style={{ clipPath: `inset(0 0 0 ${x}px)` }}><OffthreadVideo src={staticFile(plan.clip)} muted onVideoFrame={draw} style={{ position: "absolute", width: 2, height: 2, opacity: 0 }} /><canvas ref={c} width={W} height={H} style={{ position: "absolute" }} /></AbsoluteFill><div style={{ position: "absolute", left: x - 2, top: 0, bottom: 0, width: 4, background: "#fff", boxShadow: "0 0 26px rgba(255,255,255,0.7)" }} /></>;
  };
  /** Dark enough to be read on a bright ground. */
  const deep = (c: string) => { const x = new THREE.Color(c), k = new THREE.Color("#0b0b10"); for (let i = 0; i < 12 && 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b > 0.2; i++) x.lerp(k, 0.12); return `#${x.getHexString()}`; };
  const Quiet: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), g = GROUND[beat.on ?? "paper"], bright = beat.on !== "ink";
    return <AbsoluteFill style={{ background: g.back }}><div style={{ position: "absolute", left: W * 0.1, right: W * 0.1, top: "50%", transform: `translateY(-50%) scale(${1 + (f - beat.from) * 0.0006})`, textAlign: "center", fontFamily: SANS, fontWeight: 680, fontSize: TALL ? 84 : 76, letterSpacing: "-0.045em", lineHeight: 1.1, color: g.ink, textWrap: "balance" }}>{beat.words.map((w, i) => <React.Fragment key={i}><One w={w} style={w.key ? { color: bright && beat.on !== "accent" ? deep(accent) : beat.on === "accent" ? "#15151a" : accent } : undefined} />{" "}</React.Fragment>)}</div></AbsoluteFill>;
  };

  /** A recording of a screen in a window. At the key word the camera goes to the place that matters. */
  const Screen: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), g = GROUND[beat.on ?? "ink"], file = `${plan.clip.replace(/[^/]+$/, "")}${beat.show as string}`, film = /\.(mp4|mov|webm|m4v)$/i.test(file), at = beat.keys[0]?.[0].at ?? 1e6, [fx, fy] = beat.focus ?? [0.5, 0.5], most = beat.zoom ?? 2.1, k = (t: number) => go(t, [at - 7, at + 11], [0, 1], inOut), fast = Math.abs(k(f + 0.5) - k(f - 0.5)), z = 1 + (most - 1) * k(f), inn = go(f, [beat.from, beat.from + 13], [0, 1]);
    const [ratio, setRatio] = useState(beat.ratio ?? 16 / 10), wide = Math.min(W * (TALL ? 0.92 : 0.72), H * (TALL ? 0.62 : 0.8) * ratio), high = wide / ratio, top = TALL ? H * 0.46 - high / 2 : Math.max(H * 0.05, H * 0.45 - high / 2), media: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", display: "block" };
    const dx = (W / 2 - (W - wide) / 2 - fx * wide) * k(f), dy = (H * 0.45 - top - fy * high) * k(f);
    return (
      <AbsoluteFill style={{ background: g.back }}>
        <div style={{ position: "absolute", left: (W - wide) / 2, top, width: wide, height: high, borderRadius: 22 / z, overflow: "hidden", boxShadow: "0 50px 120px rgba(0,0,0,0.45)", transformOrigin: `${fx * 100}% ${fy * 100}%`, opacity: go(f, [beat.from, beat.from + 4], [0, 1]), transform: `perspective(${W * 1.3}px) translate(${dx}px, ${dy + (1 - inn) * H * 0.35}px) rotateX(${(1 - inn) * 22 + 5 * (1 - k(f))}deg) rotateY(${TALL ? 0 : -7 * (1 - k(f))}deg) scale(${z})`, filter: fast > 0.01 ? `blur(${fast * 60}px)` : undefined }}>
          {film ? <Sequence from={beat.from} layout="none"><OffthreadVideo src={staticFile(file)} startFrom={Math.round((beat.start ?? 0) * FPS)} muted style={media} /></Sequence> : <Img src={staticFile(file)} style={media} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />}
        </div>
        <Low words={beat.words} dark={beat.on === "accent" || beat.on === "paper" || beat.on === "second"} />
      </AbsoluteFill>
    );
  };

  /** A new part of the talk: its number, alone on one colour. */
  const Chapter: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), ok = useType(), g = ground(beat), k = go(f, [beat.from, beat.from + 9], [0, 1]), t = String(beat.nr), s = faces(g.pop)[2];
    return <AbsoluteFill style={{ background: g.back }}>{ok && <div style={{ position: "absolute", left: 0, right: 0, textAlign: "center", top: H * (TALL ? 0.44 : 0.46), transform: `translateY(-50%) scale(${1.25 - 0.25 * k})`, opacity: k, ...css(s), fontSize: H * (TALL ? 0.34 : 0.62) }}>{t}</div>}<Little words={beat.words} em={TALL ? 70 : 60} kind={1} style={{ color: g.ink, left: 0, right: 0, textAlign: "center", bottom: H * (TALL ? 0.2 : 0.07) }} /></AbsoluteFill>;
  };
  /** Who is speaking. */
  const Name: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), [who, what] = beat.name!.split("|").map((x) => x.trim()), a = go(f, [beat.from + 4, beat.from + 14], [0, 1]), b = go(f, [beat.from + 8, beat.from + 18], [0, 1]), out = beat.next ? go(f, [beat.to - 6, beat.to], [1, 0]) : 1, em = TALL ? 56 : 46;
    const block = (k: number, st: React.CSSProperties, t: string) => <div style={{ width: "fit-content", clipPath: `inset(0 ${(1 - k) * 100}% 0 0)`, padding: "0.18em 0.5em 0.24em", whiteSpace: "nowrap", fontFamily: SANS, letterSpacing: "-0.035em", ...st }}>{t}</div>;
    return <div style={{ position: "absolute", left: W * (TALL ? 0.08 : 0.045), bottom: H * (flat ? 0.15 : TALL ? (beat.as === "low" ? 0.285 : 0.21) : beat.as === "low" ? 0.17 : 0.08), opacity: out }}>{block(a, { background: accent, color: "#15151a", fontWeight: 720, fontSize: em }, who)}{what && block(b, { background: "#15151a", color: "#f5f4f7", fontWeight: 500, fontSize: em * 0.72 }, what)}</div>;
  };
  /** The fine grain of a print, over everything. */
  const Grain: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill style={{ mixBlendMode: "multiply", opacity: 0.16 }}><svg width={W} height={H}><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={Math.floor(f / 2) % 9} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.45" /></filter><rect width={W} height={H} filter="url(#grain)" /></svg></AbsoluteFill>; };

  // ---- the camera on the person
  const face = heard.face, SW = heard.width, SH = heard.height, cover = Math.max(W / SW, H / SH), flat = TALL && SW > SH && heard.cut; // flat: a wide video in an upright film. The person stands in the lower part, and the dark room goes on above them.
  const view = (f: number, b: Ready): View => {
    const v = place(f, b), p = b.prev;
    // The room changes around the person: they move from one place to the other, without a cut.
    if (!heard.cut || !p || !seen(p) || lit(p) === lit(b) || f > b.from + 14) return v;
    const o = place(f, p), k = go(f, [b.from - 1, b.from + 13], [0, 1], inOut), m = (x: number, y: number) => x + (y - x) * k;
    return { x: m(o.x, v.x), y: m(o.y, v.y), z: m(o.z, v.z), fx: m(o.fx, v.fx), fy: m(o.fy, v.fy), fh: m(o.fh, v.fh), end: m(o.end, v.end) };
  };
  type View = { x: number; y: number; z: number; fx: number; fy: number; fh: number; end: number };
  const place = (f: number, b: Ready): View => {
    const i = Math.min(LAST - 1, Math.max(0, Math.round(f))), mid = Math.round((b.from + b.to) / 2), free = b.as === "map", near = b.near ?? (free ? 0.8 : 1.15), high = (TALL ? 0.19 : 0.25) * H, least = flat ? Math.max(W / SW, (H * 0.56) / SH) : cover * 1.02;
    const come = b.from && !(heard.cut && b.prev && (lit(b.prev) !== lit(b))) && b.cut !== "grid" && b.cut !== "blur" && !isMove(b.cut) ? go(f, [b.from, b.from + 9], [1.07, 1]) : 1, z = Math.min(cover * 2.4, Math.max(free ? 0 : least * Math.min(1.24, Math.max(1, near / 1.12)), (near * high) / (face.h[mid] * SH))) * come * (1 + 0.045 * ((f - b.from) / Math.max(60, b.to - b.from)));
    const wantX = TALL || free ? 0.5 : ["around", "band", "facts", "punch"].includes(b.as) ? 0.53 : face.x[mid] > 0.5 ? 0.67 : 0.33, wantY = free ? (TALL ? 0.5 : 0.45) : TALL ? (b.as === "side" ? 0.58 : b.as === "around" ? 0.56 : ["behind", "around", "band", "facts", "crowd", "card", "tags"].includes(b.as) ? 0.5 : 0.42) : 0.4;
    let x = wantX * W - face.x[i] * SW * z, y = wantY * H - face.y[i] * SH * z;
    // Someone who is cut out may stand beside the edge of their own picture: the dark room behind them goes on. Not where that edge cuts through a shoulder.
    const gapX = heard.cut && !TALL && Math.abs(face.x[mid] - 0.5) < 0.22 ? 0.2 * W : 0, gapY = flat ? Math.max(0, H * 0.9 - SH * z) : heard.cut ? (TALL ? 0.4 : 0.12) * H : 0;
    if (!free) { x = Math.min(gapX, Math.max(W - SW * z - gapX, x)); y = Math.min(gapY, Math.max(H - SH * z, y)); }
    return { x, y, z, fx: x + face.x[i] * SW * z, fy: y + face.y[i] * SH * z, fh: face.h[i] * SH * z, end: y + SH * z };
  };
  const still = (b: Ready) => view((b.from + b.to) / 2, b);

  /** `over`: only the cut-out, moved by so many pixels, `s` times as large, to go through the next room. `vx` and `vy`: pixels in one picture, they smear it. */
  type Over = { x: number; y: number; vx?: number; vy?: number; s?: number; o?: number };
  const Speaker: React.FC<{ beat: Ready; light?: boolean; behind?: React.ReactNode; over?: Over; clean?: boolean; children?: React.ReactNode }> = ({ beat, light, behind, over, clean, children }) => {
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
      const low = light || over || clean ? 108 : 88; // on a bright room every smudge beside the person shows
      p.clearRect(0, 0, W, H); p.drawImage(img, 0, 0, SW, SH, v.x, v.y, SW * v.z, SH * v.z);
      part.fillStyle = "#000"; part.fillRect(0, 0, W, H); part.drawImage(img, 0, SH, SW, SH, v.x, v.y, SW * v.z, SH * v.z);
      const m = part.getImageData(0, 0, W, H), c = p.getImageData(0, 0, W, H), who = new Float32Array(W * H), r = b?.getImageData(0, 0, W, H);
      for (let i = 0; i < who.length; i++) { const a = Math.min(1, Math.max(0, (m.data[i * 4] - low) / 140)); who[i] = a * a * (3 - 2 * a); }
      cleanEdge(c, who, r);
      if (b && r) b.putImageData(r, 0, 0);
      p.putImageData(c, 0, 0);
    }, [v.x, v.y, v.z, part, light, !over, clean]);
    const fade = light || flat ? `linear-gradient(to top, transparent ${H - Math.min(H, v.end)}px, #000 ${H - Math.min(H, v.end) + H * 0.16}px)` : undefined;
    const grey = light ? go(f, [beat.from, beat.from + 9], [beat.prev && seen(beat.prev) ? 0 : 1, 1]) : 0, look = light ? `grayscale(${grey}) brightness(${(1 + 0.04 * grey) * (1 + (lift(heard) - 1) * 0.8)}) contrast(${1.05 + 0.07 * grey})` : PRINT ? `grayscale(1) brightness(${1.03 * lift(heard)}) contrast(1.16)` : FILM ? `brightness(${1 + (lift(heard) - 1) * 0.6}) contrast(1.06) sepia(0.1) saturate(0.94)` : `brightness(${1 + (lift(heard) - 1) * 0.7}) contrast(1.05) saturate(1.02)`;
    return (
      <AbsoluteFill style={{ background: over ? undefined : light ? paper : "#0c0c0e" }}>
        <OffthreadVideo src={staticFile(plan.clip)} muted onVideoFrame={draw} style={{ position: "absolute", width: 2, height: 2, opacity: 0 }} />
        {over ? null : light ? <Shine /> : <>
          <canvas ref={back} width={W} height={H} style={{ position: "absolute", transform: "scale(1.012)", filter: FILM ? `brightness(${heard.cut ? 0.68 : 0.95}) contrast(1.08) sepia(0.3) saturate(0.96) hue-rotate(-9deg) blur(1px)` : heard.cut ? `brightness(0.42) saturate(${PRINT ? 0 : 0.6}) contrast(1.06) blur(3px)` : `brightness(0.8) contrast(1.05) saturate(${PRINT ? 0 : 1})` }} />
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 85% at ${v.fx}px ${v.fy}px, transparent 30%, rgba(8,8,11,${FILM ? 0.46 : 0.62}) 100%)` }} />{behind}</>}
        {children}
        {over && <svg width={0} height={0} style={{ position: "absolute" }}><filter id="smear" x="-20%" width="140%" y="-20%" height="140%"><feGaussianBlur stdDeviation={`${Math.abs(over.vx ?? 0) * 0.22} ${Math.abs(over.vy ?? 0) * 0.22}`} /></filter></svg>}
        {heard.cut && <canvas ref={front} width={W} height={H} style={{ position: "absolute", filter: over && Math.abs((over.vx ?? 0) + (over.vy ?? 0)) > 4 ? `${look} url(#smear)` : look, opacity: over?.o, transformOrigin: `${v.fx}px ${v.fy}px`, transform: over ? `translate(${over.x}px, ${over.y}px) scale(${over.s ?? 1})` : undefined, maskImage: over?.s ? `linear-gradient(to top, transparent, #000 ${H * 0.2}px)` : fade }} />}
        {flat && !light && !over && !clean && <AbsoluteFill style={{ background: `linear-gradient(to top, #0c0c0e ${H - v.end + H * 0.02}px, transparent ${H - v.end + H * 0.2}px)` }} />}
        {!light && !over && !clean && <AbsoluteFill style={{ background: `linear-gradient(to top, rgba(8,8,11,${["around", "band", "facts", "punch"].includes(beat.as) ? 0.45 : 0.78}) 0%, rgba(8,8,11,${["around", "band", "facts", "punch"].includes(beat.as) ? 0.12 : 0.4}) ${TALL ? 28 : 18}%, transparent ${TALL ? 50 : 40}%)` }} />}
      </AbsoluteFill>
    );
  };

  const Side: React.FC<{ beat: Ready }> = ({ beat }) => {
    const v = still(beat), left = v.fx > W / 2, room = (left ? v.fx - v.fh * 0.95 : W - v.fx - v.fh * 0.95) - W * 0.07;
    const place: React.CSSProperties = TALL ? { left: "8%", right: "8%", textAlign: "center", ...(v.fy - v.fh * 0.95 > H * 0.24 ? { top: H * 0.11 } : { bottom: H * 0.2 }) } : { top: v.fy, transform: "translateY(-50%)", width: room, [left ? "left" : "right"]: W * 0.07 };
    return <div style={{ position: "absolute", color: "#fff", textShadow: glow, ...place }}><Text words={beat.words} em={TALL ? 80 : 76} keyEm={1.9} style={{ textWrap: TALL ? "balance" : "wrap", lineHeight: 1.1 }} /></div>;
  };

  /** The key word as large as the room allows, behind the person. The rest of the phrase stays small. */
  const Behind: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), v = still(beat), text = bare(beat.keys[0].map((w) => w.text).join(" ")), left = v.fx > W / 2, at = beat.keys[0][0].at;
    const em = TALL ? Math.min(H * 0.24, (W * 0.95) / (text.length * 0.53)) : Math.min(H * 0.5, ((left ? v.fx : W - v.fx) - W * 0.05 + v.fh * 0.1) / (text.length * 0.53));
    const n = parseFloat(text.replace(/[^\d.]/g, "")), shown = beat.count ? text.replace(/[\d.,]*\d/, Math.round(n * go(f, [at - 6, at + 16], [0, 1])).toLocaleString("en-US")) : text;
    return (
      <div style={{ position: "absolute", ...(TALL ? { left: 0, right: 0, textAlign: "center", top: Math.max(H * (beat.light ? 0.2 : 0.1) + em * 0.4, v.fy - v.fh * 0.86 - em * (0.24 + 0.12 * Math.min(1, Math.max(0, text.length - 3) / 5))) } : { top: v.fy + v.fh * 0.1, [left ? "left" : "right"]: W * 0.05 }), transform: `translateY(-50%) scale(${go(f, [at - 4, at + 14], [1.12, 1]) + (f - at) * 0.0006})`, transformOrigin: TALL ? "50% 50%" : left ? "0% 50%" : "100% 50%",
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
  const Room: React.FC<{ dark?: boolean; deep?: number }> = ({ dark, deep = 1 }) => {
    const { scene, gl } = useThree();
    useLayoutEffect(() => { const p = new THREE.PMREMGenerator(gl), t = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = t; scene.environmentIntensity = dark ? 0.07 : 0.3; gl.toneMapping = THREE.NoToneMapping; scene.background = new THREE.Color(dark ? "#0c0c0e" : paper); scene.fog = new THREE.Fog(dark ? "#0c0c0e" : paper, (dark ? 5 : 9) * deep, (dark ? 24 : 26) * deep); return () => { p.dispose(); }; }, [scene, gl]);
    if (dark) return <><directionalLight position={[-5, 7, -9]} intensity={3.4} /><directionalLight position={[6, 5, -6]} intensity={1.6} color="#cfdcff" /><directionalLight position={[-2, 6, 8]} intensity={0.5} /><mesh rotation-x={-Math.PI / 2}><planeGeometry args={[200, 200]} /><meshStandardMaterial color="#1a1b1f" roughness={0.9} /></mesh></>;
    const s = 9 * deep;
    return (
      <>
        <directionalLight position={[-3.2 * deep, 6.5 * deep, 4.2 * deep]} intensity={2.5} castShadow shadow-mapSize={[4096, 4096]} shadow-radius={9} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-s} shadow-camera-right={s} shadow-camera-top={s} shadow-camera-bottom={-s} shadow-camera-far={60} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[200, 200]} /><shadowMaterial color={shade(paper, 0.1)} opacity={0.55} /></mesh>
      </>
    );
  };

  const Shine: React.FC = () => <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 80% at 42% 38%, rgba(255,255,255,0.34), transparent 55%, rgba(30,32,40,0.2) 115%)" }} />;
  const Light: React.FC<{ children: React.ReactNode }> = ({ children }) => <AbsoluteFill style={{ background: paper }}>{children}</AbsoluteFill>;
  const Stage: React.FC<{ pose: Pose; blur?: number; dark?: boolean; deep?: number; children: (t: number) => React.ReactNode; move?: (t: number) => void }> = ({ pose, blur = 0.02, dark, deep, children, move }) => {
    const f = useCurrentFrame(), hero = useMemo(() => new THREE.Group(), []);
    return <><ThreeCanvas width={W} height={H} shadows="soft" camera={{ fov: 30, near: 0.1, far: 80 * (deep ?? 1) }} gl={{ antialias: true }}><Room dark={dark} deep={deep} />{children(f)}<Shoot frame={f} hero={hero} open={0.7} times={16} blur={blur} look={{ curve: 0.18 }} pose={(t, c) => { move?.(t); return pose(t, c); }} /></ThreeCanvas>{!dark && <Shine />}</>;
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
        <Stage pose={pose} move={move} blur={0.035}>{(t) => (beat.show as ThingName[]).map((s, i) => <group key={i} position-x={x(i)}><Touch k={go(t, [at[i] - 7, at[i] + 2], [0, 1])} wide={s === "pin" || s === "person" || s === "bulb" ? 1 : s === "team" || s === "coins" ? 2.4 : 1.8} /><group ref={(g) => { groups.current[i] = g; }}><Thing name={s} accent={accent} t={t - at[i]} /></group></group>)}</Stage>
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

  /** Hundreds of figures rise out of the dark behind the person. */
  const Crowd: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at, off = TALL ? 0 : still(beat).fx > W / 2 ? 1.6 : -1.6;
    const field = useMemo(() => { const p: [number, number][] = []; for (let r = 0; r < 20; r++) for (let c = -17; c <= 17; c++) p.push([c * 0.72 + (r % 2 ? 0.36 : 0) + 0.16 * Math.sin(c * 7 + r * 3), -r * 0.8 + 0.14 * Math.sin(c * 5 + r)]); return p.sort((a, b) => Math.hypot(a[0] - off, a[1]) - Math.hypot(b[0] - off, b[1])); }, [off]);
    const grown = (i: number) => { const s = at - 5 + Math.hypot(field[i][0] - off, field[i][1]) * 0.95; return go(f, [s, s + 9], [0, 1], (q) => 1 - (1 - q) ** 3 * Math.cos(q * 5)); };
    const pose: Pose = (t, c) => { const k = (t - beat.from) * 0.006; c.position.set(k, 2.05, (TALL ? 7.4 : 5.6) - k * 1.5); c.lookAt(k * 0.6, TALL ? 1.0 : 1.35, -4); return new THREE.Vector3(0, 0.8, -2.5); };
    return <AbsoluteFill style={{ opacity: go(f, [at - 9, at - 2], [0, 1]) }}><Stage pose={pose} dark blur={0.03}>{() => <Field of="person" at={field} grown={grown} accent={accent} tint={(i) => i % 19 === 7} />}</Stage></AbsoluteFill>;
  };

  /** Figures walk about, and at the key word they run together and form it. */
  const Form: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at, drive = useRef<(t: number) => void>(() => {}), text = bare(beat.keys[0].map((w) => w.text).join(" ")).toUpperCase();
    const font = useType();
    const plan = useMemo(() => {
      if (!font) return null;
      const c = document.createElement("canvas"), x = c.getContext("2d")!, S = 200, name = `800 ${S}px "Host Grotesk"`; x.font = name;
      c.width = Math.ceil(x.measureText(text).width) + 40; c.height = S * 1.3; x.font = name; x.textBaseline = "alphabetic"; x.fillText(text, 20, S);
      const d = x.getImageData(0, 0, c.width, c.height).data, step = S / (TALL ? (text.length > 3 ? 13 : 17) : text.length > 5 ? 17 : 20), gap = 0.5, to: [number, number][] = [];
      for (let r = 0; r * step * 0.87 < c.height; r++) for (let q = 0; q * step < c.width; q++) { const px = q * step + (r % 2 ? step / 2 : 0), py = r * step * 0.87; if (d[(Math.floor(py) * c.width + Math.floor(px)) * 4 + 3] > 120) to.push([(px / step) * gap, (py / step) * gap]); }
      const xs = to.map((p) => p[0]), zs = to.map((p) => p[1]), x0 = (Math.min(...xs) + Math.max(...xs)) / 2, z0 = (Math.min(...zs) + Math.max(...zs)) / 2, wide = Math.max(...xs) - Math.min(...xs) + 1, deep = Math.max(...zs) - Math.min(...zs) + 1;
      const order = (p: [number, number][]) => { const o = [...p].sort((a, b) => a[0] - b[0]), out: [number, number][] = []; for (let i = 0; i < o.length; i += 14) out.push(...o.slice(i, i + 14).sort((a, b) => a[1] - b[1])); return out; };
      const from = to.map((_, i): [number, number] => [(random(`fx${i}`) - 0.5) * wide * 1.7, (random(`fz${i}`) - 0.5) * deep * (TALL ? 3.4 : 2)]);
      return { to: order(to.map(([a, b]) => [a - x0, b - z0])), from: order(from), wide, deep };
    }, [font, text]);
    if (!plan) return <Light>{null}</Light>;
    const spotOf = (i: number, t: number): Spot => {
      const [ax, az] = plan.from[i], [bx, bz] = plan.to[i], way = random(`w${i}`) * Math.PI * 2, s = at - 9 + random(`s${i}`) * 7, k = go(t, [s, s + 15], [0, 1], inOut), roam = (Math.min(t, s + 15) - beat.from) * 0.018, x = ax + Math.sin(way) * roam, z = az + Math.cos(way) * roam;
      const run = Math.sin(k * Math.PI), pop = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - at - 13 - (bx / plan.wide + 0.5) * 9) / 8)) * Math.PI));
      return { x: x + (bx - x) * k, z: z + (bz - z) * k, y: Math.abs(Math.sin(t * 0.75 + i)) * (0.03 + 0.2 * run) * (k < 1 ? 1 : 0) + pop * 0.3, turn: k > 0 && k < 1 ? Math.atan2(bx - x, bz - z) : way * (1 - k), on: go(k, [0.55, 1], [0, 1], (q) => q) };
    };
    const far = Math.max(plan.wide / (TALL ? 0.8 : 0.66) / (2 * Math.tan(Math.PI / 12) * (W / H)), plan.deep * 2.1);
    const pose: Pose = (t, c) => { const k = go(t, [at - 12, at + 18], [0, 1], inOut), a = 0.62 + 0.44 * k, d = far * (0.62 + 0.38 * k) - (t - beat.from) * 0.008; c.position.set(0, Math.sin(a) * d, Math.cos(a) * d); c.lookAt(0, 0, TALL ? 0 : -plan.deep * 0.07); return new THREE.Vector3(0, 0.5, 0); };
    return <Light><Stage pose={pose} move={(t) => drive.current(t)} deep={Math.max(1, far / 10)}>{() => <Swarm n={plan.to.length} place={spotOf} drive={drive} accent={accent} />}</Stage><Low words={beat.words.filter((w) => !w.key)} dark top /></Light>;
  };

  /** Something small, and then something so large that the camera has to step back. */
  const Scale: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), a = landing(beat)[0], at = beat.keys[1][0].at, group = useRef<THREE.Group>(null), sx = TALL ? -0.55 : 0, px = TALL ? 0.75 : 1.75;
    const pose: Pose = (t, c) => { const k = go(t, [at - 6, at + 20], [0, 1], inOut), far = TALL ? 24 : 18; c.position.set(sx + (TALL ? 0.4 : -3.2) * k - (1 - k) * (TALL ? 0 : 1), 1.5 + 0.9 * k, (TALL ? 6.4 : 5) * (1 - k) + far * k - (t - beat.from) * 0.006); c.lookAt((TALL ? sx : -1) * (1 - k) + (TALL ? 0.3 : -2.2) * k, 0.55 * (1 - k) + (TALL ? 5.4 : 3.95) * k, 0); return new THREE.Vector3(sx, 0.6, 0.2); };
    const move = (t: number) => { const g = group.current; if (!g) return; const k = go(t, [a - 7, a + 2], [1, 0], (q) => 1 - (1 - q) ** 2); g.position.y = k * 3.6 + Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - a - 2) / 7)) * Math.PI)) * 0.06; g.visible = t > a - 7; g.rotation.y = -0.3 + (t - a) * 0.004; };
    return <Light><Stage pose={pose} move={move} deep={2.2}>{(t) => <><group position-x={sx}><Touch k={go(t, [a - 7, a + 2], [0, 1])} /><group ref={group}><Thing name={beat.small} accent={accent} t={t - a} /></group></group><group position={[px, 0, -0.4]}><Touch k={go(t, [at - 5, at + 6], [0, 1])} wide={3.4} /><Pile of={beat.large} grown={go(t, [at - 5, at + 20], [0, 1], (q) => 1 - (1 - q) ** 1.8)} accent={accent} /></group></>}</Stage><Title beat={beat} style={TALL ? undefined : { right: W * 0.52 }} /></Light>;
  };

  /** Where the first phone stands, and the face on it. */
  const phoneAt = { x: W * (TALL ? 0.5 : 0.7), y: H * (TALL ? 0.63 : 0.5), h: H * (TALL ? 0.6 : 0.8) };
  const crop = (i: number) => { const h = Math.min(SH, face.h[i] * SH * 3.3), w = Math.min(SW, (h * 528) / 1148); return { w, h, x: Math.min(SW - w, Math.max(0, face.x[i] * SW - w / 2)), y: Math.min(SH - h, Math.max(0, face.y[i] * SH - h * 0.4)) }; };
  const onPhone = (f: number) => { const i = Math.min(LAST - 1, Math.max(0, Math.round(f))), c = crop(i), px = phoneAt.h / 1180; return { x: phoneAt.x + ((face.x[i] * SW - c.x) / c.w - 0.5) * 528 * px, y: phoneAt.y + ((face.y[i] * SH - c.y) / c.h - 0.5) * 1148 * px, fh: ((face.h[i] * SH) / c.h) * 1148 * px }; };
  /** The person in a phone. With `many` the camera goes back, and they are on every phone. */
  const Phones: React.FC<{ beat: Ready }> = ({ beat }) => {
    const f = useCurrentFrame(), at = beat.keys[0][0].at, out = useRef<HTMLCanvasElement>(null), CW = Math.round(W * 1.4), CH = Math.round(H * 1.4), i = Math.min(LAST - 1, f);
    const one = useMemo(() => { const c = document.createElement("canvas"); c.width = 560; c.height = 1180; return c.getContext("2d")!; }, []);
    const draw = useCallback((img: CanvasImageSource) => {
      const x = out.current?.getContext("2d"); if (!x) return;
      const s = crop(i);
      one.clearRect(0, 0, 560, 1180); one.save(); one.beginPath(); one.roundRect(0, 0, 560, 1180, 92); one.fillStyle = "#17181b"; one.fill(); one.beginPath(); one.roundRect(16, 16, 528, 1148, 78); one.clip(); one.drawImage(img, s.x, s.y, s.w, s.h, 16, 16, 528, 1148);
      const g = one.createLinearGradient(0, 780, 0, 1164); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.55)"); one.fillStyle = g; one.fillRect(16, 780, 528, 384);
      // The screen is off until the person has stepped into it.
      if (heard.cut && seen(beat.prev) && how(beat) === "walk") { one.fillStyle = `rgba(23,24,27,${go(f, [beat.from + 9, beat.from + 13], [1, 0])})`; one.fillRect(16, 16, 528, 1148); }
      one.restore();
      one.fillStyle = "#0c0c0e"; one.beginPath(); one.roundRect(200, 40, 160, 44, 22); one.fill(); one.fillStyle = "rgba(255,255,255,0.35)"; one.beginPath(); one.roundRect(60, 1096, 440, 9, 5); one.fill(); one.fillStyle = accent; one.beginPath(); one.roundRect(60, 1096, 440 * (0.2 + (0.6 * (f - beat.from)) / Math.max(1, beat.to - beat.from)), 9, 5); one.fill();
      const k = beat.many ? go(f, [at - 7, at + 20], [0, 1], inOut) : 0, inn = go(f, [beat.from, beat.from + 14], [0, 1]), h0 = phoneAt.h, h1 = H * (TALL ? 0.19 : 0.3), h = h0 * (h1 / h0) ** k * (1 + (f - beat.from) * 0.0007), w = (h * 560) / 1180, dx = w * 1.24, dy = h * 1.11, cx = CW / 2 + phoneAt.x - W / 2 - W * (TALL ? 0 : 0.06) * k, cy = CH / 2 + phoneAt.y - H / 2 + (1 - inn) * H * 0.7;
      x.clearRect(0, 0, CW, CH); x.shadowColor = "rgba(20,22,30,0.32)"; x.imageSmoothingQuality = "high";
      const cells: [number, number][] = []; for (let r = -4; r <= 4; r++) for (let c = -9; c <= 9; c++) cells.push([c, r]);
      cells.sort((a, b) => Math.hypot(...b) - Math.hypot(...a)).forEach(([c, r]) => {
        const s = c || r ? (beat.many ? go(f, [at - 7 + Math.hypot(c, r) * 2, at + 3 + Math.hypot(c, r) * 2], [0, 1]) : 0) : 1; if (s <= 0.01) return;
        const px = cx + c * dx, py = cy + r * dy + (c % 2 ? dy * 0.5 : 0) * 1; if (px < -w || px > CW + w || py < -h || py > CH + h) return;
        x.globalAlpha = Math.min(1, s * 1.5); x.shadowBlur = h * 0.09; x.shadowOffsetY = h * 0.045; const q = 0.7 + 0.3 * s; x.drawImage(one.canvas, px - (w * q) / 2, py - (h * q) / 2, w * q, h * q);
      }); x.globalAlpha = 1; x.shadowColor = "transparent";
    }, [f, i, at, beat, one, CW, CH]);
    const k = go(f, [beat.from, beat.to + 20], [0, 1], (q) => q), wall = beat.many ? go(f, [at - 4, at + 10], [0, 1]) : 0;
    return (
      <Light><Shine /><OffthreadVideo src={staticFile(plan.clip)} muted onVideoFrame={draw} style={{ position: "absolute", width: 2, height: 2, opacity: 0 }} />
        <canvas ref={out} width={CW} height={CH} style={{ position: "absolute", left: (W - CW) / 2, top: (H - CH) / 2, transform: `perspective(${W * 1.4}px) rotateY(${TALL ? 5 - 9 * k : -15 + 9 * k}deg) rotateX(${TALL ? 7 : 5}deg) rotateZ(${wall * (TALL ? 0 : 3)}deg)` }} />
        <AbsoluteFill style={{ opacity: wall, background: TALL ? `linear-gradient(to bottom, ${paper} 24%, transparent 42%)` : `linear-gradient(to right, ${paper} 37%, transparent 58%)` }} />
        <Title beat={beat} style={TALL ? undefined : { right: W * 0.54, top: "50%", transform: "translateY(-50%)" }} />
      </Light>
    );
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
    if (b.as === "around") return <><Speaker beat={b}>{b.keys.length > 0 && <Around beat={b} part="behind" />}</Speaker><Around beat={b} part="front" /></>;
    if (b.as === "picture") return <Picture beat={b} />;
    if (b.as === "band") return <Band beat={b} />;
    if (b.as === "facts") return <Facts beat={b} />;
    if (b.as === "punch") return <Punch beat={b} />;
    if (b.as === "quiet") return <Quiet beat={b} />;
    if (b.as === "screen") return <Screen beat={b} />;
    if (b.as === "object") return <Thingy beat={b} />;
    if (b.as === "chapter") return <Chapter beat={b} />;
    if (b.as === "form") return <Form beat={b} />;
    if (b.as === "scale") return <Scale beat={b} />;
    if (b.as === "phone") return <Phones beat={b} />;
    if (b.as === "crowd") return <><Speaker beat={b} behind={<Crowd beat={b} />}><Behind beat={b} /></Speaker><Low words={b.words.filter((w) => !w.key)} /></>;
    if (b.as === "list") return <List beat={b as As<"list">} />;
    if (b.as === "map") return <Lines beat={b as As<"map">} />;
    if (b.as === "knot") return <Knot beat={b} />;
    if (b.as === "behind") return <><Speaker beat={b} light={b.light}><Behind beat={b} /></Speaker><Low words={b.words.filter((w) => !w.key)} dark={b.light} top={b.light} /></>;
    return <><Speaker beat={b} />{b.as === "side" ? <Side beat={b} /> : <Low words={b.words} />}{b.as === "tags" ? <Tags beat={b} /> : b.as === "card" ? <Card beat={b as As<"card">} /> : null}</>;
  };
  /** The person walks out of the picture through the new room, and comes back in before their own room is there. */
  const Walk: React.FC<{ b: Ready }> = ({ b }) => {
    const f = useCurrentFrame(), { prev: p, next: n } = b, print = PRINT, IN = print ? 0 : 7, OUT = print ? 8 : 11;
    if (!heard.cut || seen(b)) return null;
    const inn = n && how(n) === "walk", out = how(b) === "walk";
    const quick = (q: number) => q * q * (1.6 * q - 0.6), slow = (q: number) => 1 - (1 - q) ** 2.6;
    if (out && p && seen(p) && b.as === "phone" && f < b.from + 15) {
      // They shrink into the phone.
      const v = view(f, p), to = onPhone(f), k = go(f, [b.from, b.from + 12], [0, 1], inOut);
      return <Speaker beat={p} light={lit(p)} over={{ x: (to.x - v.fx) * k, y: (to.y - v.fy) * k, s: (to.fh / v.fh) ** k, o: go(f, [b.from + 11, b.from + 14], [1, 0]) }} />;
    }
    if (out && p && seen(p) && f < b.from + OUT) { const side = (still(p).fx >= W / 2 ? 1 : -1) * W * (TALL ? 1.05 : 0.8), x = (t: number) => side * go(t, [b.from, b.from + OUT], [0, 1], quick); return <Speaker beat={p} light={lit(p)} over={{ x: x(f), y: 0, vx: x(f + 0.5) - x(f - 0.5) }} />; }
    if (inn && n && seen(n) && f >= b.to - IN) { const y = (t: number) => H * 0.85 * go(t, [b.to - IN - 1, b.to], [1, 0], slow); return <Speaker beat={n} light={lit(n)} over={{ x: 0, y: y(f), vy: y(f + 0.5) - y(f - 0.5) }} />; }
    return null;
  };
  return { Part, Walk, Name, Grain, Raw, still };
  };
  const worlds = [world(pair[0], pair[1]), world(pair[1], pair[0])];
  /** One beat with everything that belongs to it, also a little before it begins and after it ends. */
  const Scene: React.FC<{ b: Ready }> = ({ b }) => { const { Part, Walk, Name, Raw } = worlds[b.turned ? 1 : 0]; return <><Part key={b.from} b={b} /><Walk b={b} />{b.reveal && seen(b) && <Raw beat={b} />}{PRINT && seen(b) && !lit(b) && b.as !== "band" && <AbsoluteFill style={{ background: pair[b.turned ? 1 : 0], mixBlendMode: "color", opacity: 0.09 }} />}{b.name && <Name key={`n${b.from}`} beat={b} />}</>; };
  const Film: React.FC = () => {
    const f = useCurrentFrame(), b = beats.find((x) => f >= x.from && f < x.to) ?? beats[beats.length - 1], { Grain } = worlds[0];
    const grid = beats.find((x) => x.cut === "grid" && x.prev && f >= x.from - 3 && f < x.from - 3 + TILES), blur = beats.find((x) => x.cut === "blur" && x.prev && f >= x.from - 5 && f < x.from + 7);
    const move = beats.find((x) => isMove(x.cut) && x.prev && f >= x.from - LONG[x.cut][0] && f < x.from + LONG[x.cut][1]), eye = move ? (seen(move) ? worlds[0].still(move) : seen(move.prev!) ? worlds[0].still(move.prev!) : null) : null;
    const soft = blur ? (f < blur.from ? go(f, [blur.from - 5, blur.from], [0, 1], (q) => q * q) : go(f, [blur.from, blur.from + 7], [1, 0], (q) => 1 - (1 - q) ** 2)) : 0;
    return (
      <AbsoluteFill style={{ background: "#0c0c0e" }}><Audio src={staticFile(plan.clip)} />{sounds.map(([s, at, v], i) => <Sequence key={i} from={Math.max(0, at)}><Audio src={staticFile(`talk/${s}.wav`)} volume={v} /></Sequence>)}
        {grid ? (() => { const c = tiles(f - grid.from + 3, `c${grid.from}`); return <><Scene b={grid} /><AbsoluteFill style={{ clipPath: `path("${c.filter((x) => x.s === 0).map((x) => `M${x.x} ${x.y}h${x.w}v${x.h}h${-x.w}Z`).join("") || "M0 0Z"}")` }}><Scene b={grid.prev!} /></AbsoluteFill><Flash c={c} color="#ffffff" /></>; })()
          : move ? <Change by={move.cut as ChangeName} at={move.from} way={beats.indexOf(move) % 2 ? "up" : "left"} point={eye ? [Math.min(0.9, Math.max(0.1, eye.fx / W)), Math.min(0.9, Math.max(0.1, eye.fy / H))] : [0.5, 0.45]} color={pair[move.turned ? 1 : 0]} from={<Scene b={move.prev!} />} to={<Scene b={move} />} />
          : soft > 0.01 ? <AbsoluteFill style={{ filter: `blur(${soft * 34}px)`, transform: `scale(${1 + 0.09 * soft})` }}><Scene b={b} /></AbsoluteFill> : <Scene b={b} />}
        {(PRINT || FILM) && <Grain />}
      </AbsoluteFill>
    );
  };
  return { Film, size };
};
