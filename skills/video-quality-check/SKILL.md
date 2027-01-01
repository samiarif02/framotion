---
name: video-quality-check
description: Check a finished video file before it is posted, sent or handed over. Use after rendering or exporting any video, reel, short, ad or animation (Remotion, HyperFrames, PostyFrames, ffmpeg, CapCut, an AI video model), and when someone asks for video QA, to review, verify or test an MP4, why a video is too quiet or too loud, has silence, freezes or starts slowly, or whether it is ready to publish. Measures the real file, says what fails, at which second and how to cure it.
---

# Video quality check

You can't watch a film, but you can measure it and look at pictures of it. Do both before you say a video is done.

1. With Node.js 18 or newer, write `npx -y framotion` wherever `framotion` stands below: nothing to install, and no install script runs. The first start puts one program in `~/.framotion/bin`, so tell the person before you start it. Without Node.js: `framotion version`, or `~/.framotion/bin/framotion version`; if both are missing, ask the person whether you may install it (no administrator rights): `curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh`, or on Windows in PowerShell `irm https://raw.githubusercontent.com/samiarif02/framotion/main/install.ps1 | iex`. It also needs `ffmpeg`.
2. Run it on the finished file:

   ```
   framotion check video.mp4 --sheet look.png
   ```

   Add what was asked for: `--size 1080x1920`, `--fps 30`, `--seconds 15`. Add `--silent` only when the film has no sound on purpose. Add `--for reels` (or tiktok, shorts, stories, youtube) when you know where it goes: `look.png` then darkens what the buttons of that app cover, and no word, face or logo may stand there.
3. Every `FAIL` line names the problem, the second where it starts and the usual cure. Repair the source and render again. Do not repair the exported file when you have its source, except for loudness.
4. Open `look.png`: 12 moments from first to last, left to right. Look for cut-off or overlapping words, empty frames, wrong pictures, spelling and an ending that stops too early. The checks can't see these.
5. Has it a voice or captions? `framotion words video.mp4 --script script.txt --captions video.srt` names words that differ and captions that come too early or late. It needs whisper.cpp; the command says how to get it. Skip it when the person does not want that.
6. Run the check again on the new file until it says `all passed`. Then tell the person what you checked, what you changed and what you could not judge.

## What it measures

| Check | Fails when |
|---|---|
| size, fps, duration | the file is not what you asked for |
| playable | it is H.264 in a form many phones and browsers show as black |
| black | nothing is shown for more than 0.5 s |
| blank | one flat colour with nothing in it for more than 0.5 s |
| flashes | more than 3 flashes in one second over a quarter of the picture |
| freeze | the picture stands still for more than 1.5 s |
| opening-motion | almost nothing moves in the first 1.6 s |
| audio | there is no sound, or there is although you said `--silent` |
| loudness | outside -16 to -12 LUFS |
| true-peak | over -1 dBTP |
| silence | a gap in the sound longer than 0.6 s, also when the sound ends before the picture |

The limits suit short social videos. A talk, a tutorial or a slow film may need others, for example `--limit max_freeze_s=5 --limit max_silence_s=2`. Change a limit because the kind of film asks for it, never to turn a `FAIL` into a `PASS`, and tell the person that you did.

## When a person has to approve

`framotion guide` explains the full way: render, check, a person's yes that belongs to one exact file, and a gate that shuts when anything changes. `framotion ask` gives you a link where they say yes on their phone. Never publish a video or approve it yourself unless the person asked for that.
