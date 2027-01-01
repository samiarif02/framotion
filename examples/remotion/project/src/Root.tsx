import React from "react";
import { AbsoluteFill, Composition, Folder, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

import * as Again from "./Again";
import * as Board from "./Board";
import * as Can from "./Can";
import * as Dorly from "./Dorly";
import * as Kevin from "./Kevin";
import * as Knock from "./Knock";
import * as Linger from "./Linger";
import * as Lull from "./Lull";
import { MOVES, moveSize } from "./Singles";
import * as Oomph from "./Oomph";
import * as Parcel from "./Parcel";
import * as Pawn from "./Pawn";
import * as Short from "./Short";
import * as Still from "./Still";
import * as Trailer from "./Trailer";

type Film = { default: React.FC; size: { durationInFrames: number; fps: number; width: number; height: number } };
const films: Record<string, Film> = { Again, Board, Can, Dorly, Kevin, Knock, Linger, Lull, Oomph, Parcel, Pawn, Short, Still, Trailer };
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
    <Composition id="Tea" component={Tea} durationInFrames={120} fps={30} width={1080} height={1920} />
    {Object.entries(films).map(([id, f]) => <Composition key={id} id={id} component={f.default} {...f.size} />)}
    <Folder name="moves">{Object.entries(MOVES).map(([id, M]) => <Composition key={id} id={`move-${id}`} component={M} {...moveSize} />)}</Folder>
  </>
);
