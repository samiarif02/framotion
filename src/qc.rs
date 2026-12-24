//! Automatic checks on the finished file itself, not on what the renderer claims.
use crate::{pack::Limits, spec::{Kind, Spec}, store::*, Res};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Check {
    pub name: String,
    pub pass: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Report {
    pub artifact_sha256: String,
    pub pass: bool,
    pub checks: Vec<Check>,
}

pub fn missing(program: &str, e: std::io::Error) -> String {
    if e.kind() == std::io::ErrorKind::NotFound {
        return format!("{program} is not installed. It comes with ffmpeg: `brew install ffmpeg`, `apt install ffmpeg`, `winget install ffmpeg` or https://ffmpeg.org/download.html");
    }
    format!("{program}: {e}")
}

fn ff(args: &[&str], file: &Path, tail: &[&str]) -> Res<(Vec<u8>, String)> {
    let o = Command::new("ffmpeg").args(["-hide_banner", "-nostdin"]).args(args).arg("-i").arg(file).args(tail)
        .output().map_err(|e| missing("ffmpeg", e))?;
    let err = String::from_utf8_lossy(&o.stderr).to_string();
    if !o.status.success() {
        return Err(format!("ffmpeg could not read the file: {}", err.lines().last().unwrap_or("")));
    }
    Ok((o.stdout, err))
}

fn after(line: &str, key: &str) -> Option<f64> {
    line.split(key).nth(1)?.split_whitespace().next()?.parse().ok()
}

/// Longest stretch reported by silencedetect / freezedetect, and where it starts.
/// A stretch that starts and never ends runs to the end of the file.
fn longest(log: &str, start: &str, end: &str, total: f64) -> (f64, f64) {
    let (mut open, mut max) = (None, (0f64, 0f64));
    let longer = |max: (f64, f64), s: f64, e: f64| if e - s > max.0 { (e - s, s) } else { max };
    for l in log.lines() {
        if let Some(v) = after(l, start) {
            open = Some(v.max(0.0));
        } else if let Some(v) = after(l, end) {
            if let Some(s) = open.take() {
                max = longer(max, s, v);
            }
        }
    }
    open.map_or(max, |s| longer(max, s, total))
}

/// A silence that lasts until the sound ends is not over there when the picture goes on.
fn trailing(log: &str, ends: f64, total: f64) -> String {
    let last = log.lines().filter(|l| l.contains("silence_end:")).next_back();
    let open = last.and_then(|l| after(l, "silence_end:")).is_some_and(|e| total > ends && (ends - e).abs() < 0.1);
    if !open { return log.into() }
    let cut = last.unwrap_or_default();
    log.lines().filter(|l| *l != cut).collect::<Vec<_>>().join("\n")
}

/// Longest stretch reported by blackdetect, and where it starts.
fn black(log: &str) -> (f64, f64) {
    log.lines().filter_map(|l| {
        let part = |k: &str| l.split(k).nth(1)?.split_whitespace().next()?.parse::<f64>().ok();
        Some((part("black_duration:")?, part("black_start:")?))
    }).fold((0.0, 0.0), |m, x| if x.0 > m.0 { x } else { m })
}

/// Longest stretch of one flat colour, and where it starts. Black has its own check.
fn blank(tiny: &[u8], rate: f64) -> (f64, f64) {
    let (mut since, mut most) = (None, (0usize, 0usize));
    let n = tiny.len() / 256;
    for i in 0..=n {
        let flat = i < n && {
            let (lo, hi) = tiny[i * 256..(i + 1) * 256].iter().fold((255, 0), |(l, h), v| (v.min(&l).to_owned(), v.max(&h).to_owned()));
            hi - lo <= 1 && hi > 20
        };
        match (flat, since) {
            (true, None) => since = Some(i),
            (false, Some(s)) => {
                if i - s > most.0 {
                    most = (i - s, s);
                }
                since = None;
            }
            _ => {}
        }
    }
    (most.0 as f64 / rate.max(1.0), most.1 as f64 / rate.max(1.0))
}

/// Most flashes in any one second, and where that second starts. Follows the idea of WCAG 2.3.1: a flash is a rise and
/// a fall of at least a tenth of full brightness, over a quarter of the picture at the same instant. Large words that move
/// also make each place light and dark, but one place after the other. `tiny` holds 16x16 grey pictures.
fn flashes(tiny: &[u8], rate: f64) -> (f64, f64) {
    const N: usize = 256;
    let light: Vec<f64> = (0..256).map(|v| (v as f64 / 255.0).powf(2.2)).collect();
    // Each part of the picture: its last turning point, the direction since then, and its turns in the last second.
    let mut part: Vec<(f64, i8, VecDeque<f64>)> = vec![(0.0, 0, VecDeque::new()); N];
    let mut most = (0, 0.0);
    for (i, frame) in tiny.chunks_exact(N).enumerate() {
        let t = i as f64 / rate.max(1.0);
        let (mut up, mut down) = (vec![], vec![]);
        for (at, (p, v)) in part.iter_mut().zip(frame).enumerate() {
            let now = light[*v as usize];
            if i == 0 {
                p.0 = now;
                continue;
            }
            let way = if now > p.0 { 1 } else { -1 };
            if way == p.1 {
                p.0 = now;
            } else if (now - p.0).abs() >= 0.1 && now.min(p.0) < 0.8 {
                (p.0, p.1) = (now, way);
                if way == 1 { up.push(at) } else { down.push(at) }
            }
            while p.2.front().is_some_and(|x| *x <= t - 1.0) {
                p.2.pop_front();
            }
        }
        let together: Vec<usize> = [up, down].into_iter().filter(|x| x.len() * 4 >= N).flatten().collect();
        for at in &together {
            part[*at].2.push_back(t);
        }
        if !together.is_empty() {
            // What at least a quarter of the picture did.
            let mut n: Vec<usize> = part.iter().map(|p| p.2.len() / 2).collect();
            n.sort_unstable_by(|a, b| b.cmp(a));
            if n[N / 4 - 1] > most.0 {
                most = (n[N / 4 - 1], (t - 1.0).max(0.0));
            }
        }
    }
    (most.0 as f64, most.1)
}

fn probe(file: &Path, show: &[&str]) -> Res<serde_json::Value> {
    let o = Command::new("ffprobe").args(["-v", "error", "-show_streams", "-of", "json"]).args(show).arg(file)
        .output().map_err(|e| missing("ffprobe", e))?;
    serde_json::from_slice(&o.stdout).map_err(|_| "ffprobe could not read the file".to_string())
}

pub struct Facts {
    pub width: u64,
    pub height: u64,
    pub fps: f64,
    pub seconds: f64,
}

/// What a film says about itself.
pub fn facts(file: &Path) -> Res<Facts> {
    let j = probe(file, &["-show_format"])?;
    let v = j["streams"].as_array().and_then(|s| s.iter().find(|s| s["codec_type"] == "video")).ok_or("there is no picture in this file")?;
    let seconds = j["format"]["duration"].as_str().and_then(|s| s.parse::<f64>().ok()).unwrap_or(0.0);
    Ok(Facts { width: v["width"].as_u64().unwrap_or(0), height: v["height"].as_u64().unwrap_or(0), fps: speed(v), seconds })
}

/// Pictures per second, or 0 when the file does not say.
fn speed(v: &serde_json::Value) -> f64 {
    v["avg_frame_rate"].as_str().unwrap_or("0/1").split_once('/')
        .and_then(|(a, b)| Some(a.parse::<f64>().ok()? / b.parse::<f64>().ok()?)).filter(|r| r.is_finite()).unwrap_or(0.0)
}

/// What the file should be. None: anything goes, the reading is only shown.
pub struct Want {
    pub size: Option<(u64, u64)>,
    pub fps: Option<f64>,
    pub seconds: Option<f64>,
    pub silent: bool,
}

/// What usually cures a failed check.
pub fn cure(name: &str) -> &'static str {
    match name {
        "size" | "fps" => "render again with the size and speed that were asked for",
        "duration" => "make the scenes and the sound add up to the asked length",
        "freeze" => "shorten the hold, or keep something moving there",
        "playable" => "encode it as H.264 with -pix_fmt yuv420p; many phones and browsers cannot show this kind",
        "black" => "find out why nothing is shown there: a picture that did not load, a gap between scenes or a fade that is too long",
        "blank" => "let the next thing start before the last one is gone, or move its entrance forward",
        "shape" => "render it in the shape of that app: 1080x1920 for tiktok, reels, shorts and stories, 1920x1080 for youtube",
        "flashes" => "slow the flashing down or make it smaller or weaker; fast flashing can cause seizures",
        "opening-motion" => "start with movement you can see, not with a title card",
        "audio" => "add the sound, or say that the film is silent on purpose",
        "voice" => "say it as it is written, or correct the text",
        "captions" => "write what is said",
        "caption-sync" => "move the caption to the moment of its first word",
        "loudness" => "change the level of the whole mix, for example with ffmpeg's loudnorm",
        "true-peak" => "lower the mix or put a limiter on it",
        "silence" => "let a room tone, music or the voice go on there",
        "slide-count" | "readable" | "same-size" => "render the slides again",
        "file-size" => "simplify the picture or save it as JPEG",
        "srgb" => "save the slide in sRGB without another colour profile",
        "opaque" | "not-blank" => "give the slide a solid ground and something to see",
        _ => "look at the file",
    }
}

pub fn lines(checks: &[Check]) -> String {
    checks.iter().map(|c| if c.pass { format!("PASS {:15} {}", c.name, c.detail) } else { format!("FAIL {:15} {}. Cure: {}", c.name, c.detail, cure(&c.name)) })
        .collect::<Vec<_>>().join("\n")
}

/// The checks, and how long the film is.
pub fn inspect(file: &Path, want: &Want, l: &Limits) -> Res<(Vec<Check>, f64)> {
    let mut c = vec![];
    let mut add = |name: &str, pass: bool, detail: String| c.push(Check { name: name.into(), pass, detail });
    let j = probe(file, &["-show_format"])?;
    let find = |k: &str| j["streams"].as_array().and_then(|s| s.iter().find(|s| s["codec_type"] == k)).cloned();
    let Some(v) = find("video") else {
        add("video", false, "no video stream".into());
        return Ok((c, 0.0));
    };
    let (w, h) = (v["width"].as_u64().unwrap_or(0), v["height"].as_u64().unwrap_or(0));
    add("size", want.size.is_none_or(|s| s == (w, h)), format!("{w}x{h}{}", want.size.map_or(String::new(), |s| format!(", wanted {}x{}", s.0, s.1))));
    let rate = speed(&v);
    add("fps", rate > 0.0 && want.fps.is_none_or(|f| (rate - f).abs() < 0.1), format!("{rate:.2}{}", want.fps.map_or(String::new(), |f| format!(", wanted {f}"))));
    let dur = j["format"]["duration"].as_str().and_then(|s| s.parse::<f64>().ok()).unwrap_or(0.0);
    add("duration", dur > 0.0 && want.seconds.is_none_or(|s| (dur - s).abs() <= l.duration_tolerance_s),
        format!("{dur:.2}s{}", want.seconds.map_or(String::new(), |s| format!(", wanted {s:.2}s"))));

    // Known to stay dark on common players. Other codecs are the maker's choice and are only shown.
    let (codec, pix) = (v["codec_name"].as_str().unwrap_or("nothing"), v["pix_fmt"].as_str().unwrap_or("unknown"));
    add("playable", codec != "h264" || ["yuv420p", "yuvj420p"].contains(&pix), format!("{codec} {pix}"));

    // One pass over the whole film: ffmpeg reports still and black stretches, and hands over tiny pictures to count flashes.
    let (tiny, log) = ff(&[], file, &["-an", "-vf", "scale=270:-2,freezedetect=n=-60dB:d=0.2,blackdetect=d=0.1:pic_th=0.999:pix_th=0.03,scale=16:16:flags=area,format=gray", "-fps_mode", "passthrough", "-f", "rawvideo", "-"])?;
    let (b, at) = black(&log);
    add("black", b <= l.max_black_s, format!("longest black {b:.2}s at {at:.1}s (max {:.1})", l.max_black_s));
    let (e, at) = blank(&tiny, rate);
    add("blank", e <= l.max_blank_s, format!("longest empty picture {e:.2}s at {at:.1}s (max {:.1})", l.max_blank_s));
    let (n, at) = flashes(&tiny, rate);
    add("flashes", n <= l.max_flashes_per_s, format!("{n:.0} in one second at {at:.1}s (max {:.0})", l.max_flashes_per_s));
    let (f, at) = longest(&log, "freeze_start:", "freeze_end:", dur);
    add("freeze", f <= l.max_freeze_s, format!("longest still {f:.2}s at {at:.1}s (max {:.1})", l.max_freeze_s));

    let (raw, _) = ff(&["-v", "error", "-t", "1.6"], file, &["-an", "-vf", "fps=10,scale=240:426,format=gray", "-f", "rawvideo", "-"])?;
    let fr: Vec<&[u8]> = raw.chunks_exact(240 * 426).collect();
    let peak = fr.iter().skip(1).map(|x| x.iter().zip(fr[0]).map(|(a, b)| a.abs_diff(*b) as f64).sum::<f64>() / (240.0 * 426.0))
        .fold(0.0, f64::max);
    add("opening-motion", peak >= l.min_opening_motion, format!("{peak:.1} in first 1.6s (min {:.1})", l.min_opening_motion));

    if find("audio").is_none() || want.silent {
        // Sound in a film that says it has none is a mistake too.
        let none = find("audio").is_none();
        add("audio", none == want.silent, format!("{}, wanted {}", if none { "no sound" } else { "has sound" }, if want.silent { "silent" } else { "with sound" }));
        return Ok((c, dur));
    }
    let (_, log) = ff(&[], file, &["-vn", "-af", "ebur128=peak=true,silencedetect=n=-55dB:d=0.1", "-f", "null", "-"])?;
    let sum = log.rsplit("Summary:").next().unwrap_or("");
    let val = |k: &str| sum.lines().filter_map(|x| x.trim().strip_prefix(k)).filter_map(|x| x.split_whitespace().next()?.parse::<f64>().ok()).next();
    // Missing or infinite readings (a silent track) must fail, never pass.
    let i = val("I:").unwrap_or(f64::NEG_INFINITY);
    let p = val("Peak:").unwrap_or(f64::INFINITY);
    add("loudness", i >= l.lufs_min && i <= l.lufs_max, format!("{i:.1} LUFS ({} to {})", l.lufs_min, l.lufs_max));
    add("true-peak", p.is_finite() && p <= l.true_peak_max, format!("{p:.1} dBTP (max {})", l.true_peak_max));
    // The sound can be shorter than the picture. ffmpeg says nothing about the part where there is none.
    let number = |k: &str| find("audio").and_then(|a| a[k].as_str().and_then(|s| s.parse::<f64>().ok()));
    let begins = number("start_time").unwrap_or(0.0).max(0.0);
    let ends = number("duration").map_or(dur, |d| begins + d);
    // Times in ffmpeg's log start with the sound. A gap at its end goes on until the film ends.
    let (mut s, mut at) = longest(&trailing(&log, ends, dur), "silence_start:", "silence_end:", dur);
    if begins > s {
        (s, at) = (begins, 0.0);
    }
    if dur - ends > s {
        (s, at) = (dur - ends, ends);
    }
    add("silence", s <= l.max_silence_s, format!("longest gap {s:.2}s at {at:.1}s (max {:.1})", l.max_silence_s));
    Ok((c, dur))
}

/// Share of pixels that stand out from the slide's median colour, and whether
/// every pixel is solid. `px` is RGBA.
fn ink(px: &[u8]) -> (f64, bool) {
    let n = px.len() / 4;
    let median = |ch: usize| {
        let mut count = [0usize; 256];
        px.iter().skip(ch).step_by(4).for_each(|v| count[*v as usize] += 1);
        let mut seen = 0;
        count.iter().position(|c| { seen += c; seen * 2 >= n }).unwrap_or(0) as u8
    };
    let mid = [median(0), median(1), median(2)];
    let out = px.chunks_exact(4).filter(|p| (0..3).any(|i| p[i].abs_diff(mid[i]) > 16)).count();
    (out as f64 / n.max(1) as f64, px.chunks_exact(4).all(|p| p[3] == 255))
}

pub fn inspect_slides(files: &[PathBuf], spec: &Spec, l: &Limits) -> Res<Vec<Check>> {
    let mut c = vec![Check { name: "slide-count".into(), pass: files.len() == spec.slides.len() && !files.is_empty(), detail: format!("{}, spec {}", files.len(), spec.slides.len()) }];
    c.extend(inspect_pictures(files, Some((spec.width as u64, spec.height as u64)), l)?);
    Ok(c)
}

/// The checks for finished pictures, whoever made them.
pub fn inspect_pictures(files: &[PathBuf], want: Option<(u64, u64)>, l: &Limits) -> Res<Vec<Check>> {
    let mut c = vec![];
    let mut add = |name: &str, pass: bool, detail: String| c.push(Check { name: name.into(), pass, detail });
    let mut sizes = vec![];
    for f in files {
        let n = f.file_name().unwrap_or_default().to_string_lossy();
        let bytes = std::fs::metadata(f).map_err(|e| e.to_string())?.len();
        add("file-size", bytes <= l.max_slide_bytes, format!("{n} {bytes} bytes (max {})", l.max_slide_bytes));

        let j = probe(f, &["-show_frames"])?;
        let (v, fr) = (&j["streams"][0], &j["frames"][0]);
        let (w, h) = (v["width"].as_u64().unwrap_or(0), v["height"].as_u64().unwrap_or(0));
        let codec = v["codec_name"].as_str().unwrap_or("nothing");
        // Decode every pixel; a cut-off or damaged file must not pass on its header.
        let px = ff(&["-v", "error", "-xerror", "-err_detect", "explode"], f, &["-f", "rawvideo", "-pix_fmt", "rgba", "-"]).map(|x| x.0).unwrap_or_default();
        let whole = !px.is_empty() && px.len() as u64 == w * h * 4;
        let named = codec == if n.to_lowercase().ends_with(".png") { "png" } else { "mjpeg" };
        add("readable", whole && named, format!("{n} {codec}{}", if whole { "" } else { ", damaged" }));
        add("size", want.is_none_or(|s| s == (w, h)), format!("{n} {w}x{h}"));
        sizes.push((w, h));

        // No colour tag means sRGB. ffprobe turns an sRGB profile into tags, so a
        // profile that is still attached is some other colour space.
        let tag = |k: &str| fr[k].as_str().unwrap_or("unknown").to_string();
        let (pix, prim, trc) = (tag("pix_fmt"), tag("color_primaries"), tag("color_transfer"));
        let icc = fr["side_data_list"].as_array().is_some_and(|s| s.iter().any(|d| d["side_data_type"] == "ICC profile"));
        let ok = ["rgb24", "rgba", "pal8", "gray", "yuvj420p", "yuvj422p", "yuvj444p"].contains(&pix.as_str())
            && ["unknown", "bt709"].contains(&prim.as_str()) && ["unknown", "iec61966-2-1"].contains(&trc.as_str()) && !icc;
        add("srgb", ok, format!("{n} {pix}, primaries {prim}, transfer {trc}{}", if icc { ", other colour profile" } else { "" }));

        let (share, solid) = ink(&px);
        add("not-blank", share >= l.min_slide_ink, format!("{n} {:.1}% stands out (min {:.1}%)", share * 100.0, l.min_slide_ink * 100.0));
        add("opaque", whole && solid, format!("{n} {}", if whole && solid { "solid" } else { "see-through or unreadable" }));
    }
    add("same-size", !sizes.is_empty() && sizes.iter().all(|s| *s == sizes[0]), format!("{} slides", sizes.len()));
    Ok(c)
}

pub fn qc(dir: &Path, l: &Limits, whisper: Option<&PathBuf>) -> Res<Report> {
    let mut m = Manifest::load(dir)?;
    let spec = Spec::load(dir)?;
    if sha_file(&dir.join("spec.json"))? != m.spec_sha256 {
        return Err("spec.json changed since the render; render again".into());
    }
    let files = verified(dir, spec.kind, &m.artifact_sha256).map_err(|e| format!("{e}; render again"))?;
    let mut checks = if spec.kind == Kind::Video { inspect(&files[0], &Want { size: Some((spec.width as u64, spec.height as u64)), fps: Some(spec.fps as f64),
        seconds: Some(spec.duration_ms() as f64 / 1000.0), silent: spec.silent }, l)?.0 } else { inspect_slides(&files, &spec, l)? };
    let (script, lines) = crate::words::of_spec(&spec);
    if let (Some(m), false, false) = (whisper, spec.silent || spec.kind != Kind::Video, script.is_empty() && lines.is_empty()) {
        // Captions that only show words nobody says are fine, so without a script silence is no mistake.
        let heard = crate::words::listen(&files[0], &crate::words::tools(Some(m))?, "auto")?;
        if !(heard.is_empty() && script.is_empty()) {
            checks.extend(crate::words::compare(&heard, &script, &lines, false, l));
        }
    }
    let look = dir.join("look.jpg");
    if spec.kind == Kind::Video {
        std::fs::remove_file(&look).ok();
        crate::check::sheet(&files[0], &moments(&spec), &look.display().to_string(), &[])?;
    }
    let r = Report { artifact_sha256: m.artifact_sha256.clone(), pass: checks.iter().all(|c| c.pass), checks };
    write_json(&dir.join("qc.json"), &r)?;
    m.qc_sha256 = Some(sha_file(&dir.join("qc.json"))?);
    m.approval = None;
    m.save(dir)?;
    Ok(r)
}

/// The moments worth a look: how each scene opens and its middle, or twelve over the film when it has few scenes.
pub fn moments(spec: &Spec) -> Vec<f64> {
    let all = spec.duration_ms() as f64 / 1000.0;
    if !(4..=12).contains(&spec.scenes.len()) {
        return evenly(all);
    }
    let mut at = 0.0;
    spec.scenes.iter().flat_map(|s| {
        let long = s.duration_ms as f64 / 1000.0;
        let two = [at + (long * 0.1).min(0.2), at + long / 2.0];
        at += long;
        two
    }).collect()
}

pub fn evenly(seconds: f64) -> Vec<f64> {
    (0..12).map(|i| seconds * i as f64 / 12.0).collect()
}
