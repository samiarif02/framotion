# Talking head video editing with a Claude skill: just say "edit this"

*A free, open-source video editing skill for Claude Code, Codex and Cursor that turns a plain talking head video into a finished reel: what you say, what it does, and what it cannot do yet. 1 January 2027*

You talk to your phone for half a minute. The video is fine, and nobody stops scrolling for it. An editor would add captions, cut the pauses, put pictures on the words that matter and make the sound even. That takes hours, and most people never find them.

Framotion now does this with the AI agent you already use, such as Claude Code, Codex or Cursor. You say "edit this", and you get back an edit in which every picture shows the word you are saying. Your voice and your face stay real.

![Left: a man sits on a green sofa, filmed with a phone. Right: the same moment in the finished edit, with the word hard standing large behind his head](/talk-before-after.jpg)

[Watch the whole thing side by side](https://framotion.vercel.app/talk), 37 seconds with sound. Left is the phone video, only cut and joined. Right is the finished edit. We made three versions in different looks, and this one was chosen.

![Eight scenes from the editor: a chart for profit, an envelope for inbox, a lock for safe, speech bubbles for talked, a target for goal, a calendar for appointment, a mousetrap for trap, gears for run](/talk-palettes.jpg)

## What you say

```
npx skills add samiarif02/framotion#skills
```

Then give your agent the video:

```
Edit talk.mov
```

That is all. You don't write a long prompt. The agent listens to the video first, then tells you what it understood and asks only what it can't know. We tested this with a fresh agent that got two short clips and nothing else. Its first answer, shortened and without the name:

> I listened to both: you lost three hours every month writing invoices, and now the app does it in ten seconds. I'd start on "every month" and leave out "hi everyone, um, so". Is that spelling of the name right? Upright, for reels? The clay look?

You can answer "yes". Everything else is its work: where to start, what goes, which pictures, which colours, where the colour changes.

## What happens in between

1. It listens. whisper.cpp finds the time of every word, on your computer.
2. It cuts. Long pauses get shorter, and slips go. Several clips filmed in different places become one talk, every voice equally loud.
3. It cuts you out of the picture, so that large words can stand behind you.
4. It writes a plan. The plan holds only your words, never seconds:

```
{ say: "I lost *three hours* every single day", as: "around" },
{ say: "and most of it went to *email.*", as: "object", show: "mail" },
```

5. Framotion finds the time of each word in your voice, draws the film and checks the finished file.

A plan that can't work stops with its reason. This one came from our own test:

```
beat 1 ("For more than *two years,*"): "two years," stands for 0.4 s only,
nobody can read that. Take the next words into this beat, or make it "low"
```

## Three looks

- **clay:** you in colour, walking through 3D scenes. For products and numbers.
- **print:** you in black and white, large words around your face, one strong colour. For stories and opinions.
- **film:** warm colours in your real room, white letters. For tutorials.

## What it can't do yet

- The full result needs a Mac. On Windows and Linux it can't cut you out by itself, so the words behind you and some scenes are missing.
- The part that understands speech is a file of 1.6 GB. Your agent should ask before it loads it.
- Names of companies come out wrong now and then. In one of our tests a product name came out three different ways. Read the words once before you say yes.
- A very busy background can flicker around the hair.
- It is new. We have tested it on a few phones and rooms, not on many.

It never makes you say something new. It only cuts and decorates. Nothing is posted anywhere; that stays with you.

## Try it

The four steps, for people: [framotion.vercel.app/talk](https://framotion.vercel.app/talk). The whole way, for agents: [skills/edit-a-talk](https://github.com/samiarif02/framotion/blob/main/skills/edit-a-talk/SKILL.md). It is free and open source under Apache-2.0. The scenes run on Remotion, which is free for individuals and companies of up to 3 people; [larger ones need a licence](https://www.remotion.dev/license).
