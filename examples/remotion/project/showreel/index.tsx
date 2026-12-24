// The film at the top of framotion.vercel.app. Not part of the templates: it needs all 22 finished films.
//   npx remotion render showreel/index.tsx Showreel out.mp4 --public-dir=<folder with the films and showreel.m4a>
import React from "react";
import { AbsoluteFill, Audio, Composition, continueRender, delayRender, Loop, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import list from "../../../../templates/index.json";

const font = delayRender("typeface");
new FontFace("Archivo", `url(${staticFile("archivo.woff2")})`, { weight: "100 900", stretch: "62% 125%" }).load().then((f) => {
  (document.fonts as unknown as Set<FontFace>).add(f);
  continueRender(font);
});

const films = Object.fromEntries(list.map((t) => [t.name, t]));
const ROWS = [
  ["planet-reveal", "price-of-the-day", "article-highlight", "travel-product"],
  ["data-chart", "event-invite", "remotion-launch", "number-of-the-week"],
  ["product-turntable", "remotion-keyboard", "remotion-reel", "product-demo-3d", "kinetic-type"],
  ["map-route", "app-launch", "logo-sting", "customer-quote"],
  ["outdoor-opening", "release-notes", "film-title", "product-demo"],
  ["night-event"],
];
ROWS[4].push(...ROWS.pop()!);
const H = 300, GAP = 24;

type Tile = { name: string; x: number; y: number; w: number };
const tiles: Tile[] = ROWS.flatMap((row, r) => {
  const w = row.map((n) => (H * films[n].width) / films[n].height), all = w.reduce((a, b) => a + b + GAP, -GAP);
  let x = -all / 2;
  return row.map((name, i) => {
    const t = { name, x: x + w[i] / 2, y: (r - 2) * (H + GAP), w: w[i] };
    x += w[i] + GAP;
    return t;
  });
});
const tile = (n: string) => tiles.find((t) => t.name === n)!;

// Where the camera stops: the film, from when to when, and the moment of that film on arrival.
const stops = [
  { name: "remotion-keyboard", from: 0, to: 50, at: 4 },
  { name: "remotion-launch", from: 78, to: 116, at: 78 },
  { name: "product-demo-3d", from: 144, to: 176, at: 128 },
  { name: "remotion-reel", from: 200, to: 232, at: 44 },
  { name: "logo-sting", from: 258, to: 288, at: 30 },
  { name: "map-route", from: 314, to: 344, at: 150 },
  { name: "film-title", from: 370, to: 400, at: 118 },
];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);
const out = (t: number) => 1 - (1 - t) ** 4;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const view = (n: string) => {
  const t = tile(n);
  // Wide films fill the picture. Tall ones fill its height, with their neighbours beside them.
  return { x: t.x, y: t.y, s: t.w > H ? Math.max(1920 / t.w, 1080 / H) : 1080 / H };
};
const whole = { x: 0, y: 0, s: 0.655 };

const camera = (f: number) => {
  const legs = [...stops.map((s) => ({ ...s, v: view(s.name) })), { from: 444, to: 999, v: whole }];
  const i = legs.findIndex((l) => f < l.to), now = legs[i], before = legs[i - 1];
  if (!before || f >= now.from) return { ...now.v, s: now.v.s * (now.v === whole ? 1 + (f - 444) * 0.0007 : 1), rx: 0, ry: 0 };
  const p = (f - before.to) / (now.from - before.to), k = inOut(p), hill = Math.sin(p * Math.PI);
  const last = now.v === whole;
  return {
    x: mix(before.v.x, now.v.x, k), y: mix(before.v.y, now.v.y, k),
    s: Math.exp(mix(Math.log(before.v.s), Math.log(now.v.s), k)) * (last ? 1 : 1 - 0.56 * hill),
    ry: Math.sign(now.v.x - before.v.x || 1) * -17 * hill * (last ? 0.6 : 1), rx: (now.v.y - before.v.y > 0 ? -1 : 1) * 9 * hill,
  };
};

const Film: React.FC<{ t: Tile; order: number }> = ({ t, order }) => {
  const f = useCurrentFrame(), length = Math.floor((films[t.name].ms / 1000) * 30) - 2, stop = stops.find((s) => s.name === t.name);
  const offset = stop ? (((stop.at - stop.from) % length) + length) % length : (order * 47) % length;
  const tick = out(clamp((f - 446 - order * 1.6) / 12)), size = 74;
  return (
    <div style={{ position: "absolute", left: t.x - t.w / 2, top: t.y - H / 2, width: t.w, height: H, overflow: "hidden", background: "#242424" }}>
      <Sequence from={-offset} layout="none">
        <Loop durationInFrames={length} layout="none"><OffthreadVideo muted src={staticFile(`${t.name}.mp4`)} style={{ width: "100%", height: "100%", display: "block" }} /></Loop>
      </Sequence>
      {tick > 0 ? (
        <div style={{ position: "absolute", right: 14, bottom: 14, width: size, height: size, borderRadius: size, background: "#1fce7a", transform: `scale(${tick})`, display: "grid", placeItems: "center" }}>
          <svg width={44} height={44} viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#0c0c0c" strokeWidth={4} pathLength={1} strokeDasharray={`${clamp((tick - 0.4) / 0.6)} 2`} /></svg>
        </div>
      ) : null}
    </div>
  );
};

const Words: React.FC<{ text: string; from: number; size: number; top: number; width: number; colour?: string }> = ({ text, from, size, top, width, colour = "#fff" }) => {
  const f = useCurrentFrame(), k = out(clamp((f - from) / 24));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, height: size * 1.16, overflow: "hidden", textAlign: "center", fontFamily: "Archivo", fontSize: size, lineHeight: 1.08, letterSpacing: "-0.05em", fontWeight: 300 + 550 * k, fontStretch: `${mix(62, width, k)}%`, color: colour }}>
      <div style={{ transform: `translateY(${(1 - k) * 110}%)` }}>{text}</div>
    </div>
  );
};

const Showreel: React.FC = () => {
  const f = useCurrentFrame(), c = camera(f), dim = inOut(clamp((f - 482) / 18));
  // Films far outside the picture are not drawn, which keeps the render quick.
  const seen = tiles.map((t, i) => ({ t, i })).filter(({ t }) => Math.abs(t.x - c.x) - t.w / 2 < 1500 / c.s && Math.abs(t.y - c.y) - H / 2 < 1000 / c.s);
  return (
    <AbsoluteFill style={{ background: "#0c0c0c", perspective: 2000, overflow: "hidden" }}>
      <Audio src={staticFile("showreel.m4a")} />
      <div style={{ position: "absolute", left: 960, top: 540, transform: `rotateX(${c.rx}deg) rotateY(${c.ry}deg) scale(${c.s}) translate(${-c.x}px, ${-c.y}px)`, filter: dim ? `brightness(${1 - dim * 0.78})` : undefined }}>
        {seen.map(({ t, i }) => <Film key={t.name} t={t} order={i} />)}
      </div>
      {f > 482 ? <><Words text="Framotion" from={486} size={292} top={330} width={125} /><Words text="Made by agents. Checked. Ready." from={496} size={76} top={676} width={100} colour="#1fce7a" /></> : null}
    </AbsoluteFill>
  );
};

registerRoot(() => <Composition id="Showreel" component={Showreel} durationInFrames={570} fps={30} width={1920} height={1080} />);
