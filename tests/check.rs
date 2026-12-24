//! `framotion check` on files that Framotion did not make, through the real program.
use std::path::{Path, PathBuf};
use std::process::Command;

fn folder(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("framotion-check-{}-{name}", std::process::id()));
    std::fs::remove_dir_all(&d).ok();
    std::fs::create_dir_all(&d).unwrap();
    d
}

fn run(at: &Path, args: &[&str]) -> (bool, String) {
    let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(at).env_remove("FRAMOTION_PACK").args(args).output().unwrap();
    (o.status.success(), String::from_utf8(o.stdout).unwrap() + &String::from_utf8(o.stderr).unwrap())
}

const MOVING: &str = "testsrc2=s=640x360:r=30:d=4,eq=brightness=0.4*sin(4*t):eval=frame";
/// Two seconds that move, then two that stand still.
const STOPS: &str = "testsrc2=s=640x360:r=30:d=2,eq=brightness=0.4*sin(4*t):eval=frame,tpad=stop_mode=clone:stop_duration=2";
const TONE: &str = "sine=f=440:d=4,volume=7dB";

fn film(at: &Path, name: &str, video: &str, audio: Option<&str>) {
    let mut c = Command::new("ffmpeg");
    c.args(["-v", "error", "-y", "-f", "lavfi", "-i", video]);
    if let Some(a) = audio {
        c.args(["-f", "lavfi", "-i", a, "-c:a", "aac"]);
    }
    assert!(c.args(["-pix_fmt", "yuv420p", "-t", "4"]).arg(at.join(name)).status().unwrap().success());
}

#[test]
fn a_good_film_passes_with_no_pack_and_nothing_is_left_behind() {
    let d = folder("good");
    film(&d, "a.mp4", MOVING, Some(TONE));
    let (ok, text) = run(&d, &["check", "a.mp4", "--size", "640x360", "--fps", "30", "--seconds", "4"]);
    assert!(ok && text.ends_with("all passed\n"), "{text}");
    assert_eq!(std::fs::read_dir(&d).unwrap().count(), 1);
    let (ok, text) = run(&d, &["check", "a.mp4", "--size", "1080x1920", "--fps", "60", "--seconds", "9"]);
    assert!(!ok && ["wanted 1080x1920", "wanted 60", "wanted 9.00s"].iter().all(|w| text.contains(w)), "{text}");
}

#[test]
fn a_failure_says_where_and_what_to_do() {
    let d = folder("where");
    film(&d, "stops.mp4", STOPS, Some("sine=f=440:d=2,volume=7dB,apad=pad_dur=2"));
    let (ok, text) = run(&d, &["check", "stops.mp4"]);
    let line = |name: &str| text.lines().find(|l| l.contains(name)).unwrap_or_default().to_string();
    assert!(!ok, "{text}");
    for name in ["freeze", "silence"] {
        let l = line(name);
        assert!(l.starts_with("FAIL") && (l.contains("at 1.9s") || l.contains("at 2.0s")) && l.contains("Cure:"), "{l}");
    }
    assert!(line("freeze").contains("max 1.5"));
    assert!(run(&d, &["check", "stops.mp4", "--limit", "max_freeze_s=3", "--limit", "max_silence_s=3"]).1.contains("PASS freeze"));
}

#[test]
fn a_film_without_sound_has_to_be_meant() {
    let d = folder("silent");
    film(&d, "a.mp4", MOVING, None);
    film(&d, "b.mp4", MOVING, Some(TONE));
    assert!(!run(&d, &["check", "a.mp4"]).0);
    assert!(run(&d, &["check", "a.mp4", "--silent"]).0);
    assert!(!run(&d, &["check", "b.mp4", "--silent"]).0);
}

#[test]
fn a_brands_limits_count_and_a_broken_pack_is_no_excuse() {
    let d = folder("pack");
    film(&d, "a.mp4", MOVING, Some(TONE));
    assert!(run(&d, &["setup", "--approver", "ada"]).0);
    let p = d.join("pack/pack.json");
    let strict = std::fs::read_to_string(&p).unwrap().replace("\"min_opening_motion\": 5.0", "\"min_opening_motion\": 250.0");
    std::fs::write(&p, strict).unwrap();
    assert!(run(&d, &["check", "a.mp4"]).1.contains("FAIL opening-motion"));
    std::fs::write(&p, "{").unwrap();
    let (ok, text) = run(&d, &["check", "a.mp4"]);
    assert!(!ok && text.contains("pack.json"), "{text}");
}

#[test]
fn the_sheet_is_a_picture_of_twelve_moments() {
    let d = folder("sheet");
    film(&d, "a.mp4", MOVING, Some(TONE));
    assert!(run(&d, &["check", "a.mp4", "--sheet", "look.png"]).0);
    let o = Command::new("ffprobe").args(["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0"]).arg(d.join("look.png")).output().unwrap();
    assert_eq!(String::from_utf8(o.stdout).unwrap().trim(), "1298,552");
}

#[test]
fn mistakes_are_explained() {
    let d = folder("wrong");
    std::fs::write(d.join("t.mp4"), "hello").unwrap();
    for (args, says) in [
        (vec!["check"], "use it like this"), (vec!["check", "no.mp4"], "no such file"), (vec!["check", "t.mp4"], "no video stream"),
        (vec!["check", "t.mp4", "--size", "10"], "1080x1920"), (vec!["check", "t.mp4", "--limit", "max_freeze=3"], "max_freeze_s"),
        (vec!["check", "t.mp4", "--limit", "max_freeze_s=NaN"], "not a number"), (vec!["check", "t.mp4", "--strict", "1"], "--silent"),
    ] {
        let (ok, text) = run(&d, &args);
        assert!(!ok && text.contains(says), "{args:?}: {text}");
    }
}

fn fails(d: &Path, name: &str) -> Vec<String> {
    run(d, &["check", name]).1.lines().filter(|l| l.starts_with("FAIL")).map(|l| l.split_whitespace().nth(1).unwrap().to_string()).collect()
}

#[test]
fn sound_that_stops_early_or_starts_late_is_a_gap() {
    let d = folder("short-sound");
    film(&d, "ends.mp4", MOVING, Some("sine=f=440:d=2,volume=7dB"));
    film(&d, "fades.mp4", MOVING, Some("sine=f=440:d=2,volume=7dB,apad=pad_dur=1"));
    assert_eq!((fails(&d, "ends.mp4"), fails(&d, "fades.mp4")), (vec!["silence".to_string()], vec!["silence".to_string()]));
    assert!(run(&d, &["check", "fades.mp4", "--limit", "max_silence_s=1.5"]).1.contains("FAIL silence"), "silence and no sound are one gap");
    film(&d, "a.mp4", MOVING, Some(TONE));
    assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-i", "a.mp4", "-itsoffset", "1", "-i", "a.mp4", "-map", "0:v", "-map", "1:a", "-c", "copy", "-t", "4", "late.mp4"])
        .current_dir(&d).status().unwrap().success());
    let text = run(&d, &["check", "late.mp4"]).1;
    assert!(text.contains("FAIL silence") && text.contains("at 0.0s"), "{text}");
}

#[test]
fn black_flashing_and_unplayable_films_are_caught() {
    let d = folder("picture");
    film(&d, "black.mp4", &format!("{MOVING},drawbox=enable='between(t,2,3)':color=black:t=fill"), Some(TONE));
    film(&d, "flash.mp4", &format!("{MOVING},drawbox=enable='lt(mod(t,0.2),0.1)':color=white:t=fill"), Some(TONE));
    // Three hard cuts a second between light and dark are fast, but not over the limit.
    film(&d, "cuts.mp4", "color=c=white:s=640x360:r=30:d=4,drawbox=enable='lt(mod(t,0.66),0.33)':color=0x202020:t=fill", Some(TONE));
    // Bars that slide past make every place light and dark four times a second, but never a quarter of the picture at once.
    film(&d, "slide.mp4", "color=c=gray:s=640x360:r=30:d=4,geq=lum='if(lt(mod(X+N*92,640),320),235,16)':cb=128:cr=128", Some(TONE));
    assert!(!fails(&d, "slide.mp4").contains(&"flashes".to_string()));
    assert_eq!((fails(&d, "black.mp4"), fails(&d, "flash.mp4"), fails(&d, "cuts.mp4")), (vec!["black".to_string()], vec!["flashes".to_string()], vec!["blank".to_string()]));
    assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-f", "lavfi", "-i", MOVING, "-f", "lavfi", "-i", TONE, "-pix_fmt", "yuv444p", "odd.mp4"])
        .current_dir(&d).status().unwrap().success());
    assert_eq!(fails(&d, "odd.mp4"), ["playable"]);
}

#[test]
fn json_is_the_answer_whether_it_passes_or_not() {
    let d = folder("json");
    film(&d, "a.mp4", MOVING, Some(TONE));
    for (name, args) in [(true, vec!["check", "a.mp4", "--json"]), (false, vec!["check", "a.mp4", "--json", "--seconds", "9"])] {
        let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env_remove("FRAMOTION_PACK").args(&args).output().unwrap();
        let v: serde_json::Value = serde_json::from_slice(&o.stdout).unwrap();
        assert_eq!((v["pass"] == true, o.status.success()), (name, name));
        let length = v["checks"].as_array().unwrap().iter().find(|c| c["name"] == "duration").unwrap();
        assert_eq!(length["cure"].is_string(), !name);
    }
}

#[test]
fn over_mcp_the_agent_gets_the_picture_itself() {
    use std::io::Write;
    let d = folder("mcp-picture");
    film(&d, "a.mp4", MOVING, Some(TONE));
    let mut c = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env_remove("FRAMOTION_PACK").arg("mcp")
        .stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).spawn().unwrap();
    let call = |a: serde_json::Value| format!("{}\n", serde_json::json!({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "check", "arguments": a}}));
    let say = call(serde_json::json!({"file": "a.mp4"})) + &call(serde_json::json!({"file": "a.mp4", "size": "1x1", "limit": "max_freeze_s=3, max_silence_s=2", "picture": "no"})) + &call(serde_json::json!({}));
    c.stdin.take().unwrap().write_all(say.as_bytes()).unwrap();
    let out = String::from_utf8(c.wait_with_output().unwrap().stdout).unwrap();
    let v: Vec<serde_json::Value> = out.lines().map(|l| serde_json::from_str(l).unwrap()).collect();
    let picture = &v[0]["result"]["content"][1];
    // Every JPEG starts with these signs in base64.
    assert!(picture["mimeType"] == "image/jpeg" && picture["data"].as_str().unwrap().starts_with("/9j/"), "{}", v[0]["result"]["content"][0]);
    let second = &v[1]["result"];
    assert!(second["isError"] == true && second["content"].as_array().unwrap().len() == 1 && second["content"][0]["text"].as_str().unwrap().contains("(max 3.0)"), "{second}");
    assert_eq!(v[2]["error"]["code"], -32602);
}

#[test]
fn a_scene_that_opens_empty_is_caught() {
    let d = folder("blank");
    film(&d, "empty.mp4", &format!("{MOVING},drawbox=enable='between(t,1,2)':color=0x3366cc:t=fill"), Some(TONE));
    film(&d, "short.mp4", &format!("{MOVING},drawbox=enable='between(t,1,1.3)':color=0x3366cc:t=fill"), Some(TONE));
    // A small word on a plain ground is not empty.
    film(&d, "word.mp4", &format!("{MOVING},drawbox=enable='between(t,1,2)':color=0x3366cc:t=fill,drawbox=x=300:y=170:w=40:h=14:color=white:t=fill:enable='between(t,1,2)'"), Some(TONE));
    assert_eq!((fails(&d, "empty.mp4"), fails(&d, "short.mp4"), fails(&d, "word.mp4")), (vec!["blank".to_string()], vec![], vec![]));
}

#[test]
fn an_app_decides_the_shape_and_darkens_what_it_covers() {
    let d = folder("apps");
    film(&d, "wide.mp4", MOVING, Some(TONE));
    film(&d, "tall.mp4", "color=c=white:s=360x640:r=30:d=4,geq=lum='if(gt(Y,320)*lt(mod(X+N*8,360),180),60,235)':cb=128:cr=128", Some(TONE));
    assert!(run(&d, &["check", "wide.mp4", "--for", "reels"]).1.contains("FAIL shape"));
    assert!(run(&d, &["check", "wide.mp4", "--for", "youtube"]).0);
    let (ok, text) = run(&d, &["check", "tall.mp4", "--for", "tiktok,reels", "--sheet", "look.png"]);
    assert!(ok && text.contains("PASS shape") && text.contains("tiktok, reels"), "{text}");
    // First picture of the sheet: 180x320 in a 320 wide place. Its top lies under the app, its middle does not.
    let px = |x: u32, y: u32| Command::new("ffmpeg").args(["-v", "error", "-i"]).arg(d.join("look.png")).args(["-vf", &format!("crop=1:1:{x}:{y}"), "-f", "rawvideo", "-pix_fmt", "gray", "-"]).output().unwrap().stdout[0];
    assert!(px(90, 10) < 140 && px(90, 120) > 200, "{} {}", px(90, 10), px(90, 120));
    assert!(run(&d, &["check", "tall.mp4", "--for", "myspace"]).1.contains("tiktok, reels"));
}

#[test]
fn a_finished_picture_can_be_checked_too() {
    let d = folder("picture-file");
    let make = |from: &str, to: &str| assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-f", "lavfi", "-i", from, "-frames:v", "1"]).arg(d.join(to)).status().unwrap().success());
    make("testsrc2=s=400x500", "good.png");
    make("color=c=white:s=400x500", "empty.png");
    assert!(run(&d, &["check", "good.png", "--size", "400x500"]).0);
    assert!(run(&d, &["check", "good.png", "--size", "1080x1350"]).1.contains("FAIL size"));
    assert!(run(&d, &["check", "empty.png"]).1.contains("FAIL not-blank"));
}
