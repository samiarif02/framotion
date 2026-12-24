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
