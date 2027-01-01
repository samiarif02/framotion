//! The first steps of someone who has never seen this, through the real program.
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

fn folder(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("framotion-start-{}-{name}", std::process::id()));
    std::fs::remove_dir_all(&d).ok();
    std::fs::create_dir_all(&d).unwrap();
    d
}

fn run(at: &Path, args: &[&str]) -> (bool, String) {
    let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(at).env_remove("FRAMOTION_PACK").args(args).output().unwrap();
    (o.status.success(), String::from_utf8(o.stdout).unwrap() + &String::from_utf8(o.stderr).unwrap())
}

#[test]
fn setup_names_a_person_and_keeps_what_is_there() {
    let d = folder("setup");
    assert!(run(&d, &["validate", "x"]).1.contains("framotion setup --approver"));
    let (ok, text) = run(&d, &["setup"]);
    assert!(!ok && text.contains("--approver ada"), "{text}");
    assert!(!d.join("pack").exists());
    std::fs::write(d.join("pf"), "one").unwrap();
    assert!(run(&d, &["setup", "--approver", "ada", "--postyframes", "pf"]).0);
    let pack = || std::fs::read_to_string(d.join("pack/pack.json")).unwrap();
    let first = pack();
    std::fs::write(d.join("pf"), "two").unwrap();
    assert!(run(&d, &["doctor"]).1.contains("changed since it was pinned"));
    assert!(run(&d, &["setup", "--approver", "grace"]).0);
    assert!(pack().contains("ada") && pack().contains("grace") && pack() != first, "{}", pack());
    assert!(!run(&d, &["setup", "--aprover", "x"]).0);
    assert!(run(&d, &["setup", "--remotion", "pack"]).1.contains("no package.json"));
}

#[test]
fn every_start_is_a_valid_project_with_its_own_id() {
    let d = folder("new");
    run(&d, &["setup", "--approver", "ada"]);
    for kind in ["video", "carousel", "remotion"] {
        let name = format!("my-{kind}");
        let (ok, text) = run(&d, &["new", &name, kind]);
        assert!(ok, "{text}");
        assert_eq!(run(&d, &["validate", &name]), (true, "spec ok\n".into()));
        assert!(std::fs::read_to_string(d.join(&name).join("spec.json")).unwrap().contains(&format!("\"id\": \"{name}\"")));
        assert!(run(&d, &["new", &name, kind]).1.contains("already has a spec.json"));
    }
    assert!(!run(&d, &["new", "My Video"]).0);
    assert!(run(&d, &["new", "x", "film"]).1.contains("video, carousel, remotion"));
    assert!(run(&d, &["render", "my-remotion"]).1.contains("framotion setup --remotion"));
}

#[test]
fn the_guide_shows_a_spec_that_loads() {
    let guide = run(&folder("guide"), &["guide"]).1;
    let text = guide.split("## spec.json").nth(1).unwrap().split("```json").nth(1).unwrap().split("```").next().unwrap();
    serde_json::from_str::<framotion::spec::Spec>(text).unwrap();
    let lesson = guide.split("## Lessons").nth(1).unwrap().split("```json").nth(1).unwrap().split("```").next().unwrap();
    serde_json::from_str::<framotion::pack::Lesson>(lesson).unwrap();
}

#[test]
fn a_move_is_found_by_its_name_and_by_what_people_say() {
    let d = folder("moves");
    let ask = |w: &[&str]| run(&d, &[&["moves"], w].concat());
    assert!(ask(&[]).0 && framotion::moves::all().iter().all(|m| ask(&[]).1.contains(&m.name)));
    for m in framotion::moves::all() {
        for said in std::iter::once(&m.name).chain(&m.also) {
            let (ok, text) = ask(&[said]);
            assert!(ok && text.contains(&format!("{}: ", m.name)) && text.contains(&m.code), "{said}: {text}");
        }
    }
    for (said, name) in [("put a page turn effect here", "peel"), ("the card flips over", "flip"), ("CONFETTI!", "burst"), ("zooming in", "dive")] {
        assert!(ask(&[said]).1.starts_with(&format!("{name}: ")), "{said}: {}", ask(&[said]).1);
    }
    let two = ask(&["flip", "it,", "then", "slam"]).1;
    assert!(two.contains("flip: ") && two.contains("slam: "), "{two}");
    assert!(ask(&["something", "with", "customers"]).1.contains("The nearest"));
    let (ok, text) = ask(&["xyzzy"]);
    assert!(!ok && text.contains("whip, flip"), "{text}");
}

#[test]
fn mcp_answers_each_request_and_cannot_approve() {
    use std::io::Write;
    let d = folder("mcp");
    run(&d, &["setup", "--approver", "ada"]);
    let mut c = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env_remove("FRAMOTION_PACK").arg("mcp")
        .stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
    let say = concat!(
        r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}"#, "\n",
        r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#, "\n",
        r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#, "\n",
        r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"new","arguments":{"dir":"clip"}}}"#, "\n",
        r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gate","arguments":{"dir":"clip"}}}"#, "\n",
        r#"{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"approve","arguments":{"dir":"clip"}}}"#, "\n",
        r#"{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"qc","arguments":{}}}"#, "\n",
        "nonsense\n");
    c.stdin.take().unwrap().write_all(say.as_bytes()).unwrap();
    let out = String::from_utf8(c.wait_with_output().unwrap().stdout).unwrap();
    let v: Vec<serde_json::Value> = out.lines().map(|l| serde_json::from_str(l).unwrap()).collect();
    assert_eq!(v.len(), 7, "{out}");
    assert_eq!(v[0]["result"]["protocolVersion"], "2025-03-26");
    let names: Vec<&str> = v[1]["result"]["tools"].as_array().unwrap().iter().map(|t| t["name"].as_str().unwrap()).collect();
    assert!(names.contains(&"gate") && !names.contains(&"approve") && !names.contains(&"setup"), "{names:?}");
    assert!(v[2]["result"]["isError"] == false && d.join("clip/spec.json").is_file());
    assert!(v[3]["result"]["isError"] == true, "{}", v[3]);
    assert_eq!((&v[4]["error"]["code"], &v[5]["error"]["code"], &v[6]["error"]["code"]), (&(-32602).into(), &(-32602).into(), &(-32700).into()));
}

#[test]
fn a_film_from_any_other_tool_can_be_checked_approved_and_released() {
    let d = folder("bring");
    assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=30:d=4,eq=brightness=0.4*sin(4*t):eval=frame",
        "-f", "lavfi", "-i", "sine=f=440:d=4,volume=7dB", "-pix_fmt", "yuv420p", "theirs.mp4"]).current_dir(&d).status().unwrap().success());
    let (ok, text) = run(&d, &["setup", "--approver", "ada"]);
    assert!(ok, "{text}");
    assert!(run(&d, &["new", "post", "nothing.mp4"]).1.contains("no such file"));
    let (ok, text) = run(&d, &["new", "post", "theirs.mp4"]);
    assert!(ok && text.contains("post.caption"), "{text}");
    // Nobody has written the words yet, so it can't go on.
    let (ok, text) = run(&d, &["render", "post"]);
    assert!(!ok && text.contains("hook has 0 words") && text.contains("post.caption is empty"), "{text}");
    let p = d.join("post/spec.json");
    let mut v: serde_json::Value = serde_json::from_slice(&std::fs::read(&p).unwrap()).unwrap();
    assert_eq!((v["width"].as_u64(), v["fps"].as_u64(), v["scenes"][0]["duration_ms"].as_u64()), (Some(640), Some(30), Some(4000)));
    (v["hook"], v["post"]["caption"], v["post"]["channels"]) = ("Hello".into(), framotion::setup::OUR_CAPTION.into(), serde_json::json!(["x"]));
    std::fs::write(&p, v.to_string()).unwrap();
    // The words that a new film brings are not a post.
    assert!(run(&d, &["render", "post"]).0 && run(&d, &["qc", "post"]).1.contains("is still ours"));
    v["post"]["caption"] = "Words".into();
    std::fs::write(&p, v.to_string()).unwrap();
    assert!(run(&d, &["render", "post"]).0);
    let (ok, text) = run(&d, &["qc", "post"]);
    assert!(ok && !text.contains("still ours"), "{text}");
    let code = text.trim().rsplit(' ').next().unwrap();
    assert!(!run(&d, &["gate", "post"]).0);
    assert!(run(&d, &["approve", "post", "ada", code, "msg 1"]).0);
    // What was approved is a copy. The file it came from may change without a way into the gate.
    std::fs::write(d.join("post/film.mp4"), "other").unwrap();
    let (ok, out) = run(&d, &["gate", "post"]);
    assert!(ok && std::fs::read(d.join(out.trim())).unwrap() == std::fs::read(d.join("theirs.mp4")).unwrap(), "{out}");
}

#[test]
fn a_film_becomes_a_project_or_says_how_to_get_ready() {
    let d = folder("template");
    let (ok, list) = run(&d, &["templates"]);
    let names: Vec<&str> = list.lines().filter_map(|l| l.strip_prefix("  ")?.split_whitespace().next()).collect();
    assert!(ok && names.len() == 11 && framotion::commands::HELP.contains("11 films by Framotion"), "{list}");
    assert!(run(&d, &["setup", "--approver", "ada"]).0);
    let new = |args: &[&str]| {
        let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env("FRAMOTION_TEMPLATES", d.join("t")).env_remove("FRAMOTION_PACK").args(args).output().unwrap();
        (o.status.success(), String::from_utf8(o.stdout).unwrap() + &String::from_utf8(o.stderr).unwrap())
    };
    assert!(new(&["new", "box", "nudge"]).1.contains("Run `framotion films` once") && !d.join("box").exists());
    assert!(new(&["films"]).1.contains("--films"), "without the download it says where to get it");
    std::fs::create_dir_all(d.join("t/remotion-project/src")).unwrap();
    for (f, text) in [("t/NOTICE", "x"), ("t/remotion-project/src/Board.tsx", "x"), ("t/remotion-project/package.json", "{}")] {
        std::fs::write(d.join(f), text).unwrap();
    }
    assert!(new(&["new", "films", "remotion-project"]).0 && run(&d, &["setup", "--remotion", "films"]).0);
    // One film is a single HTML file and needs no Node.js.
    std::fs::create_dir_all(d.join("t/open")).unwrap();
    std::fs::write(d.join("t/open/film.html"), "x").unwrap();
    assert!(new(&["new", "poster", "open"]).0 && d.join("poster/film.html").is_file());
    // The list says what comes next.
    assert!(!new(&["templates"]).1.contains("Once:") && list.contains("Once: `framotion films`"));
    // A film project from before 0.11.1 has one file for all, and says so.
    assert!(new(&["new", "old", "nudge"]).1.contains("Every film made from it shares that file"));
    // Each film gets its own words, and nobody's words are written over.
    let board = d.join("films/src/Board.tsx");
    std::fs::write(&board, "export const size = {};").unwrap();
    let (ok, text) = new(&["new", "my_shop", "nudge"]);
    let own = d.join("films/src/my-shop.film.tsx");
    assert!(ok && text.contains("my-shop.film.tsx") && own.is_file(), "{text}");
    assert!(std::fs::read_to_string(d.join("my_shop/spec.json")).unwrap().contains("\"composition\": \"my-shop\""));
    std::fs::write(&own, "my words").unwrap();
    assert!(new(&["new", "second", "nudge"]).0 && std::fs::read_to_string(&own).unwrap() == "my words");
    std::fs::remove_dir_all(d.join("my_shop")).unwrap();
    assert!(new(&["new", "my_shop", "nudge"]).1.contains("is there already") && !d.join("my_shop").exists());
    // The name of a film that was replaced brings the new one.
    for (dir, name) in [("one", "nudge"), ("two", "topple")] {
        let (ok, text) = new(&["new", dir, name]);
        assert!(ok && text.contains("a film by Framotion"), "{text}");
        assert_eq!(run(&d, &["validate", dir]), (true, "spec ok\n".into()));
    }
}

#[test]
fn connecting_an_agent_keeps_what_is_there() {
    let d = folder("connect");
    let go = |args: &[&str]| {
        let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env("HOME", &d).env("USERPROFILE", &d).env("PATH", "").env_remove("FRAMOTION_PACK").args(args).output().unwrap();
        (o.status.success(), String::from_utf8(o.stdout).unwrap() + &String::from_utf8(o.stderr).unwrap())
    };
    let f = d.join(".cursor/mcp.json");
    std::fs::create_dir_all(d.join(".cursor")).unwrap();
    std::fs::write(&f, r#"{"zoom": 2, "mcpServers": {"other": {"command": "x"}}, "a": 1}"#).unwrap();
    assert!(go(&["setup", "--approver", "ada"]).0);
    assert!(go(&["connect"]).1.contains("found      Cursor"));
    let (ok, text) = go(&["connect", "cursor"]);
    assert!(ok, "{text}");
    let v: serde_json::Value = serde_json::from_slice(&std::fs::read(&f).unwrap()).unwrap();
    let ours = &v["mcpServers"]["framotion"];
    assert!(v["mcpServers"]["other"]["command"] == "x" && v["zoom"] == 2 && ours["args"][0] == "mcp", "{v}");
    assert!(ours["env"]["FRAMOTION_PACK"].as_str().unwrap().ends_with("pack") && Path::new(ours["command"].as_str().unwrap()).is_absolute());
    assert_eq!(v.as_object().unwrap().keys().collect::<Vec<_>>(), ["zoom", "mcpServers", "a"]);
    assert!(go(&["connect"]).1.contains("connected  Cursor"));
    // A file we can't read is left alone.
    std::fs::write(&f, "{ // mine\n}").unwrap();
    let (ok, text) = go(&["connect", "cursor"]);
    assert!(!ok && text.contains("Nothing was changed") && std::fs::read_to_string(&f).unwrap() == "{ // mine\n}", "{text}");
    assert!(go(&["connect", "codex"]).1.contains("not on this computer"));
    assert!(go(&["connect", "other"]).1.contains("mcpServers"));
}

#[test]
fn pictures_from_any_other_tool_become_a_carousel() {
    let d = folder("pictures");
    for (n, c) in [("a.png", "red"), ("b.jpg", "blue")] {
        assert!(Command::new("ffmpeg").args(["-v", "error", "-y", "-f", "lavfi", "-i", &format!("testsrc2=s=400x500,drawbox=c={c}:w=90:h=90:t=fill"), "-frames:v", "1", "-pix_fmt", if n.ends_with("png") { "rgb24" } else { "yuvj420p" }]).arg(d.join(n)).status().unwrap().success());
    }
    assert!(run(&d, &["setup", "--approver", "ada"]).0);
    assert!(run(&d, &["new", "post", "a.png", "none.png"]).1.contains("no such picture"));
    let (ok, text) = run(&d, &["new", "post", "a.png", "b.jpg"]);
    assert!(ok, "{text}");
    assert!(run(&d, &["render", "post"]).1.contains("alt text is empty"));
    let p = d.join("post/spec.json");
    let mut v: serde_json::Value = serde_json::from_slice(&std::fs::read(&p).unwrap()).unwrap();
    for s in v["slides"].as_array_mut().unwrap() {
        s["alt"] = "Coloured bars".into();
    }
    (v["hook"], v["post"]["caption"], v["post"]["channels"]) = ("Hello".into(), "Words".into(), serde_json::json!(["x"]));
    std::fs::write(&p, v.to_string()).unwrap();
    // Twice: the second time the same pictures lie there already, read-only.
    assert!(run(&d, &["render", "post"]).0 && run(&d, &["render", "post"]).0);
    let (ok, text) = run(&d, &["qc", "post"]);
    assert!(ok, "{text}");
    assert!(run(&d, &["approve", "post", "ada", text.trim().rsplit(' ').next().unwrap(), "msg 1"]).0);
    let out = run(&d, &["gate", "post"]).1;
    assert!(out.lines().count() == 2 && out.lines().next().unwrap().ends_with("01.png") && out.trim().ends_with("02.jpg"), "{out}");
}

/// A new user with our films is told to get them ready, not to look for a renderer.
#[test]
fn setup_with_our_films_says_the_next_step() {
    let d = folder("next");
    std::fs::create_dir_all(d.join("t")).unwrap();
    std::fs::write(d.join("t/NOTICE"), "x").unwrap();
    let o = Command::new(env!("CARGO_BIN_EXE_framotion")).current_dir(&d).env("FRAMOTION_TEMPLATES", d.join("t")).env_remove("FRAMOTION_PACK").args(["setup", "--approver", "ada"]).output().unwrap();
    let text = String::from_utf8(o.stdout).unwrap();
    // With PostyFrames on this computer there is another next step.
    assert!(text.contains("`framotion films`, once") || text.contains("ok       postyframes"), "{text}");
}

/// The installer with a pretended download: it names the large file and says how to write only `framotion`.
#[cfg(unix)]
#[test]
fn the_installer_says_how_to_call_the_program() {
    use std::os::unix::fs::PermissionsExt;
    let d = folder("install");
    let sh = |script: &str| {
        let o = Command::new("sh").current_dir(&d).args(["-c", script]).output().unwrap();
        assert!(o.status.success(), "{}{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr));
        String::from_utf8(o.stdout).unwrap()
    };
    std::fs::create_dir_all(d.join("bin")).unwrap();
    // A curl that takes the file from the folder `web`.
    std::fs::write(d.join("bin/curl"), "#!/bin/sh\nwhile [ $# -gt 0 ]; do case $1 in -o) to=$2; shift ;; http*) from=$1 ;; esac; shift; done\ncp \"$WEB/$(basename \"$from\")\" \"$to\"\n").unwrap();
    std::fs::set_permissions(d.join("bin/curl"), std::fs::Permissions::from_mode(0o755)).unwrap();
    sh("mkdir -p web templates && echo x > templates/NOTICE && printf '#!/bin/sh\\necho framotion 9.9.9\\n' > framotion && chmod +x framotion
        for n in macos-apple macos-intel linux-x64 linux-arm64; do tar -czf web/framotion-$n.tar.gz framotion; done
        tar -czf web/framotion-templates.tar.gz templates
        cd web && for f in *.tar.gz; do if command -v sha256sum >/dev/null; then sha256sum $f; else shasum -a 256 $f; fi; done > SHA256SUMS");
    let script = concat!(env!("CARGO_MANIFEST_DIR"), "/install.sh");
    let said = sh(&format!("WEB=$PWD/web HOME=$PWD/home SHELL=/bin/zsh PATH=$PWD/bin:/usr/bin:/bin:/usr/sbin:/sbin sh '{script}' --films"));
    assert!(said.contains("Getting our films, about 55 MB") && said.contains("framotion 9.9.9 is in"), "{said}");
    let line = said.lines().find(|l| l.contains("export PATH=")).unwrap_or_else(|| panic!("{said}"));
    assert!(line.ends_with(">> ~/.zshrc"), "{line}");
    // The line does what it promises.
    let ran = sh(&format!("export HOME=$PWD/home; {line}\n. $HOME/.zshrc; framotion"));
    assert_eq!(ran, "framotion 9.9.9\n");
    // Whoever has it already is not told again.
    let again = sh(&format!("WEB=$PWD/web HOME=$PWD/home SHELL=/bin/zsh PATH=$PWD/home/.framotion/bin:$PWD/bin:/usr/bin:/bin:/usr/sbin:/sbin sh '{script}'"));
    assert!(!again.contains("export PATH="), "{again}");
}
