#!/usr/bin/env node
// Starts Framotion. The program for each system lies in this package, so nothing is downloaded and no install script runs.
// It is put in ~/.framotion/bin first, where the installer puts it too: agents and the films find it there.
"use strict";
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), { spawn, spawnSync } = require("node:child_process");
const { version, films } = require("../programs/about.json");

const names = { "darwin arm64": "macos-apple", "darwin x64": "macos-intel", "linux x64": "linux-x64", "linux arm64": "linux-arm64", "win32 x64": "windows-x64" };
const exe = process.platform === "win32" ? ".exe" : "";
const name = names[`${process.platform} ${process.arch}`];
const stop = (why) => { console.error(`Framotion: ${why}`); process.exit(1); };
if (!name) stop(`there is no program for ${process.platform} on ${process.arch}. With Rust you can build it: cargo install --git https://github.com/samiarif02/framotion`);

const home = process.env.FRAMOTION_HOME || path.join(os.homedir(), ".framotion");
const packed = path.join(__dirname, "..", "programs", `framotion-${name}${exe}`), placed = path.join(home, "bin", `framotion${exe}`);
const number = (v) => (v.match(/(\d+)\.(\d+)\.(\d+)/) || [0, 0, 0, 0]).slice(1).reduce((n, x) => n * 1000 + Number(x), 0);

/** The program in ~/.framotion/bin, brought there or renewed when it is older. If that is not allowed, the one in this package. */
const program = () => {
  try {
    const there = fs.existsSync(placed) ? spawnSync(placed, ["version"], { encoding: "utf8" }).stdout || "" : "";
    if (number(there) < number(version)) {
      fs.mkdirSync(path.dirname(placed), { recursive: true });
      const fresh = `${placed}.${process.pid}`;
      fs.copyFileSync(packed, fresh);
      fs.chmodSync(fresh, 0o755);
      fs.renameSync(fresh, placed);
    }
    return placed;
  } catch {
    try { fs.chmodSync(packed, 0o755); } catch {}
    return packed;
  }
};

/** Our films are 65 MB, so they come only when somebody wants them. The checksum is written in this package. */
const bringFilms = async () => {
  const folder = path.join(home, "templates"), mark = path.join(folder, ".version");
  if (process.env.FRAMOTION_TEMPLATES || (fs.existsSync(mark) && number(fs.readFileSync(mark, "utf8")) >= number(version))) return;
  console.error(`Bringing the films (${Math.round(films.size / 1e6)} MB, once) ...`);
  const answer = await fetch(films.url).catch((e) => stop(`the films could not be downloaded: ${e.message}. Try again`));
  if (!answer.ok) stop(`the films could not be downloaded: ${answer.status} ${films.url}`);
  const hash = require("node:crypto").createHash("sha256"), work = fs.mkdtempSync(path.join(os.tmpdir(), "framotion-")), file = path.join(work, "films.tar.gz"), out = fs.createWriteStream(file);
  process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
  let have = 0, said = Date.now();
  for await (const part of answer.body) {
    hash.update(part);
    have += part.length;
    if (!out.write(part)) await new Promise((r) => out.once("drain", r));
    if (Date.now() - said > 5000) { console.error(`${Math.round((100 * have) / films.size)} %`); said = Date.now(); }
  }
  await new Promise((r) => out.end(r));
  if (hash.digest("hex") !== films.sha256) stop("the films do not match their checksum, so they were not unpacked. Try again");
  const tar = process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar";
  if (spawnSync(tar, ["-xzf", file, "-C", work], { stdio: ["ignore", "ignore", "inherit"] }).status !== 0) stop("the films could not be unpacked");
  fs.writeFileSync(path.join(work, "templates", ".version"), version);
  fs.mkdirSync(home, { recursive: true });
  fs.rmSync(folder, { recursive: true, force: true });
  fs.cpSync(path.join(work, "templates"), folder, { recursive: true });
};

(async () => {
  const words = process.argv.slice(2);
  if (words[0] === "films") await bringFilms();
  // npx tells every npm below it what it was called with. Our films start npx themselves and would take that for their own.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_(command|execpath|lifecycle_.*|package_.*|config_(package|call|yes|prefix|local_prefix|global_prefix))$/i.test(k)));
  const run = spawn(program(), words, { stdio: "inherit", env });
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => run.kill(s));
  run.on("error", (e) => stop(e.message));
  run.on("exit", (code, signal) => {
    if (code === 0 && words[0] === "setup" && !fs.existsSync(path.join(home, "templates"))) console.error("To make one of our films: npx framotion films");
    process.exit(signal ? 1 : code);
  });
})();
