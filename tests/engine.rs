//! Broken videos must fail, and nothing may slip past the gate.
use framotion::{gate, pack::*, qc, spec::*, store::*};
use std::path::{Path, PathBuf};
use std::process::Command;

fn limits() -> Limits {
    Limits { max_hook_words: 8, max_caption_words: 4, lufs_min: -16.0, lufs_max: -12.0, true_peak_max: -1.0,
        max_silence_s: 0.6, max_freeze_s: 1.4, min_opening_motion: 5.0, duration_tolerance_s: 0.1, max_black_s: 0.5, max_blank_s: 0.5, max_flashes_per_s: 3.0,
        max_slide_bytes: 400_000, min_slide_ink: 0.005, max_wrong_words: 0.08, max_caption_offset_s: 0.4, require_tracking_link: true }
}
fn pack() -> Pack {
    Pack { name: "t".into(), postyframes_bin: None, postyframes_sha256: None, remotion_dir: None,
        remotion_entry: "".into(), remotion_public_dir: "".into(), whisper_model: None, approvers: vec!["ada".into()], limits: limits() }
}
fn spec() -> Spec {
    serde_json::from_value(serde_json::json!({
        "version": 1, "id": "t", "hook": "Your notes missed this", "content_type": "story", "template": "custom",
        "width": 360, "height": 640, "fps": 30,
        "scenes": [{"id": "s1", "duration_ms": 4000, "captions": [{"text": "Your notes", "start_ms": 0, "end_ms": 900}]}],
        "renderer": {"kind": "remotion", "composition": "X"},
        "post": {"caption": "c", "link": "https://x.com/?utm_source=ig&utm_campaign=t", "channels": ["instagram"]}
    })).unwrap()
}
const MOVING: &str = "testsrc2=s=360x640:r=30:d=4,eq=brightness=0.4*sin(4*t):eval=frame";
const GOOD_AUDIO: &str = "sine=f=440:d=4,volume=7dB";

fn project(name: &str, video: &str, audio: Option<&str>) -> PathBuf {
    let d = std::env::temp_dir().join(format!("framotion-{}-{name}", std::process::id()));
    std::fs::remove_dir_all(&d).ok();
    std::fs::create_dir_all(d.join("artifacts")).unwrap();
    let tmp = d.join("v.mp4");
    let mut c = Command::new("ffmpeg");
    c.args(["-v", "error", "-y", "-f", "lavfi", "-i", video]);
    if let Some(a) = audio {
        c.args(["-f", "lavfi", "-i", a, "-c:a", "aac"]);
    }
    assert!(c.args(["-pix_fmt", "yuv420p", "-t", "4"]).arg(&tmp).status().unwrap().success());
    let s = spec();
    write_json(&d.join("spec.json"), &s).unwrap();
    let sha = sha_file(&tmp).unwrap();
    std::fs::rename(&tmp, artifact(&d, &sha)).unwrap();
    Manifest { id: "t".into(), spec_version: 1, hook: s.hook, content_type: s.content_type, template: s.template, link: s.post.link,
        duration_ms: 4000, renderer: "test".into(), renderer_version: "1".into(), spec_sha256: sha_file(&d.join("spec.json")).unwrap(),
        artifact_sha256: sha, render_ms: 1, rendered_at: 0, qc_sha256: None, approval: None, model_usage: vec![] }.save(&d).unwrap();
    d
}
fn failed(d: &Path) -> Vec<String> {
    qc::qc(d, &limits(), None).unwrap().checks.into_iter().filter(|c| !c.pass).map(|c| c.name).collect()
}
fn approved(name: &str) -> PathBuf {
    let d = project(name, MOVING, Some(GOOD_AUDIO));
    assert_eq!(failed(&d), Vec::<String>::new());
    let code = Manifest::load(&d).unwrap().artifact_sha256[..8].to_string();
    gate::approve(&d, &pack(), "ada", &code, "msg-1").unwrap();
    assert!(gate::authorize(&d, &pack()).is_ok());
    d
}

#[test]
fn broken_videos_fail_the_right_check() {
    let has = |d: PathBuf, n: &str| { let f = failed(&d); assert!(f.contains(&n.to_string()), "wanted {n}, got {f:?}") };
    has(project("size", "testsrc2=s=320x640:r=30:d=4", Some(GOOD_AUDIO)), "size");
    has(project("fps", "testsrc2=s=360x640:r=25:d=4", Some(GOOD_AUDIO)), "fps");
    has(project("still", "color=red:s=360x640:r=30:d=4", Some(GOOD_AUDIO)), "freeze");
    has(project("still2", "color=red:s=360x640:r=30:d=4", Some(GOOD_AUDIO)), "opening-motion");
    has(project("noaudio", MOVING, None), "audio");
    has(project("mute", MOVING, Some("anullsrc=d=4")), "loudness");
    has(project("mute2", MOVING, Some("anullsrc=d=4")), "silence");
    has(project("quiet", MOVING, Some("sine=f=440:d=4,volume=-20dB")), "loudness");
    has(project("hot", MOVING, Some("sine=f=440:d=4,volume=18dB")), "true-peak");
    has(project("short", "testsrc2=s=360x640:r=30:d=3", Some("sine=f=440:d=3")), "duration");
}

#[test]
fn no_approval_without_checks_or_the_right_person_and_code() {
    let d = project("noqc", MOVING, Some(GOOD_AUDIO));
    let code = Manifest::load(&d).unwrap().artifact_sha256[..8].to_string();
    assert!(gate::approve(&d, &pack(), "ada", &code, "m").unwrap_err().contains("checks have not run"));
    qc::qc(&d, &limits(), None).unwrap();
    assert!(gate::authorize(&d, &pack()).unwrap_err().contains("not approved"));
    assert!(gate::approve(&d, &pack(), "agent", &code, "m").is_err());
    assert!(gate::approve(&d, &pack(), "ada", "00000000", "m").is_err());
    assert!(gate::approve(&d, &pack(), "ada", "", "m").is_err());
    assert!(gate::approve(&d, &pack(), "ada", &code, " ").is_err());
}

#[test]
fn failed_checks_cannot_be_approved() {
    let d = project("bad", MOVING, None);
    qc::qc(&d, &limits(), None).unwrap();
    let code = Manifest::load(&d).unwrap().artifact_sha256[..8].to_string();
    assert!(gate::approve(&d, &pack(), "ada", &code, "m").unwrap_err().contains("checks failed"));
}

#[test]
fn one_changed_byte_blocks_publishing() {
    let d = approved("byte");
    let f = artifact(&d, &Manifest::load(&d).unwrap().artifact_sha256);
    let mut b = std::fs::read(&f).unwrap();
    let n = b.len() / 2;
    b[n] ^= 1;
    std::fs::write(&f, b).unwrap();
    assert!(gate::authorize(&d, &pack()).unwrap_err().contains("video file changed"));
}

#[test]
fn changed_post_text_or_report_blocks_publishing() {
    let d = approved("text");
    let mut s = Spec::load(&d).unwrap();
    s.post.caption = "something else".into();
    write_json(&d.join("spec.json"), &s).unwrap();
    assert!(gate::authorize(&d, &pack()).unwrap_err().contains("post text changed"));
    let d = approved("report");
    let r = std::fs::read_to_string(d.join("qc.json")).unwrap();
    std::fs::write(d.join("qc.json"), r + " ").unwrap();
    assert!(gate::authorize(&d, &pack()).unwrap_err().contains("report was edited"));
}

#[test]
fn rerunning_checks_clears_the_approval() {
    let d = approved("rerun");
    qc::qc(&d, &limits(), None).unwrap();
    assert!(gate::authorize(&d, &pack()).unwrap_err().contains("not approved"));
}

#[test]
fn bad_specs_are_rejected() {
    let d = std::env::temp_dir();
    let ok = |s: &Spec| s.problems(&d, &limits());
    assert!(ok(&spec()).is_empty(), "{:?}", ok(&spec()));
    let cases: Vec<(&str, Box<dyn Fn(&mut Spec)>)> = vec![
        ("version", Box::new(|s| s.version = 2)),
        ("hook", Box::new(|s| s.hook = "one two three four five six seven eight nine".into())),
        ("utm", Box::new(|s| s.post.link = "https://x.com".into())),
        ("words", Box::new(|s| s.scenes[0].captions[0].text = "a b c d e".into())),
        ("timing", Box::new(|s| s.scenes[0].captions[0].end_ms = 9000)),
        ("overlaps", Box::new(|s| { let mut c = s.scenes[0].captions[0].clone(); c.start_ms = 500; s.scenes[0].captions.push(c) })),
        ("missing file", Box::new(|s| s.audio = Some("nope.wav".into()))),
        ("inside the project", Box::new(|s| s.audio = Some("../../etc/hosts".into()))),
        ("repeated", Box::new(|s| { let c = s.scenes[0].clone(); s.scenes.push(c) })),
    ];
    for (want, f) in cases {
        let mut s = spec();
        f(&mut s);
        assert!(ok(&s).iter().any(|e| e.contains(want)), "{want}: {:?}", ok(&s));
    }
    let mut v = serde_json::to_value(spec()).unwrap();
    v["typo"] = 1.into();
    assert!(serde_json::from_value::<Spec>(v).is_err());
}

fn slides_spec(n: usize) -> Spec {
    let slides: Vec<_> = (0..n).map(|i| serde_json::json!({"text": "Words", "alt": "A picture", "at_ms": i * 1000})).collect();
    std::fs::write(std::env::temp_dir().join("framotion-film.html"), "").unwrap();
    serde_json::from_value(serde_json::json!({
        "version": 1, "kind": if n == 1 { "image" } else { "carousel" }, "id": "t", "hook": "Your notes missed this",
        "content_type": "story", "template": "custom", "width": 360, "height": 450, "slides": slides,
        "renderer": {"kind": "postyframes", "film": "framotion-film.html"},
        "post": {"caption": "c", "link": "https://x.com/?utm_source=ig&utm_campaign=t", "channels": ["instagram"]}
    })).unwrap()
}
/// One lavfi picture; `more` are extra ffmpeg output options.
fn picture(to: &Path, src: &str, more: &[&str]) {
    assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-f", "lavfi", "-i", src, "-frames:v", "1"]).args(more).arg(to).status().unwrap().success());
}
/// A rendered carousel of three different good slides, changed by `edit` before it is hashed.
fn slides_project(name: &str, edit: impl Fn(&Path)) -> PathBuf {
    let d = std::env::temp_dir().join(format!("framotion-{}-{name}", std::process::id()));
    std::fs::remove_dir_all(&d).ok();
    let tmp = d.join("artifacts/tmp");
    std::fs::create_dir_all(&tmp).unwrap();
    for i in 1..=3 {
        picture(&tmp.join(format!("0{i}.png")), &format!("testsrc2=s=360x450,hue=h={}", i * 60), &[]);
    }
    edit(&tmp);
    let s = slides_spec(3);
    write_json(&d.join("spec.json"), &s).unwrap();
    let sha = sha_slides(&tmp).unwrap().0;
    std::fs::rename(&tmp, slides_dir(&d, &sha)).unwrap();
    Manifest { id: "t".into(), spec_version: 1, hook: s.hook, content_type: s.content_type, template: s.template, link: s.post.link,
        duration_ms: 0, renderer: "test".into(), renderer_version: "1".into(), spec_sha256: sha_file(&d.join("spec.json")).unwrap(),
        artifact_sha256: sha, render_ms: 1, rendered_at: 0, qc_sha256: None, approval: None, model_usage: vec![] }.save(&d).unwrap();
    d
}

#[test]
fn broken_slides_fail_the_right_check() {
    let only = |name: &str, want: &[&str], edit: &dyn Fn(&Path)| assert_eq!(failed(&slides_project(name, edit)), want, "{name}");
    let second = |src: &'static str, more: &'static [&'static str]| move |d: &Path| picture(&d.join("02.png"), src, more);
    only("s-good", &[], &|_| ());
    only("s-jpg", &[], &|d| {
        std::fs::remove_file(d.join("02.png")).unwrap();
        picture(&d.join("02.jpg"), "testsrc2=s=360x450", &[]);
    });
    only("s-size", &["size", "same-size"], &second("testsrc2=s=360x640", &[]));
    only("s-flat", &["not-blank"], &second("color=red:s=360x450", &[]));
    only("s-near-flat", &["not-blank"], &second("color=gray:s=360x450,noise=c0s=8", &[]));
    only("s-heavy", &["file-size"], &second("color=gray:s=360x450,format=rgb24,noise=alls=100", &["-pred", "none"]));
    only("s-p3", &["srgb"], &second("testsrc2=s=360x450,format=rgb24,setparams=color_primaries=smpte432:color_trc=iec61966-2-1", &[]));
    only("s-deep", &["srgb"], &second("testsrc2=s=360x450", &["-pix_fmt", "rgb48be"]));
    only("s-clear", &["opaque"], &second("testsrc2=s=360x450,format=rgba,colorchannelmixer=aa=0.5", &[]));
    only("s-count", &["slide-count"], &|d| std::fs::remove_file(d.join("03.png")).unwrap());
    let cut = |d: &Path| {
        let b = std::fs::read(d.join("02.png")).unwrap();
        std::fs::write(d.join("02.png"), &b[..b.len() / 2]).unwrap();
    };
    assert!(failed(&slides_project("s-cut", cut)).contains(&"readable".to_string()));
    assert!(failed(&slides_project("s-junk", |d| std::fs::write(d.join("02.png"), "not a picture").unwrap())).contains(&"readable".to_string()));
}

#[test]
fn one_approval_covers_every_slide_and_the_order() {
    type Edit = fn(&Path);
    let cases: Vec<(&str, Edit)> = vec![
        ("byte", |d| {
            let mut b = std::fs::read(d.join("03.png")).unwrap();
            let n = b.len() / 2;
            b[n] ^= 1;
            std::fs::write(d.join("03.png"), b).unwrap();
        }),
        ("remove-first", |d| std::fs::remove_file(d.join("01.png")).unwrap()),
        ("remove-last", |d| std::fs::remove_file(d.join("03.png")).unwrap()),
        ("add", |d| { std::fs::copy(d.join("01.png"), d.join("04.png")).unwrap(); }),
        ("stray", |d| std::fs::write(d.join("note.txt"), "x").unwrap()),
        ("swap", |d| {
            std::fs::rename(d.join("01.png"), d.join("x")).unwrap();
            std::fs::rename(d.join("02.png"), d.join("01.png")).unwrap();
            std::fs::rename(d.join("x"), d.join("02.png")).unwrap();
        }),
    ];
    for (name, edit) in cases {
        let d = slides_project(&format!("t-{name}"), |_| ());
        assert_eq!(failed(&d), Vec::<String>::new());
        let sha = Manifest::load(&d).unwrap().artifact_sha256;
        gate::approve(&d, &pack(), "ada", &sha[..8], "msg-1").unwrap();
        let s = slides_dir(&d, &sha);
        assert_eq!(gate::authorize(&d, &pack()).unwrap(), ["01.png", "02.png", "03.png"].map(|f| s.join(f)));
        edit(&s);
        assert!(gate::authorize(&d, &pack()).unwrap_err().contains("BLOCKED: the slides changed"), "{name}");
        assert!(qc::qc(&d, &limits(), None).is_err(), "{name}");
        // Pointing the manifest at the changed slides doesn't carry the approval over.
        if let Ok((new, _)) = sha_slides(&s) {
            std::fs::rename(&s, slides_dir(&d, &new)).unwrap();
            let mut m = Manifest::load(&d).unwrap();
            m.artifact_sha256 = new;
            m.save(&d).unwrap();
            assert!(gate::authorize(&d, &pack()).unwrap_err().contains("BLOCKED"), "{name}");
        }
    }
}

#[test]
fn bad_static_specs_are_rejected() {
    let ok = |s: &Spec| s.problems(&std::env::temp_dir(), &limits());
    for n in [1, 2, 10] {
        assert!(ok(&slides_spec(n)).is_empty(), "{:?}", ok(&slides_spec(n)));
    }
    let cases: Vec<(&str, Box<dyn Fn(&mut Spec)>)> = vec![
        ("3 slides", Box::new(|s| s.kind = Kind::Image)),
        ("1 slides", Box::new(|s| s.slides.truncate(1))),
        ("11 slides", Box::new(|s| s.slides = slides_spec(11).slides)),
        ("video has no slides", Box::new(|s| s.kind = Kind::Video)),
        ("video only", Box::new(|s| s.fps = 30)),
        ("video only", Box::new(|s| s.scenes = spec().scenes)),
        ("video only", Box::new(|s| s.audio = Some("framotion-film.html".into()))),
        ("alt text", Box::new(|s| s.slides[1].alt = " ".into())),
        ("repeated", Box::new(|s| s.slides[1].at_ms = 0)),
        ("remotion can't", Box::new(|s| s.renderer = spec().renderer)),
        ("inside the project", Box::new(|s| s.renderer = Renderer::Postyframes { film: "../film.html".into() })),
    ];
    for (want, f) in cases {
        let mut s = slides_spec(3);
        f(&mut s);
        assert!(ok(&s).iter().any(|e| e.contains(want)), "{want}: {:?}", ok(&s));
    }
    let good = serde_json::to_value(slides_spec(2)).unwrap();
    let mut v = good.clone();
    v["slides"][0].as_object_mut().unwrap().remove("alt");
    assert!(serde_json::from_value::<Spec>(v).is_err());
    let mut v = good;
    v["slides"][0]["typo"] = 1.into();
    assert!(serde_json::from_value::<Spec>(v).is_err());
}

#[test]
fn old_specs_and_packs_still_load() {
    assert_eq!(spec().kind, Kind::Video);
    let mut v = serde_json::to_value(limits()).unwrap();
    v.as_object_mut().unwrap().retain(|k, _| !k.contains("slide"));
    let l: Limits = serde_json::from_value(v).unwrap();
    assert_eq!((l.max_slide_bytes, l.min_slide_ink), (8_000_000, 0.005));
}

#[test]
fn a_video_is_silent_only_when_the_spec_says_so() {
    let says = |d: &Path, v: bool| {
        let mut s = Spec::load(d).unwrap();
        s.silent = v;
        write_json(&d.join("spec.json"), &s).unwrap();
        let mut m = Manifest::load(d).unwrap();
        m.spec_sha256 = sha_file(&d.join("spec.json")).unwrap();
        m.save(d).unwrap();
        failed(d)
    };
    let quiet = project("meant", MOVING, None);
    assert_eq!((says(&quiet, true), says(&quiet, false)), (vec![], vec!["audio".to_string()]));
    let loud = project("notmeant", MOVING, Some(GOOD_AUDIO));
    assert_eq!((says(&loud, true), says(&loud, false)), (vec!["audio".to_string()], vec![]));
}

#[test]
fn a_pack_decides_if_links_need_tracking() {
    let d = std::env::temp_dir();
    let mut s = spec();
    let mut l = limits();
    s.post.link = "https://example.com".into();
    assert_eq!(s.problems(&d, &l), ["post.link must be https with utm_source and utm_campaign"]);
    l.require_tracking_link = false;
    assert!(s.problems(&d, &l).is_empty());
    s.post.link = "".into();
    assert!(s.problems(&d, &l).is_empty());
    s.post.link = "http://example.com".into();
    assert_eq!(s.problems(&d, &l), ["post.link must start with https://"]);
}

mod page {
    use super::*;
    use framotion::ask;
    use std::io::{Read, Write};

    fn send(link: &str, method: &str, path: &str, more: &str, body: &str) -> (String, Vec<u8>) {
        let rest = link.strip_prefix("http://").unwrap();
        let (host, key) = rest.split_once('/').unwrap();
        let port = host.rsplit(':').next().unwrap();
        let mut s = std::net::TcpStream::connect(format!("127.0.0.1:{port}")).unwrap();
        write!(s, "{method} /{key}{path} HTTP/1.1\r\nHost: x\r\n{more}Content-Length: {}\r\n\r\n{body}", body.len()).unwrap();
        let mut all = vec![];
        s.read_to_end(&mut all).unwrap();
        let cut = all.windows(4).position(|w| w == b"\r\n\r\n").unwrap();
        (String::from_utf8_lossy(&all[..cut]).to_string(), all[cut + 4..].to_vec())
    }

    #[test]
    fn a_person_says_yes_or_sends_it_back_on_a_page() {
        let d = project("page", MOVING, Some(GOOD_AUDIO));
        assert!(ask::open(&d, pack(), None, 0, 1).is_err(), "nothing unchecked is shown");
        assert_eq!(failed(&d), Vec::<String>::new());
        assert!(ask::open(&d, pack(), Some("mallory"), 0, 1).is_err());
        let code = Manifest::load(&d).unwrap().artifact_sha256[..8].to_string();
        let a = ask::open(&d, pack(), None, 0, 1).unwrap();
        let film = std::fs::read(&artifact(&d, &Manifest::load(&d).unwrap().artifact_sha256)).unwrap();

        let page = String::from_utf8(send(&a.link, "GET", "", "", "").1).unwrap();
        assert!(page.contains(&code) && page.contains("All 1") && !page.contains("{{"), "{page}");
        let (head, part) = send(&a.link, "GET", "file/0", "Range: bytes=10-19\r\n", "");
        assert!(head.starts_with("HTTP/1.1 206") && head.contains(&format!("bytes 10-19/{}", film.len())) && part == film[10..20]);
        assert!(send(&a.link, "GET", "file/0", "", "").1 == film);
        assert!(send(&a.link, "GET", "file/0", "Range: bytes=99999999-\r\n", "").0.contains("416"));
        // An answer arrives whole, also when the page had no use for all that was sent.
        for _ in 0..20 {
            assert!(send(&a.link, "POST", "nothing", "", &"x".repeat(60_000)).0.contains("404"));
        }
        // Another key, another path or an older version gets nothing.
        let wrong = format!("{}0/", a.link.trim_end_matches('/').rsplit_once('/').unwrap().0.to_string() + "/");
        assert!(send(&wrong, "GET", "", "", "").0.contains("404"));
        assert!(send(&a.link, "GET", "file/../spec.json", "", "").0.contains("404"));
        assert!(send(&a.link, "POST", "answer", "", r#"{"kind":"yes","code":"00000000"}"#).0.contains("409"));
        assert!(gate::authorize(&d, &pack()).unwrap_err().contains("not approved"));

        assert!(send(&a.link, "POST", "answer", "", &format!(r#"{{"kind":"change","code":"{code}","note":"Louder at 0:02"}}"#)).0.contains("200"));
        assert!(matches!(a.answers.recv().unwrap(), ask::Answer::Change(n) if n == "Louder at 0:02"));
        assert!(gate::authorize(&d, &pack()).unwrap_err().contains("Louder at 0:02"));

        let b = ask::open(&d, pack(), None, 0, 1).unwrap();
        assert_ne!(a.link, b.link);
        assert!(send(&b.link, "POST", "answer", "", &format!(r#"{{"kind":"yes","code":"{code}"}}"#)).0.contains("200"));
        assert!(matches!(b.answers.recv().unwrap(), ask::Answer::Yes) && gate::authorize(&d, &pack()).is_ok());
        assert!(Manifest::load(&d).unwrap().approval.unwrap().reference.contains("approval page"));
    }

    #[test]
    fn a_page_can_not_approve_what_changed_after_it_was_opened() {
        let d = project("page-late", MOVING, Some(GOOD_AUDIO));
        assert_eq!(failed(&d), Vec::<String>::new());
        let code = Manifest::load(&d).unwrap().artifact_sha256[..8].to_string();
        let a = ask::open(&d, pack(), None, 0, 1).unwrap();
        let mut s = spec();
        s.post.caption = "something else <script>".into();
        write_json(&d.join("spec.json"), &s).unwrap();
        let (head, says) = send(&a.link, "POST", "answer", "", &format!(r#"{{"kind":"yes","code":"{code}"}}"#));
        assert!(head.contains("409") && String::from_utf8_lossy(&says).contains("changed after the render"));
        assert!(gate::authorize(&d, &pack()).is_err());
    }
}
