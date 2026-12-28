# Your agent says the video is done. It never watched it.

*How a coding agent can check a video it made, without being able to watch it. 24 December 2026*

Ask a coding agent for a video and it will write the code, render the file and tell you it is ready. What it knows at that moment is that the render command did not fail. It has not seen the film, and it has not heard it.

So the mistakes that reach you are the ones no error message reports: a silent start, a last scene that stands still, a voice that is too quiet, a word cut off at the edge.

An agent can't watch a film the way you do. It can do two other things well: **read numbers** and **look at pictures**. That is enough to catch most of this.

## 1. Measure the finished file

Not the source, and not what the renderer reports. The file that will be posted.

- Is it the size, speed and length that was asked for?
- Where does the picture stand still, and for how long?
- Does anything move in the first second and a half?
- How loud is it, and is there a hole in the sound?

ffmpeg can answer all of these. [Here are the commands](https://framotion.vercel.app/blog/ffmpeg-silence-freeze-loudness), with the defaults that hide problems.

## 2. Look at twelve moments

Most coding agents can open a picture. One picture with twelve moments of the film shows overlapping words, empty scenes and an ending that stops too early.

![Twelve moments of our own launch film in one picture](sheet.jpg)

That is our own launch film. Numbers can't tell you that a headline is spelled wrong. A picture can.

## 3. Leave the yes to a person

Numbers and pictures can show that a video is broken. They can't show that it is good, or that what it says is true. The agent should say what it checked and what it could not judge, and then wait.

## What happened when we tried it

We taught these steps to a small, cheap model as a skill. Then we gave it the first 14 seconds of an old film of ours and one sentence: "I just exported promo.mp4 for YouTube. Is it ready to post?" We did not mention any tool.

It picked the skill by itself, ran the check, opened the picture and answered (shortened):

> **Not ready yet.** Silence: 1.16 s gap at the very start (0.0 s). The max is 0.6 s. The cure is in the source: let room tone, music or the voice run under the opening. I can't fix this from the export.

It also found that the film was too quiet, and it named two frames to look at in full size, because it had only seen them small. We had not noticed the silent start ourselves.

This was one film and one model, not a study. But the whole answer cost about one cent.

## Give it to your agent

```
npx skills add samiarif02/framotion#skills
```

Then make a video as always, with Remotion, HyperFrames, ffmpeg or anything else, and ask if it is ready. The skill is free and open source, and it asks you before it installs the program it needs. [See what it checks](https://framotion.vercel.app/#check).
