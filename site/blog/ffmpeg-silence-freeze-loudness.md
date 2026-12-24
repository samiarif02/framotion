# ffmpeg found no silence in our video. It starts with 1.16 seconds of it.

*How to find silent gaps, frozen frames and quiet sound in a video with ffmpeg, and the defaults that hide them. 24 December 2026*

We ran ffmpeg's silence detector on a 45 second film of ours. It found nothing. The film opens with more than a second of dead silence.

The detector was not broken. By default it only reports a gap that lasts **2 seconds or longer**. In a 15 second video, 2 seconds is forever. The freeze detector has the same default. Here are commands with better settings. All output below is from that one real film, with ffmpeg 9.0.2, shortened to the lines that matter.

## Find silent gaps

```
ffmpeg -hide_banner -nostats -i film.mp4 -vn -af silencedetect=noise=-55dB:d=0.5 -f null -
```

```
silence_start: 0
silence_end: 1.159875 | silence_duration: 1.159875
silence_start: 3.571104
silence_end: 4.099917 | silence_duration: 0.528813
silence_start: 22.201604
silence_end: 23.010854 | silence_duration: 0.80925
```

`d` is the shortest gap you want to hear about, in seconds. `noise` is how quiet counts as silent. Half a second in the middle can be a pause that you want. More than a second at the start is where people scroll on.

## Find a frozen picture

```
ffmpeg -hide_banner -nostats -i film.mp4 -an -vf freezedetect=n=-60dB:d=0.5 -f null -
```

```
freeze_duration: 0.7
freeze_end: 41.216667
freeze_start: 44.3
```

Look at the last line. There is a start, but no duration and no end. When the picture is frozen until the film is over, ffmpeg never prints the end. A script that only reads `freeze_duration` misses exactly the freeze that matters most, the dead ending. Count the missing end as the length of the film.

## Measure loudness and peaks

```
ffmpeg -hide_banner -nostats -i film.mp4 -vn -af ebur128=peak=true -f null -
```

```
I:         -17.2 LUFS
Peak:       -3.8 dBFS
```

`I` is the loudness of the whole film. Around -14 LUFS is a common target for social video. We found no official number from TikTok or Instagram, so treat it as a habit, not a law. Keep the peak under -1, or the sound can distort when a platform compresses it again.

## Make it louder without guessing

Measure first, then use what you measured. One pass alone has to guess while it listens.

```
ffmpeg -hide_banner -nostats -i film.mp4 -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -
```

Put the numbers it prints into the second pass:

```
ffmpeg -i film.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=-17.26:measured_TP=-3.76:measured_LRA=4.30:measured_thresh=-28.06:offset=0.18:linear=true -ar 48000 -c:a aac -b:a 192k louder.mp4
```

Ours went from -17.2 to -14.0 LUFS. The picture is copied, so it loses nothing. Keep `-ar 48000`: loudnorm can change the sample rate if you leave it out.

The silent start was still there afterwards. Louder silence is still silence. That one has to be repaired in the edit, with a room tone, music or an earlier first word.

## See the whole film in one picture

```
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 film.mp4)
ffmpeg -i film.mp4 -an -vf "fps=12/$d,scale=320:-2,tile=4x3" -frames:v 1 sheet.png
```

Twelve moments, first to last. You see a cut-off word or an empty scene in seconds.

## Or run all of it at once

We put these checks into one free, open-source command, with settings for short videos and the missing freeze end counted:

```
framotion check film.mp4 --sheet look.png
```

```
PASS freeze          longest still 0.92s at 44.3s (max 1.5)
FAIL loudness        -17.2 LUFS (-16 to -12)
FAIL silence         longest gap 1.16s at 0.0s (max 0.6)
```

It runs on your computer and needs only ffmpeg. [Get Framotion](https://framotion.vercel.app/#check).
