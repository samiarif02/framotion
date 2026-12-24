//! Every command as words in, text out. The terminal and the MCP server both use this.
use crate::{check, connect, gate, mcp, pack, qc, render, setup, spec::Spec, store::*, Res};
use std::path::PathBuf;

pub const GUIDE: &str = include_str!("../GUIDE.md");
pub const HELP: &str = "framotion: agents make the video, framotion proves it is ready.

Any video, made with anything
  check    <video> [--silent] [--size 1080x1920] [--fps 30] [--seconds 12] [--limit max_freeze_s=3] [--sheet look.png] [--json]
                                            frozen or black picture, flashing, weak opening, loudness, gaps in the sound. Needs only ffmpeg

Start
  guide                                     how to use this, written for agents. Read it first
  setup    --approver <name> [--postyframes <file>] [--remotion <folder>] [--pack <folder>] [--name <brand>]
  connect  [claude-code|codex|gemini|cursor|copilot|claude-desktop|other]
                                            tell your own agent that Framotion is here. Alone: what it finds
  doctor                                    what is installed, what is missing, how to get it
  new      <dir> [video|carousel|remotion]  a small project that renders and passes
  templates                                 22 finished films to start from: launch, product, 3D, reels, numbers
  new      <dir> <template>                 a project from one of them
  new      <dir> <film.mp4>                 bring a film made with any other tool, to check and approve it

Make
  validate <dir>                            check spec.json and list every problem
  render   <dir>                            make the video or slides; stored read-only under their hash
  qc       <dir>                            run the automatic checks on the finished files

Release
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
        ["setup", rest @ ..] => setup::setup(rest),
        ["connect"] => connect::connect(None),
        ["connect", who] => connect::connect(Some(who)),
        ["doctor"] => match setup::doctor(pack::dir()) {
            (text, true) => Ok(text),
            (text, false) => Err(text),
        },
        ["templates"] => Ok(setup::list_templates()),
        ["new", d] => setup::new(d, "video"),
        ["new", d, kind] => setup::new(d, kind),
        ["validate", d] => {
            let (d, l) = (PathBuf::from(d), pk()?.limits);
            let bad = Spec::load(&d)?.problems(&d, &l);
            if bad.is_empty() { Ok("spec ok".into()) } else { Err(format!("- {}", bad.join("\n- "))) }
        }
        ["render", d] => {
            let d = PathBuf::from(d);
            let m = render::render(&d, &pk()?)?;
            let files = verified(&d, Spec::load(&d)?.kind, &m.artifact_sha256)?;
            Ok(format!("rendered {} in {:.1}s\n{}", &m.artifact_sha256[..8], m.render_ms as f64 / 1000.0, list(&files)))
        }
        ["qc", d] => {
            let r = qc::qc(&PathBuf::from(d), &pk()?.limits)?;
            let lines = qc::lines(&r.checks);
            if r.pass {
                Ok(format!("{lines}\nall passed. approval code {}", &r.artifact_sha256[..8]))
            } else {
                Err(format!("{lines}\nchecks failed"))
            }
        }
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
