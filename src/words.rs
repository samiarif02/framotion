//! Is the voice saying what was written, and do the captions stand there when it does?
//! The listening is done on this computer by whisper.cpp. Nothing is sent anywhere.
use crate::{pack::Limits, qc::Check, spec::Spec, store::own_folder, Res};
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, PartialEq)]
pub struct Heard {
    pub word: String,
    /// Seconds.
    pub from: f64,
    pub to: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Line {
    pub text: String,
    pub from: f64,
    pub to: f64,
}

/// What a word sounds like, without signs and capitals.
fn plain(w: &str) -> String {
    w.to_lowercase().replace(['’', '‘'], "'").chars().filter(|c| c.is_alphanumeric()).collect()
}

fn split(text: &str) -> Vec<String> {
    text.split(|c: char| c.is_whitespace() || "-–—/…".contains(c)).map(plain).filter(|w| !w.is_empty()).collect()
}

/// Two words that a listener would take for the same: "colour" and "color", "summarise" and "summarize".
fn alike(a: &str, b: &str) -> bool {
    a == b || (a.chars().count().min(b.chars().count()) >= 5 && steps(&a.chars().collect::<Vec<_>>(), &b.chars().collect::<Vec<_>>()) <= 1)
}

fn steps(a: &[char], b: &[char]) -> usize {
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.iter().enumerate() {
        let mut corner = i;
        row[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            let next = (corner + usize::from(x != y)).min(row[j] + 1).min(row[j + 1] + 1);
            corner = row[j + 1];
            row[j + 1] = next;
        }
    }
    row[b.len()]
}

/// Which heard word belongs to each written one, with the fewest differences over the whole text.
fn pair(written: &[String], heard: &[String]) -> Vec<Option<usize>> {
    let (n, m) = (written.len(), heard.len());
    let mut cost = vec![vec![0usize; m + 1]; n + 1];
    for i in 0..=n {
        for j in 0..=m {
            cost[i][j] = if i == 0 { j } else if j == 0 { i } else {
                (cost[i - 1][j - 1] + if alike(&written[i - 1], &heard[j - 1]) { 0 } else { 2 }).min(cost[i - 1][j] + 1).min(cost[i][j - 1] + 1)
            };
        }
    }
    let (mut i, mut j, mut out) = (n, m, vec![None; n]);
    while i > 0 && j > 0 {
        if alike(&written[i - 1], &heard[j - 1]) && cost[i][j] == cost[i - 1][j - 1] {
            out[i - 1] = Some(j - 1);
            (i, j) = (i - 1, j - 1);
        } else if cost[i][j] == cost[i - 1][j] + 1 {
            i -= 1;
        } else {
            j -= 1;
        }
    }
    out
}

fn on_path(name: &str) -> bool {
    std::env::var_os("PATH").is_some_and(|p| std::env::split_paths(&p).any(|d| d.join(format!("{name}{}", std::env::consts::EXE_SUFFIX)).is_file()))
}

/// The recogniser and its model, or how to get them.
pub fn tools(model: Option<&PathBuf>) -> Res<PathBuf> {
    let m = std::env::var_os("FRAMOTION_WHISPER_MODEL").map(PathBuf::from).or(model.cloned());
    let how = "It listens with whisper.cpp, on this computer:\n  1. brew install whisper-cpp, or a release from https://github.com/ggml-org/whisper.cpp\n  2. a model, for example ggml-small.bin from https://huggingface.co/ggerganov/whisper.cpp\n  3. framotion setup --whisper /path/to/ggml-small.bin";
    match m {
        _ if !on_path("whisper-cli") => Err(format!("whisper-cli is not installed. {how}")),
        None => Err(format!("no model to listen with. {how}")),
        Some(m) if !m.is_file() => Err(format!("{}: there is no such model. {how}", m.display())),
        Some(m) => Ok(m),
    }
}

pub fn listen(film: &Path, model: &Path, language: &str) -> Res<Vec<Heard>> {
    let d = own_folder("words")?;
    let done = (|| {
        let (wav, out) = (d.join("a.wav"), d.join("a"));
        crate::render::run(Command::new("ffmpeg").args(["-v", "error", "-nostdin", "-y", "-i"]).arg(film).args(["-vn", "-ac", "1", "-ar", "16000"]).arg(&wav))
            .map_err(|_| format!("{}: there is no sound to listen to", film.display()))?;
        crate::render::run(Command::new("whisper-cli").arg("-m").arg(model).arg("-f").arg(&wav).args(["-l", language, "-ml", "1", "-sow", "-oj", "-np", "-of"]).arg(&out))?;
        let bytes = std::fs::read(d.join("a.json")).map_err(|e| format!("whisper-cli wrote nothing: {e}"))?;
        // A cut letter can break the encoding of the whole file.
        let v: Value = serde_json::from_str(&String::from_utf8_lossy(&bytes)).map_err(|e| format!("whisper-cli: {e}"))?;
        Ok(v["transcription"].as_array().into_iter().flatten().flat_map(|t| {
            let at = |k: &str| t["offsets"][k].as_f64().unwrap_or(0.0) / 1000.0;
            let text = t["text"].as_str().unwrap_or("");
            // [Music], (laughs) and the like are remarks, not words.
            let note = text.trim_start().starts_with(['[', '(', '*', '♪']);
            split(if note { "" } else { text }).into_iter().map(move |word| Heard { word, from: at("from"), to: at("to") }).collect::<Vec<_>>()
        }).collect())
    })();
    std::fs::remove_dir_all(&d).ok();
    done
}

/// Captions from an .srt or .vtt file.
pub fn read_captions(text: &str) -> Vec<Line> {
    let time = |t: &str| t.trim().split(' ').next().unwrap_or("").replace(',', ".").split(':').try_fold(0.0, |a, p| p.parse::<f64>().ok().map(|p| a * 60.0 + p));
    let mut out: Vec<Line> = vec![];
    let mut open = false;
    for l in text.lines().map(str::trim) {
        if let Some((a, b)) = l.split_once("-->") {
            if let (Some(from), Some(to)) = (time(a), time(b)) {
                out.push(Line { text: String::new(), from, to });
                open = true;
            }
        } else if l.is_empty() {
            open = false;
        } else if let (true, Some(last)) = (open, out.last_mut()) {
            let mut inside = false;
            let clean: String = l.chars().filter(|c| { if *c == '<' { inside = true } let keep = !inside; if *c == '>' { inside = false } keep }).collect();
            last.text += &format!("{}{clean}", if last.text.is_empty() { "" } else { " " });
        }
    }
    out
}

/// The captions of a spec, with times from the start of the film.
pub fn of_spec(s: &Spec) -> (String, Vec<Line>) {
    let (mut at, mut lines, mut said) = (0.0, vec![], vec![]);
    for c in &s.scenes {
        said.push(c.narration.clone());
        lines.extend(c.captions.iter().map(|k| Line { text: k.text.clone(), from: at + k.start_ms as f64 / 1000.0, to: at + k.end_ms as f64 / 1000.0 }));
        at += c.duration_ms as f64 / 1000.0;
    }
    (said.join(" ").trim().to_string(), lines)
}

/// `script` is what should be said, `lines` what is shown and when. Either may be empty.
/// `whole`: the captions have to hold every word that is said, not only chosen ones.
pub fn compare(heard: &[Heard], script: &str, lines: &[Line], whole: bool, l: &Limits) -> Vec<Check> {
    let ears: Vec<String> = heard.iter().map(|h| h.word.clone()).collect();
    let mut out = vec![];
    let mut say = |name: &str, pass: bool, detail: String| out.push(Check { name: name.into(), pass, detail });
    let texts = [("voice", script.to_string()), ("captions", lines.iter().map(|x| x.text.as_str()).collect::<Vec<_>>().join(" "))];
    for (name, text) in &texts {
        let want = split(text);
        if want.is_empty() {
            continue;
        }
        let pairs = pair(&want, &ears);
        let met: std::collections::HashSet<usize> = pairs.iter().flatten().copied().collect();
        // Words that are written but not said, in groups, with the time of the last word that was right.
        let (mut groups, mut near): (Vec<(f64, Vec<&str>)>, f64) = (vec![], 0.0);
        let mut before = false;
        for (w, p) in want.iter().zip(&pairs) {
            match p {
                Some(j) => (near, before) = (heard[*j].to, false),
                None if before => groups.last_mut().unwrap().1.push(w),
                None => {
                    groups.push((near, vec![w]));
                    before = true;
                }
            }
        }
        let all = *name == "voice" || whole;
        let extra: Vec<&Heard> = heard.iter().enumerate().filter(|(j, _)| all && !met.contains(j)).map(|x| x.1).collect();
        let missing = pairs.iter().filter(|p| p.is_none()).count();
        // A short film should not fail because one word was heard wrong, so numbers and joined words get a little room.
        let share = missing.max(extra.len()) as f64 / want.len() as f64;
        let mut detail = format!("{} of {} written words heard", want.len() - missing, want.len());
        for (at, g) in groups.iter().take(4) {
            detail += &format!("; not heard near {at:.1}s: \"{}\"", g.join(" "));
        }
        if !extra.is_empty() {
            detail += &format!("; heard but not written: {}", extra.iter().take(6).map(|h| format!("\"{}\" at {:.1}s", h.word, h.from)).collect::<Vec<_>>().join(", "));
        }
        say(name, share <= l.max_wrong_words, detail);
    }
    let (words, of): (Vec<String>, Vec<usize>) = lines.iter().enumerate().flat_map(|(i, x)| split(&x.text).into_iter().map(move |w| (w, i))).unzip();
    if words.is_empty() {
        return out;
    }
    let pairs = pair(&words, &ears);
    let mut worst: Option<(f64, &Line)> = None;
    let mut met = 0;
    for (i, line) in lines.iter().enumerate() {
        // Only a caption whose first word was heard has a time to compare with.
        let Some(first) = of.iter().position(|x| *x == i) else { continue };
        let Some(j) = pairs[first] else { continue };
        met += 1;
        let off = line.from - heard[j].from;
        if worst.is_none_or(|w| off.abs() > w.0.abs()) {
            worst = Some((off, line));
        }
    }
    match worst {
        Some((off, line)) => say("caption-sync", off.abs() <= l.max_caption_offset_s, format!("furthest: \"{}\" at {:.1}s comes {:.2}s too {} (max {:.1}), {met} of {} captions compared", line.text, line.from, off.abs(), if off < 0.0 { "early" } else { "late" }, l.max_caption_offset_s, lines.len())),
        None => say("caption-sync", false, format!("none of the {} captions was heard", lines.len())),
    }
    out
}

/// `framotion words film.mp4 [--script text.txt] [--captions film.srt] [--language en]`
pub fn words(film: &str, args: &[&str], model: Option<&PathBuf>, l: &Limits) -> Res<String> {
    let f = crate::setup::flags(args, &["--script", "--captions", "--language"])?;
    let get = |k: &str| f.iter().rev().find(|x| x.0 == k).map(|x| x.1);
    let read = |p: &str| std::fs::read_to_string(p).map_err(|e| format!("{p}: {e}"));
    let path = Path::new(film);
    if !path.is_file() {
        return Err(format!("{film}: there is no such file"));
    }
    let model = tools(model)?;
    let script = get("--script").map(read).transpose()?.unwrap_or_default();
    let lines = match get("--captions") {
        None => vec![],
        Some(p) => {
            let c = read_captions(&read(p)?);
            if c.is_empty() { return Err(format!("{p}: there are no captions in it. It has to be .srt or .vtt")) }
            c
        }
    };
    let heard = listen(path, &model, get("--language").unwrap_or("auto"))?;
    let mut text = vec![];
    for h in heard.chunks(10) {
        text.push(format!("{:6.1}s  {}", h[0].from, h.iter().map(|x| x.word.as_str()).collect::<Vec<_>>().join(" ")));
    }
    if heard.is_empty() {
        return Err("nobody speaks in this film, or it can't be understood".into());
    }
    let checks = compare(&heard, &script, &lines, true, l);
    if checks.is_empty() {
        return Ok(format!("{}\n\nTo compare it: --script text.txt for what should be said, --captions film.srt for what is shown", text.join("\n")));
    }
    let all = format!("{}\n\n{}", text.join("\n"), crate::qc::lines(&checks));
    if checks.iter().all(|c| c.pass) { Ok(format!("{all}\nall passed")) } else { Err(format!("{all}\nchecks failed")) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn heard(text: &str) -> Vec<Heard> {
        text.split(' ').enumerate().map(|(i, w)| Heard { word: plain(w), from: i as f64 * 0.4, to: i as f64 * 0.4 + 0.35 }).collect()
    }
    fn names(c: &[Check], pass: bool) -> Vec<&str> {
        c.iter().filter(|x| x.pass == pass).map(|x| x.name.as_str()).collect()
    }

    #[test]
    fn a_changed_or_missing_word_is_named_with_its_time() {
        let (l, h) = (Limits::default(), heard("your notes missed the best part of this meeting again"));
        assert_eq!(names(&compare(&h, "Your notes missed the best part of this meeting, again.", &[], true, &l), true), ["voice"]);
        let c = compare(&h, "Your notes missed the worst idea of this meeting, again.", &[], true, &l);
        assert!(!c[0].pass && c[0].detail.contains("not heard near 1.6s: \"worst idea\"") && c[0].detail.contains("\"best\" at 1.6s"), "{}", c[0].detail);
    }

    #[test]
    fn a_caption_has_to_stand_there_when_it_is_said() {
        let (l, h) = (Limits::default(), heard("your notes missed the best part"));
        let line = |text: &str, from: f64| Line { text: text.into(), from, to: from + 1.0 };
        assert_eq!(names(&compare(&h, "", &[line("Your notes", 0.1), line("missed the best part", 0.7)], true, &l), false), Vec::<&str>::new());
        let c = compare(&h, "", &[line("Your notes", 0.0), line("missed the best part", 2.0)], true, &l);
        assert!(names(&c, false) == ["caption-sync"] && c[1].detail.contains("1.20s too late"), "{:?}", c);
        assert_eq!(names(&compare(&h, "", &[line("Something else entirely", 0.0)], true, &l), false), ["captions", "caption-sync"]);
    }

    #[test]
    fn captions_are_read_from_srt_and_vtt() {
        let srt = "1\n00:00:01,500 --> 00:00:02,000\n<i>Your</i> notes\nmissed\n\n2\n00:01:02,250 --> 00:01:03,000\nthis\n";
        let c = read_captions(srt);
        assert_eq!((c.len(), c[0].text.as_str(), c[0].from, c[1].from), (2, "Your notes missed", 1.5, 62.25));
        assert_eq!(read_captions("WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHi\n")[0].from, 1.0);
        assert!(alike("colour", "color") && !alike("cat", "car"));
    }
}
