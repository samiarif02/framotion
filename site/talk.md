# Turn a phone video of you talking into a finished reel

Record 30 seconds on your phone, tell your AI agent "Edit talk.mov", and get captions, 3D objects, colours and sound that follow your words. Free, and on your own computer.

You talk to your phone for half a minute. Your AI agent turns that into an edit in which every picture shows the word you are saying. Your voice and your face stay real. Framotion works on your computer and sends nothing anywhere. Your agent may look at single pictures and at the words, as with everything you ask it to do.

[Before and after, 37 seconds with sound](https://framotion.vercel.app/talk-before-after.mp4): left three clips from a phone, only cut and joined, right the finished edit. We made three versions in different looks, and this one was chosen.

![Eight scenes from the editor: a chart for profit, an envelope for inbox, a lock for safe, two speech bubbles for talked, a target for goal, a calendar for appointment, a mousetrap for trap, and gears for run](https://framotion.vercel.app/talk-palettes.jpg)

## What you need

- **An AI agent that can use your computer**, for example Claude Code, Codex or Cursor.
- **A Mac**, for the full result. On Windows and Linux the editor can't cut you out of the picture by itself, so words behind you and some scenes are missing.
- **Node.js 18, Python 3, ffmpeg and whisper.cpp.** Your agent can install them with you. The part that understands speech is a file of 1.6 GB, loaded once.

## 1. Install the skill

```
npx skills add samiarif02/framotion#skills
```

## 2. Record yourself

- 30 to 60 seconds, one message.
- Light on your face, and some space above your head.
- Start with your strongest sentence. Your name can come later, on a name tag.
- Filmed in several places? That works too, just say the order.
- Move the original file to your computer. Messenger apps make it small and blurry.

## 3. Tell your agent

```
Edit talk.mov
```

That is all. Your agent listens to the video first. Then it tells you what it would do and asks for what it can't know, such as your title for the name tag. You can just say yes.

It suggests one of three looks, and you can choose another:

- **clay:** you in colour, walking through 3D scenes. For products and numbers.
- **print:** you in black and white, large words around your face, one strong colour. For stories and opinions.
- **film:** warm colours in your real room, white letters. For tutorials.

## 4. Watch it and say yes

Say what you want to change in normal words: "make the start faster", "another colour", "take out the part about the price". Nothing is posted anywhere. That stays with you.

## What it can't do yet

- It is new, and still being tested with more phones and rooms. A very busy background can flicker around your hair.
- It hears names of companies wrong now and then. Read the words once before you say yes.
- It never makes you say something new. It can only cut and decorate.

## Free, and open source

Framotion is free under Apache-2.0. The scenes run on Remotion, which is free for individuals and companies of up to 3 people; [larger ones need a licence](https://www.remotion.dev/license). Did something go wrong? [Tell us](https://github.com/samiarif02/framotion/issues), we read everything.
