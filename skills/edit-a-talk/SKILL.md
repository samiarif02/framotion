---
name: edit-a-talk
description: Edit a plain video of someone talking to the camera (UGC, selfie video, talking head, podcast clip, founder video) into a finished reel. Use when someone gives a video of a person speaking and wants it edited, wants captions word by word, big words behind the person, motion graphics or cutaways that show what is said, or wants pauses and slips cut out. Works on their own computer and keeps their real voice and face.
---

# Edit a talk

Someone gives you a video of a person talking. You give back an edit in which every picture shows the word that is being said. The tool listens, finds the time of every word, cuts the person out and places the sounds. Your work is what a tool can't do: understand what the person says, and decide what each phrase becomes.

## 1. Get ready, once

You need Node.js 18 or newer, Python 3, `ffmpeg` and `whisper-cli` (on a Mac: `brew install ffmpeg whisper-cpp`) and a model for it, best `ggml-large-v3-turbo.bin` (1.6 GB) from https://huggingface.co/ggerganov/whisper.cpp. Tell the person before you load anything that big. Then, in the folder where the edits shall live (`ada` stands for the person who will say yes):

```
npx -y framotion setup --approver ada
npx -y framotion films
```

The person is cut out with what macOS has built in. On Windows and Linux the words can't stand behind them, and everything else works. Whoever has a black and white film of the person (white where they are) can pass it with `--matte`.

## 2. Listen first

```
python3 films/talk/prepare.py video.mov my-talk --model path/to/ggml-large-v3-turbo.bin --words
```

This prints every word with its second. Read it as an editor: where does it really start? Is a sentence said twice? Which half minute is the strongest? Then prepare it, and leave out what is weak with `--drop` (seconds of the original video, as often as you need it). Long pauses go by themselves.

```
python3 films/talk/prepare.py video.mov my-talk --model ggml-large-v3-turbo.bin --drop 0-3.2 --drop 41-55
```

Never cut so that the person says something they did not mean. To cut again later, delete `films/src/my-talk.film.tsx` first, or the old plan stays.

The talk is in several clips? Name the first one and add the others in their order with `--then clip2.mov --then clip3.mov`. Each voice gets the same level, and the camera begins anew at each clip. `--lead 1` keeps a second of picture before the first word, when something happens there.

A name is spelled wrong? Correct it in `films/src/talks/my-talk.json`.

### Then ask, once

"Edit this" is enough. Never hand the person a form or ask them for a prompt: you have heard the talk, so you can suggest. Send one short message with what you understood and at most four questions, each with your own suggestion, so that "yes" is a full answer:

1. **Who is speaking?** Name, title and company, exactly as they shall stand on the name tag. Never guess a title.
2. **How is the company spelled, and what is its website, colour and logo?** When you can find the website, look at it first and only ask: "Is it this one?" Otherwise write the name as you heard it and ask for the address.
3. **Where will it be posted?** Upright for reels, wide for YouTube and websites.
4. **Which look?** Suggest one and say why in a few words.

Leave out what you know already. Everything else is your work and not a question: where it starts, what goes, which objects, which palette, where the colour turns, how it ends. They answer only a part, or say "you decide"? Take your suggestions and go on. Without an answer about the title, the tag shows the name alone. Without a name there is no tag.

Several files are one talk, in the order the person gave them, unless each one is complete in itself. Say how you understood it.

> I listened to it: you ask why AI can't say "I don't know", and then show your product. I would start with that question, leave out the greeting, and end on the same words. I suggest the clay look, upright, in your amber. Is "Ada Lovelace, Founder, Crumb" right for the name tag?

## 3. Write the plan

Open `films/src/my-talk.film.tsx`. Every word of the voice stands there once, in its order, cut into beats. Never write a time: a beat starts when its first word is said. `*stars*` make a key word. Change where the beats begin and end, and what each one becomes (`as`):

| `as` | What one sees | For |
|---|---|---|
| `low` | the person, words below | the calm parts |
| `side` | the person, large words in the free space | a question, a thought |
| `around` | small words left and right of the face at the height of the eyes, the key word large behind the head. Nothing at the bottom | the heart of the print look; also without a key word |
| `picture` | a cut-out picture on one flat colour, the key word behind it: `show: "thinker"`. Several (`show: ["a", "b"]`) come up one after the other, one for each key word. `on`: `accent`, `paper` or `ink`, else they take turns | anything one can see: a thing, a person of history, a place |
| `object` | a 3D thing of today that acts when the key word is said, the word behind it: `show: "robots"`. `on` as with `picture`, `from`: how it is turned, in degrees | what the talk is about: ads, money, bots, mail, safety |
| `chapter` | the number of a new part, alone on one colour: `nr: 1` | "first of all", "and lastly" |
| `behind` | the key word behind the person, the shorter the larger: `850` is huge, `Perseverance` is not. `count: true` counts up to a number, `light: true` puts them in black and white in the bright room | the one word that matters |
| `crowd` | as `behind`, and hundreds of figures rise out of the dark behind the person. `count: true` works here too | a team, customers, everybody |
| `band` | everything around the person gets bright, tile by tile, and their scene stays as a strip with the key word in it. Needs 0.95 s from the key word on | the hook, and once more near the end |
| `facts` | two key words stay while the person talks on: `*20 minutes*` (20 is large) right, what it means left | a number with its meaning |
| `punch` | the camera jumps closer, the key word large in front | "watch", "stop", the turn |
| `quiet` | a few small words in the middle of nothing | a breath before or after a big moment |
| `screen` | your own screen recording or picture in a window: `show: "demo.mp4"` (put it into `films/public/talks/my-talk/`), `start` in seconds, `focus: [0.7, 0.3]` is where the camera goes at the key word, `zoom` | how something works |
| `tags` | each key word becomes a label beside the person | two to four things in a row |
| `card` | a number on a card that runs from `from` to `to` when the key word is said. `title` says what is counted, `unit` is optional: `"$"`, `"hours"` | money, time, amounts |
| `things` | an object for each key word: `show: ["clock", "coins"]` | anything one can touch |
| `many` | one becomes hundreds: `of: "sign"` or `"person"` | a lot, everybody, more |
| `form` | figures walk about, and at the key word they run together and form it. Up to 8 letters, upright 5 | the one number of the whole talk |
| `scale` | two key words: something small (`small`, any object), then a pile that grows until the first one is tiny (`large`: `papers`, `coins` or `tower`) | "we had three, they needed three hundred" |
| `phone` | the person steps into a phone. `many: true` makes it a wall of phones at the key word | viewers, posts, calls, "everyone who is watching" |
| `list` | a list that gets ticked: `items` | work, steps, plans |
| `map` | the person in the middle, lines to `items` | what belongs together |
| `knot` | a tangle that is pulled straight | a problem and its solution |

`things`, `many`, `form`, `scale`, `phone`, `list`, `map` and `knot` play in a bright, empty room. When the person is cut out they walk out of the picture through that room and come back by themselves. Everywhere else the person stays in colour and their background gets dark, so that the words can be read.

Objects: `rock drill pin person team tower papers coins clock phone box bulb`.

Three looks. Choose one for the whole talk:

- **clay** (nothing to write): the person in colour, a bright room with clay objects. For products, work, numbers.
- **print** (`look: "print"`): the person in black and white, one light accent colour, grain, changing lettering, hard cuts. For opinions, stories, advice, founders. Use `around` for half of the beats and `object` or `picture` for the others; leave the clay objects out.

- **film** (`look: "film"`): the person in warm colours in their real room, only white letters. For tutorials, creators, talks with a good picture. Use `around`, `band`, `facts`, `punch` and `screen`.

How a beat begins: `cut: "grid"` (the picture changes in tiles that flash), `"blur"` (out of focus and back), `"walk"` (the person walks out, as clay and print do it by themselves) or `"hard"` (as film does it). Both pictures can also move: `"whip"` (the eye races on: the next thing), `"flip"` (it turns, and its back is something else), `"dive"` (into the face or the thing), `"iris"` (a circle in the leading colour opens: the good news), `"peel"` (the page turns: before and after), `"slice"` (strips fly off: a hard turn) and `"pinch"` (it snaps to a line: a punch line). See them at https://framotion.vercel.app/moves. When the person asks for an effect in their own words, `npx -y framotion moves "page turn"` says which one they mean. Use `grid` where a new thought begins, about every third change, `blur` once or twice, and of the moving ones two or three kinds in a whole talk, each where its meaning fits. `reveal: true` on the first beat lets a line run over the picture: right of it the plain video, left of it the finished look.

`keys: "box"` beside `accent` draws a line with four corners around the key words of the captions, as if somebody had just marked them. Without it they are set in italics.

Colours: choose the palette that fits the topic, and never the one of the last video. `colors: "alarm"` (danger, then safe), `money`, `night` (technology, learning), `ocean` (software, travel), `berry` (people), `citrus` (food, energy, sport), `forest` (nature, growth), `mint` (care, medicine), `steel` (news, law). Each has two colours. Write `turn: true` on the beat where the story turns, for example where the problem ends and the answer begins: from there on the second one leads. The colour of a brand goes in as `accent`; it has to be light enough for black letters.

Objects (`object`): `cursor clicks ad laptop robot robots cash cash-gone card shield chart live lock gears search mail chat calendar target cart robot-lost robot-says robot-reads robot-learns price dice proof scan`. `clicks` is many pointers on one ad, `cash-gone` is money that flies away, `live` is a board of what comes in right now, `search` finds the false one among many. `robot-lost` shrugs, `robot-says` says what stands in `label` (`"42%|Yes!|Trust me"` runs through all of them), `robot-reads` gets papers, `robot-learns` a cap, `price` has a `label` too, `dice` is a guess, `proof` is checked papers, `scan` reads a page. Is the thing not there? Poly Haven has more than 500 real models, all CC0:

```
python3 films/talk/thing.py find trap mouse
python3 films/talk/thing.py get mousetrap my-talk      # then: as: "object", show: "mousetrap"
```

Pictures (`picture`): find an image the person may use, then cut it out. It turns black and white by itself.

```
python3 films/talk/picture.py thinker.jpg my-talk thinker
python3 films/talk/picture.py stones.jpg my-talk stone --at 0.5,0.4
```

`--at` picks one thing out of many. When it is small in the image, crop the image first. Free sources: museums with open access (the Cleveland Museum of Art marks its free works CC0), NASA, the person's own photos. Write down where each one comes from. No pictures of private people, and nobody famous who seems to recommend something. Without a Mac, put PNG files with a transparent background into `films/public/talks/my-talk/`.

Read [references/craft.md](references/craft.md) before your first plan: what we learned from our own edits, and two whole plans that worked.

How a good plan looks:

- **Would a stranger with the sound off guess the word?** An old iron glove for "bots" is pretty, and nobody guesses it. Robots are right. Take a sculpture or an old thing only when the word itself is about that.
- **Show the word, not the topic.** "I lost three hours" is a clock on "three hours", not a sad face. No picture says it? Then the person says it better: `low`.
- **The first beat is the strongest one.** `behind` with the word that makes people stay.
- **Use the big ones once.** `crowd`, `form`, `scale` and the wall of phones are the moments people remember. One or two in half a minute, on the words that carry the talk; `form` needs 0.9 s to stand.
- **Change every one to three seconds, and come back to the person.** About half of the time belongs to their face. Never more than two bright rooms in a row, never the same kind twice in a row except `low` and `around`.
- **A key word needs at least half a second** before the next beat begins. When the person hurries on, take the next words into the same beat.
- **One key word for each beat**, except in `tags` and `things`. It is the word the person leans on.
- **Move the camera** with `near`: 1 is far, 1.5 is close. Close for what is personal.
- **Say who speaks** with `name: "Ada Lovelace | Founder, Engine Co"` on one beat, after the hook and not before it.
- **Only what was said.** Items, titles and numbers come from the voice or from the person. Never invent a number.
- `accent` is the colour of the person or their brand. One colour is enough.

```
beats: [
  { say: "I lost *three hours* every single day", as: "behind" },
  { say: "to *email,* *meetings* and *paperwork.*", as: "things", show: ["phone", "team", "papers"] },
  { say: "And honestly? I thought that was normal.", as: "low", near: 1.45 },
]
```

## 4. Render, check, look

First write the text of the post into `my-talk/spec.json`, at `caption`: `qc` wants it, and a change after the render means one more render.

```
npx -y framotion render my-talk
npx -y framotion qc my-talk
```

A plan that does not fit stops with the beat and the reason, for example that a word stands too short to be read. Then open `my-talk/look.jpg`, and for the moments between them take pictures out of the film with ffmpeg. Look at every beat, and at the half second around every change: Is a word cut off or on top of the face? Does each picture show what is said there? Is the cut-out clean around the hair? Change the plan and render again until you would post it yourself.

## 5. The person decides

It is their face and their voice. `npx -y framotion ask my-talk` prints a link; they watch it with sound and say yes or what to change. Never approve for them and never post it without their yes. Edit videos of other people only when the person has the right to use them.

## If something stops

- `the plan says "x", the voice says "y"`: a word is missing, doubled or in another order. Copy the words as they stand in the json.
- `no face found`: the person is too small or turned away. Take another part of the video.
- The background is busy or the light is poor, and the cut-out flickers: use `low` and `side`, and leave out `behind`, `crowd` and `map`.
