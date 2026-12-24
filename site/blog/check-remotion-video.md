# Your Remotion render worked. Here is how to know if the video did.

*How to check a Remotion video before you post it: four common problems, the line that causes each one, and one npm script that catches them. 24 December 2026*

`remotion render` ends with a file and no error. That tells you the code ran. It doesn't tell you that the film starts with a second and a half of nothing.

So we made a small Remotion film with four mistakes that are easy to make, rendered it with Remotion 4.0.539 and checked the finished file. Then we repaired it. All numbers here come from those renders.

![Top: the first version, nothing happens in the first two pictures. Bottom: the repaired version starts at once](remotion-before-after.jpg)

## Check the finished file

```
npx remotion render src/index.ts Promo out/promo.mp4
framotion check out/promo.mp4 --sheet out/look.png
```

```
FAIL freeze          longest still 2.02s at 4.0s (max 1.5)
FAIL opening-motion  0.0 in first 1.6s (min 5.0)
FAIL loudness        -24.5 LUFS (-16 to -12)
FAIL silence         longest gap 1.50s at 0.0s (max 0.6)
```

Remotion had reported no problem, and it was right: it rendered exactly what the code said.

## The film stands still at the end

The last animation was over at 4 seconds. The composition was 6 seconds long.

```
<Composition id="Promo" durationInFrames={180} fps={30} ... />
```

Set `durationInFrames` to the end of the last animation plus a short hold. We went from 180 to 105 frames, which leaves one second to read the ending.

## Nothing moves at the start

The cup came in with a spring that waited 45 frames.

```
spring({ frame: frame - 45, fps })
```

In Studio you know that something is about to come. A person who scrolls past does not. Start the first movement at frame 0: `spring({ frame, fps })`. Our reading went from 0.0 to 20.1.

## The sound starts late

```
<Sequence from={45}><Audio src={staticFile("music.mp3")} /></Sequence>
```

The sound was tied to the same 45 frames, so the film began in silence. Put music or a room tone at frame 0, and only the voice or effects in a later `Sequence`.

## The sound is too quiet, or then too loud

We had `volume={0.2}` and measured -24.5 LUFS. So we removed it, which means full volume, and rendered again: -10.4 LUFS. Now it was too loud. Guessing went wrong in both directions.

You can calculate it instead:

```
new volume = old volume × 10 ^ ((target - measured) / 20)
0.2 × 10 ^ ((-14 + 24.5) / 20) = 0.67
```

With `volume={0.67}` the film came out at -13.8 LUFS. This works when one volume controls the whole mix. If you have a voice and music, find their balance first and then change both by the same factor. If the result is above 1, make the audio file itself louder.

## Make it one command

```
"scripts": {
  "film": "remotion render src/index.ts Promo out/promo.mp4 && framotion check out/promo.mp4 --size 1080x1920 --fps 30 --sheet out/look.png"
}
```

`framotion check` ends with exit code 1 when something fails, so `npm run film` fails too. An agent that runs the script sees which second to repair and tries again. Then open `out/look.png`, twelve moments of the film, because no number knows if a headline is spelled right.

The limits fit short social videos. A tutorial may stand still for longer: add `--limit max_freeze_s=5`.

## Get it

Framotion is free, open source and works next to Remotion. It needs only ffmpeg.

```
curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh
```

It lands in `~/.framotion/bin`, so add that folder to your `PATH` for the script above. macOS and Linux are ready, Windows is untested. To teach your agent the whole routine: `npx skills add samiarif02/framotion`. [More about the checks](https://framotion.vercel.app/#check).

Remotion has its own licence: free for individuals and companies of up to 3 people, [paid for larger ones](https://www.remotion.dev/license).
