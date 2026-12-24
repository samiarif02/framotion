//! `framotion ask`: a page for the person who decides. They see the finished film and the post, and say yes or send it back.
//! It runs on this computer and is reached over the same Wi-Fi, by a link nobody can guess. It says nothing to the internet.
use crate::{gate, pack::Pack, qc::Report, spec::Spec, Res};
use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::net::{IpAddr, Ipv4Addr, TcpListener, TcpStream, UdpSocket};
use std::path::{Path, PathBuf};
use std::sync::{mpsc, Arc};
use std::time::Duration;

const PAGE: &str = include_str!("ask.html");

struct Post {
    dir: PathBuf,
    pack: Pack,
    who: String,
    code: String,
    key: String,
    page: String,
    files: Vec<PathBuf>,
    poster: Vec<u8>,
}

pub enum Answer {
    Yes,
    Change(String),
}

pub struct Asked {
    pub link: String,
    pub answers: mpsc::Receiver<Answer>,
}

/// 128 bits from the system, by way of the seed that Rust takes for its own hash maps.
fn key() -> String {
    (0..2).map(|_| format!("{:016x}", std::collections::hash_map::RandomState::new().build_hasher().finish())).collect()
}

/// The address other devices in the same network know this computer by. Nothing is sent to find it.
fn here() -> IpAddr {
    UdpSocket::bind("0.0.0.0:0").and_then(|s| { s.connect("192.0.2.1:9")?; s.local_addr() }).map_or(Ipv4Addr::LOCALHOST.into(), |a| a.ip())
}

fn safe(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

fn page(spec: &Spec, report: &Report, files: &[PathBuf], who: &str, code: &str) -> String {
    let film = if files[0].extension().is_some_and(|e| e == "mp4") {
        format!(r#"<video src="file/0" width="{}" height="{}" style="height:auto" controls playsinline preload="metadata" poster="poster"></video>"#, spec.width, spec.height)
    } else {
        let all: String = files.iter().enumerate().map(|(i, _)| format!(r#"<img src="file/{i}" alt="{}">"#, safe(spec.slides.get(i).map_or("", |s| &s.alt)))).collect();
        format!(r#"<div class="slides" tabindex="0">{all}</div>"#)
    };
    let mut place = spec.post.channels.join(", ");
    if !spec.post.link.is_empty() {
        place += &format!(". Link: {}", spec.post.link);
    }
    let n = report.checks.len();
    // One pass from left to right, so words of the post that look like a place are never filled in.
    let fill = |name: &str| match name {
        "film" => film.clone(),
        "caption" => safe(&spec.post.caption),
        "where" => format!("Goes to {}", safe(&place)),
        "code" => code.to_string(),
        "who" => format!("It is recorded as {}.", safe(who)),
        "passed" => format!("All {n} checks passed"),
        "checks" => safe(&crate::qc::lines(&report.checks)),
        _ => String::new(),
    };
    let (mut out, mut rest) = (String::new(), PAGE);
    while let Some((before, after)) = rest.split_once("{{") {
        let (name, next) = after.split_once("}}").unwrap_or((after, ""));
        out += before;
        out += &fill(name);
        rest = next;
    }
    out + rest
}

/// A moment from the film, because phones show an empty box until someone presses play.
fn poster(film: &Path) -> Vec<u8> {
    std::process::Command::new("ffmpeg").args(["-v", "error", "-nostdin", "-ss", "1", "-i"]).arg(film).args(["-frames:v", "1", "-vf", "scale=720:-2", "-f", "mjpeg", "-"]).output().map(|o| o.stdout).unwrap_or_default()
}

fn reply(s: &mut TcpStream, state: &str, kind: &str, more: &str, body: &[u8]) -> std::io::Result<()> {
    write!(s, "HTTP/1.1 {state}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n{more}\r\n", body.len())?;
    s.write_all(body)
}

/// Phones ask for a film in parts and refuse to play it otherwise.
fn part(s: &mut TcpStream, file: &Path, range: Option<&str>) -> std::io::Result<()> {
    let mut f = std::fs::File::open(file)?;
    let all = f.metadata()?.len();
    let kind = match file.extension().and_then(|e| e.to_str()) { Some("mp4") => "video/mp4", Some("png") => "image/png", _ => "image/jpeg" };
    let asked = range.and_then(|r| r.trim().strip_prefix("bytes=")).and_then(|r| r.split_once('-'));
    let (from, to) = match asked {
        Some(("", last)) => (all.saturating_sub(last.parse().unwrap_or(0)), all.saturating_sub(1)),
        Some((a, b)) => (a.parse().unwrap_or(0), b.parse().unwrap_or(u64::MAX).min(all.saturating_sub(1))),
        None => (0, all.saturating_sub(1)),
    };
    if from > to || from >= all {
        return reply(s, "416 Range Not Satisfiable", "text/plain", &format!("Content-Range: bytes */{all}\r\n"), b"");
    }
    let state = if asked.is_some() { format!("206 Partial Content\r\nContent-Range: bytes {from}-{to}/{all}") } else { "200 OK".into() };
    write!(s, "HTTP/1.1 {state}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n", to - from + 1)?;
    f.seek(SeekFrom::Start(from))?;
    std::io::copy(&mut f.take(to - from + 1), s).map(|_| ())
}

fn answer(p: &Post, from: IpAddr, body: &[u8]) -> Res<Answer> {
    let v: serde_json::Value = serde_json::from_slice(body).map_err(|_| "that was not an answer")?;
    if v["code"] != p.code.as_str() {
        return Err("this page belongs to an older version. Ask for a new link".into());
    }
    match v["kind"].as_str() {
        Some("yes") => {
            // The gate looks at everything again: the file, the text and the checks as they are now.
            gate::approve(&p.dir, &p.pack, &p.who, &p.code, &format!("approval page, opened from {from}"))?;
            Ok(Answer::Yes)
        }
        Some("change") => {
            let note: String = v["note"].as_str().unwrap_or("").trim().chars().take(4000).collect();
            if note.is_empty() {
                return Err("say what should be different".into());
            }
            gate::send_back(&p.dir, &p.who, &note)?;
            Ok(Answer::Change(note))
        }
        _ => Err("that was not an answer".into()),
    }
}

/// True when the person has decided.
fn serve(p: &Post, s: TcpStream, tell: &mpsc::Sender<Answer>) -> std::io::Result<bool> {
    let decided = respond(p, s.try_clone()?, tell);
    // A connection that is dropped while something is still unread is torn down at once, and the phone loses the answer.
    // So say that we are done, and give the other side a moment to be done too.
    s.shutdown(std::net::Shutdown::Write).ok();
    s.set_read_timeout(Some(Duration::from_millis(500))).ok();
    std::io::copy(&mut s.take(256 * 1024), &mut std::io::sink()).ok();
    decided
}

fn respond(p: &Post, mut s: TcpStream, tell: &mpsc::Sender<Answer>) -> std::io::Result<bool> {
    s.set_read_timeout(Some(Duration::from_secs(20)))?;
    s.set_write_timeout(Some(Duration::from_secs(60)))?;
    let from = s.peer_addr()?.ip();
    let mut r = BufReader::new(s.try_clone()?.take(64 * 1024));
    let mut first = String::new();
    r.read_line(&mut first)?;
    let (mut length, mut range) = (0usize, None);
    loop {
        let mut l = String::new();
        if r.read_line(&mut l)? == 0 || l.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = l.split_once(':') {
            match k.to_ascii_lowercase().as_str() {
                "content-length" => length = v.trim().parse().unwrap_or(0),
                "range" => range = Some(v.to_string()),
                _ => {}
            }
        }
    }
    let mut words = first.split_whitespace();
    let (method, path) = (words.next().unwrap_or(""), words.next().unwrap_or(""));
    let Some(path) = path.strip_prefix(&format!("/{}/", p.key)) else {
        reply(&mut s, "404 Not Found", "text/plain", "", b"There is nothing here")?;
        return Ok(false);
    };
    match (method, path) {
        ("GET", "") => reply(&mut s, "200 OK", "text/html; charset=utf-8", "", p.page.as_bytes())?,
        ("GET", "poster") => reply(&mut s, "200 OK", "image/jpeg", "", &p.poster)?,
        ("GET", f) if f.starts_with("file/") => match f[5..].parse::<usize>().ok().and_then(|i| p.files.get(i)) {
            Some(f) => part(&mut s, f, range.as_deref())?,
            None => reply(&mut s, "404 Not Found", "text/plain", "", b"")?,
        },
        ("POST", "answer") if length <= 32 * 1024 => {
            let mut body = vec![0; length];
            r.read_exact(&mut body)?;
            match answer(p, from, &body) {
                Ok(a) => {
                    reply(&mut s, "200 OK", "text/plain", "", b"ok")?;
                    tell.send(a).ok();
                    return Ok(true);
                }
                Err(e) => reply(&mut s, "409 Conflict", "text/plain; charset=utf-8", "", e.as_bytes())?,
            }
        }
        _ => reply(&mut s, "404 Not Found", "text/plain", "", b"")?,
    }
    Ok(false)
}

/// Opens the page and comes back at once. It closes after the first answer or after `minutes`.
pub fn open(dir: &Path, pack: Pack, who: Option<&str>, port: u16, minutes: u64) -> Res<Asked> {
    let dir = dir.canonicalize().map_err(|e| format!("{}: {e}", dir.display()))?;
    let (m, spec, files) = gate::ready(&dir)?;
    let who = match who {
        Some(w) if pack.approvers.iter().any(|a| a == w) => w.to_string(),
        Some(w) => return Err(format!("{w} is not an approver. There are: {}", pack.approvers.join(", "))),
        None => pack.approvers.first().ok_or("the pack names nobody who may approve")?.clone(),
    };
    let report: Report = serde_json::from_slice(&std::fs::read(dir.join("qc.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let code = m.artifact_sha256[..8].to_string();
    let l = TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)).map_err(|e| format!("could not open the page on port {port}: {e}"))?;
    let p = Arc::new(Post { page: page(&spec, &report, &files, &who, &code), dir, pack, who, code, key: key(), poster: poster(&files[0]), files });
    let link = format!("http://{}:{}/{}/", here(), l.local_addr().map_err(|e| e.to_string())?.port(), p.key);
    let (tell, answers) = mpsc::channel();
    l.set_nonblocking(true).map_err(|e| e.to_string())?;
    std::thread::spawn(move || {
        let end = std::time::Instant::now() + Duration::from_secs(minutes * 60);
        let over = Arc::new(std::sync::atomic::AtomicBool::new(false));
        while std::time::Instant::now() < end && !over.load(std::sync::atomic::Ordering::Relaxed) {
            let Ok((s, _)) = l.accept() else {
                std::thread::sleep(Duration::from_millis(40));
                continue;
            };
            s.set_nonblocking(false).ok();
            let (p, tell, over) = (p.clone(), tell.clone(), over.clone());
            std::thread::spawn(move || {
                if serve(&p, s, &tell).unwrap_or(false) {
                    over.store(true, std::sync::atomic::Ordering::Relaxed);
                }
            });
        }
    });
    Ok(Asked { link, answers })
}

/// For the terminal: shows the link, then waits for the answer.
pub fn ask(dir: &str, args: &[&str], pack: Pack) -> Res<String> {
    let f = crate::setup::flags(args, &["--who", "--port", "--minutes"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let number = |k: &str, d: u64| get(k).map_or(Ok(d), |v| v.parse::<u64>().map_err(|_| format!("{k}: '{v}' is not a number")));
    let minutes = number("--minutes", 60)?.clamp(1, 1440);
    let port = u16::try_from(number("--port", 0)?).map_err(|_| "--port is too large")?;
    let a = open(Path::new(dir), pack, get("--who"), port, minutes)?;
    println!("Send this link to the person who decides. It opens on any device in the same Wi-Fi and closes after the answer or {minutes} minutes:\n{}", a.link);
    std::io::stdout().flush().ok();
    match a.answers.recv_timeout(Duration::from_secs(minutes * 60 + 5)) {
        Ok(Answer::Yes) => {
            // Let the phone show its thank you before the program ends.
            std::thread::sleep(Duration::from_millis(300));
            Ok("approved. `framotion gate` gives you the files".into())
        }
        Ok(Answer::Change(note)) => {
            std::thread::sleep(Duration::from_millis(300));
            Err(format!("sent back. Change this, render, check and ask again:\n{note}"))
        }
        Err(_) => Err(format!("nobody answered in {minutes} minutes. That is not a yes")),
    }
}
