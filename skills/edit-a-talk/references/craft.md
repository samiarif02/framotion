# What makes an edit good

Learned from edits that we made, looked at picture by picture, and made again. Read it before you write a plan. When an edit of yours teaches something, write it down for the next one.

## Words

- **The key word is the picture.** Give it a third of the height and keep everything else small.
- **It has to be readable.** `around` opens a long word at the head, and two words at the space between them. Look whether more than one letter is hidden; if so, take a shorter key word.
- **It stands at least half a second.** Too short? Move the border of the beat. Never touch the times.
- **Figures that form a word** (`form`) are strongest with a number.

## A video from a phone

- **Start with the strongest sentence, not with "Hi, I am".** `--drop` the greeting and put the name on a tag later. "Imagine spending $10,000 a month" stops people, a name does not.
- **Names of companies and special words are often heard wrong.** Read every word in the json against what makes sense, and look up how a company writes itself.
- **A wide video becomes upright** with `--shape portrait`: the person stands in the lower part and the words get the room above.
- **A dark face gets more light** by itself. Poor light or a small file? The print look hides both.
- **People who pass by far behind** are taken out of the cut-out by themselves. Look at the edges all the same.

## A talk in several places

- **Every place its own size.** Someone far away on a sofa wants `near: 0.4`, at a table with a laptop `0.75`, close to the camera `1.1`. Far, then close, is a joke that works by itself.
- **Begin a beat where a clip begins,** and give it `cut: "hard"` or `"grid"`. The clip is the change, it needs no walk.
- **Say the last line like the first.** When the talk ends with the words it began with, let the picture come back too, larger.
- **The mascot or logo comes when the name is said,** and not before: `picture` with `fly: true`.

## Rhythm

- **The first word at once,** and a key word as early as the sentence allows. `prepare.py` cuts what comes before the first word.
- **Face, picture, face.** The picture comes for the key word and goes again. In the print look the face can have three quarters of the time.
- **One or two big moments** in half a minute. The third crowd is only noise.

## Pictures and colour

- **A picture shows the word that is said.** "Where did these *names* come from?" is a thinking figure. A nice picture that does not fit the word is worse than the face alone.
- **One look and one palette for the whole video,** and a new palette for the next one. A second colour comes only where the story turns: red for the problem, green for the answer.
- **All pictures through `picture.py`,** so that they look like one print. Old sculptures and tools look strong, but only where the word is about them. For things of today take `object`.

## Changes from one picture to the next

- **A change has a reason.** A new thought: `grid`. The same thought from closer: `hard` or `punch`. Time passes, or a softer part begins: `blur`. When every change is a big one, none is. `whip` leads on, `flip` shows the other side, `dive` goes deeper, `peel` turns the page: take the one that says what the sentence does.
- **Loud, quiet, loud.** After two or three full pictures comes `quiet` or the plain face. The next big word then hits twice as hard.
- **The colour keeps its meaning.** When green is the answer, the shield is green. On a ground of the leading colour an object takes the other colour of the palette, so put it on `ink` or `paper` when that would say the wrong thing.
- **The first second can show the work:** `reveal: true` with `band` goes from the plain video to the finished look and then to the strip, before anybody can scroll on.

## Look here first

Mistakes sit where one beat becomes the next. Take every picture of the half second around each change out of the film and look at them one by one:

- Is the person there twice at the same moment?
- Does somebody walk over a key word that is still new?
- Is there a smudge beside a hand or in the hair? It shows most on a bright ground.
- Do the last seconds of the source show something else, a fade or another camera? Then `--drop` them.

## Two plans that worked

Both cut the same eleven seconds. First the clay look:

```
shape: "landscape", accent: "#ff4a1c", paper: "#dcdedf",
  beats: [
    { say: "For more than *two years,* the Perseverance", as: "behind" },
    { say: "rover *team* has added", as: "crowd" },
    { say: "over *850* names for", as: "form" },
    { say: "*Martian rocks,* *drill targets,* and *other locations,*", as: "things", show: ["rock", "drill", "pin"] },
    { say: "and we're going to *need* a *lot more.*", as: "scale", small: "papers", large: "papers" },
    { say: "But where did these *names* come from?", as: "side", near: 1.3 },
    { say: "Let's find out the *process.*", as: "phone", many: true },
  ],
```

And the print look, with three pictures made by `picture.py`:

```
shape: "landscape", accent: "#9fb6ff", paper: "#f3f2f5", look: "print",
  beats: [
    { say: "For more than *two years,* the", as: "around", near: 1.3 },
    { say: "*Perseverance* rover team has added", as: "picture", show: "rover" },
    { say: "over *850* names for", as: "around", near: 1.2 },
    { say: "Martian *rocks,* drill targets,", as: "picture", show: "rock" },
    { say: "and other *locations,* and we're going to", as: "around", near: 1.35 },
    { say: "need a *lot more.*", as: "around", near: 1.15 },
    { say: "But where did these *names* come from?", as: "picture", show: "thinker" },
    { say: "Let's find out the *process.*", as: "around", near: 1.3 },
  ],
```
