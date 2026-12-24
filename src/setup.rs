//! First steps: make a pack, start a project, say what is missing.
use crate::{pack::{Limits, Pack}, qc::facts, spec::safe_name, store::{sha_file, write_json}, Res};
use std::path::{Path, PathBuf};
use std::process::Command;

/// The value after each `--name`, or an error for anything unknown.
pub fn flags<'a>(args: &[&'a str], known: &[&str]) -> Res<Vec<(&'a str, &'a str)>> {
    let mut out = vec![];
    let mut it = args.iter();
    while let Some(a) = it.next() {
        if !known.contains(a) {
            return Err(format!("'{a}' is not an option here. There are: {}", known.join(", ")));
        }
        out.push((*a, *it.next().filter(|v| !v.starts_with("--")).ok_or(format!("{a} needs a value"))?));
    }
    Ok(out)
}

fn on_path(name: &str) -> Option<PathBuf> {
    let beside = std::env::current_exe().ok().and_then(|p| Some(p.parent()?.join(name)));
    std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default()).map(|d| d.join(name)).chain(beside).find(|p| p.is_file())
}

/// Creates the pack, or changes only what is given in an existing one. PostyFrames is pinned again each time.
pub fn setup(args: &[&str]) -> Res<String> {
    let f = flags(args, &["--pack", "--name", "--approver", "--postyframes", "--remotion"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let dir = get("--pack").map(PathBuf::from).or_else(|| std::env::var_os("FRAMOTION_PACK").map(PathBuf::from)).unwrap_or("pack".into());
    let old = dir.join("pack.json").is_file();
    let mut p = if old { Pack::load(&dir)? } else {
        Pack { name: "my-brand".into(), postyframes_bin: on_path("postyframes"), postyframes_sha256: None, remotion_dir: None,
            remotion_entry: "src/index.ts".into(), remotion_public_dir: "public".into(), approvers: vec![], limits: Limits::default() }
    };
    if let Some(n) = get("--name") {
        p.name = n.into();
    }
    for (_, who) in f.iter().filter(|x| x.0 == "--approver") {
        if !p.approvers.iter().any(|a| a == who) {
            p.approvers.push(who.to_string());
        }
    }
    if p.approvers.is_empty() {
        return Err("who may approve? Name the person: framotion setup --approver ada".into());
    }
    let full = |v: &str| Path::new(v).canonicalize().map_err(|e| format!("{v}: {e}"));
    if let Some(b) = get("--postyframes") {
        p.postyframes_bin = Some(full(b)?);
    } else if p.postyframes_bin.is_none() {
        p.postyframes_bin = on_path("postyframes");
    }
    p.postyframes_sha256 = p.postyframes_bin.as_deref().map(sha_file).transpose()?;
    if let Some(r) = get("--remotion") {
        let r = full(r)?;
        if !r.join("package.json").is_file() {
            return Err(format!("{} is not a Remotion project: it has no package.json", r.display()));
        }
        p.remotion_dir = Some(r);
    }
    std::fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    write_json(&dir.join("pack.json"), &p)?;
    if !dir.join("lessons.json").is_file() {
        write_json(&dir.join("lessons.json"), &serde_json::json!([]))?;
    }
    Ok(format!("{} {}\n{}", if old { "updated" } else { "made" }, dir.join("pack.json").display(), doctor(Ok(dir)).0))
}

fn version(program: &str, args: &[&str]) -> Option<String> {
    let o = Command::new(program).args(args).output().ok().filter(|o| o.status.success())?;
    Some(String::from_utf8_lossy(&o.stdout).lines().next()?.split(" Copyright").next()?.trim().to_string())
}

/// What works on this computer and how to get the rest. True when it can be used; a renderer is optional.
pub fn doctor(pack: Res<PathBuf>) -> (String, bool) {
    let mut out = vec![];
    let mut say = |ok: bool, name: &str, text: String| {
        let word = if ok { "ok" } else if text.starts_with("optional") { "-" } else { "missing" };
        out.push(format!("{word:8} {name:12} {text}"));
        ok
    };
    let mut tools = true;
    for t in ["ffmpeg", "ffprobe"] {
        let v = version(t, &["-version"]);
        tools &= say(v.is_some(), t, v.unwrap_or("install ffmpeg: https://ffmpeg.org/download.html".into()));
    }
    let p = match pack.and_then(|d| Pack::load(&d).map(|p| (d, p))) {
        Ok((d, p)) => {
            say(true, "pack", format!("{} (approvers: {})", d.display(), p.approvers.join(", ")));
            p
        }
        Err(e) => {
            say(false, "pack", e);
            return (out.join("\n"), false);
        }
    };
    let pf = match &p.postyframes_bin {
        None => say(false, "postyframes", "optional: `curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --postyframes`, then `framotion setup`. Or get it from https://github.com/xhusnain/postyframes/releases and run `framotion setup --postyframes <file>`".into()),
        Some(b) => match sha_file(b) {
            Err(e) => say(false, "postyframes", e),
            Ok(s) if Some(&s) != p.postyframes_sha256.as_ref() => say(false, "postyframes", "the program changed since it was pinned. Run `framotion setup` if that is wanted".into()),
            Ok(s) => match version(&b.to_string_lossy(), &["version"]) {
                Some(v) => say(true, "postyframes", format!("{v}, pinned to {}", &s[..12])),
                None => say(false, "postyframes", format!("{} does not run here", b.display())),
            },
        },
    };
    let rem = match &p.remotion_dir {
        None => say(false, "remotion", "optional: `framotion setup --remotion <project folder>`. Companies of more than 3 people need a Remotion licence".into()),
        Some(d) if !d.join("node_modules/.bin/remotion").exists() => say(false, "remotion", format!("run your package manager's install in {}", d.display())),
        Some(d) => match version("node", &["-v"]) {
            Some(v) => say(true, "remotion", format!("{} (node {v})", d.display())),
            None => say(false, "remotion", "install Node.js".into()),
        },
    };
    out.push(match (tools, pf || rem) {
        (false, _) => "not ready: ffmpeg is needed",
        (true, true) => "ready: `framotion new my-video` starts a project",
        (true, false) => "ready for films made with other tools: `framotion new my-post film.mp4`. To make films here too, add PostyFrames or Remotion",
    }.into());
    (out.join("\n"), tools)
}

const VIDEO: [(&str, &str); 2] = [("spec.json", include_str!("../examples/video/spec.json")), ("film.html", include_str!("../examples/video/film.html"))];
const CAROUSEL: [(&str, &str); 2] = [("spec.json", include_str!("../examples/carousel/spec.json")), ("film.html", include_str!("../examples/carousel/film.html"))];
const REMOTION: [(&str, &str); 1] = [("spec.json", include_str!("../examples/remotion/spec.json"))];

/// A small project that renders and passes, to be changed.
pub fn new(dir: &str, kind: &str) -> Res<String> {
    let files: &[(&str, &str)] = match kind {
        "video" => &VIDEO,
        "carousel" => &CAROUSEL,
        "remotion" => &REMOTION,
        film if film.to_lowercase().ends_with(".mp4") => &[],
        _ => return Err(format!("'{kind}' is not a start. There are: video, carousel, remotion, or a finished .mp4 file")),
    };
    let d = Path::new(dir);
    let id = d.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    if !safe_name(&id) {
        return Err(format!("the folder name becomes the id, so use lowercase letters, digits, - or _ (got '{id}')"));
    }
    if d.join("spec.json").exists() {
        return Err(format!("{dir} already has a spec.json"));
    }
    if files.is_empty() {
        return bring(d, &id, Path::new(kind));
    }
    std::fs::create_dir_all(d).map_err(|e| format!("{dir}: {e}"))?;
    for (n, text) in files {
        let text = if *n == "spec.json" { text.replacen(&format!("\"id\": \"{kind}\""), &format!("\"id\": \"{id}\""), 1) } else { text.to_string() };
        std::fs::write(d.join(n), text).map_err(|e| format!("{n}: {e}"))?;
    }
    let names: Vec<&str> = files.iter().map(|f| f.0).collect();
    Ok(format!("made {dir} with {}\nnext: framotion render {dir} && framotion qc {dir}", names.join(" and ")))
}

/// A project around a film that is already finished. What only a person or their agent can know stays empty,
/// so `validate` asks for it.
fn bring(d: &Path, id: &str, film: &Path) -> Res<String> {
    let (dir, shown) = (d.display(), film.display());
    if !film.is_file() {
        return Err(format!("{shown}: there is no such file"));
    }
    let f = facts(film)?;
    std::fs::create_dir_all(d).map_err(|e| format!("{dir}: {e}"))?;
    std::fs::copy(film, d.join("film.mp4")).map_err(|e| format!("{shown}: {e}"))?;
    write_json(&d.join("spec.json"), &serde_json::json!({
        "version": 1, "kind": "video", "id": id, "hook": "", "content_type": "video", "template": "custom",
        "width": f.width, "height": f.height, "fps": f.fps.round() as u64,
        "scenes": [{"id": "film", "duration_ms": (f.seconds * 1000.0).round() as u64}],
        "renderer": {"kind": "file", "file": "film.mp4"},
        "post": {"caption": "", "link": "", "channels": []}
    }))?;
    Ok(format!("made {dir} with spec.json and a copy of {shown}\nnext: fill in hook, post.caption and post.channels in {dir}/spec.json, then framotion render {dir} && framotion qc {dir}"))
}
