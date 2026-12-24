# Framotion

**Agents make the video. Framotion proves it's ready.**

A small command-line engine for AI agents that make videos, images and carousels. It renders with the renderer you like, measures the finished file, and lets nothing out until a person has said yes to that exact file.

```
spec.json -> render -> qc -> a person's yes -> gate -> publish
```

Change one byte of the video or one word of the post after the yes, and the gate is shut again.

## Are you an agent?

Read [GUIDE.md](GUIDE.md), or run `framotion guide`. It is written for you. Want to work on Framotion itself? [AGENTS.md](AGENTS.md).

## Start

You need [ffmpeg](https://ffmpeg.org/download.html), [Rust](https://rustup.rs) to build it, and one renderer: [PostyFrames](https://github.com/xhusnain/postyframes/releases) or a [Remotion](https://www.remotion.dev) project.

```
cargo install --git https://github.com/samiarif02/framotion
framotion setup --approver ada --postyframes ./postyframes
framotion new my-video
framotion render my-video
framotion qc my-video
```

`framotion doctor` says what is missing and where to get it. Agents that speak MCP: `framotion mcp`.

## What it brings

- **Any model.** Plain commands, plain text, exit codes. Nothing is tied to one AI company.
- **Two renderers, one contract.** PostyFrames for films as one HTML file, Remotion for React projects. The spec stays the same, only `renderer` changes.
- **Checks on the finished file**, not on what the renderer says: size, speed, length, frozen picture, weak opening, loudness, peaks, gaps in the sound. For slides: damage, colours, see-through or empty pictures.
- **A yes that sticks to one version.** The approval holds the SHA-256 of the file, the report and the post text.
- **A pack for each brand:** who may approve, the limits, the lessons learned. It stays outside this repo.

## It caught us first

The first cut of [our own film](examples/launch) failed:

```
FAIL opening-motion  4.9 in first 1.6s (min 5.0)
```

The ball was too small to notice. It is larger now, and the film passes with 9.2.

## What it does not do

- It does not judge taste, and it can't tell whether a claim is true.
- It does not compare the words in the picture with the spec.
- It does not publish. Put your publishing keys behind `framotion gate`. An agent with full access to a computer can fake an approval there, so keep the keys somewhere else.
- Remotion makes videos only here, no images or carousels.
- Windows is untested.

## Licences

Framotion is [Apache-2.0](LICENSE). The renderers are separate programs with their own terms. PostyFrames is Apache-2.0. **Remotion is free for individuals and companies of up to 3 people; larger companies need a [paid licence](https://www.remotion.dev/license).** The Archivo typeface is under the SIL Open Font License.
