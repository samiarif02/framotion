//! Nothing leaves without passing checks and a person's yes on these exact bytes.
use crate::{pack::Pack, qc::Report, spec::Spec, store::*, Res};
use std::path::{Path, PathBuf};

/// Re-reads everything from disk; trusts no stored "passed" flag on its own.
fn verified_qc(dir: &Path, m: &Manifest) -> Res<(String, Vec<PathBuf>)> {
    if sha_file(&dir.join("spec.json"))? != m.spec_sha256 {
        return Err("BLOCKED: the spec or post text changed after the render".into());
    }
    let files = verified(dir, Spec::load(dir)?.kind, &m.artifact_sha256).map_err(|e| format!("BLOCKED: {e}"))?;
    let want = m.qc_sha256.clone().ok_or("BLOCKED: checks have not run")?;
    let b = std::fs::read(dir.join("qc.json")).map_err(|_| "BLOCKED: the check report is missing")?;
    if sha_bytes(&b) != want {
        return Err("BLOCKED: the check report was edited".into());
    }
    let r: Report = serde_json::from_slice(&b).map_err(|e| format!("BLOCKED: qc.json: {e}"))?;
    if r.artifact_sha256 != m.artifact_sha256 {
        return Err("BLOCKED: the checks ran on a different version".into());
    }
    if r.checks.is_empty() || !r.pass || r.checks.iter().any(|c| !c.pass) {
        return Err("BLOCKED: checks failed".into());
    }
    Ok((want, files))
}

/// What a person needs to decide: only a version that passed its checks is shown to anyone.
pub fn ready(dir: &Path) -> Res<(Manifest, Spec, Vec<PathBuf>)> {
    let m = Manifest::load(dir)?;
    let (_, files) = verified_qc(dir, &m)?;
    Ok((m, Spec::load(dir)?, files))
}

/// A person wants something else. An earlier yes does not count any more.
pub fn send_back(dir: &Path, by: &str, note: &str) -> Res<()> {
    let mut m = Manifest::load(dir)?;
    m.approval = None;
    m.save(dir)?;
    std::fs::write(dir.join("change.txt"), format!("{by}: {note}\n")).map_err(|e| format!("change.txt: {e}"))
}

/// `code` is the start of the artifact's hash, shown to the approver, so a yes
/// for an older cut can't be used for a newer one.
pub fn approve(dir: &Path, pack: &Pack, by: &str, code: &str, reference: &str) -> Res<Manifest> {
    let mut m = Manifest::load(dir)?;
    let (qc_sha256, _) = verified_qc(dir, &m)?;
    if !pack.approvers.iter().any(|a| a == by) {
        return Err(format!("BLOCKED: {by} is not an approver"));
    }
    if code.len() < 8 || !m.artifact_sha256.starts_with(code) {
        return Err("BLOCKED: that code is not for the current version".into());
    }
    if reference.trim().is_empty() {
        return Err("BLOCKED: say where the approval was given (message id)".into());
    }
    m.approval = Some(Approval {
        artifact_sha256: m.artifact_sha256.clone(), qc_sha256, spec_sha256: m.spec_sha256.clone(),
        by: by.into(), reference: reference.into(), at: now(),
    });
    m.save(dir)?;
    std::fs::remove_file(dir.join("change.txt")).ok();
    Ok(m)
}

/// The only door to publishing. Returns the exact files that may go out, in order.
pub fn authorize(dir: &Path, pack: &Pack) -> Res<Vec<PathBuf>> {
    let m = Manifest::load(dir)?;
    let (qc, files) = verified_qc(dir, &m)?;
    let a = m.approval.as_ref().ok_or_else(|| match std::fs::read_to_string(dir.join("change.txt")) {
        Ok(t) => format!("BLOCKED: sent back. {}", t.trim()),
        Err(_) => "BLOCKED: not approved".to_string(),
    })?;
    if a.artifact_sha256 != m.artifact_sha256 || a.qc_sha256 != qc || a.spec_sha256 != m.spec_sha256 {
        return Err("BLOCKED: the approval is for a different version".into());
    }
    if !pack.approvers.contains(&a.by) {
        return Err(format!("BLOCKED: {} is not an approver", a.by));
    }
    Ok(files)
}
