//! `framotion check`: the same checks for any finished video, whoever made it. No pack, spec or renderer needed.
use crate::{pack::{self, Limits, Pack}, qc::{cure, evenly, inspect, inspect_pictures, missing, Want}, setup::flags, Res};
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

/// The part of a 1080x1920 picture that an app's own buttons and texts leave free: left, top, right, bottom.
/// The numbers are the apps' own for ads, as PostyFrames 0.9.30 lists them in src/zones.rs with date and link.
const ZONES: [(&str, [u32; 4]); 4] = [("tiktok", [120, 240, 960, 1260]), ("reels", [65, 269, 1015, 1248]), ("shorts", [48, 288, 888, 1248]), ("stories", [65, 269, 1015, 1248])];

/// What every one of these apps leaves free, as shares of the picture.
fn free(apps: &[&str]) -> Option<[f64; 4]> {
    let z: Vec<[u32; 4]> = ZONES.iter().filter(|z| apps.contains(&z.0)).map(|z| z.1).collect();
    let side = |i: usize, most: bool| z.iter().map(|z| z[i]).reduce(|a, b| if most { a.max(b) } else { a.min(b) });
    Some([side(0, true)? as f64 / 1080.0, side(1, true)? as f64 / 1920.0, side(2, false)? as f64 / 1080.0, side(3, false)? as f64 / 1920.0])
}

/// Moments in one picture, for an agent that can look at pictures but not at films. What an app covers is darker.
pub fn sheet(file: &Path, moments: &[f64], to: &str, apps: &[&str]) -> Res<()> {
    if ![".png", ".jpg"].iter().any(|e| to.ends_with(e)) {
        return Err(format!("--sheet {to}: the name has to end in .png or .jpg"));
    }
    let dark = free(apps).map_or(String::new(), |[l, t, r, b]| {
        let c = "color=black@0.55:t=fill";
        format!(",drawbox=0:0:iw:ih*{t:.4}:{c},drawbox=0:ih*{b:.4}:iw:ih:{c},drawbox=0:ih*{t:.4}:iw*{l:.4}:ih*{:.4}:{c},drawbox=iw*{r:.4}:ih*{t:.4}:iw:ih*{:.4}:{c}", b - t, b - t)
    });
    // One picture at a time, from the moment itself: quick for long films too.
    let one = std::env::temp_dir().join(format!("framotion-moments-{}-{}", std::process::id(), crate::store::now()));
    std::fs::create_dir_all(&one).map_err(|e| e.to_string())?;
    let done = (|| {
        for (i, at) in moments.iter().enumerate() {
            let png = one.join(format!("{i:02}.png"));
            // At the very end there may be no picture left, so a little earlier is tried too.
            for early in [0.0, 0.1, 0.5] {
                Command::new("ffmpeg").args(["-v", "error", "-nostdin", "-y", "-ss", &format!("{:.3}", (at - early).max(0.0)), "-i"]).arg(file)
                    .args(["-frames:v", "1", "-vf", &format!("scale=320:320:force_original_aspect_ratio=decrease{dark}")]).arg(&png).output().map_err(|e| missing("ffmpeg", e))?;
                if png.is_file() { break }
            }
        }
        let rows = moments.len().div_ceil(4);
        let o = Command::new("ffmpeg").args(["-v", "error", "-nostdin", "-y", "-i"]).arg(one.join("%02d.png")).args(["-vf", &format!("tile=4x{rows}:padding=6:color=white"), "-frames:v", "1"]).arg(to)
            .output().map_err(|e| missing("ffmpeg", e))?;
        if !o.status.success() || !Path::new(to).is_file() {
            return Err(format!("could not write {to}: {}", String::from_utf8_lossy(&o.stderr).lines().last().unwrap_or("")));
        }
        Ok(())
    })();
    std::fs::remove_dir_all(&one).ok();
    done
}

pub fn is_picture(f: &str) -> bool {
    [".png", ".jpg", ".jpeg"].iter().any(|e| f.to_lowercase().ends_with(e))
}

/// The shape an app wants. True when a film of this size fits every one of them.
fn shape(apps: &[&str], (w, h): (u64, u64)) -> bool {
    let is = |a: u64, b: u64| (w * b).abs_diff(h * a) * 100 <= h * a;
    apps.iter().all(|a| if *a == "youtube" { is(16, 9) } else { is(9, 16) })
}

pub fn check(file: &str, args: &[&str]) -> Res<String> {
    let (silent, json) = (args.contains(&"--silent"), args.contains(&"--json"));
    let rest: Vec<&str> = args.iter().copied().filter(|a| !["--silent", "--json"].contains(a)).collect();
    let f = flags(&rest, &["--size", "--fps", "--seconds", "--limit", "--sheet", "--for", "--silent", "--json"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let number = |k: &str| get(k).map(|v| v.parse::<f64>().map_err(|_| format!("{k}: '{v}' is not a number"))).transpose();
    let size = get("--size").map(|v| v.split_once('x').and_then(|(w, h)| Some((w.parse().ok()?, h.parse().ok()?)))
        .ok_or(format!("--size {v}: write it like --size 1080x1920"))).transpose()?;
    let apps: Vec<&str> = f.iter().filter(|x| x.0 == "--for").flat_map(|x| x.1.split(',')).map(str::trim).collect();
    if let Some(a) = apps.iter().find(|a| **a != "youtube" && !ZONES.iter().any(|z| z.0 == **a)) {
        return Err(format!("--for {a}: there are tiktok, reels, shorts, stories and youtube"));
    }
    let l = limits(&f.iter().filter(|x| x.0 == "--limit").map(|x| x.1).collect::<Vec<_>>())?;
    let path = Path::new(file);
    if !path.is_file() {
        return Err(format!("{file}: there is no such file"));
    }
    let want = Want { size, fps: number("--fps")?, seconds: number("--seconds")?, silent };
    let (mut checks, seconds) = if is_picture(file) { (inspect_pictures(&[path.into()], size, &l)?, 0.0) } else { inspect(path, &want, &l)? };
    if !apps.is_empty() {
        let is = checks.iter().find(|c| c.name == "size").and_then(|c| c.detail.rsplit(' ').find_map(|w| w.split_once('x')).or(c.detail.split_once('x')).and_then(|(w, h)| Some((w.parse().ok()?, h.split(',').next()?.parse().ok()?)))).unwrap_or((0, 0));
        checks.push(crate::qc::Check { name: "shape".into(), pass: is.0 > 0 && shape(&apps, is), detail: format!("{}x{} for {}", is.0, is.1, apps.join(", ")) });
    }
    let mut text = crate::qc::lines(&checks);
    if let Some(to) = get("--sheet") {
        if is_picture(file) {
            return Err("--sheet is for films. Look at the picture itself".into());
        }
        sheet(path, &evenly(seconds), to, &apps)?;
        if free(&apps).is_some() {
            text += &format!("\nThe dark parts of the picture lie under the buttons and texts of {}. No word, face or logo may stand there", apps.join(", "));
        }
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
