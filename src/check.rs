//! `framotion check`: the same checks for any finished video, whoever made it. No pack, spec or renderer needed.
use crate::{pack::{self, Limits, Pack}, qc::{cure, inspect, missing, Want}, setup::flags, Res};
use std::path::Path;
use std::process::Command;

fn limits(changes: &[&str]) -> Res<Limits> {
    // A brand's own limits count here too. A pack that is there but broken is an error, not a reason to use others.
    let base = match pack::dir() {
        Ok(d) => Pack::load(&d)?.limits,
        Err(_) => Limits::default(),
    };
    let mut v = serde_json::to_value(base).map_err(|e| e.to_string())?;
    for c in changes {
        let (name, n) = c.split_once('=').ok_or(format!("--limit {c}: write it like --limit max_freeze_s=3"))?;
        let known: Vec<String> = v.as_object().into_iter().flatten().filter(|x| x.1.is_f64()).map(|x| x.0.clone()).collect();
        if !known.iter().any(|k| k == name) {
            return Err(format!("there is no limit '{name}' for a video. There are: {}", known.join(", ")));
        }
        let n: f64 = n.parse().ok().filter(|n: &f64| n.is_finite()).ok_or(format!("--limit {c}: '{n}' is not a number"))?;
        v[name] = n.into();
    }
    serde_json::from_value(v).map_err(|e| e.to_string())
}

/// Twelve moments in one picture, for an agent that can look at pictures but not at films.
fn sheet(file: &Path, seconds: f64, to: &str) -> Res<()> {
    if ![".png", ".jpg"].iter().any(|e| to.ends_with(e)) {
        return Err(format!("--sheet {to}: the name has to end in .png or .jpg"));
    }
    let vf = format!("fps={:.6}:round=down,tpad=stop=2:stop_mode=clone,scale=320:320:force_original_aspect_ratio=decrease,tile=4x3:padding=6:color=white", 12.0 / seconds.max(0.1));
    let o = Command::new("ffmpeg").args(["-v", "error", "-nostdin", "-y", "-i"]).arg(file).args(["-an", "-vf", &vf, "-frames:v", "1"]).arg(to)
        .output().map_err(|e| missing("ffmpeg", e))?;
    if !o.status.success() || !Path::new(to).is_file() {
        return Err(format!("could not write {to}: {}", String::from_utf8_lossy(&o.stderr).lines().last().unwrap_or("")));
    }
    Ok(())
}

pub fn check(file: &str, args: &[&str]) -> Res<String> {
    let (silent, json) = (args.contains(&"--silent"), args.contains(&"--json"));
    let rest: Vec<&str> = args.iter().copied().filter(|a| !["--silent", "--json"].contains(a)).collect();
    let f = flags(&rest, &["--size", "--fps", "--seconds", "--limit", "--sheet", "--silent", "--json"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let number = |k: &str| get(k).map(|v| v.parse::<f64>().map_err(|_| format!("{k}: '{v}' is not a number"))).transpose();
    let size = get("--size").map(|v| v.split_once('x').and_then(|(w, h)| Some((w.parse().ok()?, h.parse().ok()?)))
        .ok_or(format!("--size {v}: write it like --size 1080x1920"))).transpose()?;
    let l = limits(&f.iter().filter(|x| x.0 == "--limit").map(|x| x.1).collect::<Vec<_>>())?;
    let path = Path::new(file);
    if !path.is_file() {
        return Err(format!("{file}: there is no such file"));
    }
    let want = Want { size, fps: number("--fps")?, seconds: number("--seconds")?, silent };
    let (checks, seconds) = inspect(path, &want, &l)?;
    let mut text = crate::qc::lines(&checks);
    if let Some(to) = get("--sheet") {
        sheet(path, seconds, to)?;
        text += &format!("\n12 moments, one every {:.1}s, left to right: {to}. Look at it: these checks don't know if the film is good", seconds / 12.0);
    }
    let pass = checks.iter().all(|c| c.pass);
    if json {
        let list: Vec<_> = checks.iter().map(|c| serde_json::json!({"name": c.name, "pass": c.pass, "detail": c.detail,
            "cure": if c.pass { None } else { Some(cure(&c.name)) }})).collect();
        text = serde_json::json!({"file": file, "pass": pass, "seconds": seconds, "checks": list, "sheet": get("--sheet")}).to_string();
        return if pass { Ok(text) } else { Err(text) };
    }
    if pass { Ok(format!("{text}\nall passed")) } else { Err(format!("{text}\nchecks failed")) }
}
