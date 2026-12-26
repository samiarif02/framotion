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

- [ffmpeg](https://ffmpeg.org/download.html) on your computer.
- The `framotion` program, on macOS, Linux or Windows. When it is missing, Claude asks you first. If you say yes, it runs the installer in this plugin.

## What it runs and downloads

- **The installer** is `skills/video-quality-check/scripts/install.sh`, or `install.ps1` on Windows. It downloads framotion 0.11.0 from [its GitHub releases](https://github.com/samiarif02/framotion/releases/tag/v0.11.0), compares the file with a checksum that is written in the script, and puts one program in `.framotion/bin` in your user folder. It needs no administrator rights. The program is open source: [the code of this version](https://github.com/samiarif02/framotion/tree/v0.11.0).
- **The check** runs `framotion` and `ffmpeg` on the file you name, on your computer. It can save one picture with 12 moments of the film.
- **Words and captions** are optional. `framotion words` uses whisper.cpp, if you have installed it yourself.

To remove it, uninstall the plugin and delete `framotion` from `.framotion/bin` in your user folder.

## Your data

Your videos stay on your computer. The check sends nothing anywhere, there is no account, no key and no tracking. The only connection is the download from GitHub when you agree to install the program. What Claude reads of the results is handled like the rest of your chat with Claude.

## Help and security

- Questions and problems: [open an issue](https://github.com/samiarif02/framotion/issues).
- A security problem: [report it privately](https://github.com/samiarif02/framotion/security/advisories/new).

Licence: Apache-2.0. This is an independent project, not made by Anthropic.
