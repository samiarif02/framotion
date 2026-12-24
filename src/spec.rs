//! The versioned content spec: words, timing, assets and tracking. Never visuals;
//! each renderer owns its own templates.
use crate::{pack::Limits, Res};
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Spec {
    pub version: u32,
    #[serde(default)]
    pub kind: Kind,
    pub id: String,
    pub hook: String,
    pub content_type: String,
    /// Template name, or "custom" for a one-off composition.
    pub template: String,
    pub width: u32,
    pub height: u32,
    /// Video only.
    #[serde(default)]
    pub fps: u32,
    /// Video only.
    #[serde(default)]
    pub scenes: Vec<Scene>,
    /// Image and carousel only, in publishing order.
    #[serde(default)]
    pub slides: Vec<Slide>,
    pub renderer: Renderer,
    /// Finished mix laid under the video, relative to the project folder.
    #[serde(default)]
    pub audio: Option<String>,
    /// States that the video has no sound on purpose; a missing track fails otherwise.
    #[serde(default)]
    pub silent: bool,
    pub post: Post,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    #[default]
    Video,
    Image,
    Carousel,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Slide {
    /// The words on the slide; "" states that there are none.
    pub text: String,
    /// Description for people who can't see the picture.
    pub alt: String,
    /// The moment of the film that is this slide. Not used for finished pictures.
    #[serde(default)]
    pub at_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scene {
    pub id: String,
    pub duration_ms: u64,
    #[serde(default)]
    pub narration: String,
    /// Times are relative to the start of the scene.
    #[serde(default)]
    pub captions: Vec<Caption>,
    #[serde(default)]
    pub assets: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Caption {
    pub text: String,
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Renderer {
    /// `film` is an HTML film inside the project folder.
    Postyframes { film: String },
    /// `composition` is an id in the Remotion project named by the pack.
    Remotion { composition: String },
    /// `file` is a finished video inside the project folder, made with any other tool.
    File { file: String },
    /// Finished pictures inside the project folder, one for each slide and in the same order.
    Files { files: Vec<String> },
}

impl Renderer {
    pub fn name(&self) -> &'static str {
        match self {
            Renderer::Postyframes { .. } => "postyframes",
            Renderer::Remotion { .. } => "remotion",
            Renderer::File { .. } | Renderer::Files { .. } => "file",
        }
    }
}

/// What gets published next to the video. Approval covers this text too.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Post {
    pub caption: String,
    #[serde(default)]
    pub link: String,
    pub channels: Vec<String>,
}

pub fn safe_name(s: &str) -> bool {
    !s.is_empty() && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
}

/// A path that stays inside the project folder.
pub fn safe_rel(p: &str) -> bool {
    let p = Path::new(p);
    !p.as_os_str().is_empty() && p.components().all(|c| matches!(c, std::path::Component::Normal(_)))
}

impl Spec {
    pub fn load(dir: &Path) -> Res<Spec> {
        let p = dir.join("spec.json");
        let s = std::fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))?;
        serde_json::from_str(&s).map_err(|e| format!("{}: {e}", p.display()))
    }

    pub fn duration_ms(&self) -> u64 {
        self.scenes.iter().map(|s| s.duration_ms).sum()
    }

    /// Every problem at once, so one run is enough to fix them all.
    pub fn problems(&self, dir: &Path, l: &Limits) -> Vec<String> {
        let (max_caption_words, max_hook_words) = (l.max_caption_words, l.max_hook_words);
        let mut e = vec![];
        if self.version != VERSION {
            e.push(format!("spec version {} is not supported (this engine reads {VERSION})", self.version));
        }
        if !safe_name(&self.id) {
            e.push("id must be lowercase letters, digits, - or _".into());
        }
        let hook = self.hook.split_whitespace().count();
        if hook == 0 || hook > max_hook_words {
            e.push(format!("hook has {hook} words (allowed 1-{max_hook_words})"));
        }
        for (n, v) in [("content_type", &self.content_type), ("template", &self.template), ("post.caption", &self.post.caption)] {
            if v.trim().is_empty() {
                e.push(format!("{n} is empty"));
            }
        }
        if self.width == 0 || self.height == 0 || self.width % 2 == 1 || self.height % 2 == 1 {
            e.push("width and height must be even and above 0".into());
        }
        let link = &self.post.link;
        if l.require_tracking_link && !["utm_source=", "utm_campaign="].iter().all(|k| link.contains(k)) {
            e.push("post.link must be https with utm_source and utm_campaign".into());
        } else if !link.starts_with("https://") && (l.require_tracking_link || !link.is_empty()) {
            e.push("post.link must start with https://".into());
        }
        if self.post.channels.is_empty() {
            e.push("post.channels is empty".into());
        }
        if self.kind == Kind::Video {
            if !(24..=60).contains(&self.fps) {
                e.push(format!("fps {} is outside 24-60", self.fps));
            }
            if self.scenes.is_empty() {
                e.push("no scenes".into());
            }
            if let Renderer::Files { .. } = self.renderer {
                e.push("files are for images and carousels; for a finished video write \"kind\": \"file\"".into());
            }
            if !self.slides.is_empty() {
                e.push("a video has no slides; set kind to image or carousel".into());
            }
            if self.silent && self.audio.is_some() {
                e.push("silent is true, but there is an audio file; keep one of them".into());
            }
        } else {
            self.static_problems(&mut e);
        }
        let mut ids = std::collections::HashSet::new();
        for s in &self.scenes {
            if !safe_name(&s.id) || !ids.insert(&s.id) {
                e.push(format!("scene id '{}' is invalid or repeated", s.id));
            }
            if s.duration_ms == 0 {
                e.push(format!("{}: duration is 0", s.id));
            }
            let mut last = 0;
            for c in &s.captions {
                if c.end_ms <= c.start_ms || c.end_ms > s.duration_ms {
                    e.push(format!("{}: caption '{}' has bad timing or runs past the scene", s.id, c.text));
                }
                if c.start_ms < last {
                    e.push(format!("{}: caption '{}' overlaps the one before", s.id, c.text));
                }
                last = c.end_ms;
                let n = c.text.split_whitespace().count();
                if n == 0 || n > max_caption_words {
                    e.push(format!("{}: caption '{}' has {n} words (allowed 1-{max_caption_words})", s.id, c.text));
                }
            }
            for a in &s.assets {
                self.need_file(dir, a, &mut e);
            }
        }
        if let Some(a) = &self.audio {
            self.need_file(dir, a, &mut e);
        }
        match &self.renderer {
            Renderer::Postyframes { film } => self.need_file(dir, film, &mut e),
            Renderer::File { file } => {
                if !file.to_lowercase().ends_with(".mp4") {
                    e.push(format!("renderer.file '{file}' has to be an .mp4"));
                }
                self.need_file(dir, file, &mut e);
            }
            Renderer::Files { files } => {
                for f in files {
                    if ![".png", ".jpg"].iter().any(|x| f.ends_with(x)) {
                        e.push(format!("renderer.files '{f}' has to be a .png or .jpg"));
                    }
                    self.need_file(dir, f, &mut e);
                }
                if files.len() != self.slides.len() {
                    e.push(format!("{} finished pictures for {} slides", files.len(), self.slides.len()));
                }
            }
            Renderer::Remotion { composition } => {
                if composition.is_empty() || !composition.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
                    e.push("remotion composition id is invalid".into());
                }
            }
        }
        e
    }

    fn static_problems(&self, e: &mut Vec<String>) {
        if self.fps != 0 || !self.scenes.is_empty() || self.audio.is_some() || self.silent {
            e.push("fps, scenes, audio and silent are for video only".into());
        }
        let (n, allowed) = (self.slides.len(), if self.kind == Kind::Image { 1..=1 } else { 2..=10 });
        if !allowed.contains(&n) {
            e.push(format!("{n} slides (an image has 1, a carousel 2-10)"));
        }
        let mut times = std::collections::HashSet::new();
        for (i, s) in self.slides.iter().enumerate() {
            if s.alt.trim().is_empty() {
                e.push(format!("slide {}: alt text is empty", i + 1));
            }
            if !times.insert(s.at_ms) && !matches!(self.renderer, Renderer::Files { .. }) {
                e.push(format!("slide {}: at_ms {} is repeated", i + 1, s.at_ms));
            }
        }
        match self.renderer {
            Renderer::Postyframes { .. } | Renderer::Files { .. } => {}
            Renderer::Remotion { .. } => e.push("remotion can't make images or carousels yet; use postyframes".into()),
            Renderer::File { .. } => e.push("file is for one video. For finished pictures write \"renderer\": {\"kind\": \"files\", \"files\": [\"1.png\"]}".into()),
        }
    }

    fn need_file(&self, dir: &Path, p: &str, e: &mut Vec<String>) {
        if !safe_rel(p) {
            e.push(format!("path '{p}' must stay inside the project"));
        } else if !dir.join(p).is_file() {
            e.push(format!("missing file: {p}"));
        }
    }
}
