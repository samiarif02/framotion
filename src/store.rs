//! Hashes and the per-reel manifest.
use crate::{spec::Kind, Res};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};

pub fn sha_bytes(b: &[u8]) -> String {
    Sha256::digest(b).iter().map(|x| format!("{x:02x}")).collect()
}

pub fn sha_file(p: &Path) -> Res<String> {
    let mut f = std::fs::File::open(p).map_err(|e| format!("{}: {e}", p.display()))?;
    let (mut h, mut buf) = (Sha256::new(), vec![0u8; 1 << 16]);
    loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        h.update(&buf[..n]);
    }
    Ok(h.finalize().iter().map(|x| format!("{x:02x}")).collect())
}

pub fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// A new folder for things that are thrown away, never shared with another check that runs at the same time.
pub fn own_folder(what: &str) -> Res<PathBuf> {
    static COUNT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let n = COUNT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let d = std::env::temp_dir().join(format!("framotion-{what}-{}-{}-{n}", std::process::id(), now()));
    std::fs::create_dir_all(&d).map_err(|e| format!("{}: {e}", d.display()))?;
    Ok(d)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Manifest {
    pub id: String,
    pub spec_version: u32,
    pub hook: String,
    pub content_type: String,
    pub template: String,
    pub link: String,
    pub duration_ms: u64,
    pub renderer: String,
    pub renderer_version: String,
    pub spec_sha256: String,
    pub artifact_sha256: String,
    pub render_ms: u128,
    pub rendered_at: u64,
    #[serde(default)]
    pub qc_sha256: Option<String>,
    #[serde(default)]
    pub approval: Option<Approval>,
    #[serde(default)]
    pub model_usage: Vec<Usage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Approval {
    pub artifact_sha256: String,
    pub qc_sha256: String,
    pub spec_sha256: String,
    pub by: String,
    /// Where the person said yes, e.g. a chat message id.
    pub reference: String,
    pub at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Usage {
    pub model: String,
    pub step: String,
    pub input_tokens: u64,
    pub output_tokens: u64,
}

pub fn artifact(dir: &Path, sha: &str) -> PathBuf {
    dir.join("artifacts").join(format!("{sha}.mp4"))
}

/// The slides of an image or carousel: 01.png, 02.png ... in one folder.
pub fn slides_dir(dir: &Path, sha: &str) -> PathBuf {
    dir.join("artifacts").join(sha)
}

/// One hash over every slide's name and hash, so it covers bytes, count and order.
/// By hand: `shasum -a 256 *.png | shasum -a 256` in the slides folder.
/// A gap in the numbers, a link or any stray file is an error.
pub fn sha_slides(d: &Path) -> Res<(String, Vec<PathBuf>)> {
    let err = |e: std::io::Error| format!("{}: {e}", d.display());
    let mut names = vec![];
    for f in std::fs::read_dir(d).map_err(err)? {
        let f = f.map_err(err)?;
        let name = f.file_name().to_string_lossy().to_string();
        if !f.file_type().map_err(err)?.is_file() {
            return Err(format!("unexpected item among the slides: {name}"));
        }
        names.push(name);
    }
    names.sort();
    let (mut list, mut files) = (String::new(), vec![]);
    for (i, n) in names.iter().enumerate() {
        if !["png", "jpg"].iter().any(|x| *n == format!("{:02}.{x}", i + 1)) {
            return Err(format!("unexpected file or missing slide at {n}"));
        }
        list += &format!("{}  {n}\n", sha_file(&d.join(n))?);
        files.push(d.join(n));
    }
    Ok((sha_bytes(list.as_bytes()), files))
}

/// Every file of the artifact in publishing order, or an error if anything differs from `sha`.
pub fn verified(dir: &Path, kind: Kind, sha: &str) -> Res<Vec<PathBuf>> {
    if kind == Kind::Video {
        let f = artifact(dir, sha);
        return if sha_file(&f)? == sha { Ok(vec![f]) } else { Err("the video file changed after the render".into()) };
    }
    let (got, files) = sha_slides(&slides_dir(dir, sha)).map_err(|e| format!("the slides changed after the render: {e}"))?;
    if got != sha {
        return Err("the slides changed after the render".into());
    }
    Ok(files)
}

impl Manifest {
    pub fn load(dir: &Path) -> Res<Manifest> {
        let s = std::fs::read_to_string(dir.join("manifest.json")).map_err(|_| "nothing rendered yet".to_string())?;
        serde_json::from_str(&s).map_err(|e| format!("manifest.json: {e}"))
    }
    pub fn save(&self, dir: &Path) -> Res<()> {
        write_json(&dir.join("manifest.json"), self)
    }
}

pub fn write_json<T: Serialize>(p: &Path, v: &T) -> Res<()> {
    let tmp = p.with_extension("tmp");
    std::fs::write(&tmp, serde_json::to_vec_pretty(v).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, p).map_err(|e| e.to_string())
}
