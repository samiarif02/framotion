# The whole film measured −15.9 LUFS. One clip in it was 9 dB quieter.

*How to check and level the voice of clips filmed in different places with ffmpeg, and why a measurement of the whole film missed a quiet part. 1 January 2027*

One talk, three phone clips, filmed in one office: far away, at a desk, close to the camera. We joined them into one 37-second film. The voice measured −15.9 LUFS over the whole film, close to our target of −15. Every check passed.

Then a person watched it and said: the second part is quiet. It took them a few seconds. No number had noticed.

## Measure each part

ffmpeg measures any stretch of a film with `-ss` and `-t`:

```
ffmpeg -ss 4.6 -t 3.5 -i film.mp4 -af ebur128 -f null - 2>&1 | grep " I:" | tail -1
```

For each clip, on the finished film:

![Bars for the three clips. Before: −16.1, −24.7 and −15.5 LUFS. After: −15.1 each](talk-loudness.jpg)

| Clip | Before | After |
|---|---|---|
| 1, far away | −16.1 LUFS | −15.1 LUFS |
| 2, at a desk | −24.7 LUFS | −15.1 LUFS |
| 3, close | −15.5 LUFS | −15.1 LUFS |
| Whole film | −15.9 LUFS | −15.1 LUFS |

The second clip was about 9 dB below the others. It is only 3.5 seconds of 37, and integrated loudness is an average over the whole time, so the total hardly moved.

## Why it happened

Each clip had been levelled on its own before joining, with `loudnorm` over the whole clip. The second one begins with three and a half seconds of the phone being picked up and set down before the first word. That part was louder than the talk itself: −30.8 against −32.2 LUFS in the original file.

We did not find out how much of the 9 dB came from that alone. We changed the method so that it no longer matters: measure only what stays in the film.

## Measure what stays

Now the clips are cut first and joined, and only then each stretch is measured and set:

```
[0:a]atrim=4.17:8.17,asetpts=PTS-STARTPTS,
     acompressor=threshold=-26dB:ratio=2.6:attack=6:release=140:knee=6,
     volume=GAINdB[a1]
```

- `atrim` takes the part of the finished cut that belongs to one clip.
- A gentle compressor first, so that one loud word doesn't decide for a whole clip.
- `GAIN` is −15 minus what ebur128 measures for that part. A part at −24 gets 9 dB.
- After joining, one `alimiter` catches the peaks.

The numbers after the fix are in the table above. Each clip lands at −15.1.

## What to take from it

**A number for the whole film can hide a hole.** When a film is made of clips, measure each one. Our own check measures the whole film too, so it would have passed this one as well; until it measures parts, the command above does.

And listen once, from start to end, before anybody else does.

In Framotion 0.14.1 this happens by itself when you give several clips in their order:

```
python3 films/talk/prepare.py first.mov my-talk --then second.mov --then third.mov
```

The code is in [prepare.py](https://github.com/samiarif02/framotion/blob/main/examples/remotion/project/talk/prepare.py), look for `even`. Framotion is free and open source.
