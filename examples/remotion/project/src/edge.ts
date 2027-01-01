// The edge of a person who is cut out. A phone films hair in front of a bright wall, and some of that wall is in every strand: on a dark ground it
// becomes a light line around the person. Here each picture point near the edge is asked how much of it is wall, and only the rest of it stays.
type Field = { c: Float32Array; w: Float32Array }; // three colours and a weight for each cell
const Q = 4; // the soft fields are four times smaller than the picture

const box = (a: Float32Array, n: number, w: number, h: number, r: number) => {
  const t = new Float32Array(a.length);
  const run = (from: Float32Array, to: Float32Array, lines: number, long: number, step: number, next: number) => {
    for (let l = 0; l < lines; l++) for (let q = 0; q < n; q++) {
      const at = l * next * n + q; let sum = 0;
      for (let i = -r; i <= r; i++) sum += from[at + Math.min(long - 1, Math.max(0, i)) * step * n];
      for (let i = 0; i < long; i++) {
        to[at + i * step * n] = sum / (2 * r + 1);
        sum += from[at + Math.min(long - 1, i + r + 1) * step * n] - from[at + Math.max(0, i - r) * step * n];
      }
    }
  };
  for (let k = 0; k < 2; k++) { run(a, t, h, w, 1, w); run(t, a, w, h, w, 1); }
  return a;
};
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** `who`: how much of each point the cut-out gives to the person, 0 to 1. Changes `front` (the person: colour and alpha) and, when it is there, `back` (the room: the person's dark shape in it is filled with what is beside them). */
export const cleanEdge = (front: ImageData, who: Float32Array, back?: ImageData | null) => {
  const { width: W, height: H, data: f } = front, w = Math.ceil(W / Q), h = Math.ceil(H / Q), r = Math.max(2, Math.round((Math.min(W, H) * 0.014) / Q));
  const soft = new Float32Array(w * h), inn: Field = { c: new Float32Array(w * h * 3), w: new Float32Array(w * h) }, room: Field = { c: new Float32Array(w * h * 3), w: new Float32Array(w * h) };
  const at = (x: number, y: number) => Math.min(H - 1, y * Q + 2) * W + Math.min(W - 1, x * Q + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) soft[y * w + x] = who[at(x, y)];
  const near = box(soft.slice(), 1, w, h, r);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = at(x, y) * 4, a = step(0.86, 0.99, near[i]), b = f[p + 3] ? 1 - step(0.01, 0.1, near[i]) : 0; // outside the picture there is no room
    inn.w[i] = a; room.w[i] = b;
    for (let q = 0; q < 3; q++) { inn.c[i * 3 + q] = f[p + q] * a; room.c[i * 3 + q] = f[p + q] * b; }
  }
  box(inn.c, 3, w, h, r * 2); box(inn.w, 1, w, h, r * 2); box(room.c, 3, w, h, r * 2); box(room.w, 1, w, h, r * 2);
  for (let y = 0; y < H; y++) {
    const gy = Math.min(h - 1.001, Math.max(0, (y - 2) / Q)), y0 = Math.floor(gy), ty = gy - y0;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, p = i * 4, a = who[i], gx = Math.min(w - 1.001, Math.max(0, (x - 2) / Q)), x0 = Math.floor(gx), tx = gx - x0, c = y0 * w + x0;
      const k00 = (1 - tx) * (1 - ty), k10 = tx * (1 - ty), k01 = (1 - tx) * ty, k11 = tx * ty;
      const n = near[c] * k00 + near[c + 1] * k10 + near[c + w] * k01 + near[c + w + 1] * k11;
      if (n < 0.004) { f[p + 3] = 0; continue; }
      if (n > 0.996) { f[p + 3] = a * 255; continue; }
      const wi = inn.w[c] * k00 + inn.w[c + 1] * k10 + inn.w[c + w] * k01 + inn.w[c + w + 1] * k11, wr = room.w[c] * k00 + room.w[c + 1] * k10 + room.w[c + w] * k01 + room.w[c + w + 1] * k11;
      let alpha = a;
      if (wr > 0.004) {
        const g = (s: Float32Array, q: number) => s[c * 3 + q] * k00 + s[(c + 1) * 3 + q] * k10 + s[(c + w) * 3 + q] * k01 + s[(c + w + 1) * 3 + q] * k11;
        const B = [g(room.c, 0) / wr, g(room.c, 1) / wr, g(room.c, 2) / wr];
        if (back) { const s = step(0.01, 0.12, n), d = back.data; for (let q = 0; q < 3; q++) d[p + q] += (B[q] - d[p + q]) * s; }
        if (wi > 0.004) {
          const F = [g(inn.c, 0) / wi, g(inn.c, 1) / wi, g(inn.c, 2) / wi], d = [B[0] - F[0], B[1] - F[1], B[2] - F[2]], far = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
          // How much of this point is the room? Only where the two can be told apart, and only near the edge.
          const wall = Math.min(1, Math.max(0, ((f[p] - F[0]) * d[0] + (f[p + 1] - F[1]) * d[1] + (f[p + 2] - F[2]) * d[2]) / Math.max(1, far)));
          const edge = 1 - step(0.72, 0.99, n), sure = step(40 * 40, 90 * 90, far) * edge, gone = step(0.12, 0.8, wall) * sure;
          alpha = a * (1 - gone);
          for (let q = 0; q < 3; q++) { const own = f[p + q] - d[q] * wall * 0.96; f[p + q] += (own - f[p + q]) * sure; }
        }
      }
      f[p + 3] = alpha * 255;
    }
  }
};
