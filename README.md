# Framotion: the check before a video goes out

Claude can make or edit a video, but it can't watch one. This plugin lets Claude measure the finished file and look at it, before you post it, send it or hand it over.

It finds a frozen or black picture, a weak opening, wrong loudness, gaps in the sound, and a wrong size, speed or length. For each problem it says at which second it starts and what the usual cure is.

## Try it

- "Check `reel.mp4` before I post it on Instagram."
- "Why is this video too quiet? Tell me what to change."
- "I rendered `launch.mp4`. It must be 1920x1080 and 30 seconds long. Is it ready to send?"

Claude runs the check, looks at 12 moments of the film in one picture, and tells you what fails, what it changed and what it could not judge.

## What it needs

Only [ffmpeg](https://ffmpeg.org/download.html) on your computer. The plugin holds instructions for Claude and no program. It downloads and installs nothing.

## What it runs

`ffprobe` and `ffmpeg`, on the file you name, on your computer. It can save one picture with 12 moments of the film. It never writes over your video and never publishes anything.

It does not measure quick flashes. Claude looks for them in the picture and says that this is no safe test for photosensitive epilepsy.

## Your data

[Privacy](https://github.com/samiarif02/framotion/blob/claude-plugin/PRIVACY.md): your videos stay on your computer. The check sends nothing anywhere, there is no account, no key and no tracking. What Claude reads of the results is handled like the rest of your chat with Claude.

## Help and security

- Questions and problems: [open an issue](https://github.com/samiarif02/framotion/issues).
- A security problem: [report it privately](https://github.com/samiarif02/framotion/security/advisories/new).

Licence: Apache-2.0. This is an independent project, not made by Anthropic.
