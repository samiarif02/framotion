# An iron glove for "bots" looks great. Nobody guesses the word.

*How we choose pictures for a video of someone talking: the sound-off test, things that act when their word is said, and a colour that turns with the story. 1 January 2027*

Our first edit of a founder's video looked good in every still. It was black and white with one light blue, and it used beautiful old things from a museum's open collection: an old coin for "budget", an iron glove for "bots", an empty purse frame for "where the money goes", a knight's helmet for the company.

The person we made it for watched it and said two things. The objects had nothing to do with what was said. And it was the same light purple as the last one.

Both were true.

![The word "bots" twice. Left: an old iron glove on a pale ground. Right: five small robots on dark red](talk-bots.jpg)

## The sound-off test

Most people watch a reel without sound at first. So for every picture we now ask one question: **would a stranger with the sound off guess the word?**

The glove fails. You need to know that a glove is armour, that armour is a kind of protection, and that bots are what you protect against. Nobody does that in the second they give a reel. Five robots pass: you see them and think "bots".

A picture that doesn't fit the word is worse than none. The face alone at least doesn't confuse.

## Things that act on their word

So we built things of today, in 3D, each about as high as a word and each with a job: a pointer that clicks an ad, a swarm of pointers that keep clicking, a cart that stays empty, money that flies away, a shield that false clicks bounce off, a magnifying glass that finds the odd one out. Twenty of those, and eight more since: a robot that shrugs, one that reads, one that gets a cap, dice for a guess, a price tag that can't make up its mind.

They move when their word is said, not before. A robot that claims to know says something new every few frames and settles on the most confident answer:

![A robot says 42%, then Yes!, then 1987, then Trust me, while the words "makes one up" appear](talk-says.jpg)

In a plan it is one line:

```
{ say: "It just *makes one up.*", as: "object", show: "robot-says", label: "42%|Yes!|1987|Trust me" }
```

When a thing is missing, Poly Haven has more than 500 real models, all CC0. Our editor looks through them and brings one in:

```
python3 films/talk/thing.py find trap mouse
python3 films/talk/thing.py get mousetrap my-talk
```

Old sculptures still have a place: when the word is about them.

## A colour with a meaning

We now have nine palettes, each with two colours, and the agent picks one that fits the topic and that the last video didn't use. The second colour waits for the turn of the story:

```
{ say: "That is why we built *Crumb.*", as: "object", show: "shield", turn: true }
```

Red while someone talks about the problem, green from the moment the answer comes. People feel the turn before they read it.

It went wrong once. On a green ground, an object takes the other colour of the palette, so our shield came out red, exactly where it should have said "safe". We put it on a dark ground instead. A colour that means something has to mean it everywhere.

## What we check now

- Every picture passes the sound-off test.
- One palette for the whole video, a new one for the next.
- The second colour comes only at the turn.
- We look at the first frames of every object that moves. That is where mistakes hide.

All of it is in Framotion's skill [edit-a-talk](https://github.com/samiarif02/framotion/blob/main/skills/edit-a-talk/SKILL.md), free and open source. How to use it: [framotion.vercel.app/talk](https://framotion.vercel.app/talk).
