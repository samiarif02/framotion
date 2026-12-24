// The film at the top of framotion.vercel.app, made only of our own films. Not part of the templates.
//   npx remotion render showreel/index.tsx Showreel out.mp4 --public-dir=<folder with the films, showreel.m4a and archivo.woff2>
// Each film hands over to the next in its own way: a key, a tick, a balloon, a tap, and at the end all of them at once.
import React from "react";
import { AbsoluteFill, Audio, Composition, continueRender, delayRender, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";

const font = delayRender("typeface");
new FontFace("Archivo", `url(${staticFile("archivo.woff2")})`, { weight: "100 900", stretch: "62% 125%" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(font);
});

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);
const out = (t: number) => 1 - (1 - t) ** 4;
const into = (t: number) => t ** 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const at = (f: number, a: number, b: number) => clamp((f - a) / (b - a));

type Cut = {
  film: string;
  /** When it starts in the showreel, and which frame of the film that is. */
  from: number;
  start: number;
  long: number;
  tall?: string;
  /** How it comes in, over this many frames. */
  enter?: { how: "hole" | "push" | "slats" | "lift"; long: number; x?: number; y?: number };
};
const cuts: Cut[] = [
  { film: "remotion-keyboard", from: 0, start: 4, long: 76 },
  { film: "remotion-dominoes", from: 56, start: 108, long: 144, enter: { how: "push", long: 16 } },
  { film: "remotion-balloon", from: 178, start: 26, long: 94, enter: { how: "hole", long: 18, x: 34, y: 78 } },
  { film: "remotion-phone", from: 248, start: 92, long: 122, tall: "#2fc46b", enter: { how: "slats", long: 20 } },
  { film: "remotion-launch", from: 348, start: 84, long: 94, enter: { how: "lift", long: 18 } },
  { film: "remotion-reel", from: 424, start: 34, long: 50, tall: "#1f3dff", enter: { how: "push", long: 14 } },
];
const WALL = 462, NAME = 520, LAST = 606;

const Shot: React.FC<{ cut: Cut }> = ({ cut }) => {
  const f = useCurrentFrame(), e = cut.enter, p = e ? at(f, 0, e.long) : 1;
  const style: React.CSSProperties = !e || p >= 1 ? {} : {
    hole: { clipPath: `circle(${into(p) * 118}% at ${e.x}% ${e.y}%)` },
    push: { transform: `translateX(${(1 - inOut(p)) * 100}%)` },
    lift: { transform: `translateY(${(1 - inOut(p)) * 100}%)` },
    slats: { clipPath: `polygon(0% 100%, ${Array.from({ length: 8 }, (_, i) => { const y = (1 - out(clamp(p * 1.8 - (i / 8) * 0.8))) * 100; return `${i * 12.5}% ${y}%, ${(i + 1) * 12.5 + 0.1}% ${y}%`; }).join(", ")}, 100% 100%)` },
  }[e.how];
  // The two tall films stand three times beside each other, the outer ones a little later.
  return (
    <AbsoluteFill style={{ background: cut.tall ?? "#0c0c0c", ...style }}>
      {cut.tall
        ? [-1, 0, 1].map((i) => (
            <div key={i} style={{ position: "absolute", left: 640 + i * 640, top: -29, width: 640, height: 1138, overflow: "hidden" }}>
              <OffthreadVideo muted src={staticFile(`${cut.film}.mp4`)} trimBefore={Math.max(0, cut.start - Math.abs(i) * 7)} style={{ width: "100%", height: "100%" }} />
            </div>
          ))
        : <OffthreadVideo muted src={staticFile(`${cut.film}.mp4`)} trimBefore={cut.start} style={{ width: "100%", height: "100%" }} />}
    </AbsoluteFill>
  );
};

/** All our films at once. Each has its own place, and gets its tick. */
const G = 22, TILES = [
  { film: "remotion-dominoes", x: 0, y: 0, w: 768, h: 432, start: 150 },
  { film: "remotion-phone", x: 768 + G, y: 0, w: 243, h: 432, start: 60 },
  { film: "remotion-balloon", x: 768 + 243 + G * 2, y: 0, w: 768, h: 432, start: 34 },
  { film: "remotion-keyboard", x: 0, y: 432 + G, w: 768, h: 432, start: 90 },
  { film: "remotion-reel", x: 768 + G, y: 432 + G, w: 243, h: 432, start: 150 },
  { film: "remotion-launch", x: 768 + 243 + G * 2, y: 432 + G, w: 768, h: 432, start: 120 },
];
const FULL = { w: 768 * 2 + 243 + G * 2, h: 432 * 2 + G };

const Wall: React.FC = () => {
  const f = useCurrentFrame(), away = inOut(at(f, 0, 34)), dim = inOut(at(f, NAME - WALL - 6, NAME - WALL + 14));
  // It starts inside the reel, where the last shot ended, and pulls back.
  const reel = TILES[4], s = mix(1080 / reel.h, 1, away) * (1 + f * 0.00035);
  const cx = mix(reel.x + reel.w / 2, FULL.w / 2, away), cy = mix(reel.y + reel.h / 2, FULL.h / 2, away);
  return (
    <AbsoluteFill style={{ background: "#0c0c0c", perspective: 2200 }}>
      <div style={{ position: "absolute", left: 960, top: 540, transform: `rotateX(${Math.sin(away * Math.PI) * 9}deg) rotateY(${Math.sin(away * Math.PI) * -13}deg) scale(${s}) translate(${-cx}px, ${-cy}px)`, filter: dim ? `brightness(${1 - dim * 0.8})` : undefined }}>
        {TILES.map((t, i) => {
          const tick = out(at(f, 30 + i * 3.2, 42 + i * 3.2));
          return (
            <div key={t.film} style={{ position: "absolute", left: t.x, top: t.y, width: t.w, height: t.h, overflow: "hidden", background: "#222" }}>
              <OffthreadVideo muted src={staticFile(`${t.film}.mp4`)} trimBefore={t.film === "remotion-reel" ? 34 + (WALL - 424) : t.start} style={{ width: "100%", height: "100%" }} />
              {tick > 0 ? <div style={{ position: "absolute", right: 16, bottom: 16, width: 84, height: 84, borderRadius: 42, background: "#1fce7a", transform: `scale(${tick})`, display: "grid", placeItems: "center" }}><svg width={50} height={50} viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#0c0c0c" strokeWidth={4} pathLength={1} strokeDasharray={`${clamp((tick - 0.4) / 0.6)} 2`} /></svg></div> : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Words: React.FC<{ text: string; from: number; size: number; top: number; width: number; colour?: string }> = ({ text, from, size, top, width, colour = "#fff" }) => {
  const f = useCurrentFrame(), k = out(at(f, from, from + 24));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, height: size * 1.16, overflow: "hidden", textAlign: "center", fontFamily: "Archivo", fontSize: size, lineHeight: 1.08, letterSpacing: "-0.05em", fontWeight: 300 + 550 * k, fontStretch: `${mix(62, width, k)}%`, color: colour }}>
      <div style={{ transform: `translateY(${(1 - k) * 110}%)` }}>{text}</div>
    </div>
  );
};

const Showreel: React.FC = () => (
  <AbsoluteFill style={{ background: "#0c0c0c" }}>
    <Audio src={staticFile("showreel.m4a")} />
    {cuts.map((c) => <Sequence key={c.film} from={c.from} durationInFrames={c.long}><Shot cut={c} /></Sequence>)}
    <Sequence from={WALL}><Wall /></Sequence>
    <Words text="Framotion" from={NAME} size={292} top={330} width={125} />
    <Words text="Made by agents. Checked. Ready." from={NAME + 10} size={76} top={676} width={100} colour="#1fce7a" />
  </AbsoluteFill>
);

registerRoot(() => <Composition id="Showreel" component={Showreel} durationInFrames={LAST} fps={30} width={1920} height={1080} />);
