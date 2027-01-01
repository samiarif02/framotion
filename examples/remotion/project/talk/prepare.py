#!/usr/bin/env python3
"""A plain video of someone talking -> all that the edit needs. Everything happens on this computer, nothing is sent anywhere.

  python3 prepare.py my-video.mov ada --model ggml-large-v3-turbo.bin

It listens to every word, takes out long pauses, cuts the person out, follows the face, and writes a first plan:
  src/ada.film.tsx        the plan: change this one
  src/talks/ada.json      the words with their times. A name was misheard? Correct it here, and the captions are right.
  public/talks/ada/       the picture and the voice
  ada/spec.json           in the folder where you are: so `framotion render ada` and `framotion qc ada` work
Needs ffmpeg and whisper-cli (whisper.cpp). The person is cut out with what macOS has built in; elsewhere bring your own black and white film with --matte."""
import argparse, array, json, math, os, pathlib, platform, re, shutil, subprocess as sp, sys, tempfile, time
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("video"); p.add_argument("name", help="small letters, numbers and -")
p.add_argument("--model", default=os.environ.get("WHISPER_MODEL"), help="a whisper.cpp model, large-v3-turbo is best")
p.add_argument("--language", default="auto")
p.add_argument("--shape", choices=["portrait", "landscape"], help="as the video, when you say nothing")
p.add_argument("--then", action="append", default=[], metavar="VIDEO", help="the next clip of the same talk. Can stand several times, in order")
p.add_argument("--lead", type=float, default=0.1, help="seconds of picture before the first word")
p.add_argument("--drop", action="append", default=[], metavar="FROM-TO", help="seconds of the video that go: a slip, a second try. Can stand several times")
p.add_argument("--pause", type=float, default=0.45, help="pauses longer than this are cut to it (0: keep all)")
p.add_argument("--matte", help="a film as long as the finished cut, white where the person is")
p.add_argument("--words", action="store_true", help="only listen, print the words with their seconds, and stop")
o = p.parse_args(); here = pathlib.Path(__file__).resolve().parent; proj = here.parent; FPS = 30; began = time.time()
def fail(t): sys.exit("prepare: " + t)
def run(*c):
    r = sp.run([str(x) for x in c], capture_output=True, text=True, errors="replace")
    if r.returncode: fail(f"{c[0]} stopped: {(r.stderr.strip() or r.stdout.strip())[-600:]}")
    return r.stdout
def begins(wav):
    """The moments when a voice begins after a pause, heard in the sound itself."""
    raw = sp.run(["ffmpeg", "-v", "error", "-i", str(wav), "-af", "highpass=f=120", "-f", "s16le", "-ac", "1", "-ar", "8000", "-"], capture_output=True).stdout; a = array.array("h"); a.frombytes(raw[:len(raw) // 2 * 2]); n = 80
    db = [10 * math.log10(max(1, sum(x * x for x in a[i:i + n]) / n) / 32768 ** 2) for i in range(0, len(a) - n, n)]; s = sorted(db)
    if len(db) < 60: return []
    low, high = s[len(s) // 10], s[len(s) * 9 // 10]; line = low + (high - low) * .42
    return [] if high - low < 14 else [i / 100 for i in range(20, len(db) - 12) if db[i] >= line and max(db[i - 20:i]) < line and sum(x > line for x in db[i:i + 12]) >= 8]
def on_time(words, starts):
    """whisper.cpp gives the first word after a pause about 0.2 s too late. There the sound knows it better."""
    for o in starts:
        k = next((k for k, w in enumerate(words) if w[1] > o - .12), None)
        if k is not None and words[k][1] - o < .5 and (k == 0 or words[k - 1][1] < o - .2): words[k][1] = max(0, o - .03)
    return words
def even(film, marks, out):
    """The voice of every clip at the same level. Measured on what stays in the film: a knock on the phone before the first word would count otherwise."""
    end = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", film)); marks = [0, *marks, end]; parts = []
    calm = "highpass=f=75,acompressor=threshold=-26dB:ratio=2.6:attack=6:release=140:knee=6"
    for i, (a, b) in enumerate(zip(marks, marks[1:])):
        r = sp.run(["ffmpeg", "-v", "info", "-i", str(film), "-vn", "-af", f"atrim={a:.4f}:{b:.4f},{calm},ebur128", "-f", "null", "-"], capture_output=True, text=True, errors="replace").stderr
        loud = re.findall(r"I:\s+(-?[\d.]+) LUFS", r); gain = max(-12, min(18, -15 - float(loud[-1]))) if loud else 0; parts.append(f"[0:a]atrim={a:.4f}:{b:.4f},asetpts=PTS-STARTPTS,{calm},volume={gain:.2f}dB,afade=t=in:d=0.01,afade=t=out:st={max(0, b - a - .01):.4f}:d=0.01[e{i}]")
    n = len(parts); run("ffmpeg", "-v", "error", "-y", "-i", film, "-filter_complex", ";".join(parts) + ";" + "".join(f"[e{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1,alimiter=limit=0.72:attack=3:release=60:level=0,aresample=48000[a]", "-map", "0:v", "-map", "[a]", "-c:v", "copy", *(["-c:a", "pcm_s16le"] if str(out).endswith(".mov") else ["-c:a", "aac", "-b:a", "192k"]), out)
say = lambda t: print(f"[{time.time() - began:4.0f} s] {t}", flush=True)
if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", o.name): fail("the name takes small letters, numbers and -")
if not pathlib.Path(o.video).is_file(): fail(f"{o.video}: there is no such file")
for t in ("ffmpeg", "ffprobe", "whisper-cli"):
    if not shutil.which(t): fail(f"{t} is not installed" + (". On a Mac: brew install whisper-cpp" if t == "whisper-cli" else ""))
if not o.model or not pathlib.Path(o.model).expanduser().is_file(): fail("give a whisper.cpp model with --model, for example ggml-large-v3-turbo.bin from https://huggingface.co/ggerganov/whisper.cpp")
model = pathlib.Path(o.model).expanduser(); mac = platform.system() == "Darwin"
probe = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", o.video)); kinds = [s["codec_type"] for s in probe["streams"]]
if "video" not in kinds or "audio" not in kinds: fail("the video needs a picture and a voice")
if float(probe["format"]["duration"]) > 600: fail("this video is longer than ten minutes. Cut out the best minute first")
is_hdr = lambda streams: next(s for s in streams if s["codec_type"] == "video").get("color_transfer") in ("arib-std-b67", "smpte2084"); hdr = is_hdr(probe["streams"])
for x in o.then:
    if not pathlib.Path(x).is_file(): fail(f"{x}: there is no such file")

with tempfile.TemporaryDirectory() as d:
    d = pathlib.Path(d); src = o.video
    def normal(v, high, n):
        if not high: return v
        if not mac: fail("this is an HDR video. Export it as SDR first")
        say("HDR video: making normal colours"); run("avconvert", "--source", v, "--preset", "Preset1920x1080", "--output", d / f"sdr{n}.mov", "--replace"); return d / f"sdr{n}.mov"
    src = normal(o.video, hdr, 0)
    # Several clips become one: the same size, and each voice at the same level, for one was filmed from farther away than the other.
    joins = []
    if o.then:
        parts, size = [], None
        for n, v in enumerate([o.video, *o.then]):
            streams = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-of", "json", v))["streams"]; one = src if n == 0 else normal(v, is_hdr(streams), n)
            if size is None:  # as it is shown, also when the phone was turned
                run("ffmpeg", "-v", "error", "-y", "-i", one, "-frames:v", "1", d / "size.ppm"); w, h = map(int, open(d / "size.ppm", "rb").read(24).split()[1:3]); size = (w // 2 * 2, h // 2 * 2)
            run("ffmpeg", "-v", "error", "-y", "-i", one, "-map", "0:v:0", "-map", "0:a:0", "-vf", f"fps={FPS},scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,crop={size[0]}:{size[1]},setsar=1,format=yuv420p", "-af", "aresample=48000,highpass=f=75,afftdn=nr=10:nf=-45:tn=1,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,aformat=channel_layouts=mono", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-c:a", "pcm_s16le", d / f"p{n}.mov")
            joins.append(sum(joins[-1:]) + float(run("ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=duration", "-of", "csv=p=0", d / f"p{n}.mov").strip().strip(","))); parts.append(d / f"p{n}.mov")
        n = len(parts); run("ffmpeg", "-v", "error", "-y", *[x for v in parts for x in ("-i", v)], "-filter_complex", "".join(f"[{i}:v][{i}:a]" for i in range(n)) + f"concat=n={n}:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-c:a", "pcm_s16le", d / "all.mov"); src = d / "all.mov"
        say(f"{n} clips, they begin at " + ", ".join(f"{x:.1f} s" for x in [0, *joins[:-1]]))
    # ---- listen
    run("ffmpeg", "-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", d / "a.wav")
    say("listening"); preset = re.sub(r"^ggml-|\.bin$|-q\d.*$", "", model.name).replace("-", ".")
    known = {"tiny", "tiny.en", "base", "base.en", "small", "small.en", "medium", "medium.en", "large.v1", "large.v2", "large.v3", "large.v3.turbo"}
    exact = ["-dtw", preset, "-nfa"] if preset in known else []
    run("whisper-cli", "-m", model, "-f", d / "a.wav", "-l", o.language, *exact, "-ojf", "-np", "-of", d / "a")
    words = []
    for s in json.loads((d / "a.json").read_bytes().decode("utf8", "replace"))["transcription"]:
        for t in s["tokens"]:
            w = t["text"]
            if w.startswith(("[_", "<|")) or not w.strip(): continue
            at = t["t_dtw"] / 100 - .05 if t.get("t_dtw", -1) >= 0 else t["offsets"]["from"] / 1000
            if w.startswith(" ") or not words: words.append([w.strip(), max(0, at)])
            else: words[-1][0] += w
    words = on_time([w for w in words if any(c.isalnum() for c in w[0])], begins(d / "a.wav"))
    if not words: fail("there are no words in this video")
    if o.words:
        for i in range(0, len(words), 8): print("  ".join(f"{t:.1f} {w}" for w, t in words[i:i + 8]))
        sys.exit()
    # ---- what stays
    total = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", d / "a.wav")); gone = []
    for x in o.drop:
        m = re.fullmatch(r"([\d.]+)-([\d.]+)", x)
        if not m or float(m[1]) >= float(m[2]): fail(f"--drop {x}: write two seconds, like 12.4-15")
        gone.append((float(m[1]), float(m[2])))
    said = [w for w in words if not any(a <= w[1] < b for a, b in gone)]
    if not said: fail("nothing is left after --drop")
    r = sp.run(["ffmpeg", "-v", "info", "-i", str(d / "a.wav"), "-af", "highpass=f=90,loudnorm=I=-16,silencedetect=n=-36dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True, errors="replace").stderr
    quiet = list(zip([max(0, float(x)) for x in re.findall(r"silence_start: (-?[\d.]+)", r)], [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r)] + [total]))
    start = max(0, said[0][1] - max(.1, o.lead)); ends = [a for a, b in quiet if a > said[-1][1] + .1]; end = min(total, min(ends[0] if ends else total, said[-1][1] + 1.2) + .55)  # music may go on after the last word
    gone += [(0, start), (end, total + 1)]
    if o.pause: gone += [(a + o.pause * .45, b - o.pause * .55) for a, b in quiet if b - a > o.pause + .1 and a > start and b < end]
    keep, at = [], 0.0
    for a, b in sorted(gone):
        if a - at > .08: keep.append((round(at * FPS) / FPS, round(a * FPS) / FPS))
        at = max(at, b)
    where = lambda t: sum(min(b, max(a, t)) - a for a, b in keep)
    words = [[w, round(where(t), 2)] for w, t in said]
    say(f"{len(words)} words, {total:.1f} s become {sum(b - a for a, b in keep):.1f} s in {len(keep)} pieces")
    # ---- cut, and bring the voice to an even level
    size = f"fps={FPS},scale='if(gte(iw,ih),min(1920,iw),-2)':'if(gte(iw,ih),-2,min(1920,ih))',setsar=1,format=yuv420p"
    parts = "".join(f"[v{i}]trim={a:.4f}:{b:.4f},setpts=PTS-STARTPTS[p{i}];[s{i}]atrim={a:.4f}:{b:.4f},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={max(0, b - a - .012):.4f}:d=0.012[q{i}];" for i, (a, b) in enumerate(keep)); n = len(keep)
    graph = (f"[0:v]{size},split={n}" + "".join(f"[v{i}]" for i in range(n)) + f";[0:a]aresample=48000,asplit={n}" + "".join(f"[s{i}]" for i in range(n)) + ";" + parts + "".join(f"[p{i}][q{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[v][w];[w]highpass=f=70,loudnorm=I=-15:TP=-2:LRA=9[a]")
    run("ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-ar", "48000", "-c:a", "pcm_s16le", d / "c.mov"); say("cut")
    if joins: even(d / "c.mov", [where(x) for x in joins[:-1]], d / "e.mov"); (d / "e.mov").replace(d / "c.mov")
    W, H, n = map(int, run("ffprobe", "-v", "error", "-select_streams", "v", "-count_packets", "-show_entries", "stream=width,height,nb_read_packets", "-of", "csv=p=0", d / "c.mov").strip().strip(",").split(","))
    # ---- the person and the face
    seen, matte = [], pathlib.Path(o.matte) if o.matte else None
    if mac and shutil.which("swiftc"):
        tool = pathlib.Path.home() / ".framotion" / "matte"; tool.parent.mkdir(exist_ok=True)
        if not tool.exists() or tool.stat().st_mtime < (here / "matte.swift").stat().st_mtime: run("swiftc", "-O", here / "matte.swift", "-o", tool)
        seen = [list(map(float, l.split())) for l in run(tool, d / "c.mov", d / "m.mov").splitlines()]; matte = matte or d / "m.mov"; say("person cut out")
    elif mac: say("the person is not cut out: that needs Apple's command line tools (xcode-select --install)")
    face = {round(t * FPS): (x + w / 2, y + h / 2, h) for t, x, y, w, h in seen}; keys = sorted(face)
    if seen is not None and not keys: say("no face found: I take the middle of the picture"); face, keys = {0: (.5, .4, .24 if H >= W else .3)}, [0]
    j, near = 0, []
    for i in range(n):
        while j + 1 < len(keys) and abs(keys[j + 1] - i) <= abs(keys[j] - i): j += 1
        near.append(face[keys[j]])
    bell = [math.exp(-(k / 7) ** 2 / 2) for k in range(-14, 15)]
    # The camera follows the face softly, but never over a cut: there it begins anew.
    cuts = sorted({0, n, *(round(sum(b - a for a, b in keep[:q]) * FPS) for q in range(1, len(keep))), *(round(where(x) * FPS) for x in joins[:-1])}); piece = [max(c for c in cuts if c <= i) for i in range(n)]; stop = {c: min(x for x in cuts if x > c) for c in cuts if c < n}
    def soft(c):
        out = []
        for i in range(n): a, b = piece[i], stop[piece[i]]; v = [(bell[k + 14], near[i + k][c]) for k in range(-14, 15) if a <= i + k < b]; out.append(round(sum(x * y for x, y in v) / sum(x for x, _ in v), 4))
        return out
    # How bright is the face? A dark one gets more light in the film.
    q = n // 2; fx, fy, fh = near[q]; w_, h_ = int(fh * H * .5) // 2 * 2, int(fh * H * .6) // 2 * 2
    px = sp.run(["ffmpeg", "-v", "error", "-ss", f"{q / FPS:.3f}", "-i", str(d / "c.mov"), "-frames:v", "1", "-vf", f"crop={w_}:{h_}:{max(0, int(fx * W - w_ / 2))}:{max(0, int(fy * H - h_ / 2))},scale=32:32", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    light = round(sum(px) / len(px) / 255, 3) if px and matte else None
    out = proj / "public" / "talks" / o.name; out.mkdir(parents=True, exist_ok=True); (proj / "src" / "talks").mkdir(exist_ok=True)
    # A smudge that is there for one picture only goes (tmedian). The picture above, the person as a white shape below: one file, so they can never drift apart.
    both = ["-i", matte, "-filter_complex", f"[1]fps={FPS},scale={W}:{H},format=yuv420p,tpad=start=1:stop=1:start_mode=clone:stop_mode=clone,tmedian=radius=1,setpts=PTS-STARTPTS[m];[0:v][m]vstack=shortest=1[v]", "-map", "[v]"] if matte else ["-map", "0:v"]
    run("ffmpeg", "-v", "error", "-y", "-i", d / "c.mov", *both, "-map", "0:a", "-c:a", "aac", "-b:a", "192k", "-c:v", "libx264", "-crf", "16", "-preset", "veryfast", "-g", "15", "-pix_fmt", "yuv420p", out / "talk.mp4")
(proj / "src" / "talks" / f"{o.name}.json").write_text(json.dumps({"width": W, "height": H, "fps": FPS, "frames": n, "cut": bool(matte), "light": light, "joins": [round(where(x) * FPS) for x in joins[:-1]], "face": {"x": soft(0), "y": soft(1), "h": soft(2)}, "words": words}, ensure_ascii=False).replace('"words": ', '\n"words": ').replace("], [\"", "],\n[\"") + "\n")

# ---- a first plan, so that there is something to change
film = proj / "src" / f"{o.name}.film.tsx"; shape = o.shape or ("portrait" if H > W else "landscape")
if film.exists(): say(f"{film.name} is there already, I leave it as it is")
else:
    lines, now = [], []
    for w, t in words:
        now.append(w)
        if re.search(r"[.!?]$", w) or len(now) >= 9 or (len(now) >= 4 and w.endswith((",", ";", ":"))): lines.append(now); now = []
    if now: lines.append(now)
    if len(lines) > 1 and len(lines[-1]) < 3: lines[-2] += lines.pop()
    beats = "\n".join("    { say: " + json.dumps(" ".join(l), ensure_ascii=False) + ', as: "' + ("side" if i % 3 == 2 else "low") + f'", near: {[1.15, 1.4, 1.25][i % 3]} }},' for i, l in enumerate(lines))
    film.write_text(f'''// The plan of this edit. Every word of the voice stands here once, in its order. `*word*` is a key word. What `as` can be stands in talk.tsx, at `Beat`.
import {{ talk }} from "./talk";
import heard from "./talks/{o.name}.json";

const film = talk(heard, {{
  clip: "talks/{o.name}/talk.mp4",
  shape: "{shape}",
  accent: "#ff4a1c",
  paper: "#dcdedf",
  beats: [
{beats}
  ],
}});
export default film.Film;
export const size = film.size;
''')
spec = pathlib.Path(o.name) / "spec.json"
if not spec.exists() and pathlib.Path.cwd().resolve() not in (proj, here):
    spec.parent.mkdir(exist_ok=True); w, h = (1080, 1920) if shape == "portrait" else (1920, 1080)
    spec.write_text(json.dumps({"version": 1, "kind": "video", "id": o.name, "hook": " ".join(w for w, _ in words[:8]), "content_type": "reel", "template": "talk", "width": w, "height": h, "fps": FPS, "scenes": [{"id": "film", "duration_ms": round(n / FPS * 1000)}], "silent": False,
        "renderer": {"kind": "remotion", "composition": o.name}, "post": {"caption": "Write your own words here", "link": "", "channels": ["website"]}}, indent=2, ensure_ascii=False) + "\n")
say(f"done: {n / FPS:.1f} s, {W}x{H}. Now the plan: {film}")
for i in range(0, len(words), 10): print(f"{words[i][1]:7.2f}  " + " ".join(w for w, _ in words[i:i + 10]))
