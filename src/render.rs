//! One contract for every renderer: spec in, hashed read-only mp4 or slides out.
use crate::{pack::Pack, spec::{Kind, Renderer, Spec}, store::*, Res};
use std::path::Path;
use std::process::Command;

pub fn run(c: &mut Command) -> Res<()> {
    let name = c.get_program().to_string_lossy().to_string();
    let o = c.output().map_err(|e| format!("{name}: {e}"))?;
    if o.status.success() {
        return Ok(());
    }
    let err = format!("{}\n{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr));
    Err(format!("{name} failed:\n{}", gist(err.lines())))
}

/// Lines that only say where in somebody else's code it happened.
fn noise(line: &str) -> bool {
    let l = line.trim();
    l.is_empty() || l == "undefined" || l.starts_with("at ") || l.starts_with("Bundling ")
}

/// What went wrong, in 8 lines: from the first error on, or the last lines when none is called an error.
fn gist<'a>(lines: impl Iterator<Item = &'a str>) -> String {
    let lines: Vec<&str> = lines.filter(|l| !noise(l)).collect();
    let from = lines.iter().position(|l| l.to_lowercase().contains("error:") || l.trim_start().starts_with("Error  ")).unwrap_or(lines.len().saturating_sub(8));
    lines[from..].iter().take(8).copied().collect::<Vec<_>>().join("\n")
}

/// The same for a step that takes minutes: every ten seconds it says how far it is, so nobody takes it for dead.
fn run_aloud(c: &mut Command) -> Res<()> {
    use std::{io::{BufRead, BufReader, Read}, process::Stdio, sync::mpsc, time::{Duration, Instant}};
    let name = c.get_program().to_string_lossy().to_string();
    let mut child = c.stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(|e| format!("{name}: {e}"))?;
    let (send, lines) = mpsc::channel::<String>();
    let pipes: [Option<Box<dyn Read + Send>>; 2] = [child.stdout.take().map(|p| Box::new(p) as _), child.stderr.take().map(|p| Box::new(p) as _)];
    for pipe in pipes.into_iter().flatten() {
        let send = send.clone();
        std::thread::spawn(move || {
            let mut read = BufReader::new(pipe);
            let mut line = vec![];
            while read.read_until(b'\n', &mut line).is_ok_and(|n| n > 0) {
                send.send(String::from_utf8_lossy(&line).trim_end().to_string()).ok();
                line.clear();
            }
        });
    }
    drop(send);
    let (mut tail, mut said) = (std::collections::VecDeque::new(), Instant::now());
    for line in lines {
        if let Some(text) = progress(&line) {
            if said.elapsed() >= Duration::from_secs(10) {
                eprintln!("{text}");
                said = Instant::now();
            }
            continue;
        }
        if !noise(&line) {
            tail.push_back(line);
        }
        if tail.len() > 60 {
            tail.pop_front();
        }
    }
    if child.wait().map_err(|e| format!("{name}: {e}"))?.success() {
        return Ok(());
    }
    Err(format!("{name} failed:\n{}", gist(tail.iter().map(String::as_str))))
}

/// "Rendered 120/420" from Remotion, in our words.
fn progress(line: &str) -> Option<String> {
    let (what, rest) = line.trim().split_once(' ')?;
    let (done, all) = rest.split([',', ' ']).next()?.split_once('/')?;
    let (done, all) = (done.parse::<u32>().ok()?, all.parse::<u32>().ok()?);
    match what {
        "Rendered" => Some(format!("drawn: {done} of {all} frames")),
        "Encoded" => Some(format!("packed into the video: {done} of {all} frames")),
        _ => None,
    }
}

pub fn render(dir: &Path, pack: &Pack) -> Res<Manifest> {
    let spec = Spec::load(dir)?;
    let bad = spec.problems(dir, &pack.limits);
    if !bad.is_empty() {
        return Err(format!("spec is not valid:\n- {}", bad.join("\n- ")));
    }
    let spec_sha256 = sha_file(&dir.join("spec.json"))?;
    std::fs::create_dir_all(dir.join("artifacts")).map_err(|e| e.to_string())?;
    let dir = &dir.canonicalize().map_err(|e| e.to_string())?;
    let is_video = spec.kind == Kind::Video;
    // A video is one file, slides are a folder.
    let ext = if is_video { ".mp4" } else { "" };
    let (raw, out) = (dir.join(format!("artifacts/.raw{ext}")), dir.join(format!("artifacts/.out{ext}")));
    if !is_video {
        std::fs::remove_dir_all(&raw).ok();
        std::fs::remove_dir_all(&out).ok();
        std::fs::create_dir(&raw).map_err(|e| e.to_string())?;
    }
    let t = std::time::Instant::now();
    let version = match &spec.renderer {
        Renderer::Postyframes { film } => {
            let bin = pack.postyframes_bin.as_ref().ok_or("this pack has no PostyFrames. Get it with `curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --postyframes`, or run `framotion setup --postyframes <file>`")?;
            let sha = sha_file(bin)?;
            if pack.postyframes_sha256.as_ref() != Some(&sha) {
                return Err("the postyframes program is not the pinned one. Check that the change is wanted, then run `framotion setup` to pin it".into());
            }
            // What the engine can see without drawing costs a second. A render costs minutes.
            let (errors, _) = film_check(bin, dir, film)?;
            if !errors.is_empty() {
                return Err(format!("PostyFrames found mistakes in {film}:\n- {}", errors.join("\n- ")));
            }
            if is_video {
                run(Command::new(bin).current_dir(dir).args(["render", film, "-o"]).arg(&raw))?;
            }
            // Fails by itself when at_ms is past the end of the film.
            for (i, s) in spec.slides.iter().enumerate() {
                run(Command::new(bin).current_dir(dir)
                    .args(["still", film, "--big", "--at", &(s.at_ms as f64 / 1000.0).to_string(), "-o"])
                    .arg(raw.join(format!("{:02}.png", i + 1))))?;
            }
            sha[..12].to_string()
        }
        // Made elsewhere: it is copied, so a later change of the original does not touch what was checked.
        Renderer::File { file } => {
            std::fs::copy(dir.join(file), &raw).map_err(|e| format!("{file}: {e}"))?;
            "finished file".to_string()
        }
        Renderer::Files { files } => {
            for (i, f) in files.iter().enumerate() {
                let end = if f.ends_with(".png") { "png" } else { "jpg" };
                std::fs::copy(dir.join(f), raw.join(format!("{:02}.{end}", i + 1))).map_err(|e| format!("{f}: {e}"))?;
            }
            "finished pictures".to_string()
        }
        Renderer::Remotion { composition } => {
            let bundle = dir.join(format!("artifacts/.bundle-{}", std::process::id()));
            std::fs::remove_dir_all(&bundle).ok();
            let done = remotion(pack, composition, &bundle, &raw);
            std::fs::remove_dir_all(&bundle).ok();
            done?;
            "project".to_string()
        }
    };
    let render_ms = t.elapsed().as_millis();
    if let Some(a) = &spec.audio {
        run(Command::new("ffmpeg").args(["-v", "error", "-y", "-i"]).arg(&raw).arg("-i").arg(dir.join(a))
            .args(["-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t",
                &format!("{:.3}", spec.duration_ms() as f64 / 1000.0), "-movflags", "+faststart"]).arg(&out))?;
        std::fs::remove_file(&raw).ok();
    } else {
        std::fs::rename(&raw, &out).map_err(|e| e.to_string())?;
    }
    if sha_file(&dir.join("spec.json"))? != spec_sha256 {
        return Err("spec.json changed during the render; render again".into());
    }
    let sha = if is_video { sha_file(&out)? } else { sha_slides(&out)?.0 };
    let dst = if is_video { artifact(dir, &sha) } else { slides_dir(dir, &sha) };
    make_room(&dst).map_err(|e| format!("{}: {e}", dst.display()))?;
    std::fs::rename(&out, &dst).map_err(|e| e.to_string())?;
    for f in verified(dir, spec.kind, &sha)? {
        let mut p = std::fs::metadata(&f).map_err(|e| e.to_string())?.permissions();
        p.set_readonly(true);
        std::fs::set_permissions(&f, p).map_err(|e| e.to_string())?;
    }
    // Token use belongs to the reel, so it survives a re-render. QC and approval never do.
    let model_usage = Manifest::load(dir).map(|m| m.model_usage).unwrap_or_default();
    let m = Manifest {
        id: spec.id.clone(), spec_version: spec.version, hook: spec.hook.clone(), content_type: spec.content_type.clone(),
        template: spec.template.clone(), link: spec.post.link.clone(), duration_ms: spec.duration_ms(),
        renderer: spec.renderer.name().into(), renderer_version: version, spec_sha256, artifact_sha256: sha,
        render_ms, rendered_at: now(), qc_sha256: None, approval: None, model_usage,
    };
    m.save(dir)?;
    // What was asked for belongs to the version before.
    std::fs::remove_file(dir.join("change.txt")).ok();
    Ok(m)
}

/// The same film rendered again lands on its own old copy. That one is read-only, and Windows neither replaces nor deletes such a file.
fn make_room(dst: &Path) -> std::io::Result<()> {
    let slides = dst.is_dir();
    if cfg!(windows) && dst.exists() {
        let files = if slides { std::fs::read_dir(dst)?.map(|f| f.map(|f| f.path())).collect::<Result<Vec<_>, _>>()? } else { vec![dst.to_path_buf()] };
        for f in files {
            let mut p = std::fs::metadata(&f)?.permissions();
            #[allow(clippy::permissions_set_readonly_false)]
            p.set_readonly(false);
            std::fs::set_permissions(&f, p)?;
        }
    }
    if slides { std::fs::remove_dir_all(dst) } else if dst.exists() { std::fs::remove_file(dst) } else { Ok(()) }
}

/// PostyFrames looks at every frame of the film without drawing it: words that are cut off, covered or too small,
/// words under an app's buttons, things that do not load. Mistakes first, then advice.
pub fn film_check(bin: &Path, dir: &Path, film: &str) -> Res<(Vec<String>, Vec<String>)> {
    let o = Command::new(bin).current_dir(dir).args(["check", film, "--json"]).output().map_err(|e| format!("{}: {e}", bin.display()))?;
    let v: serde_json::Value = serde_json::from_slice(&o.stdout).map_err(|_| {
        let said = String::from_utf8_lossy(if o.stderr.is_empty() { &o.stdout } else { &o.stderr }).to_string();
        format!("postyframes could not read {film}: {}", said.lines().next().unwrap_or("it said nothing"))
    })?;
    let all = v["problems"].as_array().cloned().unwrap_or_default();
    let of = |wanted: bool| all.iter().filter(|p| (p["level"] == "error") == wanted)
        .map(|p| format!("{:.1}s {}", p["from"].as_f64().unwrap_or(0.0), p["message"].as_str().unwrap_or("no message"))).collect();
    Ok((of(true), of(false)))
}

/// Bundled as its own process, so webpack's memory is not held while frames are drawn.
fn remotion(pack: &Pack, composition: &str, bundle: &Path, to: &Path) -> Res<()> {
    let project = pack.remotion_dir.as_ref().ok_or("this pack has no Remotion project. Run `framotion setup --remotion <project folder>`")?;
    let npx = || {
        let mut c = Command::new(if cfg!(windows) { "npx.cmd" } else { "npx" });
        c.current_dir(project).args(["--no-install", "remotion"]);
        c
    };
    eprintln!("getting the film ready, then drawing it. This can take minutes, more without a graphics card");
    run(npx().args(["bundle", &pack.remotion_entry]).arg(format!("--out-dir={}", bundle.display()))
        .arg(format!("--public-dir={}", pack.remotion_public_dir)))?;
    run_aloud(npx().arg("render").arg(bundle).arg(composition).arg(to)
        .args(if cfg!(target_os = "macos") { &["--gl=angle"][..] } else { &[] })
        // A film in a real place loads large pictures, and without a graphics card that takes longer than Remotion's 30 seconds.
        .args(["--timeout=120000", "--color-space=bt709", "--codec=h264", "--video-bitrate=12M", "--audio-bitrate=256k"])
        .args(memory_settings(free_mb())))
}

/// Peaks measured on a whole 30 s 1080p60 film with large screenshots and blurred 3D layers: two tabs 3.0 GB,
/// one tab 2.1 GB, one tab with encoding after the frames 1.4 GB (about twice as slow as two tabs).
fn memory_settings(free_mb: Option<u64>) -> &'static [&'static str] {
    match free_mb {
        Some(mb) if mb < 2500 => &["--concurrency=1", "--disallow-parallel-encoding"],
        Some(mb) if mb < 3500 => &["--concurrency=1"],
        _ => &["--concurrency=2"],
    }
}

fn free_mb() -> Option<u64> {
    if let Ok(m) = std::fs::read_to_string("/proc/meminfo") {
        let kb = m.lines().find_map(|l| l.strip_prefix("MemAvailable:"))?;
        return kb.trim().trim_end_matches(" kB").parse::<u64>().ok().map(|kb| kb / 1024);
    }
    vm_stat_mb(&String::from_utf8_lossy(&Command::new("vm_stat").output().ok()?.stdout))
}

fn vm_stat_mb(report: &str) -> Option<u64> {
    let page: u64 = report.split("page size of ").nth(1)?.split(' ').next()?.parse().ok()?;
    let pages: u64 = report.lines()
        .filter(|l| ["Pages free:", "Pages inactive:", "Pages speculative:"].iter().any(|k| l.starts_with(k)))
        .filter_map(|l| l.rsplit(' ').next()?.trim_end_matches('.').parse::<u64>().ok())
        .sum();
    Some(pages * page / (1 << 20))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_long_render_says_how_far_it_is() {
        assert_eq!(progress("Rendered 120/420").unwrap(), "drawn: 120 of 420 frames");
        assert_eq!(progress("Encoded 48/420, time remaining: 3s").unwrap(), "packed into the video: 48 of 420 frames");
        assert_eq!((progress("Bundling 92%"), progress("Error  no film"), progress("")), (None, None, None));
        let bad = run_aloud(Command::new("ffmpeg").args(["-v", "error", "-i", "there-is-no-such-film.mp4"])).unwrap_err();
        assert!(bad.starts_with("ffmpeg failed:") && bad.contains("there-is-no-such-film.mp4"), "{bad}");
    }

    #[test]
    fn a_typo_in_a_film_is_shown_with_its_line() {
        let said = "Bundling 6%\nBundling 99%\n\nError: Module build failed (from ./loader.js):\nError: Transform failed with 1 error:\n/films/src/crumb.film.tsx:18:22: ERROR: Expected \"}\" but found \"NUDGE\"\n    at failure (/films/node_modules/esbuild/lib/main.js:1748:15)\nundefined\n    at async cli (/films/index.js:227:18)";
        let shown = gist(said.lines());
        assert!(shown.contains("crumb.film.tsx:18:22: ERROR: Expected"), "{shown}");
        assert!(!shown.contains("undefined") && !shown.contains("    at ") && !shown.contains("Bundling"), "{shown}");
        // Remotion writes an error of the film itself without a colon, and lines of code after it.
        let said = "Getting composition\nRendered 0/1\n\nAn error occurred:\n Error  beat 4 (\"This is where\"): \"engineers\" stands for 0.3 s only\n\n65 | if (x) y;\nat lay (src/talk.tsx:66)";
        assert!(gist(said.lines()).trim_start().starts_with("Error  beat 4"), "{}", gist(said.lines()));
        let plain: Vec<String> = (1..=20).map(|n| format!("line {n}")).collect();
        assert_eq!(gist(plain.iter().map(String::as_str)).lines().next(), Some("line 13"));
    }

    #[test]
    fn less_free_memory_means_fewer_tabs() {
        assert_eq!(memory_settings(Some(8000)), ["--concurrency=2"]);
        assert_eq!(memory_settings(None), ["--concurrency=2"]);
        assert_eq!(memory_settings(Some(3000)), ["--concurrency=1"]);
        assert_eq!(memory_settings(Some(900)), ["--concurrency=1", "--disallow-parallel-encoding"]);
        let report = "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:   64000.\nPages active: 9.\nPages inactive: 64000.\nPages speculative: 0.\n";
        assert_eq!(vm_stat_mb(report), Some(2000));
    }
}
