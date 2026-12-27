# Claude's directory refused our plugin twice. The third version is better.

*What two refusals taught us about a plugin that lets Claude check a finished video. 27 December 2026*

Claude can make a video, but it can't watch one. We build a small tool that measures the finished file, so we wanted a plugin that lets Claude use it. Since today it is in Claude's own directory. It took three tries, and the refusals made it better.

## First try: "needs a person's approval"

Our first plugin told Claude to use our own program, Framotion. If it was missing, people got a link to install it.

An automatic check refused it. The page did not say which line was the problem. It gave examples, and one of them fitted: the plugin "might run a little-known package".

That is us. Framotion had been public for two days. Why should somebody install a program they have never heard of, only to find out if a video is too quiet?

We could have appealed. Instead we asked what the plugin really needs. The answer was ffmpeg, which many people who work with video already have.

## Second try: only ffmpeg

So we wrote the whole check again as plain ffmpeg commands that Claude can run and read. No program of ours, no script, no download.

Then we tested both ways on the same two files: a good film, and one that we broke on purpose. The plain commands found the same problems at the same seconds:

| Problem in the broken film | Our program | Plain ffmpeg |
|---|---|---|
| Black picture at the start | 1.2 s | 1.2 s |
| Picture stands still from 5.2 s | 3.0 s | 3.0 s |
| Longest gap in the sound | 3.2 s | 3.2 s |
| Loudness | -48.3 LUFS | -48.3 LUFS |

It was refused again, for a detail. Our text told Claude to save a picture called `look.png`. In a new plugin that has an icon, no text may name an image file.

## Third try

We took the file name out. A few minutes later the page said "Approved".

## What it does now

Add [Framotion from Claude's directory](https://claude.ai/customize/plugins/id/4c89e26d-f43a-44d7-9768-ae8319e88223%40anthropic-plugin-directory?via=directory), then ask something like:

- "Check `reel.mp4` before I post it on Instagram."
- "Why is this video too quiet? Tell me what to change."

Claude measures the file and looks for a frozen or black picture, a weak opening, wrong loudness and gaps in the sound. Then it looks at twelve moments of the film in one picture:

![Twelve moments of our film Nudge in one picture](nudge-sheet.jpg)

It tells you what fails, at which second, and what usually cures it. Your video stays on your computer.

Two things it can't do. It does not measure quick flashes, which can harm people with photosensitive epilepsy. Our full program does. And it can't tell you if a film is good. That is still your job.

## If you make a plugin yourself

- Ask what it really needs. Everything that people must install first is a reason to say no, for a check and for a person.
- If your organization is not verified, leave scripts out. Ours were blocked before we could even submit.
- If you have an icon, name no image file in your text.
- Keep the repository small. Ours holds films and was too big, so the plugin has a branch of its own with six files.

This is an independent project, not made by Anthropic. The plugin is free and [open source](https://github.com/samiarif02/framotion/tree/claude-plugin).
