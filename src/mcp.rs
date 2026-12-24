//! A Model Context Protocol server on stdin and stdout: one JSON-RPC message per line.
//! Approving is left out on purpose. A person does that, outside the agent's tools.
use crate::{commands, Res};
use serde_json::{json, Value};
use std::io::{BufRead, Write};

const VERSIONS: [&str; 3] = ["2025-06-18", "2025-03-26", "2024-11-05"];

/// Name, description, arguments (required first), how many are required, only reads.
type Tool = (&'static str, &'static str, &'static [(&'static str, &'static str)], usize, bool);

const DIR: (&str, &str) = ("dir", "The project folder that holds spec.json");
const TOOLS: [Tool; 10] = [
    ("check", "Check any finished video file, whoever made it: frozen picture, weak opening, loudness, peaks, gaps in the sound. Says what fails, where, and the usual cure. Needs only ffmpeg.", &[("file", "The full path of the video file"), ("silent", "yes if the film has no sound on purpose")], 1, true),
    ("guide", "How to make a video, image or carousel that passes. Read this first.", &[], 0, true),
    ("doctor", "What is installed on this computer, what is missing and how to get it.", &[], 0, true),
    ("new", "Start a project folder that already renders and passes, to be changed.", &[("dir", "The new folder. Its name becomes the id"), ("kind", "video, carousel or remotion. Without it: video")], 1, false),
    ("validate", "Check spec.json and list every problem at once.", &[DIR], 1, true),
    ("render", "Make the video or the slides. Clears an earlier approval. Can take minutes.", &[DIR], 1, false),
    ("qc", "Run the automatic checks on the finished files. Returns each check and, if all pass, the approval code to show the person.", &[DIR], 1, false),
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
    let mut words = vec![name];
    for (i, (arg, _)) in tool.2.iter().enumerate() {
        match params["arguments"][arg].as_str() {
            Some(v) if *arg == "silent" => if v == "yes" { words.push("--silent") },
            Some(v) => words.push(v),
            None if i < tool.3 => return Err((-32602, format!("{name} needs {arg}"))),
            None => {}
        }
    }
    let (text, bad) = commands::run(&words).map_or_else(|e| (e, true), |t| (t, false));
    Ok(json!({"content": [{"type": "text", "text": text}], "isError": bad}))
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
