# Framotion

**Your AI agent makes the video. You say yes.**

Tell your agent what the video is about. It takes one of our eleven finished films, 3D and sound included, and puts in your words, names and colours. Or it [makes one from nothing](#make-a-film-from-nothing). Framotion renders it on your computer. Then it checks the finished file, and nothing goes out until a person has said yes to exactly that file.

```
"Make a launch video for my app Crumb"  ->  film  ->  check  ->  your yes
```

[![A line of light stands on the sea under the stars. Below it somebody has typed: put it on the sea, under the stars](.github/media/anything.jpg)](https://framotion.vercel.app/#anything)

**[Watch what it can do, 42 seconds with sound](https://framotion.vercel.app/#anything)**

[![Six of the eleven films by Framotion: Lull, Linger, Again, Still, Knock Twice and Nudge](.github/media/films.jpg)](https://framotion.vercel.app/#films)

[See and hear all eleven films](https://framotion.vercel.app/#films), or [start with one](#films-by-framotion).

## Films by Framotion

Eleven films we made ourselves, 3D and sound included. [See and hear them](https://framotion.vercel.app/#films). Your agent puts in your words, names and colours.

| | Style | Shape | |
|---|---|---|---|
| `lull` | launch | landscape | Meetings stand on a foggy road, one tap and they fly, and three are left by the sea |
| `linger` | product | portrait | The sun sets behind a glass lamp, night falls, and the lamp has kept the sun |
| `still` | product | landscape | Everything rushes past, one old camera holds still, and the flash of its picture stays. With fourteen camera effects |
| `knock-twice` | director | portrait | A trailer: a red door on a beach, and every door leads to another real place |
| `again` | launch | landscape | Bad drafts are thrown on a road, at night they light up, and they are the runway for a paper plane |
| `oomph` | product | landscape | A small speaker on a dry plain: every beat throws blue grains up, and they land in a new pattern |
| `nudge` | product | landscape | An old departure board says every task is delayed, one click on a bell, and all of them are on time |
| `cut-short` | reel | portrait | Three rules for a short film stand as tall as houses, and the film keeps all of them |
| `last-train` | director | landscape | A cinema trailer in five shots: a night train crosses red dunes under a huge sun |
| `pow` | product | portrait | A can in three flavours, and with each of them the whole world changes |
| `open` | film | landscape | Forty tiles that only turn, pattern after pattern, until they spell a word |

```
curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --films
framotion setup --approver ada
framotion films                   # once: gets them ready, needs Node.js
framotion new my-film pow
framotion render my-film
framotion ask my-film             # a link for you: watch it, say yes
```

`framotion: command not found`? The installer ends with the one line that puts it on your PATH. `new` gives each film a file of its own, `films/src/my-film.film.tsx`, with the words at the top.

Use them for anything, under Apache-2.0. If you like, write *Made with Framotion* next to yours. Ten of them run on [Remotion](https://www.remotion.dev), which is free for individuals and companies of up to 3 people; larger ones need [a licence](https://www.remotion.dev/license). `open` is one HTML file, needs no Node.js and runs on [PostyFrames](https://github.com/xhusnain/postyframes): install that with `--films --postyframes`.

## 29 moves it knows by name

"Whip to the next scene." "Flip it, and it's a phone." "Let the price slam in." Your agent knows what you mean: [29 transitions and motions](https://framotion.vercel.app/moves), each with its picture, its meaning and one line of code. Without the name it works too: `framotion moves "page turn"` finds `peel`. Two ads are made of them, [Dorly](https://framotion.vercel.app/moves/dorly.mp4) (flat) and [Kevin](https://framotion.vercel.app/moves/kevin.mp4) (3D). Both products are invented.

## Give it a plain video of you talking

[![Left: a man sits on a green sofa, filmed with a phone. Right: the same moment in the finished edit, with the word hard standing large behind his head](.github/media/talk-before-after.jpg)](https://framotion.vercel.app/talk)

[Watch the before and after with sound](https://framotion.vercel.app/talk), 37 seconds.

New, and still being tested with more phones and rooms. Your agent turns a plain talking video into a finished edit, on your computer:

```
"Edit talk.mov"  ->  pauses and slips go  ->  every picture shows the word you say  ->  your yes
```

- **Three looks.** *Clay*: you in colour, 3D objects, a crowd behind you, figures that run together and form your number. *Print*: you in black and white, large words around your face, and things that act on their word: a pointer clicks, money flies away. Nine palettes, and the colour can turn with your story, red for the problem and green for the answer. *Film*: you in warm colours in your own room, white letters, your scene as a strip behind you, and screen recordings that zoom to the right place.
- **Filmed in several places?** Give the clips in their order. They become one talk, every voice equally loud.
- **Your real voice and face.** It cuts and decorates, it never makes you say anything new.
- **Words, not seconds.** The plan holds only what you say. A word that would stand too short to be read stops the plan, with the reason.

It needs `whisper-cli` and a speech model of 1.6 GB. Cutting you out works on a Mac; elsewhere bring your own black and white film of the person, or leave those moments out. [Four steps for people](https://framotion.vercel.app/talk), or the whole way: [skills/edit-a-talk](skills/edit-a-talk/SKILL.md), or let your agent install it: `npx skills add samiarif02/framotion#skills`.

## It also checks videos you already have

Made with anything, by anyone. One command:

```
$ framotion check film.mp4 --sheet look.png
PASS freeze          longest still 0.92s at 44.3s (max 1.5)
PASS opening-motion  11.6 in first 1.6s (min 5.0)
FAIL loudness        -17.2 LUFS (-16 to -12). Cure: change the level of the whole mix, for example with ffmpeg's loudnorm
PASS true-peak       -3.8 dBTP (max -1)
FAIL silence         longest gap 1.16s at 0.0s (max 0.6). Cure: let a room tone, music or the voice go on there
checks failed
```

That is a real film of ours, shortened. We had not noticed the silent start.

The full way goes further. Change one byte of the video or one word of the post after the yes, and the gate is shut again.

## Are you an agent?

Read [GUIDE.md](GUIDE.md), or run `framotion guide`. It is written for you. Want to work on Framotion itself? [AGENTS.md](AGENTS.md).

## How people use it

There is no model inside and no key to connect. Your agent is the model: Claude Code, Codex, Cursor, Gemini or a local one. It makes the video with the tool you like, and calls Framotion to check it.

| You have | Your agent runs |
|---|---|
| A finished video from HyperFrames, Remotion, an editor or an AI video model | `framotion check film.mp4` |
| The same, and you want to approve it before it goes out | `framotion new my-post film.mp4` |
| A Remotion project | `framotion setup --remotion ./my-project` |
| Nothing yet | `framotion films`, then `framotion new my-film nudge` |

Connect it once, and your agent knows it is there:

```
framotion connect                # what is on this computer
framotion connect claude-code    # or codex, gemini, cursor, copilot, claude-desktop
framotion connect other          # LM Studio with a local model, OpenCode, your own
```

An agent with a terminal needs none of this. Tell it: *run `framotion guide` and make me a launch video*.

## Get it

**You use Claude?** Add [Framotion from Claude's directory](https://claude.ai/customize/plugins/id/4c89e26d-f43a-44d7-9768-ae8319e88223%40anthropic-plugin-directory?via=directory). Then Claude checks a finished video when you ask for it. It needs only ffmpeg. The films, the full check and the yes of a person come with the program below.

With Node.js, on macOS, Linux and Windows, nothing to install:

```
npx framotion check video.mp4
npx framotion films                   # once, after `npx framotion setup --approver ada`
```

Without Node.js: it needs [ffmpeg](https://ffmpeg.org/download.html). On macOS and Linux this puts one program in `~/.framotion/bin`:

```
curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh
```

On Windows, in PowerShell:

```
irm https://raw.githubusercontent.com/samiarif02/framotion/main/install.ps1 | iex
```

Or teach it to your agent. Three skills: one makes a film, one edits a video of someone talking, one checks any video:

```
npx skills add samiarif02/framotion#skills                        # Claude Code, Codex, Cursor and others
/plugin install framotion --marketplace samiarif02/framotion      # Claude Code plugin
```

With Rust: `cargo install --git https://github.com/samiarif02/framotion`.

## Make a film from nothing

For this you also need a renderer: [PostyFrames](https://github.com/xhusnain/postyframes), which the installer can bring along, or a [Remotion](https://www.remotion.dev) project.

```
curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --postyframes
framotion setup --approver ada
framotion new my-video
framotion render my-video
framotion qc my-video
```

`framotion doctor` says what is missing and where to get it.

## Use it over MCP

[![Framotion MCP server](https://glama.ai/mcp/servers/samiarif02/framotion/badges/score.svg)](https://glama.ai/mcp/servers/samiarif02/framotion)

Agents that speak MCP run `framotion mcp`. The same engine is offered as tools: `check`, `guide`, `doctor`, `new`, `validate`, `render`, `qc`, `gate`, `status` and `lessons`. It works on your own computer and needs no key. `check` also returns a picture with 12 moments of the film, so an agent without a terminal can look at it. You can look through the tools and the quality score on [Glama](https://glama.ai/mcp/servers/samiarif02/framotion).

## What it brings

- **Any model.** Plain commands, plain text, exit codes. Nothing is tied to one AI company.
- **Any video tool.** Bring a finished file from anywhere, or let Framotion start PostyFrames (one HTML file) or Remotion (React). The checks and the gate stay the same.
- **Checks on the finished file**, not on what the renderer says: size, speed, length, frozen, black or empty picture, dangerous flashing, a format phones can't play, weak opening, loudness, peaks, gaps in the sound. For slides: damage, colours, see-through or empty pictures.
- **A yes that sticks to one version.** The approval holds the SHA-256 of the file, the report and the post text.
- **A pack for each brand:** who may approve, the limits, the lessons learned. It stays outside this repo.

## It caught us first

The first cut of [our first film](examples/launch) failed:

```
FAIL opening-motion  4.9 in first 1.6s (min 5.0)
```

The ball was too small to notice. It is larger now, and the film passes with 9.2.

## Say yes on your phone

```
framotion ask my-video
```

It prints a link. Open it on your phone in the same Wi-Fi: you see the finished film and the post, and tap *Yes* or *Ask for a change*. Your note goes back to the agent. The page runs on your computer, has a link nobody can guess and closes after the answer.

## Does the voice say what is written?

```
framotion words film.mp4 --script script.txt --captions film.srt
FAIL captions        12 of 12 written words heard; heard but not written: "whos" at 2.3s, "sending" at 2.6s
FAIL caption-sync    furthest: "After the call" at 12.6s comes 1.46s too late (max 0.4)
```

It listens on your computer with [whisper.cpp](https://github.com/ggml-org/whisper.cpp). Alone, it prints every word and its second. Set the model once with `framotion setup --whisper ggml-small.bin`, and `qc` compares the captions too.

## Before you post it to Reels, TikTok or Shorts

`framotion check film.mp4 --for reels,tiktok --sheet look.png` checks the shape and darkens the parts that the buttons of these apps cover, so you or your agent see at once what will be hidden. The numbers are the apps' own for ads.

## In GitHub Actions

```yaml
- uses: samiarif02/framotion@v0.16.0
  with:
    files: out/*.mp4
    options: --for reels
```

## What it does not do

- It does not judge taste, and it can't tell whether a claim is true.
- It does not compare the words in the picture with the spec.
- It does not publish. Put your publishing keys behind `framotion gate`. An agent with full access to a computer can fake an approval there, so keep the keys somewhere else.
- Remotion makes videos only here. Pictures and carousels come from PostyFrames or from any other tool: `framotion new my-post 1.png 2.png`.
- On Windows the tests, the installer and our films run for every change, on GitHub's machines. Nobody has told us yet how it goes on their own.

## Read more

- [Your Remotion render worked. Here is how to know if the video did.](https://framotion.vercel.app/blog/check-remotion-video)
- [ffmpeg found no silence in our video. It starts with 1.16 seconds of it.](https://framotion.vercel.app/blog/ffmpeg-silence-freeze-loudness)
- [Your agent says the video is done. It never watched it.](https://framotion.vercel.app/blog/agents-cannot-watch-video)

## Licences

Framotion is [Apache-2.0](LICENSE). The renderers are separate programs with their own terms. PostyFrames is Apache-2.0. **Remotion is free for individuals and companies of up to 3 people; larger companies need a [paid licence](https://www.remotion.dev/license).** The Archivo typeface is under the SIL Open Font License.
