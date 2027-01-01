// The edge of a person in `edit-a-talk`: no light line on a dark ground, and no dark shape left in the room. node --test tests/edge.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanEdge } from "../examples/remotion/project/src/edge.ts";

/** A dark head in front of a bright wall. The cut-out is 4 points too large, as with a real phone video. */
const scene = () => {
  const N = 400, data = new Uint8ClampedArray(N * N * 4), who = new Float32Array(N * N), mid = (i: number) => Math.hypot((i % N) - 200, Math.floor(i / N) - 200);
  for (let i = 0; i < N * N; i++) { const own = Math.min(1, Math.max(0, (100 - mid(i)) / 3 + 0.5)), c = 225 + (40 - 225) * own; data.set([c, c * 0.97, c * 0.9, 255], i * 4); who[i] = Math.min(1, Math.max(0, (104 - mid(i)) / 3 + 0.5)); }
  return { N, who, mid, front: { width: N, height: N, data } as unknown as ImageData, back: { width: N, height: N, data: data.slice() } as unknown as ImageData };
};
/** The brightest point of the cut-out when it stands on black. */
const line = (d: Uint8ClampedArray, n: number) => { let most = 0; for (let i = 0; i < n; i++) most = Math.max(most, (d[i * 4] * d[i * 4 + 3]) / 255); return most; };

test("nothing of the bright wall stays around the person", () => {
  const { N, who, front } = scene(), before = front.data.slice();
  for (let i = 0; i < N * N; i++) before[i * 4 + 3] = who[i] * 255;
  cleanEdge(front, who);
  assert.ok(line(before, N * N) > 200, "the scene has the fault");
  assert.ok(line(front.data, N * N) < 75, `a light line of ${line(front.data, N * N)} is left`);
});
test("the person stays whole inside", () => {
  const { N, who, mid, front } = scene();
  cleanEdge(front, who);
  for (let i = 0; i < N * N; i++) if (mid(i) < 92) { assert.ok(front.data[i * 4 + 3] > 245); assert.ok(Math.abs(front.data[i * 4] - 40) < 8); }
});
test("the room beside the person is not darkened by them", () => {
  const { N, who, mid, front, back } = scene();
  cleanEdge(front, who, back);
  for (let i = 0; i < N * N; i++) if (mid(i) > 97 && mid(i) < 130) assert.ok(back!.data[i * 4] > 205, `${back!.data[i * 4]} at ${mid(i)}`);
});
