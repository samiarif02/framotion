# We used our own tool like strangers. Nine things went wrong.

*An empty folder, our own instructions, and a film with a different name in it. 28 December 2026*

All our tests were green. So we did something else: we took an empty home folder, followed our own instructions word for word, and made a film with other words in it. A bakery called Crumb.

We did get a film. It was wrong, and our tool said it was fine.

## The film that only knew one name

Our film [Nudge](https://framotion.vercel.app/#films) ends on an old departure board that spells the name of the product. We typed "Crumb". The board stayed empty.

The reason was simple. We had only drawn the letters that we needed ourselves: N, U, D, G and E. Small letters in the other lines disappeared too.

The worst part: every automatic check passed. The picture moved, the sound was right, nothing was black. A check can measure a film. It can't know that a name is missing.

Now the board writes all letters and digits. And if a text does not fit, the render stops and says which one.

![The departure board with our own words, and the name Crumb & Co at the end](nudge-crumb.jpg)

## The other eight

1. In another film the name was a fixed drawing. You could not change it at all.
2. Three films had words hidden deep in the code, where nobody would look.
3. Long names ran out of the picture.
4. A second film from the same template changed the first one. Both used the same file.
5. After the install, the short command from our instructions did not work yet.
6. One step sent people to other tools, although our films were already there.
7. Another step ended by telling you to run the step you had just run.
8. The install and the render were silent for so long that they looked broken.

On the way, a new test found one more: on Windows you could not render the same film twice.

All of this is fixed in [version 0.11.1](https://github.com/samiarif02/framotion/releases/tag/v0.11.1). One thing is still open: our film Open can only spell OPEN.

## Then we made a typo

When we tried the finished version, we broke a film file by accident. The error message was one word: `undefined`.

The useful line was there, with the file and the line number. We had cut it off, because we only showed the end of a long message. The next version shows it.

## What we took from it

- Green tests say that the program does what we thought of. They say nothing about what we did not think of.
- Use your own words, not the ones from the example. The example always works.
- Start in an empty folder. Your own computer already has everything.
- Write down every moment when you have to think. Each one is a bug, also when nothing crashes.

It took one afternoon, and it was worth more than any feature we could have built that day.

Want to try it yourself? [Pick a film](https://framotion.vercel.app/#films) and put your own name in it. If something goes wrong, [tell us](https://github.com/samiarif02/framotion/issues).
