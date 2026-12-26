// The words a new user puts into `nudge`. Run it with: node --test tests/films.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { bigName, onBoard, SIGNS } from "../examples/remotion/project/src/letters.ts";

const show = (name: string) => bigName(name, 34).map((r) => r.map((x) => (x.sign !== " " ? x.sign : x.on ? "#" : ".")).join(""));

test("small letters and accents come on the board", () => {
  const wrong: string[] = [];
  assert.equal(onBoard("Call the café", 19, "task", wrong), "CALL THE CAFE");
  assert.equal(onBoard("Emma’s “Straße” – now?", 34, "line", wrong), "EMMA'S 'STRASSE' - NOW?");
  assert.deepEqual(wrong, []);
});

test("what does not fit is named, all at once", () => {
  const wrong: string[] = [];
  onBoard("Wedding cake for Emma and John", 19, "task", wrong);
  onBoard("你好", 34, "name", wrong);
  assert.equal(wrong.length, 2);
  assert.match(wrong[0], /task "Wedding cake for Emma and John" has 30 signs, and there is room for 19/);
  assert.match(wrong[1], /can't show 你 好/);
});

test("every name has something to show", () => {
  for (const c of SIGNS.trim()) for (const n of [1, 5, 6, 7]) {
    const rows = show(c.repeat(n));
    assert.ok(rows.every((r) => r.length === 34) && rows.join("").replaceAll(".", "").length >= n, `${c} x ${n}`);
  }
  // Each letter looks like no other one, large and slim.
  const all = [..."ABCDEFGHIJKLMNPQRSTUVWXYZ123456789"];
  for (const n of [5, 7]) assert.equal(new Set(all.map((c) => show(c.repeat(n)).join())).size, all.length, `${n} letters`);
  assert.ok(show("MEETNOTELY")[4].includes("M#E#E#T#N#O#T#E#L#Y") && show("MEETNOTELY").length === 8);
});

test("our own name looks as it always did", () => {
  assert.equal(show("NUDGE")[0], "##..##.##..##.#####...####..######");
  assert.equal(show("NUDGE")[7], "##..##..####..#####...####..######");
});
