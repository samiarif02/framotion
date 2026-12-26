# Framotion: the check before a video goes out

Claude can make or edit a video, but it can't watch one. This plugin lets Claude measure the finished file and look at it, before you post it, send it or hand it over.

It finds a frozen, black or empty picture, dangerous flashing, a weak opening, wrong loudness, gaps in the sound, and a wrong size, speed or length. For each problem it says at which second it starts and what the usual cure is.

## Install

```
/plugin install framotion --marketplace samiarif02/framotion
```

## Try it

- "Check `reel.mp4` before I post it on Instagram."
- "Why is this video too quiet? Tell me what to change."
- "I rendered `launch.mp4`. It must be 1920x1080 and 30 seconds long. Is it ready to send?"

Claude runs the check, looks at 12 moments of the film in one picture, and tells you what fails, what it changed and what it could not judge.

## What it needs

- The free, open source program [Framotion](https://github.com/samiarif02/framotion#get-it), on macOS, Linux or Windows. You install it yourself. The plugin does not download or install anything.
- [ffmpeg](https://ffmpeg.org/download.html) on your computer.

## What it runs

- **The check** runs `framotion` and `ffmpeg` on the file you name, on your computer. It can save one picture with 12 moments of the film.
- **Words and captions** are optional. `framotion words` uses whisper.cpp, if you have installed it yourself.

## Your data

[Privacy](https://github.com/samiarif02/framotion/blob/claude-plugin/PRIVACY.md): your videos stay on your computer. The check sends nothing anywhere, there is no account, no key and no tracking. What Claude reads of the results is handled like the rest of your chat with Claude.

## Help and security

- Questions and problems: [open an issue](https://github.com/samiarif02/framotion/issues).
- A security problem: [report it privately](https://github.com/samiarif02/framotion/security/advisories/new).

Licence: Apache-2.0. This is an independent project, not made by Anthropic.
