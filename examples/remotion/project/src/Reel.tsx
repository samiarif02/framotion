// A tall reel: a promise, three tips, an ending. Each tip has its own picture and its own way to arrive.
// Change the words and colours here. The transitions are ordinary Remotion presentations: reuse them in other films.
import { linearTiming, TransitionPresentation, TransitionPresentationComponentProps, TransitionSeries } from "@remotion/transitions";
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { FONT, go, inOut, into, out, Rise } from "./kit";

const film = {
  hook: ["Before", "you", "post"],
  tips: ["Listen to all of it", "Move in the first second", "Read it out loud"],
  gap: "1.2 s of nothing",
  wrong: ["Lau", "", "ching"],
  right: "n",
  after: "today",
  end: ["Now", "post it"],
  blue: "#1f3dff",
  orange: "#ff6b1a",
  mint: "#b9f2d0",
  ink: "#0d0d12",
  white: "#ffffff",
};

/** The next scene opens out of a point, like looking through a hole. */
const Iris: React.FC<TransitionPresentationComponentProps<{ x: number; y: number }>> = ({ children, presentationProgress: p, presentationDirection: d, passedProps: { x, y } }) =>
  <AbsoluteFill style={d === "entering" ? { clipPath: `circle(${into(p) * 125}% at ${x}% ${y}%)` } : { transform: `scale(${1 + into(p) * 2.4})`, transformOrigin: `${x}% ${y}%` }}>{children}</AbsoluteFill>;

/** Both scenes hang on one strip that is pulled up, and stretch with the speed. */
const Pull: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({ children, presentationProgress: p, presentationDirection: d }) => {
  const y = inOut(p), speed = Math.sin(p * Math.PI);
  return <AbsoluteFill style={{ transform: `translateY(${(d === "entering" ? 1 - y : -y) * 100}%) scaleY(${1 + speed * 0.12})` }}>{children}</AbsoluteFill>;
};

/** Slats that turn over one after the other. */
const Slats: React.FC<TransitionPresentationComponentProps<{ n: number }>> = ({ children, presentationProgress: p, presentationDirection: d, passedProps: { n } }) => {
  if (d === "exiting") return <AbsoluteFill>{children}</AbsoluteFill>;
  const at = Array.from({ length: n }, (_, i) => out(Math.min(1, Math.max(0, p * 1.8 - (i / n) * 0.8))));
  const shape = at.flatMap((k, i) => [`${(i / n) * 100}% ${(1 - k) * 100}%`, `${((i + 1) / n) * 100 + 0.1}% ${(1 - k) * 100}%`]);
  return <AbsoluteFill style={{ clipPath: `polygon(0% 100%, ${shape.join(", ")}, 100% 100%)` }}>{children}</AbsoluteFill>;
};

const iris = (x: number, y: number): TransitionPresentation<{ x: number; y: number }> => ({ component: Iris, props: { x, y } });
const pull = (): TransitionPresentation<Record<string, never>> => ({ component: Pull, props: {} });
const slats = (n: number): TransitionPresentation<{ n: number }> => ({ component: Slats, props: { n } });

/** A line that is as wide as the picture and as heavy as its moment: the typeface itself moves. */
const Wide: React.FC<{ text: string; at: number; size: number; top: number; from?: number; colour?: string }> = ({ text, at, size, top, from = 62, colour }) => {
  const f = useCurrentFrame(), k = go(f, [at, at + 20], [0, 1]);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top, height: size, overflow: "hidden", color: colour }}>
      <div style={{ fontSize: size, lineHeight: 0.92, fontWeight: 200 + 650 * k, fontStretch: `${from + (112 - from) * k}%`, letterSpacing: "-0.055em", transform: `translateY(${(1 - k) * 105}%)`, whiteSpace: "nowrap" }}>{text}</div>
    </div>
  );
};

const Ground: React.FC<{ colour: string; ink: string; children: React.ReactNode }> = ({ colour, ink, children }) => <AbsoluteFill style={{ background: colour, color: ink, fontFamily: FONT }}>{children}</AbsoluteFill>;

const Tip: React.FC<{ n: number; colour?: string }> = ({ n, colour }) => {
  const f = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 66, top: 250, fontSize: 340, fontWeight: 850, fontStretch: "125%", letterSpacing: "-0.06em", lineHeight: 0.75, color: colour, transform: `translateX(${go(f, [4, 26], [-520, 0])}px)` }}>{n + 1}</div>
      <Rise text={film.tips[n]} from={14} style={{ position: "absolute", left: 66, top: 560, width: 880, fontSize: 142, color: colour }} />
    </>
  );
};

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Ground colour={film.blue} ink={film.white}>
      <Wide text={film.hook[0]} at={-12} size={270} top={420} />
      <Wide text={film.hook[1]} at={-4} size={385} top={700} />
      <Wide text={film.hook[2]} at={6} size={385} top={1080} colour={film.orange} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 26, width: `${go(f, [0, 60], [0, 100], (t) => t)}%`, background: film.white }} />
    </Ground>
  );
};

/** The sound stops, and the line lies flat until it comes back. */
const Listen: React.FC = () => {
  const f = useCurrentFrame(), n = 25;
  const quiet = go(f, [30, 34], [0, 1]) - go(f, [66, 70], [0, 1]);
  return (
    <Ground colour={film.orange} ink={film.ink}>
      <Tip n={0} />
      {Array.from({ length: n }, (_, i) => {
        const loud = 70 + 330 * Math.abs(Math.sin(i * 1.7 + f * 0.31) * Math.cos(i * 0.6 - f * 0.17)), mid = Math.abs(i - 12) < 7 ? quiet : 0;
        return <div key={i} style={{ position: "absolute", left: 66 + i * 38.2, top: 1330 - (loud * (1 - mid) + 14) / 2, width: 24, height: loud * (1 - mid) + 14, borderRadius: 12, background: mid > 0.5 ? film.white : film.ink }} />;
      })}
      <Rise text={film.gap} from={36} to={52} style={{ position: "absolute", left: 0, width: "100%", textAlign: "center", top: 1364, fontSize: 60, color: film.white }} />
    </Ground>
  );
};

/** A feed that rushes past. The only card that moves makes the thumb stop. */
const Feed: React.FC = () => {
  const f = useCurrentFrame();
  const y = go(f, [6, 48], [0, 3 * 780], (t) => 1 - Math.pow(1 - t, 3)), live = go(f, [44, 60], [0, 1]);
  return (
    <Ground colour={film.mint} ink={film.ink}>
      <div style={{ position: "absolute", right: 66, top: 960, width: 560, height: 960, overflow: "hidden", borderRadius: "60px 60px 0 0", background: film.ink }}>
        {[0, 1, 2, 3].map((i) => {
          const last = i === 3;
          return (
            <div key={i} style={{ position: "absolute", left: 24, right: 24, top: 24 + i * 780 - y, height: 740, borderRadius: 40, background: last ? film.blue : ["#c9ccd6", "#dadce3", "#b7bbc8"][i], overflow: "hidden" }}>
              {last ? Array.from({ length: 5 }, (_, k) => <div key={k} style={{ position: "absolute", left: "50%", top: "46%", width: 150 + k * 130, height: 150 + k * 130, margin: `${-(75 + k * 65)}px 0 0 ${-(75 + k * 65)}px`, borderRadius: "50%", border: `34px solid ${k % 2 ? film.white : film.orange}`, boxSizing: "border-box", transform: `scale(${live * (1 + 0.09 * Math.sin(f * 0.35 - k * 0.8))})` }} />)
                : <div style={{ position: "absolute", left: 40, bottom: 44, width: 300, height: 34, borderRadius: 17, background: "#fff" }} />}
            </div>
          );
        })}
      </div>
      <Tip n={1} />
    </Ground>
  );
};

/** A letter is missing. The others make room and it drops in. */
const Read: React.FC = () => {
  const f = useCurrentFrame(), gap = go(f, [44, 58], [0, 1], inOut), fall = go(f, [50, 62], [-900, 0], into), hit = f > 62 ? Math.exp(-(f - 62) / 5) * Math.sin((f - 62) * 0.9) * 26 : 0;
  const under = go(f, [20, 34], [0, 1]) - go(f, [44, 50], [0, 1], into);
  return (
    <Ground colour={film.ink} ink={film.white}>
      <Tip n={2} />
      <div style={{ position: "absolute", left: 66, top: 1110, fontSize: 184, fontWeight: 850, letterSpacing: "-0.055em", lineHeight: 1.18, whiteSpace: "nowrap", transform: `translateY(${hit}px)` }}>
        <span style={{ display: "inline-block" }}>{film.wrong[0]}</span>
        <span style={{ display: "inline-block", width: 99 * gap, verticalAlign: "top" }}><span style={{ display: "inline-block", color: film.orange, transform: `translateY(${fall - hit}px)`, opacity: f > 48 ? 1 : 0 }}>{film.right}</span></span>
        <span style={{ display: "inline-block" }}>{film.wrong[2]}</span>
        <svg width={420} height={50} viewBox="0 0 420 50" style={{ position: "absolute", left: 168, top: 196 }}><path d="M5 25 q 26 -36 52 0 t 52 0 t 52 0 t 52 0 t 52 0 t 52 0" pathLength={1} strokeDasharray={`${under} 2`} opacity={under > 0.01 ? 1 : 0} fill="none" stroke="#ff4a4a" strokeWidth={13} strokeLinecap="round" /></svg>
        <div>{film.after}</div>
      </div>
    </Ground>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame(), press = go(f, [30, 34], [0, 1], into) - go(f, [35, 48], [0, 1]), ring = go(f, [34, 66], [0, 1]);
  return (
    <Ground colour={film.blue} ink={film.white}>
      <Wide text={film.end[0]} at={2} size={375} top={510} />
      <div style={{ position: "absolute", left: 66, top: 960, width: 948, height: 330, borderRadius: 165, border: `16px solid ${film.orange}`, boxSizing: "border-box", transform: `scale(${1 + ring * 0.9}, ${1 + ring * 1.6})`, opacity: f > 34 ? 1 - ring : 0 }} />
      <div style={{ position: "absolute", left: 66, top: 960, width: 948, height: 330, borderRadius: 165, background: film.orange, color: film.ink, display: "grid", placeItems: "center", fontSize: 196, fontWeight: 850, letterSpacing: "-0.055em", paddingBottom: 22, boxSizing: "border-box", transform: `scale(${go(f, [10, 28], [0, 1]) * (1 - press * 0.09)}) rotate(${Math.sin(f * 0.12) * 1.2}deg)` }}>{film.end[1]}</div>
    </Ground>
  );
};

export const Reel: React.FC = () => (
  <AbsoluteFill style={{ background: film.blue }}>
    <Audio src={staticFile("reel.m4a")} />
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={66}><Hook /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={iris(43, 65)} timing={linearTiming({ durationInFrames: 18 })} />
      <TransitionSeries.Sequence durationInFrames={96}><Listen /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={pull()} timing={linearTiming({ durationInFrames: 18 })} />
      <TransitionSeries.Sequence durationInFrames={96}><Feed /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slats(6)} timing={linearTiming({ durationInFrames: 22 })} />
      <TransitionSeries.Sequence durationInFrames={98}><Read /></TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={iris(52, 63)} timing={linearTiming({ durationInFrames: 18 })} />
      <TransitionSeries.Sequence durationInFrames={80}><End /></TransitionSeries.Sequence>
    </TransitionSeries>
  </AbsoluteFill>
);
