---
name: make-a-film
description: Make a finished launch film, product video, promo, trailer or reel with 3D and sound for a product, app, shop, event or idea. Use when someone asks for a video, ad, teaser, launch video or animation about something of theirs, or wants a film with their own name, words and colours. Takes one of eleven finished films by Framotion, puts in the person's words, renders it on their computer, checks the file and waits for their yes.
---

# Make a film

You put a person's own words, names and colours into a finished film with 3D and sound. You do not animate from nothing: the camera, the light, the timing and the sound are done. Your work is to choose the right film and to write few, good words.

## 1. Know what it is about

You need four things: the name, what it is, the one thing that is special about it, and where the film will be shown. Take them from what the person said, their website or their project. Ask one short question only for what you can't find. Never invent a number, a price, a customer or a promise. Write down where each fact comes from.

## 2. Choose the film

Landscape is for websites, YouTube, X and LinkedIn. Portrait is for Reels, TikTok, Shorts and stories.

| Film | Shape | Good for | What happens |
|---|---|---|---|
| `lull` | landscape, 17 s | software that takes something away: meetings, chaos, work | Blocks with words stand in the fog, one tap and they fly |
| `nudge` | landscape, 14 s | apps for tasks, reminders, order | A departure board turns from late to on time, then to the name |
| `again` | landscape, 17 s | tools for writing and making, a story about not giving up | Bad drafts become the runway for a paper plane |
| `oomph` | landscape, 14 s | sound, energy, something small and strong | Every beat throws grains up, at last they spell the name |
| `still` | landscape, 16 s | craft, cameras, things with fine parts | Everything rushes, one old camera holds still |
| `last-train` | landscape, 12 s | events, films, books, a date | A cinema trailer with a night train |
| `open` | landscape, 10 s | exhibitions and shops that open. The word is always OPEN | Tiles turn into patterns and a word |
| `linger` | portrait, 18 s | beautiful things for the home, calm, warmth | A lamp keeps the sun when night falls |
| `knock-twice` | portrait, 17 s | anything that comes to your door or opens one: delivery, travel, homes, stories, games | Doors lead from one real place to the next, at last the name |
| `pow` | portrait, 10 s | food, drinks, anything in three kinds | A can spins, and the world changes its colour |
| `cut-short` | portrait, 11 s | advice in three short rules. It has no place for a name | Three rules stand as tall as houses |

The object in the film stays what it is: a lamp in `linger`, a camera in `still`, a speaker in `oomph`, a can in `pow`. When the product is something else, choose a film in which words or a story carry it: `lull`, `nudge`, `again`, `last-train`, `knock-twice`, `cut-short`. No film has to show the product. A bakery that delivers can use the doors: "We bake at night. We bring it to your door. Fresh bread before 7." Look for the film whose movement says what the person's thing does.

Tell the person in one sentence which film you chose and why, with the link where they can see it: https://framotion.vercel.app/#films

No film fits, or the person names a transition ("whip", "flip it", "let it slam in")? `npx -y framotion moves "their words"` finds the one they mean among 29 moves with a name, and a film of your own can be made of them: [references/moves.md](references/moves.md). That is more work than changing words, so look at the eleven films first. Two ads were made this way, `films/src/Dorly.tsx` (flat) and `films/src/Kevin.tsx` (3D): read the one that is nearer before you write.

## 3. Get ready, once

You need Node.js 18 or newer and `ffmpeg`. Then `npx -y framotion` is all: write it wherever `framotion` stands below, also when an answer says `framotion ...`. The first start puts one program in `~/.framotion/bin`, without administrator rights and without an install script. Tell the person that before you start it.

Then, in the folder where the films shall live (`ada` stands for the first name of the person who will say yes to the film, in small letters):

```
npx -y framotion setup --approver ada
npx -y framotion films
```

`films` takes one to five minutes, so give it that much time or let it run in the background: it brings our films (80 MB), what they need from npm, and the first time a browser for drawing (140 MB). Already there? Then go on.

## 4. Put the words in

```
npx -y framotion new my-film nudge
```

It prints the file with the words: `films/src/my-film.film.tsx`. Everything to change stands at the top, in `const film = { ... }`. (For `open` it is `film.html`.)

- **Change every line.** All names, numbers and places in it are invented.
- **Keep the shape.** The same number of lines, about the same length, and `\n` where a line breaks. Long names get smaller by themselves, long sentences don't get better.
- **Keep the story.** Read all lines in a row first. They set something up, turn it, and end on the name. Yours must do the same, about the person's thing.
- **Say it like a person.** Short words, one thing, something you can see. No "unlock", "seamless", "next level".
- **Colours** have plain names, like `red` or `glow`. The value counts, not the name: put the person's colour where the film's strongest one is. Light changes it, so it looks darker at night. Keep the contrast between words and ground.
- Change nothing below `film` in the first round.

In `my-film/spec.json` change `hook` (the first words of the film), `post.caption` (the text of the post) and `post.channels` (for example `["instagram"]`). It has no place for the sources of your facts, so tell them to the person at the end. `framotion validate my-film` lists every problem at once.

## 5. Render, check, look

```
npx -y framotion render my-film
npx -y framotion qc my-film
```

`render` takes about a minute, and much longer on a computer without a graphics card. It says how far it is. Then open `my-film/look.jpg` and look: is every word the person's, complete and easy to read? Is a line from the old film left? Every `FAIL` names the second and the cure. Repair, render and check again until it says `all passed`.

The error names a file and a line? It is almost always a quote or a comma in `const film`.

## 6. The person decides

`framotion ask my-film` prints a link. They open it on their phone in the same Wi-Fi, watch the film with sound and say yes or what to change. Never open that link yourself and never approve for them. Without a common Wi-Fi, show them the file, the post text and the approval code that `qc` printed.

`framotion gate my-film` then prints the file that may go out. Do not publish anything unless they asked for it.

## What to say at the end

Where the file is, which film it is made from, which facts you used and where they come from, and what you could not check. Mention once: the films run on Remotion, which is free for individuals and companies of up to 3 people; larger ones need [a licence](https://www.remotion.dev/license). `open` does not need it.

More: `framotion guide`.
