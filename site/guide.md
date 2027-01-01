# Framotion, for the agent that uses it

You make the video. Framotion renders it, checks the finished file and holds it until a person says yes. It works the same for every model: plain commands, plain text, exit code 0 or 1. An error says what to change.

```
spec.json -> render -> qc -> a person's yes -> gate -> publish
```

## Only checking a video that is already made

`framotion check film.mp4 --sheet look.png` works for any video file, made with anything. No setup, no spec, no renderer, only ffmpeg. Each `FAIL` says the second and the usual cure; `look.png` shows 12 moments, so look at it. Add what was asked for: `--size 1080x1920`, `--fps 30`, `--seconds 15`, `--silent` for a film without sound. `--limit max_freeze_s=5` changes one limit for this check. `--json` gives the answer as JSON for a script. Over MCP the tool `check` hands you the 12 moments as a picture. The rest of this guide is for making videos and for approval.

## Whose model, whose tool

Framotion has no model inside and asks for no key. **You** are the model: Claude, GPT, Gemini, a local one, it makes no difference. You write the film with the tool your person likes, and Framotion checks the result.

| Your person has | Do this |
|---|---|
| A finished film from any tool: HyperFrames, Remotion, an editor, an AI video model | `framotion check film.mp4` |
| The same, and a person has to approve it before it goes out | `framotion new my-post film.mp4`, fill in the words, then `render`, `qc`, `approve`, `gate` |
| A Remotion project, and Framotion should start the render | `framotion setup --remotion <folder>`, then `framotion new my-clip remotion` |
| Nothing yet | install with `--films`, run `framotion films` once, look at `framotion templates`, then `framotion new my-film nudge` |

If your person wants Framotion in an agent that has no terminal, `framotion connect` lists the agents on this computer and `framotion connect cursor` (or another) adds it. It keeps their other servers.

## Once on each computer

```
curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --postyframes
framotion setup --approver ada
framotion doctor
```

- Ask your person whose name goes behind `--approver`. It is never you.
- On Windows, in PowerShell: `$env:FRAMOTION_WITH = "films"; irm https://raw.githubusercontent.com/samiarif02/framotion/main/install.ps1 | iex`
- `--films` brings eleven films by Framotion, `--postyframes` a renderer for films in one HTML file. Leave it out when your films come from another tool. `setup` finds it by itself.
- You need `ffmpeg`. A renderer is only needed to make films here. `doctor` names what is missing and where to get it.
- This makes the folder `pack` with `pack.json` (approvers, limits, renderers) and `lessons.json`. Run later commands from the same place, or set `FRAMOTION_PACK` to that folder.

## Which renderer

| | PostyFrames | Remotion |
|---|---|---|
| You write | one HTML file, `film.html` | React components in a project |
| Good for | short films, images, carousels, small computers | an existing React project, npm libraries |
| Makes | video, image, carousel | video |
| Licence | Apache-2.0 | its own. Free for individuals and companies of up to 3 people; larger ones pay: https://www.remotion.dev/license |

No Remotion project yet and no wish for one? Take PostyFrames. `postyframes guide` teaches the film format.
Any other tool: render there, then `framotion new my-post film.mp4`. It makes a spec with the size, speed and length of that film and a copy of it. When you change the film, copy the new one over `film.mp4` in the project and render again.
Eleven films by Framotion, ready to change: `framotion films` sets them up in the folder `films`. `framotion new my-film nudge` puts a copy of one in `films/src/my-film.film.tsx`, with the words and colours at the top, so a second film never changes the first; `kit.tsx` holds the typeface, the curves and words that rise, and `place.tsx` puts things into a real place, with its light.

Camera effects for your own 3D films are in `films/src/fx.tsx`, and `Still` shows all of them at work: `<Shoot>` takes the picture with a slow shutter and a soft background, and its `look` cuts the object out, draws a line around it, turns the picture into two colours or inverts it. `<Blocks>` covers a cut. Without a graphics card it takes fewer and smaller pictures by itself.
For Remotion: `framotion setup --remotion <project folder>`. The folder needs its packages installed. `remotion_entry` and `remotion_public_dir` in `pack.json` say where its entry file and public folder are.

## Make one

1. `framotion new my-video` (or `framotion new my-post carousel`, `framotion new my-clip remotion`). It renders and passes as it is.
   Or start from a film by Framotion: `framotion templates` lists them with their style (product, launch, director, film, reel) and shape, `framotion new my-film nudge` takes one. `open` runs on PostyFrames, the others on Remotion. The names and numbers in it are invented, so replace all of them, and use it as a base: change its look until it belongs to your person.
2. `framotion lessons` prints rules this brand has already learned. Follow them.
3. Change `spec.json` and the film. `framotion validate my-video` lists every problem at once.
4. `framotion render my-video`. The result lies in `my-video/artifacts/` under its own hash and is read-only.
5. `framotion qc my-video`. Fix what fails and render again. Then open `my-video/look.jpg`: it shows how each scene opens and its middle. The checks do not know if the film is good.
6. `framotion ask my-video` prints a link. Send it to the person: on their phone, in the same Wi-Fi, they watch the film, read the post and say yes or what to change. The command waits and gives you the answer. **Never open the link yourself.** Then go to step 8.
   Without a common Wi-Fi: show the person **the finished file, the post text and the approval code** that `qc` printed.
7. After their yes, the person runs this, or you do it with their words as proof:
   `framotion approve my-video ada 1a2b3c4d "chat message 5521"`
8. `framotion gate my-video` prints the files that may go out. Publish those files and nothing else.

Any change after step 4 (one frame, one word of the caption, the report) blocks the gate. Render, check and ask again. That is the point: do not work around it.

**Never approve on your own.** If nobody has said yes to this exact version, stop and ask.

## spec.json

```json
{
  "version": 1,
  "kind": "video",
  "id": "tea",
  "hook": "Tea in four minutes",
  "content_type": "tip",
  "template": "custom",
  "width": 1080, "height": 1920, "fps": 30,
  "scenes": [
    { "id": "pour", "duration_ms": 2600, "narration": "", "captions": [{ "text": "Pour it", "start_ms": 200, "end_ms": 1100 }], "assets": ["cup.png"] }
  ],
  "audio": "mix.wav",
  "renderer": { "kind": "postyframes", "film": "film.html" },
  "post": { "caption": "Four minutes. Not five.", "link": "https://example.com", "channels": ["instagram"] }
}
```

- `kind`: `video` (default), `image` (1 slide) or `carousel` (2 to 10).
- `scenes`: their `duration_ms` together are the length of the finished film. PostyFrames overlaps two scenes during a transition, so subtract it: 3 s with a 0.4 s `enter` after it counts 2600.
- `captions` and `assets` may be left out. Caption times start at 0 in each scene.
- `audio`: a finished mix that replaces the film's own sound. Leave it out to keep the sound of the film.
- `silent: true`: no sound, on purpose. Without it a video with no sound fails.
- `renderer`: `{ "kind": "postyframes", "film": "film.html" }`, `{ "kind": "remotion", "composition": "Tea" }`, or `{ "kind": "file", "file": "film.mp4" }` for a video that is already finished.
- Unknown fields are errors. Paths stay inside the project folder.

The person names an effect, or describes one ("flip it", "like a page that turns")? `framotion moves "their words"` gives the move they mean and its line of code. `framotion moves` lists all 29. They are written for Remotion.

Pictures from any other tool: `framotion new my-post 1.png 2.png` makes a carousel of them, `framotion check 1.png` checks one. The renderer is `{ "kind": "files", "files": ["01.png", "02.png"] }`, and `at_ms` is left out.

An image or carousel has `slides` in place of `fps`, `scenes` and `audio`. Each slide is the film at one moment, in publishing order:

```json
"kind": "carousel",
"slides": [{ "text": "One knot, no app", "alt": "A yellow rope in one loose loop", "at_ms": 500 }, { "text": "Pull. It holds.", "alt": "A white rope around a tight knot", "at_ms": 2500 }]
```

## What qc measures

| Check | Fails when | Usual cure |
|---|---|---|
| size, fps | the file differs from the spec | make film and spec the same |
| duration | more than 0.1 s off | subtract overlapping transitions |
| playable | H.264 that many phones and browsers show as black, such as yuv444p | encode with `-pix_fmt yuv420p` |
| black | nothing is shown for more than 0.5 s | a picture did not load, a gap between scenes, a long fade |
| blank | one flat colour with nothing in it for more than 0.5 s | a scene opens before its things are there: move their entrance forward |
| shape | with `check --for reels`: the film does not have the shape of that app | render it in 1080x1920, or 1920x1080 for youtube |
| voice, captions | the voice says other words than `narration` or the captions | say or write the same |
| caption-sync | a caption comes more than 0.4 s before or after its first word | move it |
| flashes | more than 3 in one second over a quarter of the picture | flash slower, smaller or weaker. It can cause seizures. A warning sign, not a medical test |
| freeze | the picture stands still too long | shorten the hold, or keep something moving |
| opening-motion | almost nothing moves in the first 1.6 s | start with movement, not with a title card |
| audio | sound is missing, or there although `silent` | add sound or say `silent` |
| loudness, true-peak | outside -16 to -12 LUFS, or over -1 dBTP | change the level of the mix |
| silence | a gap longer than 0.6 s, also when the sound ends before the picture | let a room tone or the voice go on |
| slide-count, readable, same-size, file-size | slides are missing, damaged, uneven or too big | render again, simplify the picture |
| srgb, opaque, not-blank | wrong colours, see-through, or nearly empty | give the slide a solid ground |

The limits stand in `pack.json` under `limits`. They belong to the person: ask before you change one.

`voice`, `captions` and `caption-sync` need whisper.cpp: `framotion words` says how to get it, `framotion setup --whisper <model>` turns it on. For a film without a spec: `framotion words film.mp4 --script text.txt --captions film.srt`. Names and numbers can be heard wrong, so read what it says before you change the film.

`framotion validate` also asks PostyFrames to look at every frame of `film.html` without drawing it: words that are cut off, covered or too small. Write `<film for="tiktok reels">` and it names each word under the buttons of these apps.

## Lessons

When your person corrects something that will matter again, propose a lesson for `pack/lessons.json`:

```json
{ "id": "short-hooks", "problem": "Nobody read the long title", "scope": "all", "rule": "Hooks have 6 words or fewer", "check": null, "approved": false, "source": "chat, 12 May" }
```

Only the person sets `approved` to true. `framotion lessons tip` prints the approved ones for everything and for `tip`.

## MCP

Agents that speak MCP can start `framotion mcp` and get the same steps as tools:

```json
{ "mcpServers": { "framotion": { "command": "framotion", "args": ["mcp"], "env": { "FRAMOTION_PACK": "/path/to/pack" } } } }
```

There is no approve tool. `ask` returns the link for your person; call `gate` afterwards for their answer. A render can take minutes; if your host gives up earlier, run `framotion render` in a shell.

## What it does not do

- It does not judge taste or facts. It cannot tell whether a claim in the film is true.
- It does not compare the words in the picture with the spec.
- It does not publish. Put your publishing keys behind `gate`, or the gate is only a promise.
- An agent with full access to a computer can fake an approval there. Keep the keys where the agent is not.
