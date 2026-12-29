# 56,000 small balls, drawn one by one: how our film got four times faster

*Why a three.js InstancedMesh can be slow on a computer without a graphics card, and what helped. 29 December 2026*

In our film [Oomph](https://framotion.vercel.app/#films) a small speaker stands on a dry plain, and every beat throws blue grains into the air. There are 56,000 of them.

On a Mac with its graphics chip this renders in about half a minute. On GitHub's test machines, which have no graphics card, it took 22 minutes on Linux and 39 on Windows. Many people render on machines like that: a server, a cloud job, an agent in a container.

## Measure first

Without a graphics card, the browser draws with the processor. You can force that on any computer, for example with Remotion:

```
npx remotion render Oomph out --sequence --frames=30-34 --gl=swangle --concurrency=1
```

One frame took about 3 seconds. Close or far away made no difference, and that was the first clue.

## What did not help

We changed one thing at a time and measured the same frame:

| Change | Seconds per frame |
|---|---|
| As it was: 80 sides on each ball | 3.1 |
| 20 sides | 2.0 |
| 8 sides | 1.9 |
| 4 sides | 2.0 |
| 20 sides, shadow picture at a quarter of the size | 2.0 |
| 4 sides, only a quarter of the balls | 0.7 |

From 20 sides down, the shape did not matter any more. The size of the shadow did not matter either. Only the number of balls did.

That was a surprise, because we used `InstancedMesh`, the usual advice for many equal things in three.js. A graphics card is good at it. In our measurements without one, every single ball had its price, however simple it was.

## What helped

**One shape instead of 56,000.** For each frame we now work out where the corners of all balls are and write them into one `BufferGeometry`. More work for JavaScript, much less for the drawing.

**Leave out what nobody sees.** Balls outside the picture are skipped. With one exception that we first forgot: a ball high in the air can be out of the picture while its shadow is in it.

**Round only where it counts.** Balls close to the camera keep 80 sides, all others get 20.

One frame now takes 0.6 to 0.7 seconds. The test on GitHub takes 10 to 16 minutes, on both systems. It swings because those machines are not always equally fast.

## Does it look the same?

Old on the left, new on the right:

![Two parts of the film, before and after, side by side](oomph-before-after.jpg)

We compared six frames by numbers too: the similarity (SSIM) was between 0.979 and 0.995, where 1 means equal.

## When this is worth it

If your film only ever runs on a graphics card, keep `InstancedMesh`. It is simpler. If it may run on a server, measure one frame with `--gl=swangle` before you make the shapes simpler. We would have made the balls simpler and simpler, for nothing.

The code is [open source](https://github.com/samiarif02/framotion/blob/main/examples/remotion/project/src/Oomph.tsx). Look for `heap`.
