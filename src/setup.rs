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
    let file = format!("{name}{}", std::env::consts::EXE_SUFFIX);
    let beside = std::env::current_exe().ok().and_then(|p| Some(p.parent()?.join(&file)));
    std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default()).map(|d| d.join(&file)).chain(beside).find(|p| p.is_file())
}

/// Creates the pack, or changes only what is given in an existing one. PostyFrames is pinned again each time.
pub fn setup(args: &[&str]) -> Res<String> {
    let f = flags(args, &["--pack", "--name", "--approver", "--postyframes", "--remotion", "--whisper"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let dir = get("--pack").map(PathBuf::from).or_else(|| std::env::var_os("FRAMOTION_PACK").map(PathBuf::from)).unwrap_or("pack".into());
    let old = dir.join("pack.json").is_file();
    let mut p = if old { Pack::load(&dir)? } else {
        Pack { name: "my-brand".into(), postyframes_bin: on_path("postyframes"), postyframes_sha256: None, remotion_dir: None,
            remotion_entry: "src/index.ts".into(), remotion_public_dir: "public".into(), whisper_model: None, approvers: vec![], limits: Limits::default() }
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
    if let Some(m) = get("--whisper") {
        p.whisper_model = Some(crate::words::tools(Some(&full(m)?))?);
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

/// Whether Remotion's own browser is there. A download that was cut off leaves folders behind, so only the program counts.
fn has_browser(d: &Path, deep: u8) -> bool {
    std::fs::read_dir(d).into_iter().flatten().flatten().any(|f| {
        let name = f.file_name().to_string_lossy().to_string();
        let folder = f.path().is_dir();
        (!folder && (name.starts_with("chrome-headless-shell") || name == "headless_shell" || name == "headless_shell.exe") && !name.ends_with(".zip")) || (folder && deep > 0 && has_browser(&f.path(), deep - 1))
    })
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
            Some(v) => say(true, "remotion", format!("{} (node {v}){}", d.display(), if has_browser(&d.join("node_modules/.remotion"), 5) { "" } else {
                ". The first render may fetch a browser of about 140 MB; `npx remotion browser ensure` there does it now and shows how far it is" })),
            None => say(false, "remotion", "install Node.js".into()),
        },
    };
    let mut say = |ok: bool, text: String| out.push(format!("{:8} {:12} {text}", if ok { "ok" } else { "-" }, "words"));
    match crate::words::tools(p.whisper_model.as_ref()) {
        Ok(m) => say(true, format!("listens with {}", m.display())),
        Err(_) => say(false, "optional: compares the voice with the text and the captions. `framotion words` says how to get it".into()),
    }
    out.push(match (tools, pf || rem) {
        (false, _) => "not ready: ffmpeg is needed",
        (true, true) => "ready: `framotion new my-video` starts a project",
        // Our films are here, so the next step is to get them ready, not to look for a renderer.
        (true, false) if templates_dir().is_ok() => "ready to check films made with other tools: `framotion check film.mp4`. To make one from our films: `framotion films`, once",
        (true, false) => "ready for films made with other tools: `framotion new my-post film.mp4`. To make films here too, add PostyFrames or Remotion",
    }.into());
    (out.join("\n"), tools)
}

const VIDEO: [(&str, &str); 2] = [("spec.json", include_str!("../examples/video/spec.json")), ("film.html", include_str!("../examples/video/film.html"))];
const CAROUSEL: [(&str, &str); 2] = [("spec.json", include_str!("../examples/carousel/spec.json")), ("film.html", include_str!("../examples/carousel/film.html"))];
const REMOTION: [(&str, &str); 1] = [("spec.json", include_str!("../examples/remotion/spec.json"))];

/// A small project that renders and passes, to be changed.
pub fn new(dir: &str, kind: &str) -> Res<String> {
    if kind == "remotion-project" {
        return remotion_project(dir);
    }
    let files: &[(&str, &str)] = match kind {
        "video" => &VIDEO,
        "carousel" => &CAROUSEL,
        "remotion" => &REMOTION,
        film if film.to_lowercase().ends_with(".mp4") => &[],
        name if template(name).is_some() => &[],
        _ => return Err(format!("'{kind}' is not a start. There are: video, carousel, remotion, a finished .mp4 file, or a name from `framotion templates`")),
    };
    let d = Path::new(dir);
    let id = d.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    if !safe_name(&id) {
        return Err(format!("the folder name becomes the id, so use lowercase letters, digits, - or _ (got '{id}')"));
    }
    if d.join("spec.json").exists() {
        return Err(format!("{dir} already has a spec.json"));
    }
    if let Some(t) = template(kind) {
        return from_template(d, &id, &t);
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

#[derive(serde::Deserialize)]
struct Template {
    name: String,
    /// product, launch, director, film or reel.
    style: String,
    /// The name it had before 0.8.
    #[serde(default)]
    was: Option<String>,
    about: String,
    width: u32,
    height: u32,
    fps: u32,
    ms: u64,
    silent: bool,
    hook: String,
    /// Its composition in our film project, which `framotion films` sets up.
    #[serde(default)]
    composition: String,
    /// Or its folder, when it is one HTML file for the PostyFrames engine.
    #[serde(default)]
    film: Option<String>,
}

fn templates() -> Vec<Template> {
    serde_json::from_str(include_str!("../templates/index.json")).unwrap_or_default()
}

fn template(name: &str) -> Option<Template> {
    templates().into_iter().find(|t| t.name == name || t.was.as_deref() == Some(name))
}

/// Our films, for an agent that has to choose one. The last line is the step that comes next.
pub fn list_templates() -> String {
    let ready = crate::pack::dir().and_then(|p| Pack::load(&p)).ok().and_then(|p| p.remotion_dir).is_some_and(|r| r.join("src/Board.tsx").is_file());
    let mut out = vec!["Films by Framotion, 3D and sound included:".to_string()];
    for t in templates() {
        out.push(format!("  {:11} {:8} {:9} {:4.1}s  {}", t.name, t.style, if t.height > t.width { "portrait" } else { "landscape" }, t.ms as f64 / 1000.0, t.about));
    }
    out.push(format!("\n{}: `framotion new my-film nudge`. See and hear them: https://framotion.vercel.app/#films", if ready { "Next" } else { "Once: `framotion films` gets them ready. Then" }));
    out.join("\n")
}

/// FRAMOTION_TEMPLATES, or the folder the installer puts beside `bin`.
fn templates_dir() -> Res<PathBuf> {
    let installed = std::env::current_exe().ok().and_then(|p| Some(p.canonicalize().ok()?.parent()?.parent()?.join("templates")));
    std::env::var_os("FRAMOTION_TEMPLATES").map(PathBuf::from).or(installed).filter(|d| d.join("NOTICE").is_file())
        .ok_or("our films are not on this computer. Get them with `curl -fsSL https://raw.githubusercontent.com/samiarif02/framotion/main/install.sh | sh -s -- --films`, on Windows with install.ps1, or set FRAMOTION_TEMPLATES to the unpacked folder".into())
}

fn copy_all(from: &Path, to: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(to)?;
    for f in std::fs::read_dir(from)? {
        let f = f?;
        if f.file_type()?.is_dir() { copy_all(&f.path(), &to.join(f.file_name()))? } else { std::fs::copy(f.path(), to.join(f.file_name())).map(|_| ())? }
    }
    Ok(())
}

/// Our films as a project of their own, to be changed like any other.
fn remotion_project(dir: &str) -> Res<String> {
    let d = Path::new(dir);
    if d.exists() {
        return Err(format!("{dir} is there already"));
    }
    copy_all(&templates_dir()?.join("remotion-project"), d).map_err(|e| format!("{dir}: {e}"))?;
    Ok(format!("made {dir}, our films as a project. They run on Remotion, which has its own licence, free for companies of up to 3 people: https://www.remotion.dev/license\nnext: cd {dir} && npm install && npx remotion browser ensure && cd .. && framotion setup --remotion {dir}\nthen: framotion new my-film nudge"))
}

/// Everything our films need, in one go: the project, its packages, a browser to draw with, and the setting in the pack.
/// npm and Remotion load their parts from the internet; Framotion itself does not.
pub fn films(dir: &str) -> Res<String> {
    let pack = crate::pack::dir()?;
    if !Path::new(dir).join("package.json").is_file() {
        remotion_project(dir)?;
    }
    let step = |program: &str, args: &[&str], what: &str| {
        eprintln!("{what}");
        let name = if cfg!(windows) { format!("{program}.cmd") } else { program.to_string() };
        match Command::new(&name).current_dir(dir).args(args).stdout(std::io::stderr()).status() {
            Ok(s) if s.success() => Ok(()),
            Ok(_) => Err(format!("that did not work. What it said stands above. Try again with `framotion films {dir}`: it goes on where it stopped")),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Err(format!("{program} is not here. It comes with Node.js: https://nodejs.org. Then run `framotion films {dir}` again")),
            Err(e) => Err(format!("{program}: {e}")),
        }
    };
    step("npm", &["install", "--no-audit", "--no-fund"], "1 of 2: the packages")?;
    step("npx", &["--no-install", "remotion", "browser", "ensure"], "2 of 2: a browser to draw with, about 140 MB")?;
    setup(&["--pack", &pack.display().to_string(), "--remotion", dir])?;
    Ok(format!("ready. Our films lie in {dir}/src and are yours to change. They run on Remotion, which is free for individuals and companies of up to 3 people; larger ones need a licence: https://www.remotion.dev/license\n\n{}", list_templates()))
}

/// What a new film says until somebody writes the post.
pub const OUR_CAPTION: &str = "Write your own words here";

fn spec_for(id: &str, t: &Template, renderer: serde_json::Value) -> serde_json::Value {
    serde_json::json!({
        "version": 1, "kind": "video", "id": id, "hook": t.hook, "content_type": t.style, "template": t.name,
        "width": t.width, "height": t.height, "fps": t.fps, "scenes": [{"id": "film", "duration_ms": t.ms}], "silent": t.silent,
        "renderer": renderer,
        "post": {"caption": OUR_CAPTION, "link": "", "channels": ["website"]}
    })
}

fn from_template(d: &Path, id: &str, t: &Template) -> Res<String> {
    let dir = d.display();
    if let Some(folder) = &t.film {
        copy_all(&templates_dir()?.join(folder), d).map_err(|e| format!("{dir}: {e}"))?;
        write_json(&d.join("spec.json"), &spec_for(id, t, serde_json::json!({"kind": "postyframes", "film": "film.html"})))?;
        return Ok(format!("made {dir} from {}, a film by Framotion. It renders as it is, with the PostyFrames engine (install.sh --postyframes). The names in it are invented: put yours at the top of {dir}/film.html, and your hook and post text in {dir}/spec.json\nnext: framotion render {dir} && framotion qc {dir}", t.name));
    }
    let there = crate::pack::dir().and_then(|p| Pack::load(&p)).ok().and_then(|p| p.remotion_dir).map(|r| r.join("src").join(format!("{}.tsx", t.composition)));
    let Some(source) = there.filter(|s| s.is_file()) else {
        return Err(format!("our films are not set up yet. Run `framotion films` once, then `framotion new {dir} {}` again", t.name));
    };
    // Each project gets a copy of its own, so that a second film never changes the first. Film projects from before 0.11.1 can't do that.
    let text = std::fs::read_to_string(&source).map_err(|e| format!("{}: {e}", source.display()))?;
    let (composition, file, note) = if text.contains("export const size") {
        // Remotion allows no _ in a name.
        let name = id.replace('_', "-");
        let own = source.with_file_name(format!("{name}.film.tsx"));
        if own.exists() {
            return Err(format!("{} is there already, from a film with this name. Take another name, or delete that file first", own.display()));
        }
        std::fs::write(&own, text).map_err(|e| format!("{}: {e}", own.display()))?;
        (name, own, "")
    } else {
        (t.composition.clone(), source, ". Every film made from it shares that file")
    };
    std::fs::create_dir_all(d).map_err(|e| format!("{dir}: {e}"))?;
    write_json(&d.join("spec.json"), &spec_for(id, t, serde_json::json!({"kind": "remotion", "composition": composition})))?;
    Ok(format!("made {dir} from {}, a film by Framotion. It renders as it is. The names in it are invented: put yours at the top of {}{note}, and your hook and post text in {dir}/spec.json\nnext: framotion render {dir} && framotion qc {dir}", t.name, file.display()))
}

/// A post of finished pictures. The words for people who can't see them have to come from someone who looked.
pub fn bring_pictures(dir: &str, first: &str, more: &[&str]) -> Res<String> {
    let d = Path::new(dir);
    let id = d.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    if !safe_name(&id) {
        return Err(format!("the folder name becomes the id, so use lowercase letters, digits, - or _ (got '{id}')"));
    }
    if d.join("spec.json").exists() {
        return Err(format!("{dir} already has a spec.json"));
    }
    let all: Vec<&str> = std::iter::once(first).chain(more.iter().copied()).collect();
    if let Some(f) = all.iter().find(|f| !Path::new(f).is_file() || !crate::check::is_picture(f)) {
        return Err(format!("{f}: there is no such picture. It has to be .png or .jpg"));
    }
    let f = facts(Path::new(first))?;
    std::fs::create_dir_all(d).map_err(|e| format!("{dir}: {e}"))?;
    let mut names = vec![];
    for (i, p) in all.iter().enumerate() {
        let name = format!("{:02}.{}", i + 1, if p.to_lowercase().ends_with(".png") { "png" } else { "jpg" });
        std::fs::copy(p, d.join(&name)).map_err(|e| format!("{p}: {e}"))?;
        names.push(name);
    }
    write_json(&d.join("spec.json"), &serde_json::json!({
        "version": 1, "kind": if all.len() == 1 { "image" } else { "carousel" }, "id": id, "hook": "", "content_type": "picture", "template": "custom",
        "width": f.width, "height": f.height,
        "slides": names.iter().map(|_| serde_json::json!({"text": "", "alt": ""})).collect::<Vec<_>>(),
        "renderer": {"kind": "files", "files": names},
        "post": {"caption": "", "link": "", "channels": []}
    }))?;
    Ok(format!("made {dir} with spec.json and {} of your pictures\nnext: fill in hook, the text and alt of each slide, post.caption and post.channels in {dir}/spec.json, then framotion render {dir} && framotion qc {dir}", all.len()))
}
