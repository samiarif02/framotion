# Put text behind a person in a video, with free tools on a Mac

*How to place a word behind a person in a video without an editing app: Apple's Vision cuts the person out, ffmpeg puts the layers together. Every command is tested. 1 January 2027*

A large word that stands behind somebody makes a flat video look deep. In an app like CapCut you do it by hand, and for a single video that is the quickest way. If you have many videos, or a program or an AI agent makes them, you want commands.

You need a Mac with Apple's command line tools (`xcode-select --install`) and ffmpeg. Nothing is uploaded.

![Left: a woman in a blue dress, a painting. Middle: the same as a white shape on black. Right: the word "muse" stands behind her head](talk-text-behind.jpg)

Our example is a short film of a painting, William Merritt Chase's portrait of Dora Wheeler, from the open collection of the Cleveland Museum of Art. Apple's Vision was made for real people, and it finds her anyway.

## 1. Cut the person out

macOS can already do this. This small program asks it for every picture of the film and writes a second film: white where the person is, black everywhere else.

```
curl -O https://raw.githubusercontent.com/samiarif02/framotion/main/examples/remotion/project/talk/matte.swift
swiftc -O matte.swift -o matte
./matte in.mp4 matte.mov
```

Our 3 seconds took 9 seconds. It also prints where the face is, which helps to place the word.

## 2. Make the word

Make a picture of exactly the size of your film, here 1280 x 960, with a transparent background and your word on it. Save it as `word.png`. Any design tool can do that.

Why not let ffmpeg write the word? Because the ffmpeg from Homebrew can't: in version 9.0.2 we got `No such filter: 'drawtext'`. The package `ffmpeg-full` is the larger one. A picture also lets you use any typeface.

## 3. Put the layers together

Back to front: the film, the word, the person.

```
ffmpeg -i in.mp4 -i matte.mov -loop 1 -i word.png -filter_complex "
  [0:v]split[back][front];
  [1:v]scale=1280:960,format=gray[mask];
  [front][mask]alphamerge[person];
  [back][2:v]overlay=0:0:shortest=1[text];
  [text][person]overlay=0:0[v]" \
  -map "[v]" -map "0:a?" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy out.mp4
```

- `split` gives you the film twice, once for the back and once for the person.
- `alphamerge` uses the white shape as transparency.
- `shortest=1` ends the looped picture together with the film.

## When it doesn't work

**`Input frame sizes do not match`.** The mask and the film need the same size to the pixel. Ours once came out 2 pixels narrower. That is what `scale` is for: write your own size there.

**The edge flickers.** Sometimes the mask is wrong for a single picture, often beside a fast hand. Take the middle one of three pictures. This drops the first and the last, so repeat both before it:

```
[1:v]scale=1280:960,format=gray,
     tpad=start=1:stop=1:start_mode=clone:stop_mode=clone,
     tmedian=radius=1,setpts=PTS-STARTPTS[mask];
```

**Somebody in the background is cut out too.** The program drops people who are much smaller than the main person. Two people of the same size both stay.

**No person, but a dog or a product?** This one only knows people.

## Where the word should stand

- Cover one letter, not three. "muse" can still be read. Three letters hidden and it is a riddle.
- Behind the head is strongest, since everybody looks at the face.
- Take a short word. The shorter it is, the larger it can be.
- A calm, darker background helps white letters.

## Or let an agent do it

We built this into a free skill for AI agents. There it is one line, and the word appears exactly when it is said:

```
{ say: "I lost *three hours* every day", as: "behind" }
```

[How that works](https://framotion.vercel.app/blog/edit-a-phone-video-with-your-agent), and [the four steps for your own video](https://framotion.vercel.app/talk).
