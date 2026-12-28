import React from "react";
import { Shutter } from "./Shutter";
import { AbsoluteFill, Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

import * as Again from "./Again";
import * as Board from "./Board";
import * as Can from "./Can";
import * as Knock from "./Knock";
import * as Linger from "./Linger";
import * as Lull from "./Lull";
import * as Oomph from "./Oomph";
import * as Short from "./Short";
import * as Trailer from "./Trailer";

type Film = { default: React.FC; size: { durationInFrames: number; fps: number; width: number; height: number } };
const films: Record<string, Film> = { Again, Board, Can, Knock, Linger, Lull, Oomph, Short, Trailer };
// Films of your own: `framotion new my-film nudge` puts a copy of a film here as my-film.film.tsx.
const own = (require as unknown as { context: (dir: string, deep: boolean, name: RegExp) => ((k: string) => Film) & { keys: () => string[] } }).context("./", false, /\.film\.tsx$/);
own.keys().forEach((k) => { films[k.slice(2, -".film.tsx".length)] = own(k); });

const Tea: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fill = interpolate(frame, [0, durationInFrames - 1], [0.1, 0.96]);
  const lift = spring({ frame, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: "#ffd23f", color: "#14213d", fontFamily: "Helvetica, Arial, sans-serif" }}>
      <h1 style={{ position: "absolute", left: 80, top: 60, width: 920, fontSize: 190, lineHeight: 0.95, letterSpacing: "-0.05em" }}>
        Tea in four minutes
      </h1>
      <div style={{ position: "absolute", left: 190, bottom: 140 - 200 * (1 - lift), width: 700, height: 860, background: "#fff", borderRadius: "30px 30px 200px 200px", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 700, height: 860 * fill, background: "#ee4266" }} />
      </div>
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <>
    <Composition id="Shutter" component={Shutter} width={1920} height={1080} fps={30} durationInFrames={4} />
    <Composition id="Tea" component={Tea} durationInFrames={120} fps={30} width={1080} height={1920} />
    {Object.entries(films).map(([id, f]) => <Composition key={id} id={id} component={f.default} {...f.size} />)}
  </>
);
