// Shared by all films: the typeface, a few curves and two ways to move words.
import React from "react";
import { cancelRender, continueRender, delayRender, Easing, interpolate, staticFile, useCurrentFrame } from "remotion";

const wait = delayRender("typeface");
new FontFace("Archivo", `url(${staticFile("archivo.woff2")})`, { weight: "100 900", stretch: "62% 125%" })
  .load()
  .then((f) => {
    (document.fonts as unknown as Set<FontFace>).add(f);
    continueRender(wait);
  })
  .catch(cancelRender);

export const FONT = "Archivo, sans-serif";
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.76, 0, 0.24, 1);
export const into = Easing.bezier(0.7, 0, 0.84, 0);

/** From one value to another between two frames, and still outside them. */
export const go = (frame: number, [a, b]: [number, number], [from, to]: [number, number], easing = out) =>
  interpolate(frame, [a, b], [from, to], { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/** The type size for words that people change: `size`, or smaller when the longest line would be wider than `room`. `wide` is about how many em one letter takes. */
export const fit = (lines: string | string[], size: number, room: number, wide: number) => Math.min(size, room / (Math.max(1, ...[lines].flat().map((l) => [...l].length)) * wide));

/** Words that rise out of a line, one after the other, and leave the same way. */
export const Rise: React.FC<{ text: string; from: number; to?: number; step?: number; style?: React.CSSProperties }> = ({ text, from, to = 1e6, step = 3, style }) => {
  const f = useCurrentFrame();
  if (f < from || f > to + 14) return null;
  return (
    <div style={{ fontFamily: FONT, fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 0.96, ...style }}>
      {text.split(" ").map((w, i) => (
        <span key={i} style={{ display: "inline-block", overflow: "hidden", padding: "0.06em 0.05em 0.14em", margin: "-0.06em -0.05em -0.14em", marginRight: "0.17em", verticalAlign: "top" }}>
          <span style={{ display: "inline-block", transform: `translateY(${go(f, [from + i * step, from + i * step + 16], [115, 0]) - go(f, [to + i, to + i + 10], [0, 115], into)}%)` }}>{w}</span>
        </span>
      ))}
    </div>
  );
};
