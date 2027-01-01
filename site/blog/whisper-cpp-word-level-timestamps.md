# whisper.cpp word-level timestamps: one option is silently switched off, and the exact one is late

*Three ways to get word-level timestamps from whisper.cpp, measured against 52 pauses: which one is closest, why -dtw may return -1, and how to correct the first word after a pause. 1 January 2027*

For captions that light up word by word you need to know when each word begins. whisper.cpp can tell you in three ways. We measured them, and the result was not what we expected. Our own editor was using the worst one for the words that matter most.

All of this is whisper.cpp 1.9.5 with the model large-v3-turbo.

## The three ways

One word for each segment:

```
whisper-cli -m ggml-large-v3-turbo.bin -f voice.wav -ml 1 -sow -oj -of out
```

Every token with its times, in `offsets`, in milliseconds:

```
whisper-cli -m ggml-large-v3-turbo.bin -f voice.wav -ojf -of out
```

Every token with a time from dynamic time warping, in `t_dtw`, in hundredths of a second:

```
whisper-cli -m ggml-large-v3-turbo.bin -f voice.wav -dtw large.v3.turbo -nfa -ojf -of out
```

## Why t_dtw is -1

Leave out `-nfa` and you get a file in which every `t_dtw` is -1. There is no error. The reason stands in the log:

```
dtw_token_timestamps is not supported with flash_attn - disabling
```

Flash attention is on by default, and the two don't work together. If you also use `-np`, which prints only the results, you never see that line. `-nfa` switches flash attention off.

## Which one is right?

We let two computer voices read 28 short sentences each, with a pause between them. ffmpeg's `silencedetect` says when the voice begins again, 52 times in total. Then we looked how far away the nearest word start was.

| Method | Typical distance | Direction | Within 0.1 s |
|---|---|---|---|
| `-ojf`, offsets | 0.04 s | 0.02 s late | 37 of 52 |
| `-ml 1 -sow` | 0.04 s | 0.02 s late | 37 of 52 |
| `-dtw`, t_dtw | 0.22 s | 0.22 s late | 3 of 52 |

The first two give the same times. The third, which sounds like the exact one, is late after nearly every pause.

Computer voices are very clean, so we did it again with two phone recordings of a real person, and 23 pauses. Offsets: 0.10 s away, 13 of 23 within 0.1 s. `t_dtw`: 0.17 s away, 4 of 23. The gap is smaller, and the order is the same.

**What we did not measure:** words in the middle of a sentence. There is no silence before them, so we have nothing to compare with. This is about the first word after a pause.

## Let the sound decide

The first word after a pause is the one people notice, because the picture is still. And there you don't need the model at all: the voice begins where the sound gets loud.

1. Find every moment where at least 0.2 s of quiet ends and the voice stays.
2. Take the first word that whisper places near it, up to half a second later.
3. Move its start to that moment.

Leave all other words as they are. With this step, 51 of the 52 words start within 0.05 s of the voice. Before, with `t_dtw` minus a fixed 0.05 s, it was 3.

To be fair: our step and the measurement both listen for the end of silence, with different thresholds. So this shows that the step works, not that it is perfect.

The code is about 20 lines of Python without extra packages: look for `begins` and `on_time` in [this pull request](https://github.com/samiarif02/framotion/pull/26).

## Tokens are not words

whisper.cpp gives you pieces of words. A piece that begins with a space begins a new word:

```
words = []
for s in result["transcription"]:
    for t in s["tokens"]:
        text = t["text"]
        if text.startswith(("[_", "<|")) or not text.strip():
            continue
        if text.startswith(" ") or not words:
            words.append([text.strip(), t["offsets"]["from"] / 1000])
        else:
            words[-1][0] += text
```

This works for languages that put spaces between words.

## In short

- Want it simple? `-ojf` and `offsets`.
- `t_dtw` is -1? Add `-nfa`.
- Captions feel late after a pause? Correct the first word with the sound.

We found this while building a skill with which [AI agents edit talking videos](https://framotion.vercel.app/blog/edit-a-phone-video-with-your-agent). It is free and open source.
