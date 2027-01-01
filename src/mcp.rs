//! A Model Context Protocol server on stdin and stdout: one JSON-RPC message per line.
//! Approving is left out on purpose. A person does that, outside the agent's tools.
use crate::{commands, Res};
use serde_json::{json, Value};
use std::io::{BufRead, Write};

const VERSIONS: [&str; 3] = ["2025-06-18", "2025-03-26", "2024-11-05"];

/// Name, description, arguments (required first), how many are required, only reads.
type Tool = (&'static str, &'static str, &'static [(&'static str, &'static str)], usize, bool);

const DIR: (&str, &str) = ("dir", "The project folder that holds spec.json");
const TOOLS: [Tool; 14] = [
    ("check", "Check any finished video or picture file, whoever made it: frozen, black or empty picture, flashing, weak opening, loudness, peaks, gaps in the sound. Says what fails, where, and the usual cure, and returns one picture with 12 moments of the film for you to look at. Needs only ffmpeg.", &[("file", "The full path of the video or picture"),
        ("silent", "yes if the film has no sound on purpose"), ("size", "The size it should have, like 1080x1920"), ("fps", "The pictures per second it should have, like 30"),
        ("seconds", "The length it should have"), ("for", "Where it goes: tiktok, reels, shorts, stories or youtube, with commas between them. Checks the shape and darkens what the buttons of the app cover"), ("limit", "Other limits, with commas between them, like max_freeze_s=3,max_silence_s=2"), ("picture", "no to leave the picture out")], 1, true),
    ("words", "Listen to a film: every word that is said and when. With script or captions it names words that differ and captions that come too early or too late. Works on this computer.", &[("file", "The full path of the video"),
        ("script", "The path of a text file with what should be said"), ("captions", "The path of an .srt or .vtt file"), ("language", "Like en. Without it, it is guessed")], 1, true),
    ("guide", "How to make a video, image or carousel that passes. Read this first.", &[], 0, true),
    ("doctor", "What is installed on this computer, what is missing and how to get it.", &[], 0, true),
    ("templates", "Eleven films by Framotion to start from, 3D and sound included: product, launch, director, film and reel style, in portrait and landscape. Pass a name to new. `framotion films` in a terminal gets them ready once.", &[], 0, true),
    ("moves", "29 transitions and motions with a name, like whip, flip, unveil or slam. When a person names one, or describes how something should move (\"like a page that turns\"), pass their words: you get the move they mean, what it is good for and its line of code. Without words: the whole list.", &[("asked", "A name, or the person's own words")], 0, true),
    ("new", "Start a project folder that already renders and passes, to be changed.", &[("dir", "The new folder. Its name becomes the id"), ("kind", "video, carousel or remotion, a name from templates, or the path of a finished .mp4 made with any other tool. Without it: video")], 1, false),
    ("validate", "Check spec.json and list every problem at once.", &[DIR], 1, true),
    ("render", "Make the video or the slides. Clears an earlier approval. Can take minutes.", &[DIR], 1, false),
    ("qc", "Run the automatic checks on the finished files. Returns each check and, if all pass, the approval code to show the person.", &[DIR], 1, false),
    ("ask", "Opens a page for the person who decides and returns its link. Send them the link: they watch the finished film on their phone and say yes, or what to change. Then call gate: it tells you their answer. Never open the link yourself.", &[DIR], 1, false),
    ("gate", "The files that may be published, in order, or the reason why nothing may go out. Publish only what this returns.", &[DIR], 1, true),
    ("status", "The manifest: hashes, renderer, checks, approval, tokens used.", &[DIR], 1, true),
    ("lessons", "The brand's approved lessons that apply.", &[("scope", "A content type or template name")], 0, true),
];

fn tools() -> Value {
    TOOLS.iter().map(|(name, about, args, needed, reads)| {
        let props: serde_json::Map<String, Value> = args.iter().map(|(n, d)| (n.to_string(), json!({"type": "string", "description": d}))).collect();
        let required: Vec<&str> = args[..*needed].iter().map(|a| a.0).collect();
        json!({"name": name, "description": about, "annotations": {"readOnlyHint": reads},
            "inputSchema": {"type": "object", "properties": props, "required": required, "additionalProperties": false}})
    }).collect()
}

fn call(params: &Value) -> Result<Value, (i64, String)> {
    let name = params["name"].as_str().unwrap_or("");
    let tool = TOOLS.iter().find(|t| t.0 == name).ok_or((-32602, format!("there is no tool '{name}'")))?;
    if name == "check" {
        return check(&params["arguments"]);
    }
    if name == "words" {
        let a = &params["arguments"];
        let mut words = vec!["words".to_string(), a["file"].as_str().ok_or((-32602, "words needs file".to_string()))?.to_string()];
        for k in ["script", "captions", "language"] {
            if let Some(v) = a[k].as_str().filter(|v| !v.is_empty()) {
                words.extend([format!("--{k}"), v.to_string()]);
            }
        }
        let (text, bad) = commands::run(&words.iter().map(String::as_str).collect::<Vec<_>>()).map_or_else(|e| (e, true), |t| (t, false));
        return Ok(json!({"content": [{"type": "text", "text": text}], "isError": bad}));
    }
    if name == "ask" {
        let dir = params["arguments"]["dir"].as_str().ok_or((-32602, "ask needs dir".to_string()))?;
        let (text, bad) = match crate::pack::dir().and_then(|p| crate::pack::Pack::load(&p)).and_then(|p| crate::ask::open(std::path::Path::new(dir), p, None, 0, 240)) {
            Ok(a) => (format!("Send this link to the person who decides. It works in the same Wi-Fi, for 4 hours or until they answer:\n{}\nThen call gate for the answer", a.link), false),
            Err(e) => (e, true),
        };
        return Ok(json!({"content": [{"type": "text", "text": text}], "isError": bad}));
    }
    let mut words = vec![name];
    for (i, (arg, _)) in tool.2.iter().enumerate() {
        match params["arguments"][arg].as_str() {
            Some(v) => words.push(v),
            None if i < tool.3 => return Err((-32602, format!("{name} needs {arg}"))),
            None => {}
        }
    }
    let (text, bad) = commands::run(&words).map_or_else(|e| (e, true), |t| (t, false));
    Ok(json!({"content": [{"type": "text", "text": text}], "isError": bad}))
}

/// The same as in the terminal, and the picture itself: an agent without a shell could not open it.
fn check(a: &Value) -> Result<Value, (i64, String)> {
    let get = |k: &str| a[k].as_str().filter(|v| !v.is_empty());
    let mut words: Vec<String> = vec!["check".into(), get("file").ok_or((-32602, "check needs file".to_string()))?.into()];
    if get("silent") == Some("yes") {
        words.push("--silent".into());
    }
    for k in ["size", "fps", "seconds", "for"] {
        if let Some(v) = get(k) {
            words.extend([format!("--{k}"), v.into()]);
        }
    }
    for l in get("limit").unwrap_or("").split(',').map(str::trim).filter(|l| !l.is_empty()) {
        words.extend(["--limit".into(), l.into()]);
    }
    let to = std::env::temp_dir().join(format!("framotion-look-{}-{}.jpg", std::process::id(), crate::store::now()));
    let shown = to.display().to_string();
    if get("picture") != Some("no") && !crate::check::is_picture(&words[1]) {
        words.extend(["--sheet".into(), shown.clone()]);
    }
    let (text, bad) = commands::run(&words.iter().map(String::as_str).collect::<Vec<_>>()).map_or_else(|e| (e, true), |t| (t, false));
    let mut content = vec![json!({"type": "text", "text": text.replace(&shown, "the picture here")})];
    if let Ok(b) = std::fs::read(&to) {
        content.push(json!({"type": "image", "mimeType": "image/jpeg", "data": base64(&b)}));
        std::fs::remove_file(&to).ok();
    }
    Ok(json!({"content": content, "isError": bad}))
}

fn base64(b: &[u8]) -> String {
    const SIGNS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(b.len().div_ceil(3) * 4);
    for c in b.chunks(3) {
        let n = (c[0] as usize) << 16 | (*c.get(1).unwrap_or(&0) as usize) << 8 | *c.get(2).unwrap_or(&0) as usize;
        for i in 0..4 {
            out.push(if i <= c.len() { SIGNS[n >> (18 - 6 * i) & 63] as char } else { '=' });
        }
    }
    out
}

fn answer(m: &Value) -> Option<Value> {
    // No id means a notification: it gets no answer.
    let id = m.get("id")?;
    let p = &m["params"];
    let r = match m["method"].as_str().unwrap_or("") {
        "initialize" => {
            let asked = p["protocolVersion"].as_str().unwrap_or("");
            Ok(json!({"protocolVersion": VERSIONS.iter().find(|v| **v == asked).unwrap_or(&VERSIONS[0]), "capabilities": {"tools": {}},
                "serverInfo": {"name": "framotion", "version": env!("CARGO_PKG_VERSION")},
                "instructions": "To check a video that is already made, call check. To make one, call guide first. Then new, change the files, render, qc. Show the finished file and the approval code to the person. Only what gate returns may be published. You cannot approve."}))
        }
        "ping" => Ok(json!({})),
        "tools/list" => Ok(json!({"tools": tools()})),
        "tools/call" => call(p),
        other => Err((-32601, format!("unknown method '{other}'"))),
    };
    Some(match r {
        Ok(v) => json!({"jsonrpc": "2.0", "id": id, "result": v}),
        Err((code, message)) => json!({"jsonrpc": "2.0", "id": id, "error": {"code": code, "message": message}}),
    })
}

pub fn serve(input: impl BufRead, mut out: impl Write) -> Res<()> {
    for line in input.lines() {
        let line = line.map_err(|e| e.to_string())?;
        if line.trim().is_empty() {
            continue;
        }
        let said = match serde_json::from_str(&line) {
            Ok(m) => answer(&m),
            Err(_) => Some(json!({"jsonrpc": "2.0", "id": null, "error": {"code": -32700, "message": "not JSON"}})),
        };
        if let Some(s) = said {
            writeln!(out, "{s}").and_then(|_| out.flush()).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
