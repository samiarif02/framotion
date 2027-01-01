#!/usr/bin/env python3
"""Writes the catalogue of moves: python3 tools/moves.py. One list for everybody: site/moves.html for people, site/moves.md and skills/make-a-film/references/moves.md for agents, src/moves.json for the command `framotion moves`.
The clips in site/moves/ are the compositions move-<name> of examples/remotion/project/src/Singles.tsx."""
import html, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
MOVES = [
 ("Changes", "From one picture to the next. `at` is the frame in which the new one takes over.", [
  ("whip", "The eye races to the next picture", "The next thing in a row, speed, \"meanwhile\"", '<Change by="whip" at={60} from={<A />} to={<B />} />'),
  ("flip", "It turns, and its back is something else", "One thing becomes another: a card is a phone", '<Change by="flip" at={60} way="left" from={<A />} to={<B />} />'),
  ("dive", "Into one point, and there is a new place", "Going deeper: into a screen, a person, a detail", '<Change by="dive" at={60} point={[0.5, 0.4]} from={<A />} to={<B />} />'),
  ("iris", "A circle opens, with a ring ahead of it", "Good news, a new chapter, a new colour", '<Change by="iris" at={60} color="#fff" from={<A />} to={<B />} />'),
  ("unveil", "A cloth is pulled away", "The first look at a product", '<Change by="unveil" at={60} color="#2440f0" to={<B />} />'),
  ("peel", "The page turns over its corner", "Before and after, the next page of a story", '<Change by="peel" at={60} from={<A />} to={<B />} />'),
  ("slice", "Strips fly off to both sides", "A hard turn, energy, many at once", '<Change by="slice" at={60} from={<A />} to={<B />} />'),
  ("pinch", "It snaps to a line and opens again", "Off and on, a punch line", '<Change by="pinch" at={60} from={<A />} to={<B />} />')]),
 ("Things", "For whatever you put in them. Most are functions that give a pose: `style={css(pop(f, 30))}`.", [
  ("pop", "Comes out of nothing and settles", "Anything that appears", '<Move by="pop" at={30}><Card /></Move>'),
  ("slam", "Falls onto the picture", "A stamp, a price, a promise. Put `shake` under it", 'style={css(slam(f, 30))}'),
  ("hop", "Jumps from place to place", "Steps, progress, something small and brave", 'style={css(hop(f, 30, [[0, 0], [200, 0], [400, 0]]))}'),
  ("dock", "Flies in a bow into its place", "Saved, added, sent", 'style={css(dock(f, 40, { x: 0, y: 300 }, { x: 300, y: 0, scale: 0.3 }))}'),
  ("deal", "One after the other, like cards", "Everybody gets one", 'style={css(deal(f, i, 30, [0, 0], places[i]))}'),
  ("pick", "One grows, the others step back", "The one that counts", 'style={css(pick(f, 30, i === 2))}'),
  ("colour", "Grey becomes colourful", "Strangers become customers, off becomes on", 'style={colour(f, 30 + i * 3)}'),
  ("drop", "Falls in from above and swings", "A message, a sign, a name tag", '<Move by="drop" at={30}><Message /></Move>'),
  ("orbit", "A ring that turns around something", "Customers, tools, everything that belongs to it", 'style={css(orbit(f, i, 8, 30, 400))}'),
  ("rise", "Columns grow one after the other", "Numbers, growth, piles", 'height: 600 * rise(f, i, 30)')]),
 ("Extras", "On top of a picture.", [
  ("tap", "A soft ball is the finger", "Showing an app", '<Tap at={30} x={540} y={800} />'),
  ("ring", "A ring that closes", "Waiting, filling up, done", '<Ring at={30} x={540} y={800} r={400} />'),
  ("ripple", "Rings run away from a point", "A hit, a signal, a tap", '<Ripple at={30} x={540} y={800} n={2} />'),
  ("burst", "Paper flies, slows down and sinks", "Once in a film, on the best moment", '<Burst at={30} x={540} y={800} colors={["#fff", "#ff4f2e"]} />'),
  ("sweep", "Light runs over it once", "Glass, cards, something new", '<Sweep at={30} />'),
  ("link", "A dotted bow, and what travels on it", "From one person to the next", '<Link at={30} from={[100, 500]} to={[900, 500]}><Parcel /></Link>'),
  ("heat", "What was touched is hot, and cools", "Where something has just happened", 'const { color, glow } = heat(f, 30)'),
  ("shake", "The picture trembles after a hit", "Under `slam`, and nowhere else", 'const { x, y } = shake(f, 30)')]),
 ("Words", "They follow the voice.", [
  ("say", "Word by word, and a line around what counts", "Every film with a voice", '<Say texts={["Every word *on time.*"]} heard={words} />'),
  ("count", "A number that runs and then hits", "The one number of the film", '<Count at={30} to={1240} />'),
  ("typed", "Letter by letter, with a cursor", "A search, a prompt, a comment", '<Typed at={30} text="Make me a film" />')]),
]
# What people say when they don't know the name. Each one belongs to one move only.
ALSO = {
 "whip": ["whip pan", "swipe", "swish", "fast pan", "slide to the next"],
 "flip": ["card flip", "turn around", "turn it over", "3d turn", "flip card"],
 "dive": ["zoom in", "zoom through", "fly into", "go inside", "push in"],
 "iris": ["circle wipe", "circle reveal", "circle opens", "iris wipe"],
 "unveil": ["cloth reveal", "curtain", "pull the cloth", "cover off", "product reveal"],
 "peel": ["page turn", "page curl", "page peel", "turn the page"],
 "slice": ["strips", "stripes", "cut in strips", "shutter"],
 "pinch": ["tv off", "squash", "switch off", "crt"],
 "pop": ["pop up", "pop in", "bounce in", "appear"],
 "slam": ["stamp", "smash", "hit the screen", "drop it hard", "impact"],
 "hop": ["jump", "bounce along", "step by step"],
 "dock": ["fly into place", "snap into place", "save to", "goes into"],
 "deal": ["deal cards", "hand out", "spread out", "give everybody"],
 "pick": ["highlight one", "single out", "focus on one", "spotlight"],
 "colour": ["color", "grey to colour", "gray to color", "light up", "black and white to colour"],
 "drop": ["notification", "falls down", "hang", "swing in"],
 "orbit": ["circle around", "rotate around", "ring of people", "spin around"],
 "rise": ["bar chart", "bars grow", "stack", "grow up", "columns"],
 "tap": ["click", "press", "touch", "finger", "button press"],
 "ring": ["progress ring", "loading circle", "progress circle", "timer"],
 "ripple": ["shockwave", "waves", "pulse", "rings"],
 "burst": ["confetti", "explosion", "celebration", "party"],
 "sweep": ["shine", "light sweep", "glint", "gloss"],
 "link": ["connect", "dotted line", "path", "send along"],
 "heat": ["glow", "hot", "glowing", "burning"],
 "shake": ["camera shake", "tremble", "earthquake", "rumble"],
 "say": ["captions", "subtitles", "word by word", "key word box", "text box outline"],
 "count": ["count up", "counter", "number runs", "ticker"],
 "typed": ["typing", "typewriter", "type", "text cursor"],
}
TALK = {"whip", "flip", "dive", "iris", "peel", "slice", "pinch"}
assert sum(ALSO.values(), []).__len__() == len(set(sum(ALSO.values(), []))), "one word for two moves"
n = sum(len(g[2]) for g in MOVES)
(ROOT / "src/moves.json").write_text("[\n" + ",\n".join(json.dumps({"name": a, "group": g, "see": b, "for": c, "also": ALSO[a], "code": k, "talk": a in TALK}) for g, _, rows in MOVES for a, b, c, k in rows) + "\n]\n")
e = lambda t: html.escape(t, quote=False)
def code(t):
    out = e(t); parts = out.split("`"); return "".join(p if i % 2 == 0 else f"<code>{p}</code>" for i, p in enumerate(parts))
LEAD = f"{n} transitions and motions with a name. Tell your agent \"whip to the next scene\" or \"let the price slam in\", and it knows what you mean. Free, as code that you can change."
AGENT = f"""# {n} moves with a name

They are in `films/src/moves.tsx`, which `npx -y framotion films` brings. Each one only depends on the frame: `at` is the frame in which it happens, so a word or a sound can sit exactly on it. `f` is `useCurrentFrame()`.

```tsx
import {{ Change, Move, css, slam, Say }} from "./moves";
```

Two ads made of them, to read before you write one: `films/src/Dorly.tsx` (flat: a parcel, a street, an app) and `films/src/Kevin.tsx` (3D: plants that bend, dry and grow, a sensor with a face, phones, water). Two films that explain the moves: `films/src/Parcel.tsx` (flat) and `films/src/Pawn.tsx` (3D). The shortest example of each move: `films/src/Singles.tsx`. What they look like: https://framotion.vercel.app/moves

"""
RULES = """## When a person names one

`npx -y framotion moves "..."` with their own words finds the move they mean, also when they don't know its name: "page turn" is `peel`, "confetti" is `burst`. It prints the code. Use exactly that move, and say its name back to them ("I take `peel` there"), so that they can ask for it next time.

## How to choose

- **A move says something.** Take the one whose meaning is the word that is being said. Two changes that mean the same are one too many.
- **One large move at a time.** While something slams, nothing else pops.
- **The story comes first.** In an ad the voice tells what happens to a person, and never names or explains an effect. Every picture shows the word that is said.
- **A change that belongs to the story is the strongest.** In Dorly the picture opens like a door, because the app is about doors.
- **Three or four kinds of changes in half a minute.** `whip` for the next thing, and one rare one (`unveil`, `peel`, `iris`) for the turn.
- **`burst` once.** The second one is worth nothing.
- **Let it stand.** What arrived stays readable for at least half a second before the next move.
- **Sound on the same frame.** A move without its sound looks like a mistake.

## A film of your own

No finished film fits? Make the frame with one of them: `npx -y framotion new my-film pow` (upright) or `still` (wide). Then write `films/src/my-film.film.tsx` anew: a component as `export default`, and `export const size = { durationInFrames, fps: 30, width, height }`. In `my-film/spec.json` set `duration_ms` to `durationInFrames / 30 * 1000`, rounded, and change `hook`. Then `render`, `qc`, look, `ask`, as always.

## In the edit of a talk

`cut: "whip"`, `"flip"`, `"dive"`, `"iris"`, `"peel"`, `"slice"` and `"pinch"` work for every beat, see the skill `edit-a-talk`.
"""
md = AGENT + "".join(f"## {g}\n\n{d}\n\n| Move | What one sees | Good for | Code |\n|---|---|---|---|\n" + "".join(f"| `{a}` ({', '.join(ALSO[a][:3])}) | {b} | {c} | `{k.replace('|', chr(92) + '|')}` |\n" for a, b, c, k in rows) + "\n" for g, d, rows in MOVES) + RULES
(ROOT / "site/moves.md").write_text(md); ref = ROOT / "skills/make-a-film/references"; ref.mkdir(exist_ok=True); (ref / "moves.md").write_text(md)
cards = "".join(f"<section><h2>{g}</h2><p>{code(d)}</p><div class=\"grid\">" + "".join(f"<figure id=\"{a}\" data-find=\"{e(' '.join([a, b, c, *ALSO[a]]).lower()).replace(chr(34), '')}\"><video muted loop playsinline preload=\"none\" poster=\"/moves/{a}.jpg\" src=\"/moves/{a}.mp4\" width=\"480\" height=\"480\" aria-label=\"{e(b)}\"></video><figcaption><h3>{a}</h3><p>{e(b)}.</p><p class=\"for\">{code(c)}.</p><p class=\"for\">Also called: {e(', '.join(ALSO[a][:3]))}</p><button type=\"button\" data-copy=\"Use the Framotion move &quot;{a}&quot; here.\">Copy for my agent</button><pre tabindex=\"0\"><code>{e(k)}</code></pre></figcaption></figure>" for a, b, c, k in rows) + "</div></section>" for g, d, rows in MOVES)
film = lambda f, t, d, s: f"<figure class=\"film\"><video controls playsinline preload=\"none\" poster=\"/moves/{f}.jpg\" width=\"720\" height=\"1280\" aria-label=\"{e(t)}, {s} seconds with sound\"><source src=\"/moves/{f}.mp4\" type=\"video/mp4\"></video><figcaption><h3>{t}</h3><p>{d}</p></figcaption></figure>"
(ROOT / "site/moves.html").write_text(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{n} video transitions and motions for AI agents, free | Framotion</title>
<meta name="description" content="{html.escape(LEAD)}">
<link rel="canonical" href="https://framotion.vercel.app/moves">
<meta property="og:title" content="{n} moves your agent knows by name">
<meta property="og:description" content="{html.escape(LEAD)}">
<meta property="og:url" content="https://framotion.vercel.app/moves">
<meta property="og:image" content="https://framotion.vercel.app/moves/moves.jpg">
<meta property="og:video" content="https://framotion.vercel.app/moves/kevin.mp4">
<meta property="og:type" content="article">
<link rel="alternate" type="text/markdown" href="/moves.md">
<link rel="stylesheet" href="/blog/blog.css">
<style>
main {{ padding: 0 var(--pad) 96px }} main section {{ margin-top: clamp(56px, 7vw, 104px) }} main section > p {{ margin-top: 10px; color: var(--soft); max-width: 46em }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 44px 26px; margin-top: 30px }} figure {{ margin: 0; min-width: 0 }}
figcaption h3 {{ margin: 16px 0 0; font-size: 25px; letter-spacing: -.02em }} figcaption p {{ margin: 4px 0 0; font-size: 17px; line-height: 1.4 }} figcaption .for {{ color: var(--soft) }}
figcaption pre {{ margin: 12px 0 0; font-size: 13px; padding: 12px 14px; overflow-x: auto }}
figcaption button {{ margin-top: 12px; font: inherit; font-size: 16px; padding: 9px 16px; border: 1px solid currentColor; border-radius: 8px; background: none; color: inherit; cursor: pointer }} button:focus-visible, input:focus-visible {{ outline: 2px solid currentColor; outline-offset: 3px }}
#how label {{ display: block; margin: 26px 0 8px; font-weight: 600 }} #how input {{ font: inherit; width: 100%; max-width: 520px; box-sizing: border-box; padding: 14px 16px; border: 1px solid currentColor; border-radius: 8px; background: #fff; color: inherit }}
[hidden] {{ display: none !important }}
.films {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 400px)); gap: 40px clamp(26px, 5vw, 72px); margin-top: clamp(40px, 5vw, 72px) }} .film video {{ background: #14101f }}
</style>
</head>
<body>
<nav><a class="name" href="/">Framotion</a><a href="/#films">Films</a><a href="/talk">Talks</a><a href="/moves">Moves</a><a href="/blog">Journal</a><a href="https://github.com/samiarif02/framotion">GitHub</a></nav>
<header><h1>{n} moves your agent knows by name</h1><p>{e(LEAD)}</p></header>
<main>
<div class="films">{film("dorly", "Dorly", "A flat ad. A parcel stands alone in the rain, until a neighbour who is home takes it in. The app is invented.", 33)}{film("kevin", "Kevin", "An ad in 3D. Somebody forgets their plants, until the pots can speak up. The sensor is invented.", 31)}{film("parcel", "Look twice", "One box, and everything that can happen to it. The voice says each move while you see it.", 26)}{film("pawn", "The smallest piece", "The same idea in 3D, with a real camera: it whips, pulls focus and walks around a frozen moment. The end is the start.", 29)}</div>
<section id="how"><h2>Say its name</h2><p>Every move has one short name. Put it into your sentence, and your agent takes exactly that one: "Show the box, then <strong>flip</strong> it into a phone, and <strong>burst</strong> at the end." You don't know the name? Say what it looks like. "Page turn" finds <strong>peel</strong>.</p><label for="find">Find a move</label><input id="find" type="search" placeholder="confetti, zoom in, page turn" autocomplete="off"><p id="none" role="status"></p></section>
{cards}
<section><h2>Use them</h2><p>Install the skills once, then ask your agent for a film and name the moves you like.</p><pre tabindex="0"><code>npx skills add samiarif02/framotion#skills</code></pre><p>Writing it yourself? <code>npx framotion films</code> brings <code>films/src/moves.tsx</code>. It is one file for Remotion, under Apache-2.0. Remotion has its own licence: free for individuals and companies of up to 3 people, <a href="https://www.remotion.dev/license">larger ones need one</a>.</p></section>
</main>
<footer><span>Framotion</span><a href="/talk">Talks</a><a href="/blog">Journal</a><a href="/moves.md">This page for agents</a><a href="https://github.com/samiarif02/framotion">GitHub</a></footer>
<script>
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, all = document.querySelectorAll(".grid video");
if (calm) all.forEach((v) => (v.controls = true));
else {{ const eye = new IntersectionObserver((x) => x.forEach(({{ target: v, isIntersecting: on }}) => (on ? v.play().catch(() => {{}}) : v.pause())), {{ rootMargin: "120px" }}); all.forEach((v) => eye.observe(v)); }}
document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {{ const was = b.textContent; try {{ await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; }} catch {{ b.textContent = b.dataset.copy; return; }} setTimeout(() => (b.textContent = was), 1600); }}));
const find = document.getElementById("find"), none = document.getElementById("none");
find.addEventListener("input", () => {{
  const w = find.value.toLowerCase().split(/\\s+/).filter(Boolean); let n = 0;
  document.querySelectorAll("[data-find]").forEach((f) => {{ f.hidden = !w.every((x) => f.dataset.find.includes(x)); n += !f.hidden; }});
  document.querySelectorAll("main section:has(.grid)").forEach((s) => (s.hidden = !s.querySelector("figure:not([hidden])")));
  none.textContent = w.length ? (n ? n + (n === 1 ? " move" : " moves") : "Nothing found. Try another word, or clear the field to see all.") : "";
}});
document.querySelectorAll(".film video").forEach((v, i, l) => v.addEventListener("play", () => l.forEach((o) => o !== v && o.pause())));
</script>
</body>
</html>
""")
print(n, "moves")
