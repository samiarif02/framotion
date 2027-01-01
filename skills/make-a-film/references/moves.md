# 29 moves with a name

They are in `films/src/moves.tsx`, which `npx -y framotion films` brings. Each one only depends on the frame: `at` is the frame in which it happens, so a word or a sound can sit exactly on it. `f` is `useCurrentFrame()`.

```tsx
import { Change, Move, css, slam, Say } from "./moves";
```

Two ads made of them, to read before you write one: `films/src/Dorly.tsx` (flat: a parcel, a street, an app) and `films/src/Kevin.tsx` (3D: plants that bend, dry and grow, a sensor with a face, phones, water). Two films that explain the moves: `films/src/Parcel.tsx` (flat) and `films/src/Pawn.tsx` (3D). The shortest example of each move: `films/src/Singles.tsx`. What they look like: https://framotion.vercel.app/moves

## Changes

From one picture to the next. `at` is the frame in which the new one takes over.

| Move | What one sees | Good for | Code |
|---|---|---|---|
| `whip` (whip pan, swipe, swish) | The eye races to the next picture | The next thing in a row, speed, "meanwhile" | `<Change by="whip" at={60} from={<A />} to={<B />} />` |
| `flip` (card flip, turn around, turn it over) | It turns, and its back is something else | One thing becomes another: a card is a phone | `<Change by="flip" at={60} way="left" from={<A />} to={<B />} />` |
| `dive` (zoom in, zoom through, fly into) | Into one point, and there is a new place | Going deeper: into a screen, a person, a detail | `<Change by="dive" at={60} point={[0.5, 0.4]} from={<A />} to={<B />} />` |
| `iris` (circle wipe, circle reveal, circle opens) | A circle opens, with a ring ahead of it | Good news, a new chapter, a new colour | `<Change by="iris" at={60} color="#fff" from={<A />} to={<B />} />` |
| `unveil` (cloth reveal, curtain, pull the cloth) | A cloth is pulled away | The first look at a product | `<Change by="unveil" at={60} color="#2440f0" to={<B />} />` |
| `peel` (page turn, page curl, page peel) | The page turns over its corner | Before and after, the next page of a story | `<Change by="peel" at={60} from={<A />} to={<B />} />` |
| `slice` (strips, stripes, cut in strips) | Strips fly off to both sides | A hard turn, energy, many at once | `<Change by="slice" at={60} from={<A />} to={<B />} />` |
| `pinch` (tv off, squash, switch off) | It snaps to a line and opens again | Off and on, a punch line | `<Change by="pinch" at={60} from={<A />} to={<B />} />` |

## Things

For whatever you put in them. Most are functions that give a pose: `style={css(pop(f, 30))}`.

| Move | What one sees | Good for | Code |
|---|---|---|---|
| `pop` (pop up, pop in, bounce in) | Comes out of nothing and settles | Anything that appears | `<Move by="pop" at={30}><Card /></Move>` |
| `slam` (stamp, smash, hit the screen) | Falls onto the picture | A stamp, a price, a promise. Put `shake` under it | `style={css(slam(f, 30))}` |
| `hop` (jump, bounce along, step by step) | Jumps from place to place | Steps, progress, something small and brave | `style={css(hop(f, 30, [[0, 0], [200, 0], [400, 0]]))}` |
| `dock` (fly into place, snap into place, save to) | Flies in a bow into its place | Saved, added, sent | `style={css(dock(f, 40, { x: 0, y: 300 }, { x: 300, y: 0, scale: 0.3 }))}` |
| `deal` (deal cards, hand out, spread out) | One after the other, like cards | Everybody gets one | `style={css(deal(f, i, 30, [0, 0], places[i]))}` |
| `pick` (highlight one, single out, focus on one) | One grows, the others step back | The one that counts | `style={css(pick(f, 30, i === 2))}` |
| `colour` (color, grey to colour, gray to color) | Grey becomes colourful | Strangers become customers, off becomes on | `style={colour(f, 30 + i * 3)}` |
| `drop` (notification, falls down, hang) | Falls in from above and swings | A message, a sign, a name tag | `<Move by="drop" at={30}><Message /></Move>` |
| `orbit` (circle around, rotate around, ring of people) | A ring that turns around something | Customers, tools, everything that belongs to it | `style={css(orbit(f, i, 8, 30, 400))}` |
| `rise` (bar chart, bars grow, stack) | Columns grow one after the other | Numbers, growth, piles | `height: 600 * rise(f, i, 30)` |

## Extras

On top of a picture.

| Move | What one sees | Good for | Code |
|---|---|---|---|
| `tap` (click, press, touch) | A soft ball is the finger | Showing an app | `<Tap at={30} x={540} y={800} />` |
| `ring` (progress ring, loading circle, progress circle) | A ring that closes | Waiting, filling up, done | `<Ring at={30} x={540} y={800} r={400} />` |
| `ripple` (shockwave, waves, pulse) | Rings run away from a point | A hit, a signal, a tap | `<Ripple at={30} x={540} y={800} n={2} />` |
| `burst` (confetti, explosion, celebration) | Paper flies, slows down and sinks | Once in a film, on the best moment | `<Burst at={30} x={540} y={800} colors={["#fff", "#ff4f2e"]} />` |
| `sweep` (shine, light sweep, glint) | Light runs over it once | Glass, cards, something new | `<Sweep at={30} />` |
| `link` (connect, dotted line, path) | A dotted bow, and what travels on it | From one person to the next | `<Link at={30} from={[100, 500]} to={[900, 500]}><Parcel /></Link>` |
| `heat` (glow, hot, glowing) | What was touched is hot, and cools | Where something has just happened | `const { color, glow } = heat(f, 30)` |
| `shake` (camera shake, tremble, earthquake) | The picture trembles after a hit | Under `slam`, and nowhere else | `const { x, y } = shake(f, 30)` |

## Words

They follow the voice.

| Move | What one sees | Good for | Code |
|---|---|---|---|
| `say` (captions, subtitles, word by word) | Word by word, and a line around what counts | Every film with a voice | `<Say texts={["Every word *on time.*"]} heard={words} />` |
| `count` (count up, counter, number runs) | A number that runs and then hits | The one number of the film | `<Count at={30} to={1240} />` |
| `typed` (typing, typewriter, type) | Letter by letter, with a cursor | A search, a prompt, a comment | `<Typed at={30} text="Make me a film" />` |

## When a person names one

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
