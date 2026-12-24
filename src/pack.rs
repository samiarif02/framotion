//! A pack holds one brand's private settings and lessons, outside the engine.
use crate::Res;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Pack {
    pub name: String,
    /// Leave a renderer out when you don't use it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub postyframes_bin: Option<PathBuf>,
    /// The renderer is pinned: a different binary is refused.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub postyframes_sha256: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub remotion_dir: Option<PathBuf>,
    #[serde(default = "remotion_entry")]
    pub remotion_entry: String,
    #[serde(default = "remotion_public_dir")]
    pub remotion_public_dir: String,
    /// A whisper.cpp model. When it is there, qc also listens to the voice.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub whisper_model: Option<PathBuf>,
    /// Only these people can approve.
    pub approvers: Vec<String>,
    pub limits: Limits,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Limits {
    pub max_hook_words: usize,
    pub max_caption_words: usize,
    pub lufs_min: f64,
    pub lufs_max: f64,
    pub true_peak_max: f64,
    pub max_silence_s: f64,
    pub max_freeze_s: f64,
    pub min_opening_motion: f64,
    pub duration_tolerance_s: f64,
    #[serde(default = "max_black_s")]
    pub max_black_s: f64,
    /// One flat colour with nothing in it: a scene that opens before its things are there.
    #[serde(default = "max_black_s")]
    pub max_blank_s: f64,
    /// Flashes in any one second over a quarter of the picture. More than 3 can harm people with photosensitive epilepsy.
    #[serde(default = "max_flashes_per_s")]
    pub max_flashes_per_s: f64,
    #[serde(default = "max_slide_bytes")]
    pub max_slide_bytes: u64,
    /// Share of pixels (0-1) that must stand out from the slide's main colour.
    #[serde(default = "min_slide_ink")]
    pub min_slide_ink: f64,
    /// Share of words (0-1) that may differ between the voice and what is written.
    #[serde(default = "max_wrong_words")]
    pub max_wrong_words: f64,
    #[serde(default = "max_caption_offset_s")]
    pub max_caption_offset_s: f64,
    /// Refuse a post whose link has no utm_source and utm_campaign.
    #[serde(default = "yes")]
    pub require_tracking_link: bool,
}

/// What a new pack starts with. Vertical social video; change it for other work.
impl Default for Limits {
    fn default() -> Limits {
        Limits { max_hook_words: 8, max_caption_words: 6, lufs_min: -16.0, lufs_max: -12.0, true_peak_max: -1.0,
            max_silence_s: 0.6, max_freeze_s: 1.5, min_opening_motion: 5.0, duration_tolerance_s: 0.1,
            max_black_s: max_black_s(), max_blank_s: max_black_s(), max_flashes_per_s: max_flashes_per_s(),
            max_slide_bytes: max_slide_bytes(), min_slide_ink: min_slide_ink(), max_wrong_words: max_wrong_words(),
            max_caption_offset_s: max_caption_offset_s(), require_tracking_link: false }
    }
}

fn yes() -> bool {
    true
}
fn remotion_entry() -> String {
    "src/index.ts".into()
}
fn remotion_public_dir() -> String {
    "public".into()
}

fn max_black_s() -> f64 {
    0.5
}
fn max_flashes_per_s() -> f64 {
    3.0
}
fn max_slide_bytes() -> u64 {
    8_000_000
}
fn max_wrong_words() -> f64 {
    0.08
}
fn max_caption_offset_s() -> f64 {
    0.4
}
fn min_slide_ink() -> f64 {
    0.005
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lesson {
    pub id: String,
    pub problem: String,
    /// "all", a content type, or a template name.
    pub scope: String,
    pub rule: String,
    /// Name of the automatic check that enforces it, if there is one.
    #[serde(default)]
    pub check: Option<String>,
    pub approved: bool,
    pub source: String,
}

fn read<T: serde::de::DeserializeOwned>(p: &Path) -> Res<T> {
    let s = std::fs::read_to_string(p).map_err(|e| format!("{}: {e}", p.display()))?;
    serde_json::from_str(&s).map_err(|e| format!("{}: {e}", p.display()))
}

impl Pack {
    pub fn load(dir: &Path) -> Res<Pack> {
        read(&dir.join("pack.json"))
    }
}

/// FRAMOTION_PACK, or the folder `pack` beside the work.
pub fn dir() -> Res<PathBuf> {
    if let Some(p) = std::env::var_os("FRAMOTION_PACK") {
        return Ok(p.into());
    }
    let here = PathBuf::from("pack");
    if here.join("pack.json").is_file() {
        return Ok(here);
    }
    Err("no pack here. Run `framotion setup --approver <name>`, or set FRAMOTION_PACK to an existing pack folder".into())
}

/// Only approved lessons, only those that apply: keeps the prompt short.
pub fn lessons(dir: &Path, scopes: &[&str]) -> Res<Vec<Lesson>> {
    let all: Vec<Lesson> = read(&dir.join("lessons.json"))?;
    Ok(all.into_iter().filter(|l| l.approved && (l.scope == "all" || scopes.contains(&l.scope.as_str()))).collect())
}
