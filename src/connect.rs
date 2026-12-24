//! `framotion connect`: tells the agent a person already has that Framotion is there. The agent brings the model.
use crate::{pack, Res};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use std::process::Command;

enum Way {
    /// The agent's own command. Words before the name, and what stands between the name and our program.
    Asks(&'static str, &'static [&'static str], &'static [&'static str]),
    /// A JSON file that has `mcpServers`, as folders under the person's own folder: macOS, Windows, Linux.
    File([&'static str; 3]),
}

const AGENTS: [(&str, &str, Way); 6] = [
    ("claude-code", "Claude Code", Way::Asks("claude", &["mcp", "add", "--scope", "user"], &["--"])),
    ("codex", "Codex", Way::Asks("codex", &["mcp", "add"], &["--"])),
    ("gemini", "Gemini CLI", Way::Asks("gemini", &["mcp", "add", "-s", "user"], &[])),
    ("cursor", "Cursor", Way::File([".cursor/mcp.json"; 3])),
    ("copilot", "GitHub Copilot", Way::File([".copilot/mcp-config.json"; 3])),
    ("claude-desktop", "Claude Desktop", Way::File(["Library/Application Support/Claude/claude_desktop_config.json", "AppData/Roaming/Claude/claude_desktop_config.json", ".config/Claude/claude_desktop_config.json"])),
];

fn home() -> Res<PathBuf> {
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).ok_or("this computer does not say where your own folder is".into())
}

fn file(places: &[&str; 3]) -> Res<PathBuf> {
    Ok(home()?.join(places[if cfg!(windows) { 1 } else if cfg!(target_os = "macos") { 0 } else { 2 }]))
}

/// npm puts agents on Windows as .cmd files.
fn program(name: &str) -> Option<PathBuf> {
    let ends: &[&str] = if cfg!(windows) { &[".exe", ".cmd"] } else { &[""] };
    std::env::split_paths(&std::env::var_os("PATH")?).flat_map(|d| ends.iter().map(move |e| d.join(format!("{name}{e}")))).find(|p| p.is_file())
}

/// Our entry, with full paths, because an agent starts it from anywhere.
fn entry() -> Res<(String, Option<String>)> {
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    let pack = pack::dir().ok().and_then(|p| p.canonicalize().ok()).map(|p| p.display().to_string().trim_start_matches(r"\\?\").to_string());
    Ok((me.display().to_string(), pack))
}

fn as_json((me, pack): &(String, Option<String>)) -> Value {
    let mut v = json!({"command": me, "args": ["mcp"]});
    if let Some(p) = pack {
        v["env"] = json!({"FRAMOTION_PACK": p});
    }
    v
}

fn read(p: &Path) -> Res<Map<String, Value>> {
    let text = match std::fs::read_to_string(p) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Map::new()),
        Err(e) => return Err(format!("{}: {e}", p.display())),
    };
    if text.trim().is_empty() {
        return Ok(Map::new());
    }
    serde_json::from_str(&text).map_err(|e| format!("{} is not plain JSON ({e}). Nothing was changed. Add this to it by hand:\n{}", p.display(), snippet().unwrap_or_default()))
}

fn snippet() -> Res<String> {
    serde_json::to_string_pretty(&json!({"mcpServers": {"framotion": as_json(&entry()?)}})).map_err(|e| e.to_string())
}

fn write(p: &Path) -> Res<()> {
    let mut all = read(p)?;
    let servers = all.entry("mcpServers").or_insert_with(|| json!({}));
    let mut mine = as_json(&entry()?);
    if p.ends_with(".copilot/mcp-config.json") {
        mine["type"] = "stdio".into();
        mine["tools"] = json!(["*"]);
    }
    servers.as_object_mut().ok_or(format!("{}: mcpServers is not a list of servers. Nothing was changed", p.display()))?.insert("framotion".into(), mine);
    let err = |e: std::io::Error| format!("{}: {e}", p.display());
    std::fs::create_dir_all(p.parent().unwrap_or(Path::new("."))).map_err(err)?;
    if p.is_file() {
        std::fs::copy(p, p.with_extension("json.before-framotion")).map_err(err)?;
    }
    crate::store::write_json(p, &all)
}

/// What is on this computer, and how to connect it.
fn list() -> Res<String> {
    let mut out = vec!["Framotion has no model inside and needs no key. Your agent is the model. Connect it once:".to_string(), String::new()];
    for (id, name, way) in &AGENTS {
        let state = match way {
            Way::Asks(p, ..) => if program(p).is_some() { "found" } else { "not found" },
            Way::File(places) => {
                let f = file(places)?;
                if read(&f).is_ok_and(|v| v.get("mcpServers").is_some_and(|s| s.get("framotion").is_some())) { "connected" }
                else if f.parent().is_some_and(Path::is_dir) { "found" } else { "not found" }
            }
        };
        out.push(format!("  {state:10} {name:15} framotion connect {id}"));
    }
    out.push("  any other  LM Studio with a local model, OpenCode, your own: framotion connect other".into());
    out.push("\nAn agent that can use a terminal needs none of this. Tell it: run `framotion guide` and make me a launch video.".into());
    Ok(out.join("\n"))
}

pub fn connect(who: Option<&str>) -> Res<String> {
    let Some(who) = who else { return list() };
    if who == "other" {
        return Ok(format!("Put this where your agent keeps its MCP servers, then restart it:\n\n{}", snippet()?));
    }
    let (_, name, way) = AGENTS.iter().find(|a| a.0 == who).ok_or_else(|| format!("there is no '{who}' here. There are: {}, other", AGENTS.map(|a| a.0).join(", ")))?;
    let said = "Restart it, then say: use framotion to check my video";
    match way {
        Way::File(places) => {
            let f = file(places)?;
            write(&f)?;
            Ok(format!("{name} is connected, in {}. Your other servers are as they were. {said}", f.display()))
        }
        Way::Asks(p, add, before) => {
            let bin = program(p).ok_or(format!("{name} is not on this computer: there is no program '{p}'"))?;
            let (me, pack) = entry()?;
            // An older entry may point to an old place.
            let mut old = vec!["mcp", "remove"];
            old.extend(add[2..].iter());
            Command::new(&bin).args(old).arg("framotion").output().ok();
            let mut c = Command::new(&bin);
            c.args(*add).arg("framotion");
            if let Some(v) = pack {
                c.args(["--env", &format!("FRAMOTION_PACK={v}")]);
            }
            crate::render::run(c.args(*before).arg(me).arg("mcp"))?;
            Ok(format!("{name} is connected. {said}"))
        }
    }
}
