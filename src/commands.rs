//! Every command as words in, text out. The terminal and the MCP server both use this.
use crate::{ask, check, connect, gate, mcp, moves, pack, qc, render, setup, spec::{Renderer, Spec}, store::*, words, Res};
use std::path::PathBuf;

pub const GUIDE: &str = include_str!("../GUIDE.md");
pub const HELP: &str = "framotion: agents make the video, framotion proves it is ready.

Any video, made with anything
  check    <video> [--silent] [--size 1080x1920] [--fps 30] [--seconds 12] [--limit max_freeze_s=3] [--for reels] [--sheet look.png] [--json]
                                            frozen, black or empty picture, flashing, weak opening, loudness, gaps in the sound. Needs only ffmpeg
                                            --for tiktok, reels, shorts, stories, youtube: its shape, and what its buttons cover
  check    <picture>                        damaged, see-through, blank or in the wrong colours
  words    <video> [--script text.txt] [--captions film.srt] [--language en]
                                            what is said and when, against what should be said and what is shown

Start
  guide                                     how to use this, written for agents. Read it first
  setup    --approver <name> [--postyframes <file>] [--remotion <folder>] [--whisper <model>] [--pack <folder>] [--name <brand>]
  connect  [claude-code|codex|gemini|cursor|copilot|claude-desktop|other]
                                            tell your own agent that Framotion is here. Alone: what it finds
  doctor                                    what is installed, what is missing, how to get it
  new      <dir> [video|carousel|remotion]  a small project that renders and passes
  films    [folder]                         get our films ready to change: needs Node.js, once
  templates                                 11 films by Framotion: product, launch, director, film and reel style, portrait and landscape
  moves    [name or what it looks like]     29 transitions and motions with a name, each with its line of code: moves flip
  new      <dir> <film>                     a project from one of them
  new      <dir> <film.mp4>                 bring a film made with any other tool, to check and approve it
  new      <dir> <1.png> [2.png ...]        the same for a picture, or a carousel of up to 10

Make
  validate <dir>                            check spec.json and list every problem
  render   <dir>                            make the video or slides; stored read-only under their hash
  qc       <dir>                            run the automatic checks on the finished files

Release
  ask      <dir> [--who ada] [--minutes 60] [--port 8080]
                                            a page for the person who decides: they watch it on their phone and say yes, or what to change
  approve  <dir> <who> <code> <reference>   record a person's yes for this exact version
  gate     <dir>                            print the files that may be published, in order, or why not

More
  status   <dir>                            the manifest
  tokens   <dir> <model> <step> <in> <out>  log model use for this post
  lessons  [scope ...]                      approved lessons that apply
  mcp                                       the same for agents that speak MCP (stdio). It has no approve

The pack (brand settings, approvers, limits) is ./pack or the folder in FRAMOTION_PACK.";

fn list(files: &[PathBuf]) -> String {
    files.iter().map(|f| f.display().to_string()).collect::<Vec<_>>().join("\n")
}

pub fn run(a: &[&str]) -> Res<String> {
    let pk = || pack::Pack::load(&pack::dir()?);
    match a {
        [] | ["help" | "--help" | "-h"] => Ok(HELP.into()),
        ["version" | "--version" | "-V"] => Ok(concat!("framotion ", env!("CARGO_PKG_VERSION")).into()),
        ["guide"] => Ok(GUIDE.trim_end().into()),
        ["check", file, rest @ ..] => check::check(file, rest),
        ["words", film, rest @ ..] => {
            let p = pk().ok();
            words::words(film, rest, p.as_ref().and_then(|p| p.whisper_model.as_ref()), &p.as_ref().map_or_else(pack::Limits::default, |p| p.limits.clone()))
        }
        ["setup", rest @ ..] => setup::setup(rest),
        ["connect"] => connect::connect(None),
        ["connect", who] => connect::connect(Some(who)),
        ["doctor"] => match setup::doctor(pack::dir()) {
            (text, true) => Ok(text),
            (text, false) => Err(text),
        },
        ["films"] => setup::films("films"),
        ["films", d] => setup::films(d),
        ["templates"] => Ok(setup::list_templates()),
        ["moves", asked @ ..] => moves::moves(asked),
        ["new", d] => setup::new(d, "video"),
        ["new", d, first, more @ ..] if check::is_picture(first) => setup::bring_pictures(d, first, more),
        ["new", d, kind] => setup::new(d, kind),
        ["validate", d] => {
            let (d, p) = (PathBuf::from(d), pk()?);
            let spec = Spec::load(&d)?;
            let bad = spec.problems(&d, &p.limits);
            if !bad.is_empty() {
                return Err(format!("- {}", bad.join("\n- ")));
            }
            let (Renderer::Postyframes { film }, Some(bin)) = (&spec.renderer, &p.postyframes_bin) else { return Ok("spec ok".into()) };
            let (errors, advice) = render::film_check(bin, &d, film)?;
            let mut text = if errors.is_empty() { "spec ok, film ok".to_string() } else { format!("mistakes in {film}:\n- {}", errors.join("\n- ")) };
            let tall = spec.height as f64 >= spec.width as f64 * 1.5;
            let apps: Vec<&str> = [("tiktok", "tiktok"), ("instagram", "reels"), ("youtube", "shorts")].iter().filter(|a| spec.post.channels.iter().any(|c| c == a.0)).map(|a| a.1).collect();
            if tall && !apps.is_empty() && !std::fs::read_to_string(d.join(film)).unwrap_or_default().contains(" for=\"") {
                text += &format!("\nadvice: this goes to apps that lay buttons over it. Write <film for=\"{}\" ...> and validate again: it names each word that lies under them", apps.join(" "));
            }
            for a in &advice {
                text += &format!("\nadvice: {a}");
            }
            if errors.is_empty() { Ok(text) } else { Err(text) }
        }
        ["render", d] => {
            let d = PathBuf::from(d);
            let m = render::render(&d, &pk()?)?;
            let files = verified(&d, Spec::load(&d)?.kind, &m.artifact_sha256)?;
            Ok(format!("rendered {} in {:.1}s\n{}", &m.artifact_sha256[..8], m.render_ms as f64 / 1000.0, list(&files)))
        }
        ["qc", d] => {
            let p = pk()?;
            let r = qc::qc(&PathBuf::from(d), &p.limits, p.whisper_model.as_ref())?;
            let lines = qc::lines(&r.checks);
            if r.pass {
                let look = if PathBuf::from(d).join("look.jpg").is_file() { format!("\nLook at {d}/look.jpg: how each scene opens. These checks don't know if the film is good") } else { String::new() };
                let ours = if std::fs::read_to_string(PathBuf::from(d).join("spec.json")).is_ok_and(|s| s.contains(setup::OUR_CAPTION)) { format!("\nThe post text in {d}/spec.json is still ours: write yours before you ask for a yes") } else { String::new() };
                Ok(format!("{lines}{look}{ours}\nall passed. approval code {}", &r.artifact_sha256[..8]))
            } else {
                Err(format!("{lines}\nchecks failed"))
            }
        }
        ["ask", d, rest @ ..] => ask::ask(d, rest, pk()?),
        ["approve", d, who, code, reference] => {
            gate::approve(&PathBuf::from(d), &pk()?, who, code, reference)?;
            Ok(format!("approved by {who}"))
        }
        ["gate", d] => Ok(list(&gate::authorize(&PathBuf::from(d), &pk()?)?)),
        ["status", d] => serde_json::to_string_pretty(&Manifest::load(&PathBuf::from(d))?).map_err(|e| e.to_string()),
        ["tokens", d, model, step, i, o] => {
            let d = PathBuf::from(d);
            let mut m = Manifest::load(&d)?;
            let n = |s: &str| s.parse::<u64>().map_err(|_| format!("'{s}' is not a number"));
            m.model_usage.push(Usage { model: model.to_string(), step: step.to_string(), input_tokens: n(i)?, output_tokens: n(o)? });
            m.save(&d)?;
            Ok(format!("total {} tokens", m.model_usage.iter().map(|u| u.input_tokens + u.output_tokens).sum::<u64>()))
        }
        ["lessons", scopes @ ..] => Ok(pack::lessons(&pack::dir()?, scopes)?.iter()
            .map(|l| format!("- [{}] {}{}", l.id, l.rule, l.check.as_ref().map(|c| format!(" (auto: {c})")).unwrap_or_default()))
            .collect::<Vec<_>>().join("\n")),
        ["mcp"] => mcp::serve(std::io::stdin().lock(), std::io::stdout()).map(|_| String::new()),
        [c, ..] => {
            let use_line = HELP.lines().find(|l| l.trim_start().split(' ').next() == Some(c));
            Err(use_line.map_or(format!("there is no command '{c}'. `framotion help` lists them"), |l| format!("use it like this:\n{l}")))
        }
    }
}
