// A flat film that shows the moves and says their names: one box, and everything that can happen to it. All of them are in moves.tsx.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { FONT, go, inOut, into, out } from "./kit";
import { Burst, Change, Cloth, colour, Count, css, deal, dock, drop, hop, land, Link, orbit, pick, pop, Pose, Ring, Ripple, rise, Say, shake, slam, Smear, Sweep, sway, Tap, type Heard } from "./moves";
import words from "./parcel.json";

const heard = words as unknown as Heard, W = 1080, H = 1920, CX = 540, CY = 760;
const INK = "#14101f", RED = "#ff4f2e", BLUE = "#2440f0", SKY = "#a8d8ff", PLUM = "#4a1242", MINT = "#39d9a0", SUN = "#ffc21a", PAPER = "#eef1f7";
const say = ["This is a box.", "Nobody looks twice at a box.", "So, *unveil* it,", "*slam* a label on,", "*flip* it, and it's a phone.", "*Dive* in.", "*Tap.*", "*Whip* down the list.", "*Deal* one to everybody", "and *colour* them in.", "*Pick* out the one who's still waiting.", "*Drop* them a message", "and *burst.*", "*Stack* it up.", "*Link* them together.", "Now let it all *orbit.*", "Same box,", "but you looked *twice.*"];
/** The frame in which word number `n` with this text is said. */
const hit = (w: string, n = 0) => Math.round(heard.filter(([x]) => x.toLowerCase().replace(/\W/g, "") === w)[n][1] * 30);
const UNVEIL = hit("unveil") + 5, SLAM = hit("slam") + 5, FLIP = hit("flip") + 6, DIVE = hit("dive") + 6, TAP = hit("tap") + 4, WHIP = hit("whip") + 6, DEAL = hit("deal") + 5, COL = hit("colour") + 3, PICK = hit("pick") + 5, DROP = hit("drop") + 7, BURST = hit("burst") + 4, STACK = hit("stack") + 2, LINK = hit("link") + 2, ORBIT = hit("together") + 13, SAME = hit("same") - 1, TWICE = hit("twice", 1) + 3, END = TWICE + 56;

// ---------------------------------------------------------------- things that are drawn
/** The box. `open` lifts its lid, `label` is how the label lies on it. */
export const Box: React.FC<{ s?: number; open?: number; label?: Pose | null; text?: [string, string, string]; mark?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({ s = 1, open = 0, label = still, text = ["LOOK TWICE", "To: everybody", "9 Any Street"], mark = RED, style, children }) => {
  const lid = (k: number) => 84 - 176 * k;
  return <div style={{ position: "absolute", width: 0, height: 0, ...style }}><div style={{ position: "absolute", left: -250 * s, top: -250 * s, width: 500 * s, height: 500 * s }}>
    <svg viewBox="0 0 500 500" width={500 * s} height={500 * s} style={{ position: "absolute", overflow: "visible" }}>
      <ellipse cx={250} cy={478} rx={262} ry={26} fill="#000" opacity={0.28} style={{ filter: "blur(12px)" }} />
      <path d="M20 104 L84 20 H416 L480 104Z" fill={open > 0.02 ? "#3a2413" : "#efbf86"} />
      {open > 0.02 ? <><path d="M84 20 H416 L400 60 H100Z" fill="#6d4727" />
        <path d={`M84 20 L20 104 L${-96 * open + 20 * (1 - open)} ${60 - 30 * open} L${-20 * open + 84 * (1 - open)} ${-20 * open + 20 * (1 - open)}Z`} fill="#dca467" /><path d={`M416 20 L480 104 L${596 * open + 480 * (1 - open)} ${60 - 30 * open} L${520 * open + 416 * (1 - open)} ${-20 * open + 20 * (1 - open)}Z`} fill="#c98f52" />
        <path d={`M84 20 H416 L${416 + 10 * open} ${20 - 92 * open} H${84 - 10 * open}Z`} fill="#e7b377" /></> : <path d="M214 20 H286 L292 104 H208Z" fill="#f8dcb4" opacity={0.85} />}
      {children}
      <rect x={20} y={104} width={460} height={370} fill="#d99e60" /><rect x={20} y={104} width={460} height={370} fill="url(#boxshade)" />
      <defs><linearGradient id="boxshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#5a2c08" stopOpacity=".34" /></linearGradient></defs>
      <rect x={20} y={104} width={460} height={5} fill="#fff" opacity={0.35} />
      {open > 0.02 ? <path d={`M20 104 H480 L${480 + 8 * open} ${104 + lid(0) * open} H${20 - 8 * open}Z`} fill="#e9b679" stroke="#b47a3f" strokeWidth={2} /> : <path d="M208 104 H292 V196 L281 190 L271 197 L260 190 L250 197 L239 190 L229 197 L218 190 L208 196Z" fill="#f8dcb4" opacity={0.9} />}
      <g stroke="#7a4a1e" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.75}><path d="M62 434 V398 M50 409 L62 396 L74 409 M100 434 V398 M88 409 L100 396 L112 409 M48 444 H114" /></g>
    </svg>
    {label ? <div style={{ position: "absolute", left: 218 * s, top: 226 * s, width: 224 * s, height: 190 * s, ...css(label) }}><svg viewBox="0 0 224 190" width={224 * s} height={190 * s} style={{ overflow: "visible", filter: "drop-shadow(0 3px 4px rgba(60,25,0,.35))" }}>
      <rect width={224} height={190} rx={5} fill="#fff" /><rect width={224} height={42} rx={5} fill={mark} /><rect y={30} width={224} height={12} fill={mark} />
      <text x={16} y={31} fontFamily={FONT} fontWeight={800} fontSize={26} letterSpacing="-0.6" fill="#fff">{text[0]}</text>
      <text x={16} y={74} fontFamily={FONT} fontWeight={700} fontSize={23} letterSpacing="-0.5" fill={INK}>{text[1]}</text><text x={16} y={99} fontFamily={FONT} fontWeight={500} fontSize={18} fill="#6b6877">{text[2]}</text>
      {Array.from({ length: 34 }, (_, i) => <rect key={i} x={16 + i * 5.7} y={116} width={[2, 4, 1.5, 3][(i * 7) % 4]} height={56} fill={INK} />)}
    </svg></div> : null}
  </div></div>;
};
const still: Pose = { x: 0, y: 0, scale: 1, turn: 2.4, opacity: 1 };

type Who = { skin: string; hair: string; shirt: string; ground: string; cut: "bun" | "short" | "long" | "curls" | "bald" | "bob" | "scarf" | "cap" };
const PEOPLE: Who[] = [
  { skin: "#f3c19b", hair: "#b5371e", shirt: "#1fa58a", ground: "#ffd7c2", cut: "bun" }, { skin: "#8a5233", hair: "#1d1216", shirt: "#ffc21a", ground: "#c9f2dd", cut: "short" },
  { skin: "#e8ab7c", hair: "#2a1a1c", shirt: "#ff5b3a", ground: "#d6e4ff", cut: "long" }, { skin: "#6b3d28", hair: "#22131a", shirt: "#3a5bff", ground: "#ffe08a", cut: "curls" },
  { skin: "#f0bd96", hair: "#7a4a2a", shirt: "#6a35c9", ground: "#ffd0e0", cut: "bald" }, { skin: "#d99a6c", hair: "#0f0d14", shirt: "#14101f", ground: "#bfe8ff", cut: "bob" },
  { skin: "#c98a5e", hair: "#16756b", shirt: "#0f5a53", ground: "#ffe6c0", cut: "scarf" }, { skin: "#f6c9a8", hair: "#d9a036", shirt: "#e23a6e", ground: "#cfd4ff", cut: "cap" },
];
/** Head and shoulders, 200 wide, the middle of the face at 0, 0. For a window, a door, a car. */
export const Bust: React.FC<{ n: number; mood?: number; look?: number }> = ({ n, mood = 0.6, look = 0 }) => {
  const p = PEOPLE[n % PEOPLE.length], f = useCurrentFrame(), blink = (f + n * 37) % 92 < 4 ? 0.12 : 1, dark = "#1b1118";
  return <>
      {p.cut === "long" ? <path d="M-54 -14 C-60 -82 60 -82 54 -14 L64 84 H-64Z" fill={p.hair} /> : p.cut === "curls" ? [[-44, -34], [-54, -6], [44, -34], [54, -6], [0, -62], [-26, -54], [26, -54], [-48, 18], [48, 18]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={25} fill={p.hair} />) : p.cut === "bob" ? <path d="M-56 34 C-68 -84 68 -84 56 34Z" fill={p.hair} /> : p.cut === "bun" ? <circle cy={-70} r={22} fill={p.hair} /> : p.cut === "scarf" ? <path d="M-58 60 C-76 -92 76 -92 58 60Z" fill={p.hair} /> : null}
      <path d="M-74 112 C-70 52 -34 50 0 50 C34 50 70 52 74 112Z" fill={p.shirt} /><path d="M-17 22 H17 V52 C10 66 -10 66 -17 52Z" fill={p.skin} /><path d="M-17 38 C-6 48 8 48 17 36 V44 C6 56 -8 56 -17 46Z" fill="#000" opacity={0.14} />
      <circle cx={-42} cy={-2} r={9} fill={p.skin} /><circle cx={42} cy={-2} r={9} fill={p.skin} /><path d="M-41 -14 C-41 -62 41 -62 41 -14 C41 22 22 41 0 41 C-22 41 -41 22 -41 -14Z" fill={p.skin} />
      {p.cut === "short" ? <path d="M-45 -10 C-52 -76 52 -76 45 -10 C38 -34 24 -40 0 -38 C-24 -40 -38 -34 -45 -10Z" fill={p.hair} /> : p.cut === "bun" ? <path d="M-45 -8 C-50 -78 50 -78 45 -8 C36 -40 6 -46 -12 -44 C-28 -38 -40 -28 -45 -8Z" fill={p.hair} /> : p.cut === "long" ? <path d="M-46 2 C-54 -76 54 -76 46 2 C40 -30 20 -48 -6 -48 C-20 -40 -40 -26 -46 2Z" fill={p.hair} /> : p.cut === "curls" ? [[-28, -44], [-6, -50], [18, -47], [34, -36]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={15} fill={p.hair} />) : p.cut === "bob" ? <path d="M-48 4 C-50 -72 50 -72 48 4 L41 -24 H-41Z" fill={p.hair} /> : p.cut === "scarf" ? <path d="M-50 20 C-58 -78 58 -78 50 20 C44 -40 20 -44 0 -44 C-20 -44 -44 -40 -50 20Z M-46 20 C-30 60 30 60 46 20 L58 74 H-58Z" fill={p.hair} /> : p.cut === "cap" ? <><path d="M-45 -20 C-48 -78 48 -78 45 -20Z" fill={p.shirt} /><path d="M-50 -24 H66 C66 -14 40 -16 -50 -16Z" fill="#a61f49" /></> : <path d="M-40 6 C-38 50 38 50 40 6 C34 24 20 20 0 20 C-20 20 -34 24 -40 6Z" fill={p.hair} />}
      <g fill={dark} transform={`translate(${look * 9} 0)`}><ellipse cx={-16} cy={-7} rx={4.6} ry={5.8 * blink} /><ellipse cx={16} cy={-7} rx={4.6} ry={5.8 * blink} /></g>
      <g transform={`translate(${look * 7} 0)`} stroke={dark} strokeWidth={3.4} strokeLinecap="round" fill="none"><path d={`M-24 ${-20 - mood * 1.5} Q-16 ${-24 - mood * 2} -9 ${-20 - (1 - mood) * 2.6}`} /><path d={`M24 ${-20 - mood * 1.5} Q16 ${-24 - mood * 2} 9 ${-20 - (1 - mood) * 2.6}`} />{mood > 0.8 ? null : <path d={`M-12 ${18 - mood * 3} Q0 ${18 + mood * 11} 12 ${18 - mood * 3}`} />}</g>
      {mood > 0.8 ? <path d="M-15 12 H15 C13 31 -13 31 -15 12Z" fill={dark} /> : null}{mood > 0.8 ? <path d="M-12 12 H12 V17 H-12Z" fill="#fff" /> : null}
  </>;
};
/** A person in a circle. `mood`: 1 smiles, -1 is sad. */
export const Face: React.FC<{ n: number; r: number; mood?: number; look?: number; style?: React.CSSProperties; rim?: string }> = ({ n, r, mood = 0.6, look = 0, style, rim = "#fff" }) => {
  const p = PEOPLE[n % PEOPLE.length], id = `f${n}${Math.round(r)}`;
  return <svg viewBox="-100 -100 200 200" width={2 * r} height={2 * r} style={{ position: "absolute", left: -r, top: -r, overflow: "visible", filter: "drop-shadow(0 12px 18px rgba(8,4,24,.34))", ...style }}>
    <clipPath id={id}><circle r={96} /></clipPath><circle r={100} fill={rim} /><g clipPath={`url(#${id})`}><circle r={96} fill={p.ground} />
      <Bust n={n} mood={mood} look={look} />
    </g></svg>;
};

const T: React.FC<{ x?: number; y?: number; s: number; w?: number; c?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ x = 0, y = 0, s, w = 600, c = INK, children, style }) => <div style={{ position: "absolute", left: x, top: y, fontFamily: FONT, fontSize: s, fontWeight: w, color: c, letterSpacing: "-0.03em", lineHeight: 1.1, whiteSpace: "nowrap", ...style }}>{children}</div>;
const STOPS = [["Today, 2:20 pm", "Your box", "On its way"], ["Maple Lane 4", "Emma", "2 stops away"], ["Harbour Row 11", "Mike", "3 stops away"], ["Station Road 7", "Sara", "5 stops away"], ["Mill Street 32", "John", "6 stops away"], ["Hill View 1", "Rosa", "8 stops away"], ["North Gate 18", "Omar", "9 stops away"], ["Park Side 25", "Lena", "11 stops away"], ["Old Market 3", "Ben", "12 stops away"], ["River Walk 9", "Nina", "14 stops away"], ["Any Street 9", "Sam", "Still waiting"]];
const ROW = 236;
/** The app, 1080 wide. `tap` is when its first row is pressed, `scroll` in pixels. */
export const App: React.FC<{ scroll?: number; on?: number }> = ({ scroll = 0, on = 1e6 }) => {
  const f = useCurrentFrame(), k = go(f, [on, on + 7], [0, 1]);
  return <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: PAPER, overflow: "hidden" }}><div style={{ position: "absolute", left: 0, top: -scroll, width: W }}>
    <T x={70} y={214} s={112} w={800}>Round 12</T><T x={74} y={350} s={46} w={500} c="#6c6f83">11 boxes, one van</T>
    <div style={{ position: "absolute", right: 70, top: 232, width: 120, height: 120, borderRadius: 60, background: SUN }}><svg viewBox="0 0 120 120"><path d="M24 44 H72 V80 H24Z M72 54 H88 L98 68 V80 H72Z" fill={INK} /><circle cx={42} cy={82} r={10} fill={INK} stroke={SUN} strokeWidth={5} /><circle cx={82} cy={82} r={10} fill={INK} stroke={SUN} strokeWidth={5} /></svg></div>
    {STOPS.map(([where, who, state], i) => { const me = i === 0, last = i === STOPS.length - 1, q = me ? k : 0; return <div key={i} style={{ position: "absolute", left: 50, top: 470 + i * ROW, width: 980, height: ROW - 26, borderRadius: 46, background: q ? `rgb(${255 - q * 219},${255 - q * 191},${255 - q * 15})` : "#fff", boxShadow: "0 8px 26px rgba(30,34,80,.08)", transform: me ? `scale(${1 - 0.035 * Math.exp(-((f - on) ** 2) / 8)})` : undefined }}>
      {me ? <div style={{ position: "absolute", left: 104, top: 108 }}><Box s={0.27} /></div> : <div style={{ position: "absolute", left: 104, top: 105, filter: last ? "grayscale(1)" : undefined }}><Face n={last ? 2 : i - 1 + (i > 2 ? 1 : 0)} r={66} mood={last ? -0.8 : 0.6} /></div>}
      <T x={200} y={48} s={58} w={760} c={q > 0.5 ? "#fff" : INK}>{who}</T><T x={200} y={120} s={40} w={500} c={q > 0.5 ? "#cfd6ff" : "#7a7d90"}>{where}</T>
      <div style={{ position: "absolute", right: 40, top: 70, height: 72, padding: "0 30px", borderRadius: 36, background: me ? (q > 0.5 ? "#fff" : "#e3f8ef") : last ? "#ffe3dc" : "#f0f2f8", display: "flex", alignItems: "center", fontFamily: FONT, fontSize: 36, fontWeight: 650, letterSpacing: "-0.03em", color: me ? (q > 0.5 ? BLUE : "#0e8f62") : last ? "#d2361a" : "#54576b" }}>{me && q > 0.5 ? "Tracking" : state}</div>
    </div>; })}
  </div></div>;
};
export const Phone: React.FC<{ w: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w, children, style }) => { const k = w / W; return <div style={{ position: "absolute", left: -w / 2 - 16, top: (-w * H) / W / 2 - 16, width: w + 32, height: (w * H) / W + 32, borderRadius: w * 0.17, background: "#0c0a12", boxShadow: "0 60px 90px rgba(10,4,20,.5), inset 0 0 0 3px #4a4658", ...style }}>
  <div style={{ position: "absolute", left: 16, top: 16, width: w, height: (w * H) / W, borderRadius: w * 0.14, overflow: "hidden" }}><div style={{ width: W, height: H, transformOrigin: "0 0", transform: `scale(${k})` }}>{children}</div></div><div style={{ position: "absolute", left: "50%", top: 32, width: w * 0.27, height: w * 0.07, marginLeft: -w * 0.135, borderRadius: w, background: "#0c0a12" }} /></div>; };
const At: React.FC<{ x: number; y: number; p?: Pose; children: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, p, children, style }) => <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, ...style }}><div style={p ? css(p) : undefined}>{children}</div></div>;
const Disc: React.FC<{ r: number; c: string; x?: number; y?: number }> = ({ r, c, x = CX, y = CY }) => <div style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: "50%", background: c }} />;
export const House: React.FC<{ c: string; roof: string; kind: number }> = ({ c, roof, kind }) => <svg viewBox="-90 -150 180 160" width={210} height={187} style={{ position: "absolute", left: -105, top: -175, overflow: "visible" }}><ellipse cy={3} rx={84} ry={9} fill="#0b2a55" opacity={0.25} />{kind === 1 ? <rect x={34} y={-136} width={17} height={42} fill={roof} /> : null}<path d={kind === 2 ? "M-52 0 V-120 H52 V0Z" : "M-66 0 V-78 H66 V0Z"} fill={c} /><path d={kind === 2 ? "M-60 -116 V-134 H60 V-116Z" : kind === 1 ? "M-80 -72 L0 -140 L80 -72Z" : "M-80 -70 L-50 -118 H50 L80 -70Z"} fill={roof} /><rect x={-14} y={-44} width={28} height={44} fill={roof} /><g fill="#fff6c9">{kind === 2 ? [[-36, -100], [12, -100], [-36, -66], [12, -66]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width={24} height={22} />) : <><rect x={-50} y={-56} width={24} height={24} /><rect x={26} y={-56} width={24} height={24} /></>}</g></svg>;

// ---------------------------------------------------------------- the scenes
const Start: React.FC = () => {
  const f = useCurrentFrame(), hitAt = shake(f, SLAM, 24), light = go(f, [UNVEIL - 2, UNVEIL + 12], [0, 1]), q = land(f, UNVEIL + 2, 18, 0.7), b = sway(f, 1, 5), cone = 0.55 + 0.45 * go(f, [0, 12], [0, 1]), jump = hop(f, 4, [[0, 0], [0, 0], [0, 0]], 11, 74), again = hop(f, UNVEIL - 34, [[0, 0], [0, 0]], 11, 60), j = { ...jump, y: jump.y + again.y, wide: (jump.wide ?? 1) * (again.wide ?? 1), high: (jump.high ?? 1) * (again.high ?? 1) }, near = 1.03 + 0.1 * go(f, [0, UNVEIL], [0, 1], inOut) - 0.1 * go(f, [UNVEIL, UNVEIL + 12], [0, 1]);
  return <AbsoluteFill style={{ background: INK, transform: `translate(${hitAt.x}px, ${hitAt.y}px) scale(${near})`, transformOrigin: `50% ${(CY / H) * 100}%` }}>
    <svg width={W} height={H} style={{ position: "absolute", opacity: (1 - light) * cone }}><defs><linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9c9ff" stopOpacity=".5" /><stop offset="1" stopColor="#d9c9ff" stopOpacity=".05" /></linearGradient></defs><path d={`M${470 + b.x * 3} -20 H${610 + b.x * 3} L${960 + b.x} 1085 H${120 + b.x}Z`} fill="url(#cone)" style={{ filter: "blur(16px)" }} /><ellipse cx={CX} cy={1086} rx={430} ry={62} fill="#cdb8ff" opacity={0.28} style={{ filter: "blur(10px)" }} /></svg>
    <Disc r={470 * q} c={RED} />
    <Ring at={UNVEIL + 4} x={CX} y={CY} r={506} long={SLAM - UNVEIL - 4} color="#fff" line={10} />
    <At x={CX} y={CY + 30} p={{ x: 0, y: 0, scale: (0.94 + 0.16 * q) * (1 + 0.012 * Math.sin(f * 0.07)), turn: b.turn * 0.6, opacity: f < UNVEIL - 3 ? 0 : 1, high: 1 - 0.1 * Math.exp(-Math.max(0, f - SLAM) / 3) * (f >= SLAM ? 1 : 0) }}><Box s={1.16} label={f < SLAM - 7 ? null : { ...slam(f, SLAM, 2.4) }} /></At>
    <At x={CX} y={1090} p={{ ...j, x: 0, turn: 3 * Math.sin(f * 0.9) * Math.exp(-(((f - 30) ** 2) / 40)) }}><Cloth at={UNVEIL} color={BLUE} style={{ left: -390, top: -730, width: 780, height: 800 }} /></At>
    <Passers at={34} />
    <Ripple at={SLAM} x={CX + 75} y={CY + 130} r={640} n={2} line={12} />
  </AbsoluteFill>;
};
const InPhone: React.FC = () => { const f = useCurrentFrame(), q = land(f, FLIP, 20, 0.7); return <AbsoluteFill style={{ background: INK }}><Disc r={470 - 34 * q} c={RED} /><Ripple at={FLIP + 1} x={CX} y={CY} r={760} n={3} />
  {[[150, 420, SUN], [930, 520, SKY], [140, 1040, MINT], [945, 1090, "#fff"]].map(([x, y, c], i) => <At key={i} x={x as number} y={y as number} p={pop(f, FLIP + 7 + i * 4)}><At x={0} y={0} p={sway(f, i * 3, 9)}><div style={{ position: "absolute", left: -70, top: -70, width: 140, height: 140, borderRadius: 38, background: c as string, boxShadow: "0 18px 34px rgba(0,0,0,.35)" }}><svg viewBox="0 0 140 140" fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round">{[<path key="a" d="M70 108 C40 76 42 36 70 34 C98 36 100 76 70 108Z M70 62 v.1" />, <path key="b" d="M42 92 C50 84 46 72 48 60 C50 44 60 38 70 38 C80 38 90 44 92 60 C94 72 90 84 98 92Z M62 106 Q70 112 78 106" />, <path key="c" d="M40 72 L62 94 L102 50" />, <path key="d" d="M70 40 V72 L90 84 M70 30 A40 40 0 1 1 69.9 30" />][i]}</svg></div></At></At>)}
</AbsoluteFill>; };
/** The thing in front of the disc turns, the disc stays. */
const Turned: React.FC = () => { const f = useCurrentFrame(), b = sway(f, 2, 7); return <><div style={{ position: "absolute", left: 0, top: 0 }}><At x={CX} y={CY} p={{ ...b, scale: 1 + 0.03 * go(f, [FLIP, DIVE], [0, 1], (t) => t) }}><div style={{ transform: `perspective(1800px) rotateY(${go(f, [FLIP, DIVE - 4], [-20, 13], inOut)}deg) rotateX(${go(f, [FLIP, DIVE - 4], [7, 1], inOut)}deg)` }}><Phone w={500}><App /></Phone></div></At></div></>; };
const TwoSides: React.FC = () => <><InPhone /><Change by="flip" at={FLIP} way="left" point={[0.5, CY / H]} from={<At x={CX} y={CY + 30}><Box s={1.27} /></At>} to={<Turned />} /></>;

const List: React.FC = () => {
  const f = useCurrentFrame(), far = (STOPS.length - 5) * ROW - 20, way = (t: number) => go(t, [WHIP - 2, WHIP + 15], [0, far], (k) => (k < 0.3 ? 1.6 * k * k : 1 - 0.856 * Math.pow((1 - k) / 0.7, 3.4))), v = way(f + 0.5) - way(f - 0.5), hot = f - WHIP - 17;
  return <AbsoluteFill style={{ background: PAPER }}><Smear y={v}><App scroll={way(f)} on={TAP} /></Smear>
    <Tap at={TAP} x={640} y={575} />
    {hot > 0 ? <div style={{ position: "absolute", left: 50, top: 470 + (STOPS.length - 1) * ROW - far, width: 980, height: ROW - 26, borderRadius: 46, boxShadow: `inset 0 0 0 ${10 * land(f, WHIP + 17, 12)}px ${RED}` }} /> : null}</AbsoluteFill>;
};
const SPOT: [number, number][] = [[200, 380], [540, 300], [880, 380], [200, 1120], [540, 1200], [880, 1120]], LATE = 2;
/** They walk past in front of the box. `back`: they come again, and this time they look. */
const Passers: React.FC<{ at: number; back?: boolean }> = ({ at, back }) => {
  const f = useCurrentFrame();
  const who: [number, number, number, number][] = back ? [[2, -150, 205, 560], [3, -150, 170, 985], [0, W + 150, 880, 590], [7, W + 150, 915, 1000]] : [[4, -190, W + 190, 900], [1, W + 190, -190, 560], [5, -190, W + 190, 690]];
  return <>{who.map(([n, a, b, y], i) => {
    if (back) { const k = land(f, at + i * 5, 17, 0.8); return <At key={n} x={a + (b - a) * k} y={y + 6 * Math.sin(f * 0.09 + i)} p={{ x: 0, y: 0, scale: 1, turn: (b - a) * 0.01 * (1 - k) + (i < 2 ? 7 : -7), opacity: 1 }}><Face n={n} r={128} mood={f > TWICE ? 1 : 0.2} look={i < 2 ? 1 : -1} /></At>; }
    const k = (f - at - i * 20) / 44; if (k <= 0 || k >= 1) return null;
    return <At key={n} x={a + (b - a) * k} y={y - Math.abs(Math.sin(k * Math.PI * 4)) * 34} p={{ x: 0, y: 0, scale: 1, turn: Math.sin(k * Math.PI * 8) * 3, opacity: 1 }}><Smear x={(b - a) / 44} style={{ inset: "auto" }}><Face n={n} r={165} mood={0.1} look={b > a ? 1.3 : -1.3} /></Smear></At>;
  })}</>;
};
const People: React.FC = () => {
  const f = useCurrentFrame(), dark = go(f, [PICK, PICK + 12], [0, 1]), happy = f >= BURST, bg = happy ? 1 : 0, home = dock(f, PICK + 11, { x: 880, y: 380, scale: 1 }, { x: CX, y: 640, scale: 1.95 }, 13, -90), q = drop(f, DROP, -900, -3);
  return <AbsoluteFill style={{ background: BLUE }}>
    <AbsoluteFill style={{ background: INK, opacity: dark }} />
    {happy ? <AbsoluteFill style={{ background: PLUM, clipPath: `circle(${go(f, [BURST, BURST + 12], [0, 120])}% at 50% 34%)` }} /> : null}
    <Burst at={BURST} x={CX} y={640} colors={[SUN, RED, "#fff", MINT, SKY]} n={110} power={1.25} /><Ripple at={BURST} x={CX} y={640} r={820} n={2} color={SUN} line={12} />
    <At x={CX} y={CY - 10} p={{ x: 0, y: 0, scale: (1 - dark) * (0.62 + 0.05 * Math.sin(f * 0.5) * (f > DEAL && f < DEAL + 20 ? 1 : 0)), turn: 20 * dark, opacity: 1 - dark }}><Box s={1} /></At>
    {SPOT.map(([x, y], i) => { const mine = i === LATE, p = mine && f >= PICK - 2 ? home : { ...pick(f, PICK, false), x, y }, in_ = pop(f, DEAL - 13 + i * 2); const at = f < PICK - 2 ? { ...in_, x, y } : p; return <At key={i} x={0} y={0} p={{ ...at, turn: 0 }}><div style={mine ? colour(f, BURST) : colour(f, COL + (i > LATE ? i - 1 : i) * 3)}><Face n={i} r={132} mood={mine ? (happy ? 1 : f > DROP + 4 ? 0.1 : f > PICK ? -0.9 : 0) : f > COL + i * 3 ? 0.9 : 0} rim={f > COL + i * 3 && !mine ? SUN : mine && happy ? SUN : "#fff"} /></div></At>; })}
    {SPOT.map(([x, y], i) => i === LATE ? null : <At key={i} x={0} y={0} p={{ ...deal(f, i > LATE ? i - 1 : i, DEAL + 2, [CX, CY - 40], [x + 92, y + 88], 4, 1), opacity: (f < DEAL + 2 + (i > LATE ? i - 1 : i) * 4 - 11 ? 0 : 1) * (1 - dark) }}><Box s={0.25} /></At>)}
    {SPOT.map(([x, y], i) => i === LATE ? null : <Ripple key={i} at={COL + (i > LATE ? i - 1 : i) * 3} x={x} y={y} r={230} color={SUN} />)}
    {f >= PICK + 10 && f < BURST ? <At x={CX} y={946} p={pop(f, PICK + 12, 0)}><div style={{ position: "absolute", left: -190, top: -44, width: 380, height: 88, borderRadius: 44, background: "#fff", display: "grid", placeItems: "center", fontFamily: FONT, fontWeight: 750, fontSize: 46, letterSpacing: "-0.035em", color: INK }}>No box yet</div></At> : null}
    <At x={CX} y={1130} p={q}><Smear y={q.blur?.[1]} style={{ inset: "auto" }}><div style={{ position: "absolute", left: -455, top: -115, width: 910, height: 230, borderRadius: 58, background: "#fff", boxShadow: "0 40px 70px rgba(0,0,0,.45)", overflow: "hidden" }}><div style={{ position: "absolute", left: 34, top: 35, width: 160, height: 160, borderRadius: 42, background: SUN }} /><div style={{ position: "absolute", left: 114, top: 117 }}><Box s={0.25} /></div><T x={228} y={42} s={40} w={550} c="#7a7d90">Round 12</T><T x={228} y={94} s={58} w={780}>Yours is at the door</T><T x={228} y={160} s={42} w={500} c="#54576b">Go on, have a look.</T><T x={800} y={44} s={34} w={500} c="#7a7d90">now</T><Sweep at={DROP + 9} strong={0.9} /></div></Smear></At>
    <Tap at={BURST - 5} x={915} y={1192} r={50} from={[60, 380]} />
  </AbsoluteFill>;
};
const Stack: React.FC = () => {
  const f = useCurrentFrame(), tall = [2, 4, 7, 5, 3], w = 168, y0 = 1310;
  return <AbsoluteFill style={{ background: SUN }}>
    {tall.map((n, i) => { const k = rise(f, i, STACK - 2, 2); return Array.from({ length: n }, (_, j) => { const show = Math.min(1, Math.max(0, k * n - j)), x = 120 + i * 210; return show > 0 ? <div key={`${i}.${j}`} style={{ position: "absolute", left: x - w / 2, top: y0 - (j + 1) * 122 * Math.max(1, k) * (k < 1 ? 1 : 1) + (1 - show) * 90, width: w, height: 118, background: i === 2 ? RED : "#d99e60", borderRadius: 6, boxShadow: "inset 0 -14px 0 rgba(70,20,0,.16), inset 0 4px 0 rgba(255,255,255,.35)", transform: `rotate(${((i * 7 + j * 5) % 5 - 2) * 0.9}deg)`, opacity: Math.min(1, show * 3) }}><div style={{ position: "absolute", left: "40%", width: "20%", top: 0, height: "44%", background: "rgba(255,240,215,.75)" }} /></div> : null; }); })}
    <At x={540} y={y0 - 122 * 7 * rise(f, 2, STACK - 2, 2) - 108} p={{ ...sway(f, 1, 3), scale: 1 }}><Box s={0.46} /></At>
    <div style={{ position: "absolute", left: 0, right: 0, top: y0, height: H - y0, background: INK }} />
    <div style={{ position: "absolute", left: 60, top: 190 }}><Count at={STACK} to={1240} long={20} style={{ fontSize: 150, color: INK, lineHeight: 1, transformOrigin: "0 50%" }} /><T y={150} s={46} w={600}>boxes today</T></div>
  </AbsoluteFill>;
};
const HOMES: [number, number, string, string, number][] = [[200, 560, "#fff", RED, 0], [560, 420, "#ffd9a3", PLUM, 2], [890, 640, "#fff", BLUE, 1], [760, 1080, "#ffb7a3", "#8c1f0d", 0], [270, 1130, "#fff", "#0e7a5b", 1]];
const Map: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill style={{ background: SKY }}>
  <svg width={W} height={H} style={{ position: "absolute" }}><path d="M-20 820 C220 700 360 900 560 780 S900 860 1110 760 V1960 H-20Z" fill="#7cc4f7" /><path d="M-20 980 C260 860 420 1100 700 960 S1000 940 1110 900 V1960 H-20Z" fill="#5fb0ee" /></svg>
  {HOMES.map(([x, y], i) => { const [a, b] = HOMES[(i + 1) % HOMES.length]; return <Link key={i} at={LINK + 2 + i * 4} from={[x, y - 90]} to={[a, b - 90]} bow={i === 2 || i === 4 ? 30 : 190} long={15} line={10} color="#fff"><Box s={0.24} /></Link>; })}
  {HOMES.map(([x, y, c, r, k], i) => <At key={i} x={x} y={y} p={{ ...pop(f, LINK - 9 + i * 2, 0), turn: 0 }}><div style={{ position: "absolute", transform: `scale(1.18) scaleY(${1 + 0.1 * Math.exp(-(((f - LINK - 2 - i * 4) ** 2) / 10))})` }}><House c={c} roof={r} kind={k} /></div></At>)}
  {HOMES.map(([x, y], i) => <Ripple key={i} at={LINK + 2 + i * 4} x={x} y={y - 90} r={190} />)}
</AbsoluteFill>; };
const Last: React.FC = () => {
  const f = useCurrentFrame(), home = go(f, [SAME - 2, SAME + 12], [0, 1], into), dark = go(f, [SAME + 6, SAME + 20], [0, 1]), open = land(f, TWICE, 16, 0.8), b = sway(f, 1, 5), squash = Math.exp(-(((f - TWICE + 3) ** 2) / 9)), name = land(f, TWICE + 2, 18, 0.7), suck = Math.exp(-(((f - SAME - 12) ** 2) / 14));
  return <AbsoluteFill style={{ background: RED }}><AbsoluteFill style={{ background: INK, clipPath: `circle(${125 * dark}% at 50% ${(CY / H) * 100}%)` }} />
    <svg width={W} height={H} style={{ position: "absolute", opacity: dark }}><path d={`M470 -20 H610 L960 1085 H120Z`} fill="url(#cone2)" style={{ filter: "blur(16px)" }} /><defs><linearGradient id="cone2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9c9ff" stopOpacity=".5" /><stop offset="1" stopColor="#d9c9ff" stopOpacity=".05" /></linearGradient></defs><ellipse cx={CX} cy={1086} rx={430} ry={62} fill="#cdb8ff" opacity={0.28} style={{ filter: "blur(10px)" }} /></svg>
    <Disc r={330 * (1 - dark)} c={SUN} />
    {Array.from({ length: 8 }, (_, i) => { const p = orbit(f, i, 8, ORBIT + 5, 405, 0.006), s = 1 - home; return s > 0 ? <At key={i} x={CX} y={CY} p={{ ...p, x: p.x * s, y: p.y * s, scale: p.scale * (0.25 + 0.75 * s) }}><Face n={i} r={100} mood={0.95} /></At> : null; })}
    {open > 0 ? <svg width={W} height={H} style={{ position: "absolute", opacity: clampOpen(open) * 0.9 }}><path d={`M330 ${CY - 190} L${CX - 520} -40 H${CX + 520} L750 ${CY - 190}Z`} fill={SUN} style={{ filter: "blur(26px)" }} opacity={0.5} /></svg> : null}
    {f > SAME + 12 ? <Passers at={SAME + 22} back /> : null}
    <At x={CX} y={CY + 30 + 150 * open} p={{ ...b, scale: 0.72 + 0.44 * dark + 0.1 * suck, turn: b.turn * 0.5, opacity: 1, high: 1 - 0.16 * squash, wide: 1 + 0.07 * squash }}><Box s={1} open={Math.max(0, open)} /></At>
    <div style={{ position: "absolute", left: 0, right: 0, top: 205, textAlign: "center", fontFamily: FONT, fontWeight: 850, fontSize: 178, letterSpacing: "-0.055em", lineHeight: 1, color: "#fff", transform: `translateY(${(1 - name) * 430}px) scale(${Math.max(0, name)})`, opacity: f < TWICE + 2 ? 0 : 1 }}>framotion</div>
    <Burst at={TWICE + 1} x={CX} y={CY - 120} colors={[SUN, RED, "#fff", MINT, SKY]} n={90} power={1.15} />
  </AbsoluteFill>;
};
const clampOpen = (x: number) => Math.min(1, Math.max(0, x));

/** The name of the move, as one writes it. */
const NAMES: [number, string][] = [[UNVEIL - 3, "unveil"], [SLAM - 3, "slam"], [FLIP - 4, "flip"], [DIVE - 6, "dive"], [TAP - 4, "tap"], [WHIP - 2, "whip"], [DEAL - 6, "deal"], [COL - 1, "colour"], [PICK - 1, "pick"], [DROP - 5, "drop"], [BURST - 1, "burst"], [STACK - 6, "slice + rise"], [LINK - 7, "iris + link"], [ORBIT - 4, "peel + orbit"], [SAME, "sway"], [TWICE - 2, "pop"]];
const Name: React.FC = () => { const f = useCurrentFrame(), i = NAMES.findIndex(([a], j) => f >= a && f < (NAMES[j + 1]?.[0] ?? 1e9)); if (i < 0) return null; const k = go(f, [NAMES[i][0], NAMES[i][0] + 8], [0, 1]); return <div style={{ position: "absolute", left: 0, right: 0, top: 96, display: "flex", justifyContent: "center" }}><div style={{ display: "flex", alignItems: "center", height: 70, padding: "0 30px", borderRadius: 14, background: INK, boxShadow: "0 0 0 2px rgba(255,255,255,.16)", fontFamily: "Menlo, 'DejaVu Sans Mono', monospace", fontSize: 34, color: "#fff", overflow: "hidden" }}><span style={{ color: SUN, marginRight: 20 }}>{String(i + 1).padStart(2, "0")}</span><span style={{ display: "inline-block", transform: `translateY(${(1 - k) * 60}px)` }}>{NAMES[i][1]}</span></div></div>; };

export const Parcel: React.FC = () => {
  const f = useCurrentFrame();
  const scenes = f < FLIP - 9 ? <Start /> : f < DIVE + 9 ? <Change by="dive" at={DIVE} point={[0.5, 0.37]} from={<TwoSides />} to={<List />} />
    : f < BURST ? <Change by="whip" at={DEAL - 12} way="left" from={<List />} to={<People />} />
    : f < STACK + 15 ? <Change by="slice" at={STACK - 5} from={<People />} to={<Stack />} />
    : f < ORBIT - 2 ? <Change by="iris" at={LINK - 8} point={[0.5, 0.25]} color="#fff" from={<Stack />} to={<Map />} />
    : <Change by="peel" at={ORBIT - 2} color="#dfe6f2" from={<Map />} to={<Last />} />;
  return <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
    <Audio src={staticFile("parcel.m4a")} />
    {scenes}
    <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(14,10,24,.98) 20%, rgba(14,10,24,.95) 27%, rgba(14,10,24,0) 35%)" }} />
    <Say texts={say} heard={heard} line={RED} size={80} style={{ top: 1420 }} />
    <Name />
  </AbsoluteFill>;
};
export const size = { durationInFrames: END, fps: 30, width: W, height: H };
export default Parcel;
