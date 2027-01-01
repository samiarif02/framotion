//! The transitions and motions with a name. A person says "flip it" or "like a cloth that is pulled away", and the agent gets the one line that does it.
use crate::Res;
use serde::Deserialize;

/// Written by `python3 tools/moves.py`, together with the page on the website.
const LIST: &str = include_str!("moves.json");
const SEE: &str = "https://framotion.vercel.app/moves";

#[derive(Deserialize)]
pub struct Move {
    pub name: String,
    pub group: String,
    pub see: String,
    #[serde(rename = "for")]
    pub good_for: String,
    /// What people say when they don't know the name.
    pub also: Vec<String>,
    pub code: String,
    /// Works as `cut` in the edit of a talk.
    pub talk: bool,
}

pub fn all() -> Vec<Move> {
    serde_json::from_str(LIST).expect("moves.json is part of the program")
}

fn words(text: &str) -> Vec<String> {
    text.to_lowercase().split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(String::from).collect()
}
/// "flips" and "flipping" mean flip.
fn same(a: &str, b: &str) -> bool {
    let (long, short) = if a.len() >= b.len() { (a, b) } else { (b, a) };
    a == b || short.len() >= 3 && long.strip_prefix(short).is_some_and(|end| {
        let last = &short[short.len() - 1..];
        ["s", "es", "ed", "d", "ing", "er", "r"].contains(&end) || ["ed", "ing", "er"].iter().any(|e| end == format!("{last}{e}"))
    })
}
/// Is this phrase said somewhere in the text, word after word?
fn said(text: &[String], phrase: &str) -> bool {
    let p = words(phrase);
    text.windows(p.len().max(1)).any(|w| w.iter().zip(&p).all(|(a, b)| same(a, b)))
}

fn about(m: &Move) -> String {
    let import = match m.code.strip_prefix('<') {
        Some(tag) => tag.split([' ', '/']).next().unwrap_or_default().to_string(),
        None if m.code.contains("css(") => format!("css, {}", m.name),
        None => m.name.clone(),
    };
    format!("{}: {}\n  good for: {}\n  people also say: {}\n  code:     {}\n  from:     import {{ {import} }} from \"./moves\";{}\n  see it:   {SEE}#{}", m.name, m.see.to_lowercase(), m.good_for, m.also.join(", "), m.code,
        if m.talk { format!("\n  in a talk: cut: \"{}\" on the beat that begins with it", m.name) } else { String::new() }, m.name)
}

/// Every move, or the ones that a person means.
pub fn moves(asked: &[&str]) -> Res<String> {
    let (all, text) = (all(), words(&asked.join(" ")));
    if text.is_empty() {
        let mut out = format!("{} moves with a name. Say one, or say what it looks like: `framotion moves flip`, `framotion moves \"page turn\"`", all.len());
        let mut group = "";
        for m in &all {
            if m.group != group {
                group = &m.group;
                out += &format!("\n\n{group}");
            }
            out += &format!("\n  {:<8} {}", m.name, m.see);
        }
        return Ok(format!("{out}\n\nThey are in films/src/moves.tsx, which `framotion films` brings. See them move: {SEE}"));
    }
    let mut found: Vec<&Move> = all.iter().filter(|m| said(&text, &m.name) || m.also.iter().any(|a| said(&text, a))).collect();
    let mut note = String::new();
    if found.is_empty() {
        let small = ["the", "and", "with", "from", "that", "this", "effect", "animation", "transition", "motion", "like", "want", "one", "over", "into", "for", "its"];
        let score = |m: &Move| text.iter().filter(|w| w.len() > 2 && !small.contains(&w.as_str()) && words(&format!("{} {} {}", m.see, m.good_for, m.also.join(" "))).iter().any(|x| same(x, w))).count();
        let mut near: Vec<(usize, &Move)> = all.iter().map(|m| (score(m), m)).filter(|x| x.0 > 0).collect();
        near.sort_by_key(|x| std::cmp::Reverse(x.0));
        let best = near.first().map_or(0, |x| x.0);
        found = near.into_iter().filter(|x| x.0 == best).take(3).map(|x| x.1).collect();
        note = format!("no move has the name \"{}\". The nearest:\n\n", asked.join(" "));
    }
    if found.is_empty() {
        return Err(format!("no move is like \"{}\". There are: {}. Look at them with the person: {SEE}", asked.join(" "), all.iter().map(|m| m.name.as_str()).collect::<Vec<_>>().join(", ")));
    }
    Ok(note + &found.into_iter().map(about).collect::<Vec<_>>().join("\n\n"))
}
