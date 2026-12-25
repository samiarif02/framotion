import React from "react";
import { AbsoluteFill, Composition, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

import { Balloon3D } from "./Balloon";
import { CanFilm } from "./Can";
import { Dominoes } from "./Dominoes";
import { Keyboard } from "./Keyboard";
import { Launch } from "./Launch";
import { PhoneFilm } from "./Phone";
import { Liftoff } from "./Liftoff";
import { Knock } from "./Knock";
import { Linger } from "./Linger";
import { Lull } from "./Lull";
import { Reel } from "./Reel";
import { Trailer } from "./Trailer";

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
    <Composition id="Keyboard" component={Keyboard} durationInFrames={280} fps={30} width={1920} height={1080} />
    <Composition id="Launch" component={Launch} durationInFrames={330} fps={30} width={1920} height={1080} />
    <Composition id="Reel" component={Reel} durationInFrames={360} fps={30} width={1080} height={1920} />
    <Composition id="Dominoes" component={Dominoes} durationInFrames={330} fps={30} width={1920} height={1080} />
    <Composition id="Balloon" component={Balloon3D} durationInFrames={165} fps={30} width={1920} height={1080} />
    <Composition id="Phone" component={PhoneFilm} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="Trailer" component={Trailer} durationInFrames={348} fps={30} width={1920} height={1080} />
    <Composition id="Can" component={CanFilm} durationInFrames={306} fps={30} width={1080} height={1920} />
    <Composition id="Liftoff" component={Liftoff} durationInFrames={312} fps={30} width={1080} height={1920} />
    <Composition id="Lull" component={Lull} durationInFrames={500} fps={30} width={1920} height={1080} />
    <Composition id="Linger" component={Linger} durationInFrames={550} fps={30} width={1080} height={1920} />
    <Composition id="Knock" component={Knock} durationInFrames={510} fps={30} width={1080} height={1920} />
  </>
);
