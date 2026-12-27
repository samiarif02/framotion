---
name: video-quality-check
description: Check a finished video file before it is posted, sent or handed over. Use after rendering or exporting any video, reel, short, ad or animation, and when someone asks for video QA, to review, verify or test an MP4, why a video is too quiet or too loud, has silence, freezes or starts slowly, or whether it is ready to publish. Measures the real file with ffmpeg, says what fails, at which second and how to cure it.
---

# Video quality check

You can't watch a film, but you can measure it and look at pictures of it. Do both before you say a video is done. You need `ffmpeg` and `ffprobe`. If they are missing, say so and stop.

Put the real path in place of `video.mp4` and keep the quotes.

## 1. What is in the file

```
ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,width,height,avg_frame_rate,pix_fmt -of json "video.mp4"
```

Compare size, speed and length with what the person asked for. H.264 with a `pix_fmt` other than `yuv420p` or `yuvj420p` shows as black on many phones and browsers.

## 2. Picture

```
ffmpeg -hide_banner -nostats -i "video.mp4" -an -vf "scale=270:-2,freezedetect=n=-60dB:d=0.5,blackdetect=d=0.1:pic_th=0.999:pix_th=0.03" -f null -
```

Read the lines with `freeze_start`, `freeze_duration` and `black_start`. A `freeze_start` without an end lasts until the film is over.

The first moments decide whether people stay. This prints how much the picture changes from frame to frame in the first 1.6 seconds:

```
ffmpeg -v error -t 1.6 -i "video.mp4" -an -vf "scale=16:16:flags=area,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null -
```

When no value reaches 0.2, almost nothing moves: a weak opening.

## 3. Sound

```
ffmpeg -hide_banner -nostats -i "video.mp4" -vn -af "ebur128=peak=true:framelog=quiet,silencedetect=n=-55dB:d=0.1" -f null -
```

Only the `Summary` at the end and the `silence_` lines matter. `I:` is the loudness, `Peak:` the true peak. Also compare the length of the sound with the length of the picture.

## 4. Look at it

Make one picture with 12 moments. Put the length of the film in seconds in place of `LENGTH`, and a new file name in a temporary folder in place of `MOMENTS`:

```
ffmpeg -v error -y -i "video.mp4" -vf "fps=12/LENGTH,scale=360:-2,tile=4x3:padding=6:color=white" -frames:v 1 -c:v png -f image2 -update 1 "MOMENTS"
```

Open that picture and read it from left to right, top to bottom. Look for cut-off or overlapping words, empty frames, wrong pictures, spelling and an ending that stops too early. Look for quick flashes over a large part of the picture too: more than 3 in one second can harm people with photosensitive epilepsy, and these commands do not measure that. Tell the person so when the film has flashes.

## What is good

| Check | Good | Usual cure |
|---|---|---|
| Still picture | not longer than 1.5 s | let something move, or cut the part shorter |
| Black picture | not longer than 0.5 s | cut it out, or start the next picture earlier |
| Opening | something moves in the first 1.6 s | start in the middle of the action |
| Loudness | -16 to -12 LUFS | change the level of the whole mix |
| True peak | not over -1 dBTP | lower the level or use a limiter |
| Gap in the sound | not longer than 0.6 s | let a room tone, music or the voice go on |

These limits suit short social videos. A talk, a tutorial or a slow film needs others, for example 5 s for a still picture and 2 s for a gap. Change a limit because the kind of film asks for it, never to make a problem go away, and tell the person that you did.

## Then

1. Tell the person what fails, at which second, and what you suggest.
2. Repair the source and render again. Do not repair the exported file when you have its source, except for the loudness.
3. Never write over the person's file. Give a changed version a new name.
4. Measure the new file again. Then say what you checked, what you changed and what you could not judge.

This skill only checks. Never publish a video unless the person asked for that.
