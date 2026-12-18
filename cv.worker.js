// Classic image work (OpenCV): Rupiah notes by their print, coins, small things, tiles, "same as this one", rectangles.
// Every answer is in pixels of the picture that was sent. Nothing leaves the device.
'use strict';
const OCV = 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.12.0-release.1/dist/opencv.js';
let cv = null, booting = null, refs = null;
// The module object has a then() that resolves to itself: never return it from a promise.
const boot = () => booting = booting || new Promise((ok, no) => {
  try { importScripts(OCV); } catch (e) { booting = null; return no(e); }
  const m = self.cv, done = () => { cv = m; ok(); };
  if (m.Mat) done(); else m.onRuntimeInitialized = done;
});
onmessage = async e => {
  const { id, op, buf, w, h, opt = {} } = e.data;
  try {
    await boot();
    if (op === 'warm') { if (opt.refs) await loadRefs(); return postMessage({ id, out: true }); }
    if (op === 'money') await loadRefs();
    const src = cv.matFromImageData({ data: new Uint8ClampedArray(buf), width: w, height: h });
    const t = performance.now(); let out;
    try { out = OPS[op](src, opt); } finally { src.delete(); }
    postMessage({ id, out, ms: performance.now() - t });
  } catch (x) { postMessage({ id, error: typeof x === 'number' && cv && cv.exceptionFromPtr ? cv.exceptionFromPtr(x).msg : String(x && x.message || x) }); }
};

// Frees every Mat made through it, so a live camera does not eat the memory.
function scope(f) {
  const bin = [], k = m => (bin.push(m), m);
  try { return f(k, () => k(new cv.Mat())); } finally { for (const m of bin) try { m.delete(); } catch { } }
}
const median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const grayOf = (k, src) => { const g = k(new cv.Mat()); cv.cvtColor(src, g, cv.COLOR_RGBA2GRAY); return g; };
const ell = (k, n) => k(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(n, n)));

// ---------------------------------------------------------------- features
// The strongest points are kept per field of a grid, so a pale note gets its share next to a colourful one.
function orb(src, n, fast, grid) {
  return scope((k, M) => {
    const g = grayOf(k, src), kp = k(new cv.KeyPointVector()), d = M(), none = M();
    const o = k(new cv.ORB(grid ? n * 4 : n, 1.2, 8, 31, 0, 2, cv.ORB_HARRIS_SCORE, 31, fast || 12));
    let use = kp;
    if (grid) {
      o.detect(g, kp, none); const z = Math.max(g.cols, g.rows) / grid, cells = new Map(); use = k(new cv.KeyPointVector());
      for (let i = 0, c = kp.size(); i < c; i++) { const p = kp.get(i), key = Math.floor(p.pt.x / z) * 1000 + Math.floor(p.pt.y / z); let l = cells.get(key); if (!l) cells.set(key, l = []); l.push(p); }
      const all = [...cells.values()]; all.forEach(l => l.sort((a, b) => b.response - a.response));
      for (let r = 0, c = 0, more = true; more && c < n; r++) { more = false; for (const l of all) if (l[r] && c < n) { use.push_back(l[r]); c++; more = true; } }
      o.compute(g, use, d);
    } else o.detectAndCompute(g, none, kp, d);
    const c = use.size(), pts = new Float32Array(c * 4);
    for (let i = 0; i < c; i++) { const p = use.get(i); pts[i * 4] = p.pt.x; pts[i * 4 + 1] = p.pt.y; pts[i * 4 + 2] = p.size; pts[i * 4 + 3] = p.angle; }
    return { n: c, pts, desc: c ? new Uint8Array(d.data) : new Uint8Array(0) };
  });
}
// Nearest descriptor per note value (WebAssembly SIMD; source: tools/ham.wat). Faces of one value lie next to each other.
const HAM = 'AGFzbQEAAAABDwJgBn9/f39/fwBgAXsBewMDAgABBQMBAAEHDQIBbQIABW1hdGNoAAAKvgIC/gECC38CewNAIAYgAUkEQCAA/QAEACERIAD9AAQQIRJB5wchDkHnByEQQX8hD0EAIQdBACEIIAIhCgNAIAcgBEkEQCADIAdBAnRqKAIAIQlB5wchDANAIAggCUkEQCARIAr9AAQA/VH9YiASIAr9AAQQ/VH9Yv1u/X39fxAB/RsAIQsgCyAMSQRAIAshDCAIIQ0LIAhBAWohCCAKQSBqIQoMAQsLIAwgDkkEQCAOIRAgDCEOIA0hDwUgDCAQSQRAIAwhEAsLIAdBAWohBwwBCwsgBSAONgIAIAUgDzYCBCAFIBA2AgggBUEMaiEFIABBIGohACAGQQFqIQYMAQsLCzwBAXsgACAAIAD9DQgJCgsMDQ4PAAECAwQFBgf9rgEhASABIAEgAf0NBAUGBwABAgMMDQ4PCAkKC/2uAQs=';
let ham = null;
function nearest(f) {
  const N = refs.desc.length, g0 = 16, r0 = 256, q0 = r0 + N, o0 = q0 + f.n * 32, need = o0 + f.n * 12;
  if (!ham) { ham = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(HAM), c => c.charCodeAt(0)))).exports; }
  const X = ham, have = X.m.buffer.byteLength; if (need > have) X.m.grow(Math.ceil((need - have) / 65536));
  new Uint32Array(X.m.buffer, g0, refs.ends.length).set(refs.ends); const u = new Uint8Array(X.m.buffer); u.set(refs.desc, r0); u.set(f.desc, q0);
  X.match(q0, f.n, r0, g0, refs.ends.length, o0); return new Int32Array(X.m.buffer.slice(o0, need));
}

// ---------------------------------------------------------------- Rupiah notes
// data/rupiah.bin: JSON header (faces: value, year, side, size) + per feature x, y, size, angle (float32) + 32-byte descriptor.
async function loadRefs() {
  if (refs) return;
  const r = await fetch('data/rupiah.bin?v=1'); if (!r.ok) throw Error('rupiah.bin ' + r.status);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  const at = 4 + n + (4 - n % 4) % 4, N = head.total, pts = new Float32Array(b, at, N * 4), desc = new Uint8Array(b, at + N * 16, N * 32);
  const ends = []; head.faces.forEach((f, i) => { if (i && head.faces[i - 1].value === f.value) ends.pop(); ends.push(f.at + f.n); });
  head.faces.forEach(f => { f.t = Float32Array.from(atob(f.look), c => c.charCodeAt(0)); });
  refs = { faces: head.faces, pts, desc, ends };
  refs.owner = new Int32Array(N); head.faces.forEach((f, i) => refs.owner.fill(i, f.at, f.at + f.n));
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const area = q => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
const inside = (q, x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
function hull(p) { p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const o = []; for (const q of l) { while (o.length > 1 && cross(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half([...p].reverse())]; }
function clip(a, b) {   // area shared by two convex quads
  const s = Math.sign(cross(b[0], b[1], b[2])) || 1; let out = a;
  for (let i = 0; i < b.length && out.length; i++) {
    const p = b[i], q = b[(i + 1) % b.length], inn = out; out = [];
    for (let j = 0; j < inn.length; j++) {
      const c = inn[j], d = inn[(j + 1) % inn.length], sc = s * cross(p, q, c), sd = s * cross(p, q, d);
      if (sc >= 0) out.push(c);
      if ((sc >= 0) !== (sd >= 0)) { const t = sc / (sc - sd); out.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); }
    }
  }
  return out.length > 2 ? area(out) : 0;
}
// Several sizes of the same picture (opt.scales) find what one size misses; the guesses are then judged together.
function money(src, opt) {
  const all = [];
  for (const z of opt.scales || [1]) {
    if (z === 1) { all.push(...guess(src, opt)); continue; }
    const s = new cv.Mat(); cv.resize(src, s, new cv.Size(Math.round(src.cols * z), Math.round(src.rows * z)), 0, 0, cv.INTER_AREA);
    try { const up = a => a.map(p => [p[0] / z, p[1] / z]); all.push(...guess(s, { ...opt, n: Math.round(opt.n * z * z) }).map(g => ({ ...g, quad: up(g.quad), hull: up(g.hull), pts: up(g.pts) }))); } finally { s.delete(); }
  }
  return judge(all);
}
function guess(src, opt) {
  const f = orb(src, opt.n || 1500, opt.fast || 8, opt.grid || 6);
  if (f.n < 20) return [];
  // best partner of each feature; it only counts when the other values look clearly different
  const near = nearest(f);
  const byFace = new Map();
  for (let i = 0; i < f.n; i++) {
    const b = { d: near[i * 3], r: near[i * 3 + 1], s: near[i * 3 + 2] }; if (b.r < 0 || b.d > (opt.far || 72) || b.d > b.s * (opt.ratio || .9)) continue;
    const F = refs.owner[b.r], face = refs.faces[F], rp = refs.pts, j = b.r * 4, x = f.pts[i * 4], y = f.pts[i * 4 + 1];
    const s = f.pts[i * 4 + 2] / rp[j + 2], a = (f.pts[i * 4 + 3] - rp[j + 3]) * Math.PI / 180;
    const dx = (face.w / 2 - rp[j]) * s, dy = (face.h / 2 - rp[j + 1]) * s;
    const v = { x, y, rx: rp[j], ry: rp[j + 1], s: Math.log2(s), a, cx: x + dx * Math.cos(a) - dy * Math.sin(a), cy: y + dx * Math.sin(a) + dy * Math.cos(a), w: face.w * s };
    if (!byFace.has(F)) byFace.set(F, []); byFace.get(F).push(v);
  }
  const found = [];
  for (const [F, all] of byFace) {
    let left = all; const face = refs.faces[F];
    for (let round = 0; round < 40 && left.length >= 5; round++) {
      let top = null;
      for (const c of left) {
        const near = left.filter(v => Math.abs(v.s - c.s) < .6 && Math.abs(Math.atan2(Math.sin(v.a - c.a), Math.cos(v.a - c.a))) < .45 && Math.hypot(v.cx - c.cx, v.cy - c.cy) < c.w * .3);
        if (!top || near.length > top.length) top = near;
      }
      if (top.length < 5) break;
      const r = homography(top, face);
      const drop = new Set(r ? r.used : top); left = left.filter(v => !drop.has(v));
      if (!r) continue; const hits = r.used.length, { like, tint, face: F2, swap, clear } = alike(src, r.quad, face, r.used, f);
      // many points agree, or fewer points and the straightened picture also looks like this note
      if (clear && hits >= 6 && like > .3 && tint < 1.9 || (!swap || like > .45) && tint < (hits >= 22 || like > .5 ? 1.65 : 1.25) && (hits >= 22 && like > .2 || hits >= 5 && like > (opt.like || .5) - hits * .012)) found.push({ value: F2.value, year: F2.year, side: F2.side, swap, quad: r.quad, hits, like, tint, hull: r.hull, pts: r.used.map(v => [v.x, v.y]) });
    }
  }
  return found;
}
function judge(found) {
  found.sort((a, b) => b.hits * b.like - a.hits * a.like);
  // Two guesses from the same part of the picture are one note. Fanned notes overlap too, but each shows its own strip.
  const keep = [];
  for (const c of found) if (!keep.some(q => {
    const o = clip(c.quad, q.quad) / Math.min(area(c.quad), area(q.quad)); if (o < .3) return false;
    const m = a => [0, 1].map(i => a.quad.reduce((s, p) => s + p[i] / 4, 0)), [a, b] = [m(c), m(q)], w = Math.hypot(q.quad[0][0] - q.quad[1][0], q.quad[0][1] - q.quad[1][1]);
    return o > .7 && Math.hypot(a[0] - b[0], a[1] - b[1]) < w * .12 || clip(c.hull, q.hull) > .4 * Math.min(area(c.hull), area(q.hull));
  })) keep.push(c);
  return keep;
}
// How much the straightened note resembles the reference, -1..1; parts that are covered pull it down.
const TW = 64, TH = 28;
// With the place of the note known, look again at every feature on it: how many fit each value at exactly that spot?
// The parts all values share count for all of them, the printed number and the portrait only for the right one.
const POP = Uint8Array.from({ length: 65536 }, (_, i) => { let c = 0; while (i) { c += i & 1; i >>= 1; } return c; });
const CELL = 16;
function gridOf(face) {
  if (face.grid) return face.grid; const g = new Map(); for (let r = face.at; r < face.at + face.n; r++) { const k = Math.floor(refs.pts[r * 4 + 1] / CELL) * 1000 + Math.floor(refs.pts[r * 4] / CELL); if (!g.has(k)) g.set(k, []); g.get(k).push(r); } return face.grid = g;
}
const LONG = f => f.w / f.h;   // length in note heights; a bigger value is a longer note
function guided(f, q, faces, from) {
  const H = inverse(q), Q = new Uint16Array(f.desc.buffer, f.desc.byteOffset, f.n * 16), R = refs.d16 || (refs.d16 = new Uint16Array(refs.desc.buffer, refs.desc.byteOffset, refs.desc.length / 2)), out = faces.map(() => 0); if (!H) return out;
  const turn = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]), L0 = LONG(from), P = [];
  for (let i = 0; i < f.n; i++) { const [u, v] = H(f.pts[i * 4], f.pts[i * 4 + 1]); if (u > -.06 && u < 1.06 && v > 0 && v < 1) P.push([i, u * L0, v]); }
  // the print is laid out from the left edge or from the right edge, so try both places for notes of another length
  const tries = faces.map(face => [0, LONG(face) - L0].slice(0, Math.abs(LONG(face) - L0) < .004 ? 1 : 2).map(shift => {
    const g = gridOf(face), z = face.h; let sum = 0;
    const d = P.map(([i, u, v]) => {
      const x = (u + shift) * z, y = v * z, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let b = 99;
      for (let a = cy - 1; a <= cy + 1; a++) for (let c = cx - 1; c <= cx + 1; c++) for (const r of g.get(a * 1000 + c) || []) {
        if (Math.hypot(refs.pts[r * 4] - x, refs.pts[r * 4 + 1] - y) > 13 || Math.cos((f.pts[i * 4 + 3] - refs.pts[r * 4 + 3]) * Math.PI / 180 - turn) < .8) continue;
        let d = 0; for (let k = 0; k < 16; k++) d += POP[Q[i * 16 + k] ^ R[r * 16 + k]]; if (d < b) b = d;
      } if (b < 76) sum += 76 - b; return b;
    }); return { d, sum };
  }).reduce((a, b) => b.sum > a.sum ? b : a));
  P.forEach((_, i) => { let a = 0, second = 99; tries.forEach((t, j) => { if (t.d[i] < tries[a].d[i]) a = j; }); tries.forEach((t, j) => { if (j !== a && t.d[i] < second) second = t.d[i]; }); const b = tries[a].d[i]; if (b < 76) out[a] += Math.min(1, Math.max(0, second - b - 4) / 24); });   // only what tells the values apart
  return out;
}
function inverse(q) {   // picture → 0..1 on the note
  return scope(k => { const a = k(cv.matFromArray(4, 1, cv.CV_32FC2, q.flat())), b = k(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, 1, 0, 1, 1, 0, 1])), m = k(cv.getPerspectiveTransform(a, b)), h = Array.from(m.data64F); return (x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }; });
}
function alike(src, q, face, used, feat) {
  return scope((k, M) => {
    const a = k(cv.matFromArray(4, 1, cv.CV_32FC2, q.flat())), b = k(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, TW * 3, 0, TW * 3, TH * 3, 0, TH * 3])), H = k(cv.getPerspectiveTransform(a, b)), w = M(), c = M(), s = M(), lab = M();
    cv.warpPerspective(src, w, H, new cv.Size(TW * 3, TH * 3), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(0, 0, 0, 0)); cv.resize(w, c, new cv.Size(TW, TH), 0, 0, cv.INTER_AREA); cv.cvtColor(c, s, cv.COLOR_RGBA2GRAY); cv.cvtColor(c, lab, cv.COLOR_RGBA2RGB); cv.cvtColor(lab, lab, cv.COLOR_RGB2Lab);
    // strips, so a note that is half covered is judged by the half that shows
    const n = 8, ncc = (f, c) => { let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, m = 0; for (let y = 0; y < TH; y++) for (let x = c * 8; x < c * 8 + 8; x++) { const p = s.data[y * TW + x], r = f.t[y * TW + x]; sa += p; sb += r; aa += p * p; bb += r * r; ab += p * r; m++; } const d = Math.sqrt((aa - sa * sa / m) * (bb - sb * sb / m)); return d > 1 ? (ab - sa * sb / m) / d : 0; };
    const seen = new Set(used.map(u => Math.min(n - 1, Math.max(0, Math.floor(u.rx / face.w * n)))));
    // Notes of one series share their layout, so the same shape could be any value: take the one whose print and colour
    // fit best on the recognised strips.
    const F = refs.faces.filter(f => f.side === face.side && f.year === face.year), col = new Map(), look = F.map(f => Array.from({ length: n }, (_, i) => ncc(f, i)));
    for (let i = 0; i < n; i++) { let a = 0, b = 0, m = 0, all = 0; for (let y = 2; y < TH - 2; y++) for (let x = i * 8; x < i * 8 + 8; x++) { const p = y * TW + x; all++; if (c.data[p * 4 + 3] < 250) continue; a += lab.data[p * 3 + 1] - 128; b += lab.data[p * 3 + 2] - 128; m++; } if (m > all * .9) col.set(i, [a / m, b / m]); }
    // besides the recognised strips also those that are in the picture and look like a note of this series
    const wide = [...Array(n).keys()].filter(i => col.has(i) && (seen.has(i) || Math.max(...look.map(l => l[i])) > .45)); if (!wide.length) wide.push(...seen);
    const D = F.map((f, j) => { let l = 0, off = 0; for (const i of wide) { const q = col.get(i); l += look[j][i] / wide.length; off += (q ? Math.min(40, Math.hypot(q[0] - f.tint[i * 2], q[1] - f.tint[i * 2 + 1])) : 20) / wide.length; } return { f, look: l, off, fit: l - off / 45, g: 0 }; }), low = Math.min(...D.map(d => d.off)), me = D.find(d => d.f === face);
    if (used.length < 35 || me.off > low + 8) { const spot = guided(feat, q, F, face); D.forEach((d, j) => { d.g = spot[j]; }); D.sort((x, y) => y.g - x.g); }
    const next = D[1] ? D[1].g : 0;
    // first the print, when it speaks clearly and the colour does not object; otherwise overall likeness and colour
    let clear = D[0].g > 6 && D[0].g > next * 1.6 && D[0].off < low + 12, top = D[0]; if (!clear) { top = D.reduce((a, b) => b.fit > a.fit ? b : a); if (top.fit < me.fit + (used.length >= 22 ? .25 : .06)) top = me; } const pick = top, near = Math.min(...D.filter(d => d !== pick).map(d => d.off), 99);
    const v = Array.from({ length: n }, (_, i) => ncc(pick.f, i)), on = v.filter((_, i) => seen.has(i)), off = v.filter((_, i) => !seen.has(i)).sort((x, y) => y - x);
    while (on.length < 4) on.push(off.shift());
    return { like: on.reduce((s, x) => s + x, 0) / on.length, tint: (pick.off + 4) / (near + 4), face: pick.f, swap: pick !== me, clear };
  });
}
function plane(m) {   // least squares, similarity: turn, size, place
  const n = m.length, c = k => m.reduce((s, v) => s + v[k], 0) / n, rx = c('rx'), ry = c('ry'), x = c('x'), y = c('y'); let a = 0, b = 0, d = 0;
  for (const v of m) { const p = v.rx - rx, q = v.ry - ry; a += p * (v.x - x) + q * (v.y - y); b += p * (v.y - y) - q * (v.x - x); d += p * p + q * q; }
  if (d < 1) return null; a /= d; b /= d; return [a, -b, x - a * rx + b * ry, b, a, y - b * rx - a * ry];
}
function homography(m, face) {
  return scope((k, M) => {
    const a = k(cv.matFromArray(m.length, 1, cv.CV_32FC2, m.flatMap(v => [v.rx, v.ry]))), b = k(cv.matFromArray(m.length, 1, cv.CV_32FC2, m.flatMap(v => [v.x, v.y])));
    const mask = M(), size = 2 ** median(m.map(v => v.s)) * face.w, H = k(cv.findHomography(a, b, cv.RANSAC, Math.max(3, size * .012), mask));
    if (H.empty()) return null;
    const used = m.filter((v, i) => mask.data[i]); if (used.length < 5) return null;
    let q; const span = Math.max(...used.map(v => v.rx)) - Math.min(...used.map(v => v.rx)), cs = [[0, 0], [face.w, 0], [face.w, face.h], [0, face.h]];
    if (span < face.w * .6 || used.length < 12) {   // only a part agrees: a perspective guess would run off, a flat one stays put
      const t = plane(used); if (!t) return null; q = cs.map(([x, y]) => [t[0] * x + t[1] * y + t[2], t[3] * x + t[4] * y + t[5]]);
    } else { const c = k(cv.matFromArray(4, 1, cv.CV_32FC2, cs.flat())), o = M(); cv.perspectiveTransform(c, o, H); q = [0, 1, 2, 3].map(i => [o.data32F[i * 2], o.data32F[i * 2 + 1]]); }
    const L = q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1]));
    const turn = q.map((p, i) => Math.sign(cross(p, q[(i + 1) % 4], q[(i + 2) % 4])));
    const ratio = (L[0] + L[2]) / (L[1] + L[3]) / (face.w / face.h);
    if (turn.some(t => t !== 1) || Math.min(L[0], L[2]) < Math.max(L[0], L[2]) * .45 || Math.min(L[1], L[3]) < Math.max(L[1], L[3]) * .45 || ratio < .4 || ratio > 2.5 || L[0] < 40) return null;
    return { quad: q, used, hull: hull(used.map(v => [v.x, v.y])) };
  });
}

// ---------------------------------------------------------------- coins
function circle(P) {   // least squares
  let x = 0, y = 0; const n = P.length; for (const p of P) { x += p[0] / n; y += p[1] / n; }
  let uu = 0, vv = 0, uv = 0, uz = 0, vz = 0, z = 0; for (const p of P) { const u = p[0] - x, v = p[1] - y, q = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; uz += u * q; vz += v * q; z += q; }
  const d = 2 * (uu * vv - uv * uv) || 1e-9, a = (uz * vv - vz * uv) / d, b = (vz * uu - uz * uv) / d; return [x + a, y + b, Math.sqrt(a * a + b * b + z / n)];
}
function coins(src, opt) {
  return scope((k, M) => {
    const g = grayOf(k, src), w = g.cols, h = g.rows, S = Math.min(w, h), b = M(); cv.medianBlur(g, b, 5);
    const c = M(), r0 = Math.max(9, Math.round(S * .022)), r1 = Math.round(S * .24);
    cv.HoughCircles(b, c, cv.HOUGH_GRADIENT_ALT || 4, 1.5, r0 * 1.7, 240, opt.round || .68, r0, r1);
    const gx = M(), gy = M(); cv.GaussianBlur(g, b, new cv.Size(3, 3), 0); cv.Sobel(b, gx, cv.CV_32F, 1, 0); cv.Sobel(b, gy, cv.CV_32F, 0, 1);
    const X = gx.data32F, Y = gy.data32F, lab = M(), rgb = M(); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB); cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab);
    const list = [];
    for (let i = 0; i < c.cols; i++) {
      // the outer edge all the way round, then the circle that fits it best: gives the diameter within a percent
      let cx = c.data32F[i * 3], cy = c.data32F[i * 3 + 1], r = c.data32F[i * 3 + 2], on = [], score = 0;
      for (let turn = 0; turn < 3; turn++) {
        const E = [], wd = turn ? .07 : .13;
        for (let t = 0; t < 90; t++) {
          const co = Math.cos(t * Math.PI / 45), si = Math.sin(t * Math.PI / 45); let bv = 22, br = 0;
          for (let q = r * (1 - wd); q <= r * (1 + wd); q += .5) { const x = Math.round(cx + co * q), y = Math.round(cy + si * q); if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) break; const p = y * w + x, m = Math.hypot(X[p], Y[p]), v = Math.abs(X[p] * co + Y[p] * si) * (1 + (q / r - 1) * 1.5); if (v > bv && Math.abs(X[p] * co + Y[p] * si) > m * .8) { bv = v; br = q; } }
          if (br) E.push([cx + co * br, cy + si * br]);
        }
        if (E.length < 40) { on = []; break; }
        const f = circle(E); on = E.filter(p => Math.abs(Math.hypot(p[0] - f[0], p[1] - f[1]) - f[2]) < Math.max(1.2, f[2] * .03)); if (on.length < 30) { on = []; break; }
        [cx, cy, r] = circle(on); score = on.length / 90;
      }
      if (!on.length || score < (opt.edge || .55) || r < r0 * .9 || r > r1 * 1.1) continue;
      let n = 0, A = 0, B = 0, L = 0;
      for (let t = 0; t < 60; t++) { const q = r * (.3 + .5 * (t % 5) / 4), x = Math.round(cx + Math.cos(t * .61) * q), y = Math.round(cy + Math.sin(t * .61) * q); if (x < 0 || y < 0 || x >= w || y >= h) continue; const p = (y * w + x) * 3; L += lab.data[p]; A += lab.data[p + 1]; B += lab.data[p + 2]; n++; }
      list.push({ x: cx, y: cy, r, score, L: L / n, a: A / n - 128, b: B / n - 128 });
    }
    list.sort((p, q) => q.score * q.r - p.score * p.r);
    const keep = []; for (const p of list) if (!keep.some(q => Math.hypot(p.x - q.x, p.y - q.y) < Math.max(p.r, q.r) * .8)) keep.push(p);
    return keep;
  });
}

// ---------------------------------------------------------------- small things: stones, seeds, pills, screws
function grain(src, opt) {
  const sens = opt.sens == null ? .5 : opt.sens;
  return scope((k, M) => {
    const w = src.cols, h = src.rows, rgb = M(), lab = M(); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB); cv.GaussianBlur(rgb, rgb, new cv.Size(5, 5), 0); cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab);
    const D = lab.data, tries = [];
    // A: things on a plain surface. The surface is what most of the edge of the picture looks like.
    const band = Math.round(Math.min(w, h) * .06), ring = [[], [], []];
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (x < band || y < band || x >= w - band || y >= h - band) for (let c = 0; c < 3; c++) ring[c].push(D[(y * w + x) * 3 + c]);
    const bg = ring.map(median), diff = k(new cv.Mat(h, w, cv.CV_8UC1));
    for (let i = 0, n = w * h; i < n; i++) { const l = (D[i * 3] - bg[0]) * .8, a = (D[i * 3 + 1] - bg[1]) * 1.6, b = (D[i * 3 + 2] - bg[2]) * 1.6; diff.data[i] = Math.min(255, Math.sqrt(l * l + a * a + b * b) * 1.5); }
    const m1 = M(), o = cv.threshold(diff, m1, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    cv.threshold(diff, m1, Math.max(10, o * (1.45 - sens * .9)), 255, cv.THRESH_BINARY); tries.push(m1);
    // B: things lying against each other. Dark gaps are what separates them.
    const ch = k(new cv.MatVector()); cv.split(lab, ch); const L = k(ch.get(0)), m2 = M(), bl = Math.max(15, Math.round(Math.min(w, h) * .09)) | 1;
    cv.adaptiveThreshold(L, m2, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, bl, (0.5 - sens) * 14 + 2); tries.push(m2);
    const cut = pile(k, M, m1, L, w * h), res = tries.map((m, i) => pieces(k, M, m, lab, opt, i)).filter(r => r.list.length);
    // B again with a softer picture, for bigger things with a rough skin
    if (Math.max(0, ...res.map(r => r.score)) < .45) for (const f of [.008, .02]) { const g = M(), m = M(), z = Math.round(Math.min(w, h) * f) * 2 + 1; cv.GaussianBlur(L, g, new cv.Size(z, z), 0); cv.adaptiveThreshold(g, m, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, Math.round(bl * (1 + f * 60)) | 1, (0.5 - sens) * 14 + 1); const r = pieces(k, M, m, lab, opt, 1); if (r.list.length) res.push(r); }
    // C: a heap on a plain surface: the outline is one lump, the edges inside it tell the pieces apart
    if (cut) { const r = pieces(k, M, cut, lab, opt, 2), a = res.find(q => q.way === 0); if (r.list.length >= 5 && r.cvr < .75) { if (a) a.score *= .3; r.score = Math.max(r.score, .3); res.push(r); } }
    if (!res.length) return { list: [], plain: 0 };
    res.sort((a, b) => b.score - a.score);
    const r = res[0]; r.list = r.list.slice(0, 3000);
    return { list: r.list, plain: r.way === 0 ? 1 : 0, way: r.way, cvr: r.cvr, score: r.score };
  });
}
function pile(k, M, mask, L, all) {
  const cs = k(new cv.MatVector()), hi = M(), m = k(mask.clone()); cv.morphologyEx(m, m, cv.MORPH_OPEN, ell(k, 5)); cv.findContours(m, cs, hi, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  let top = 0, sum = 0, solid = 1; for (let i = 0; i < cs.size(); i++) { const c = cs.get(i), a = cv.contourArea(c); sum += a; if (a > top) { const q = new cv.Mat(); cv.convexHull(c, q); solid = a / Math.max(1, cv.contourArea(q)); q.delete(); top = a; } c.delete(); }
  if (top < all * .04 || top > all * .75 || top < sum * .66 || solid > .93) return null;
  cv.drawContours(m, cs, -1, new cv.Scalar(255), -1);
  const gx = M(), gy = M(), g = M(), g8 = M(), e = M(); cv.Sobel(L, gx, cv.CV_32F, 1, 0); cv.Sobel(L, gy, cv.CV_32F, 0, 1); cv.magnitude(gx, gy, g);
  const v = []; for (let i = 0; i < g.data32F.length; i += 7) if (m.data[i]) v.push(g.data32F[i]); v.sort((a, b) => a - b); const t = Math.max(14, v[Math.floor(v.length * .72)]);
  cv.threshold(g, e, t, 255, cv.THRESH_BINARY); e.convertTo(g8, cv.CV_8U); cv.morphologyEx(g8, g8, cv.MORPH_CLOSE, ell(k, 5)); cv.bitwise_not(g8, g8); cv.bitwise_and(m, g8, m); return m;
}
function pieces(k, M, mask, lab, opt, way) {
  const w = mask.cols, h = mask.rows, e3 = ell(k, 3), e5 = ell(k, 5);
  cv.morphologyEx(mask, mask, cv.MORPH_OPEN, way ? e5 : e3); if (!way) cv.morphologyEx(mask, mask, cv.MORPH_CLOSE, e3);
  // fill holes (the shine on a wet stone)
  const cs = k(new cv.MatVector()), hi = M(); cv.findContours(mask, cs, hi, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  if (!way) cv.drawContours(mask, cs, -1, new cv.Scalar(255), -1);
  const dist = M(), lb = M(), st = M(), ce = M(); cv.distanceTransform(mask, dist, cv.DIST_L2, 3); cv.GaussianBlur(dist, dist, new cv.Size(3, 3), 0);
  const n = cv.connectedComponentsWithStats(mask, lb, st, ce, 8, cv.CV_32S), S = st.data32S, A = i => S[i * 5 + 4], min = Math.max(14, w * h * 1.2e-5);
  const sum = new Float64Array(n * 3), P = lab.data, J = lb.data32S; for (let i = 0, N = w * h; i < N; i++) { const j = J[i] * 3; if (j) { sum[j] += P[i * 3]; sum[j + 1] += P[i * 3 + 1]; sum[j + 2] += P[i * 3 + 2]; } }
  const hull = new Map();
  for (let i = 0; i < cs.size(); i++) { const c = cs.get(i), a = cv.contourArea(c); if (a >= min) { const q = new cv.Mat(); cv.convexHull(c, q); const p = c.data32S, id = lb.data32S[p[1] * w + p[0]]; hull.set(id, a / Math.max(1, cv.contourArea(q))); q.delete(); } c.delete(); }
  const ids = []; for (let i = 1; i < n; i++) if (A(i) >= min) ids.push(i);
  if (!ids.length) return { list: [], score: 0, way };
  const single = ids.filter(i => (hull.get(i) || 0) > .88), base = single.length >= Math.max(3, ids.length * .15) ? single : ids;
  // weighted median: dust must not decide what "one piece" is
  const ar = base.map(A).sort((a, b) => a - b), tot = ar.reduce((a, b) => a + b, 0); let run = 0, one = ar[ar.length >> 1];
  for (const a of ar) { run += a; if (run > tot * (way === 2 ? .5 : .3)) { one = Math.max(one, Math.min(a, one * (way === 2 ? 30 : 4))); break; } }
  if (opt.one) one = opt.one * w * h;
  const lim = one * (opt.small == null ? way === 2 ? .3 : .22 : opt.small), list = [], peaks = peaksOf(k, M, dist, lb, Math.sqrt(one / Math.PI));
  for (const i of ids) {
    const a = A(i); if (a < lim) continue;
    const x = S[i * 5], y = S[i * 5 + 1], bw = S[i * 5 + 2], bh = S[i * 5 + 3], ratio = a / one, p = peaks.get(i) || [];
    if (!way && a > w * h * .5) continue;
    if (way && (a > w * h * .2)) continue;
    let c = 1;
    if (ratio > 1.45 && (hull.get(i) || 0) < .93) { c = p.length; if ((c < ratio * .55 || c > ratio * 1.7) && ratio < 12) c = Math.max(1, Math.round(ratio)); c = Math.max(1, c); }
    const edge = x <= 1 || y <= 1 || x + bw >= w - 1 || y + bh >= h - 1;
    const pts = c === 1 ? [[ce.data64F[i * 2], ce.data64F[i * 2 + 1]]] : c === p.length ? p : spread(lb, i, x, y, bw, bh, c, p);
    for (const q of pts) list.push({ x: q[0], y: q[1], r: Math.sqrt(a / c / Math.PI), area: a / c, edge, ...(c === 1 ? { L: sum[i * 3] / a, a: sum[i * 3 + 1] / a - 128, b: sum[i * 3 + 2] / a - 128 } : colour(lab, q, Math.sqrt(a / c / Math.PI))) });
  }
  // alike pieces that cover a believable part of the picture = the right way of looking
  const s = list.map(p => p.area), mean = s.reduce((a, b) => a + b, 0) / (s.length || 1), cvr = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (s.length || 1)) / (mean || 1);
  const cover = s.reduce((a, b) => a + b, 0) / (w * h), solid = median(ids.map(i => hull.get(i) || 0));
  return { list, way, cvr, score: list.length ? Math.min(1, one / (w * h * 2e-4)) * solid * (1 / (1 + cvr)) * Math.min(1, cover * 12) * (way ? cover < .3 ? .35 : .95 : cover > .75 ? .4 : 1) : 0 };
}
function peaksOf(k, M, dist, lb, r) {
  const big = M(), s = Math.min(61, Math.max(3, Math.round(r * 1.15))) | 1; cv.dilate(dist, big, ell(k, s));
  const d = dist.data32F, b = big.data32F, w = dist.cols, map = new Map(), cell = Math.max(1, r * .8), used = new Map();
  for (let i = 0; i < d.length; i++) if (d[i] > r * .42 && d[i] >= b[i] - 1e-4) {
    const id = lb.data32S[i]; if (!id) continue; const x = i % w, y = (i / w) | 0; let l = map.get(id); if (!l) map.set(id, l = []);
    const X = Math.floor(x / cell), Y = Math.floor(y / cell); let close = false;   // look only at the neighbouring cells
    for (let j = Y - 1; j <= Y + 1 && !close; j++) for (let q = X - 1; q <= X + 1; q++) { const o = used.get(j * 100000 + q); if (o && Math.hypot(o[0] - x, o[1] - y) < cell) { close = true; break; } }
    if (!close) { l.push([x, y]); used.set(Y * 100000 + X, [x, y]); }
  }
  return map;
}
function spread(lb, id, x0, y0, bw, bh, c, seeds) {   // c centres inside one blob (k-means on its pixels)
  const px = [], st = Math.max(1, Math.round(Math.sqrt(bw * bh / 2500))), w = lb.cols;
  for (let y = y0; y < y0 + bh; y += st) for (let x = x0; x < x0 + bw; x += st) if (lb.data32S[y * w + x] === id) px.push([x, y]);
  let m = seeds.slice(0, c).map(p => [...p]); while (m.length < c) { let far = px[0], fd = -1; for (const p of px) { const d = Math.min(...m.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])), 1e9); if (d > fd) { fd = d; far = p; } } m.push([...far]); }
  for (let t = 0; t < 6; t++) { const s = m.map(() => [0, 0, 0]); for (const p of px) { let b = 0, bd = 1e9; m.forEach((q, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; b = i; } }); s[b][0] += p[0]; s[b][1] += p[1]; s[b][2]++; } m = m.map((q, i) => s[i][2] ? [s[i][0] / s[i][2], s[i][1] / s[i][2]] : q); }
  return m;
}
function colour(lab, [x, y], r) {
  const w = lab.cols, h = lab.rows, s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < 24; i++) { const q = r * (.2 + .2 * (i % 4)), X = Math.round(x + Math.cos(i * 1.05) * q), Y = Math.round(y + Math.sin(i * 1.05) * q); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = (Y * w + X) * 3; for (let c = 0; c < 3; c++) s[c] += lab.data[p + c]; n++; }
  return n ? { L: s[0] / n, a: s[1] / n - 128, b: s[2] / n - 128 } : { L: 0, a: 0, b: 0 };
}

// ---------------------------------------------------------------- tiles: the fields between long straight lines
function tile(src, opt) {
  const sens = opt.sens == null ? .5 : opt.sens;
  return scope((k, M) => {
    const g = grayOf(k, src), w = g.cols, h = g.rows, S = Math.min(w, h); cv.GaussianBlur(g, g, new cv.Size(3, 3), 0);
    const kn = k(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(Math.round(S * .022) | 1, Math.round(S * .022) | 1))), len = Math.max(15, Math.round(S * .075)) | 1;
    const lines = [], mid = len >> 1;
    for (let i = 0; i < 16; i++) { const e = k(cv.Mat.zeros(len, len, cv.CV_8UC1)), a = i * Math.PI / 16, dx = Math.round(Math.cos(a) * mid), dy = Math.round(Math.sin(a) * mid); cv.line(e, new cv.Point(mid - dx, mid - dy), new cv.Point(mid + dx, mid + dy), new cv.Scalar(1), 1); lines.push(e); }
    const res = [];
    for (const way of [cv.MORPH_BLACKHAT, cv.MORPH_TOPHAT]) {
      const r = M(), long = k(cv.Mat.zeros(h, w, cv.CV_8UC1)), t = M(); cv.morphologyEx(g, r, way, kn);
      for (const e of lines) { cv.morphologyEx(r, t, cv.MORPH_OPEN, e); cv.max(long, t, long); }
      const net = M(), o = cv.threshold(long, net, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU); cv.threshold(long, net, Math.max(5, o * (1.35 - sens)), 255, cv.THRESH_BINARY);
      cv.dilate(net, net, ell(k, 5));
      const f = M(), lb = M(), st = M(), ce = M(); cv.bitwise_not(net, f);
      const n = cv.connectedComponentsWithStats(f, lb, st, ce, 4, cv.CV_32S), cs = k(new cv.MatVector()), hi = M(), list = []; cv.findContours(f, cs, hi, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
      for (let i = 0; i < cs.size(); i++) {
        const c = cs.get(i), a = cv.contourArea(c), b = cv.boundingRect(c);
        if (a > w * h * .0012) { const q = new cv.Mat(), p = new cv.Mat(); cv.convexHull(c, q); const ha = cv.contourArea(q); cv.approxPolyDP(q, p, .035 * cv.arcLength(q, true), true); const quad = []; for (let j = 0; j < p.rows; j++) quad.push([p.data32S[j * 2], p.data32S[j * 2 + 1]]); q.delete(); p.delete();
          const edge = b.x <= 3 || b.y <= 3 || b.x + b.width >= w - 3 || b.y + b.height >= h - 3, mo = cv.moments(c);
          if (a / ha > .82 && (quad.length === 4 || edge)) list.push({ x: mo.m10 / mo.m00, y: mo.m01 / mo.m00, quad, area: a, edge }); }
        c.delete();
      }
      const full = list.filter(p => !p.edge), md = median((full.length ? full : list).map(p => p.area));
      const good = list.filter(p => p.edge ? p.area > md * .06 : p.area > md * .3 && p.area < md * 4);
      res.push({ list: good, score: good.reduce((s, p) => s + p.area, 0) / (w * h) * Math.min(1, good.length / 4), n });
    }
    res.sort((a, b) => b.score - a.score);
    return res[0].score > .12 ? res[0].list : [];
  });
}

// ---------------------------------------------------------------- "count what looks like this": opt.box = [x, y, w, h]
function same(src, opt) {
  const sens = opt.sens == null ? .5 : opt.sens;
  return scope((k, M) => {
    let [x, y, bw, bh] = opt.box.map(Math.round); x = Math.max(0, x); y = Math.max(0, y); bw = Math.min(bw, src.cols - x); bh = Math.min(bh, src.rows - y);
    const z = Math.min(1, 42 / Math.min(bw, bh), 900 / Math.max(src.cols, src.rows)) , im = M(), small = M(); cv.resize(src, small, new cv.Size(Math.round(src.cols * z), Math.round(src.rows * z)), 0, 0, cv.INTER_AREA); cv.cvtColor(small, im, cv.COLOR_RGBA2RGB);
    const tw = Math.max(8, Math.round(bw * z)), th = Math.max(8, Math.round(bh * z)), tx = Math.min(im.cols - tw, Math.round(x * z)), ty = Math.min(im.rows - th, Math.round(y * z));
    const t0 = k(im.roi(new cv.Rect(Math.max(0, tx), Math.max(0, ty), tw, th))), cut = .78 - sens * .42, all = [];
    for (const rot of [0, 90, 180, 270]) for (const s of [1, .85, 1.18, .72]) {
      if (rot && s === .72) continue;
      const t = M(), r = M(); cv.resize(t0, t, new cv.Size(Math.max(6, Math.round(tw * s)), Math.max(6, Math.round(th * s))), 0, 0, cv.INTER_AREA);
      if (rot) cv.rotate(t, t, rot === 90 ? cv.ROTATE_90_CLOCKWISE : rot === 180 ? cv.ROTATE_180 : cv.ROTATE_90_COUNTERCLOCKWISE);
      if (t.cols >= im.cols || t.rows >= im.rows) continue;
      cv.matchTemplate(im, t, r, cv.TM_CCOEFF_NORMED); const d = r.data32F, W = r.cols, H = r.rows;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = d[j * W + i]; if (v < cut || (i && d[j * W + i - 1] > v) || (i < W - 1 && d[j * W + i + 1] > v) || (j && d[(j - 1) * W + i] > v) || (j < H - 1 && d[(j + 1) * W + i] > v)) continue; all.push({ x: i, y: j, w: t.cols, h: t.rows, v }); }
    }
    all.sort((a, b) => b.v - a.v); const keep = [];
    for (const c of all) { if (keep.length >= 1500) break; if (!keep.some(q => { const ix = Math.min(c.x + c.w, q.x + q.w) - Math.max(c.x, q.x), iy = Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y); return ix > 0 && iy > 0 && ix * iy > .3 * Math.min(c.w * c.h, q.w * q.h); })) keep.push(c); }
    return keep.map(c => ({ box: [c.x / z, c.y / z, c.w / z, c.h / z], score: c.v }));
  });
}

// ---------------------------------------------------------------- rectangles (reference card, paper, door, table top)
function quads(src, opt) {
  return scope((k, M) => {
    const g = grayOf(k, src), w = g.cols, h = g.rows, out = []; cv.GaussianBlur(g, g, new cv.Size(5, 5), 0);
    for (const [lo, hi] of [[30, 90], [60, 180], [12, 40]]) {
      const e = M(), cs = k(new cv.MatVector()), hr = M(); cv.Canny(g, e, lo, hi); cv.dilate(e, e, ell(k, 3)); cv.findContours(e, cs, hr, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
      for (let i = 0; i < cs.size(); i++) {
        const c = cs.get(i), a0 = Math.abs(cv.contourArea(c));
        if (a0 > w * h * ((opt && opt.min) || .0007) && a0 < w * h * .92) { const p = new cv.Mat(); cv.approxPolyDP(c, p, .025 * cv.arcLength(c, true), true);
          if (p.rows === 4 && cv.isContourConvex(p)) { const q = [0, 1, 2, 3].map(j => [p.data32S[j * 2], p.data32S[j * 2 + 1]]), a = area(q); if (a0 / a > .85 && !out.some(o => clip(o, q) > .85 * Math.max(a, area(o)))) out.push(q); } p.delete(); }
        c.delete();
      }
    }
    return out.sort((a, b) => area(b) - area(a)).slice(0, 60);
  });
}
const OPS = { money, coins, grain, tile, same, quads, orb: (s, o) => orb(s, o.n, o.fast) };
