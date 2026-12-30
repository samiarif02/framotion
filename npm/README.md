# Framotion

**Your AI agent makes the video. You say yes.**

Eleven finished films, 3D and sound included. Your agent puts in your words, names and colours. Framotion renders the film on your computer, checks the finished file, and nothing goes out until a person has said yes to exactly that file. [See and hear the films](https://framotion.vercel.app/#films).

## With your agent

```
npx skills add samiarif02/framotion#skills
```

Then say: *Make a launch video for my app.* Or give it a video of you talking: *Edit talk.mov.* Three skills come with it: one makes a film, one edits a talking video (new, still being tested), one checks any video.

## By hand

```
npx framotion setup --approver ada
npx framotion films                   # once: gets them ready
npx framotion new my-film nudge       # your words stand at the top of the file it names
npx framotion render my-film
npx framotion qc my-film
npx framotion ask my-film             # a link for your phone: watch it, say yes
```

## Check a video you already have

```
npx framotion check video.mp4
```

It finds frozen, black or empty picture, dangerous flashing, a weak opening, wrong loudness and gaps in the sound, and says at which second and how to cure it.

## As an MCP server

```
{ "mcpServers": { "framotion": { "command": "npx", "args": ["-y", "framotion", "mcp"] } } }
```

## What it does on your computer

It needs [ffmpeg](https://ffmpeg.org/download.html), and Node.js 18 or newer. This package holds the program for macOS, Linux (x64, arm64) and Windows (x64), about 700 KB each when packed. No install script runs. The first start puts the program in `~/.framotion/bin`. `films` downloads our films once from this project's GitHub release and compares the checksum. There is no account, no key and no tracking, and your videos stay with you.

The films run on [Remotion](https://www.remotion.dev), which is free for individuals and companies of up to 3 people; larger ones need [a licence](https://www.remotion.dev/license).

Everything else: [github.com/samiarif02/framotion](https://github.com/samiarif02/framotion). Apache-2.0.
