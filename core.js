// Count: names, money, grouping, measuring maths, report pictures, PDF and CSV. No page code here.
(() => {
'use strict';
// Objects365 order (index = class of the detector); 0 is "nothing".
const NAMES = ('|Orang|Sepatu kets|Kursi|Sepatu|Topi|Mobil|Lampu|Kacamata|Botol|Meja kerja|Gelas|Lampu jalan|Lemari/rak|Tas tangan|Gelang|Piring|Bingkai foto|Helm|Buku|Sarung tangan|Kotak|Perahu|Sepatu kulit|Bunga|Bangku|Tanaman pot|Mangkuk|Bendera|Bantal|Sepatu bot|Vas|Mikrofon|Kalung|Cincin|Mobil SUV|Gelas anggur|Ikat pinggang|Monitor/TV|Ransel|Payung|Lampu lalu lintas|Speaker|Jam tangan|Dasi|Tempat sampah|Sandal|Sepeda|Bangku kecil|Ember/tong|Mobil van|Sofa|Sandal tali|Keranjang|Drum|Pulpen/pensil|Bus|Burung|Sepatu hak tinggi|Sepeda motor|Gitar|Karpet|Ponsel|Roti|Kamera|Kaleng|Truk|Kerucut lalu lintas|Simbal|Pelampung|Handuk|Boneka|Lilin|Perahu layar|Laptop|Tenda atap|Kasur|Keran|Tenda|Kuda|Cermin|Stopkontak|Wastafel|Apel|AC|Pisau|Tongkat hoki|Dayung|Mobil pikap|Garpu|Rambu|Balon|Tripod|Anjing|Sendok|Jam dinding|Panci|Sapi|Kue|Meja makan|Domba|Gantungan baju|Papan tulis|Serbet|Ikan|Jeruk|Perlengkapan mandi|Keyboard|Tomat|Lentera|Alat berat|Kipas|Sayuran hijau|Pisang|Sarung bisbol|Pesawat|Mouse|Kereta|Labu|Bola sepak|Papan ski|Koper|Nakas|Teko|Telepon|Troli|Headphone|Mobil sport|Rambu stop|Makanan penutup|Skuter|Kereta bayi|Derek|Remote|Kulkas|Oven|Lemon|Bebek|Tongkat bisbol|CCTV|Kucing|Kendi|Brokoli|Piano|Pizza|Gajah|Skateboard|Papan selancar|Senjata|Sepatu seluncur|Kompor gas|Donat|Dasi kupu-kupu|Wortel|Kloset|Layang-layang|Stroberi|Bola|Sekop|Paprika/cabai|CPU komputer|Tisu toilet|Produk pembersih|Sumpit|Microwave|Merpati|Bola bisbol|Talenan|Meja tamu|Meja samping|Gunting|Spidol|Pai|Tangga|Papan salju|Kue kering|Radiator|Hidran|Bola basket|Zebra|Anggur|Jerapah|Kentang|Sosis|Sepeda roda tiga|Biola|Telur|APAR|Permen|Mobil pemadam|Bola biliar|Adaptor|Bak mandi|Kursi roda|Tongkat golf|Tas kerja|Mentimun|Rokok|Kuas cat|Pir|Truk besar|Hamburger|Penghisap asap|Kabel rol|Penjepit|Raket tenis|Map|Bola rugbi|Earphone|Masker|Ketel|Bola tenis|Kapal|Ayunan|Mesin kopi|Perosotan|Kereta kuda|Bawang|Buncis|Proyektor|Frisbee|Mesin cuci|Ayam|Printer|Semangka|Saksofon|Tisu|Sikat gigi|Es krim|Balon udara|Cello|Kentang goreng|Timbangan|Piala|Kubis|Hot dog|Blender|Persik|Nasi|Dompet|Bola voli|Rusa|Angsa|Selotip|Tablet|Kosmetik|Terompet|Nanas|Bola golf|Ambulans|Meteran parkir|Mangga|Kunci|Gawang lari|Joran|Medali|Seruling|Sikat|Penguin|Megafon|Jagung|Selada|Bawang putih|Angsa putih|Helikopter|Daun bawang|Roti lapis|Kacang|Rambu kecepatan|Kompor induksi|Sapu|Trombon|Plum|Becak|Ikan mas|Kiwi|Router|Kartu remi|Pemanggang roti|Udang|Sushi|Keju|Kertas catatan|Ceri|Tang|CD|Pasta|Palu|Stik biliar|Alpukat|Melon|Termos|Jamur|Obeng|Sabun|Perekam|Beruang|Terung|Penghapus papan|Kelapa|Meteran/penggaris|Babi|Kepala shower|Globe|Keripik|Steik|Rambu penyeberangan|Stapler|Unta|Mobil F1|Delima|Mesin cuci piring|Kepiting|Hoverboard|Bakso|Penanak nasi|Tuba|Kalkulator|Pepaya|Antelop|Burung beo|Anjing laut|Kupu-kupu|Dumbel|Keledai|Singa|Urinoar|Lumba-lumba|Bor listrik|Pengering rambut|Tart telur|Ubur-ubur|Treadmill|Korek api|Jeruk bali|Papan permainan|Pel|Lobak|Bakpao|Sasaran|Terompet Prancis|Lumpia|Monyet|Kelinci|Tempat pensil|Yak|Kubis merah|Teropong|Asparagus|Barbel|Kerang|Mi|Sisir|Pangsit|Tiram|Bet tenis meja|Kuas kosmetik|Gergaji mesin|Penghapus|Lobster|Durian|Okra|Lipstik|Cermin rias|Curling|Tenis meja').split('|');
// Big things other things lie on: left out when they fill the picture.
const SURFACE = new Set([10, 61, 76, 99, 168, 169, 13, 51]);
const COLORS = ['#ff6a1a', '#1fb6ff', '#5fd13a', '#ffc21a', '#e756c8', '#23d3b5', '#9a7bff', '#ff4d5e', '#b7d31f', '#4f8dff', '#ff9ec2', '#c98b52'];
const NOTE_COLORS = { 1000: '#b7d31f', 2000: '#a9b4c2', 5000: '#d9923b', 10000: '#b27bff', 20000: '#3fd07a', 50000: '#2f9bff', 75000: '#ff9ec2', 100000: '#ff4d5e' };
const COIN_COLORS = { 100: '#e756c8', 200: '#23d3b5', 500: '#ffd21a', 1000: '#ff6a1a' };
const COINS = [[100, 23], [1000, 24.15], [200, 25], [500, 27.2]];           // silver coins, by diameter in mm
const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const num = (n, d = 0) => n.toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const poly = q => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
const inQuad = (q, x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };

// ---------- detector boxes: one box per thing
const ov = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; };
function nms(list) {
  const out = [];
  for (const d of [...list].sort((a, b) => b.s - a.s)) {
    const A = d.b[2] * d.b[3];
    if (!out.some(o => { const i = ov(d.b, o.b), B = o.b[2] * o.b[3], u = i / (A + B - i); return u > .72 || (o.c === d.c && (u > .5 || i > .85 * Math.min(A, B) && A < B * 1.6 && A > B * .35)); })) out.push(d);
  }
  return out;
}

// ---------- groups: what the report counts. mark: { g, b:[x,y,w,h] | q:[4 points] | p:[x,y], r }, all 0..1 of the picture
const groupsOf = list => { const gs = [], marks = []; for (const { key, name, color, value, unit, coin, guess, m } of list) { let g = gs.find(x => x.key === key); if (!g) gs.push(g = { id: 'g' + (gs.length + 1), key, name, color, value: value || 0, unit: unit || 'pcs', ...(coin ? { coin, guess: !!guess } : {}) }); marks.push({ ...m, g: g.id }); } return { groups: gs, marks }; };
function fromObjects(dets) {
  const cnt = {}; dets.forEach(d => cnt[d.c] = (cnt[d.c] || 0) + 1);
  const order = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a - b);
  return order.flatMap(c => dets.filter(d => d.c === +c).map(d => ({ key: 'o' + c, name: NAMES[c], color: COLORS[c % COLORS.length], m: { b: d.b } })));
}
// the part of a shape that is inside the picture
const frame = q => { for (const [i, lim, s] of [[0, 0, 1], [0, 1, -1], [1, 0, 1], [1, 1, -1]]) { const o = []; q.forEach((p, j) => { const n = q[(j + 1) % q.length], a = (p[i] - lim) * s, b = (n[i] - lim) * s; if (a >= 0) o.push(p); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); o.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t]); } }); q = o; } return q; };
const fromNotes = (notes, w, h) => [...notes].sort((a, b) => b.value - a.value).map(n => ({ key: 'n' + n.value, name: rp(n.value), color: NOTE_COLORS[n.value] || COLORS[0], value: n.value, unit: 'lembar', m: { q: frame(n.quad.map(p => [p[0] / w, p[1] / h])) } }));
// Size of a note in mm (length differs per value and year), used as a ruler for coins and measuring.
const NOTE_MM = { 2022: { 100000: 151, 50000: 146, 20000: 141, 10000: 136, 5000: 131, 2000: 126, 1000: 121 }, 2016: { 100000: 151, 50000: 149, 20000: 147, 10000: 145, 5000: 143, 2000: 141, 1000: 141 }, 2020: { 75000: 151 } };
const noteSize = n => [(NOTE_MM[n.year] || {})[n.value] || 141, 65];

// Coins: groups of equal diameter. With a note in the picture the diameter is known in mm; without one the values are
// guessed from the ratios between the groups, and a single group stays open ("pilih nominal").
function coinGroups(coins, notes, w, h) {
  if (!coins.length) return [];
  const mm = notes.length ? median(notes.map(n => { const s = noteSize(n), q = n.quad; return (s[0] / ((dist(q[0], q[1]) + dist(q[2], q[3])) / 2) + s[1] / ((dist(q[1], q[2]) + dist(q[3], q[0])) / 2)) / 2; })) : 0;
  // a coin hides the note under it: where the note's own print was recognised there is no coin
  coins = coins.filter(c => notes.reduce((s, n) => s + (n.pts || []).filter(p => Math.hypot(p[0] - c.x, p[1] - c.y) < c.r * .85).length, 0) < 2);
  // round prints on a note are no coins; with a note as ruler, neither is anything far from 23 to 27 mm
  coins = coins.filter(c => mm ? c.r * 2 * mm > 20.5 && c.r * 2 * mm < 30.5 : true);
  const chroma = c => c.b > 14 && c.b > Math.abs(c.a) * 1.1, gs = [];
  for (const gold of [false, true]) {   // a slanted picture spreads the sizes: widen the step until no more kinds than exist
    const l = coins.filter(c => chroma(c) === gold).sort((a, b) => a.r - b.r); let set = [];
    for (let k = 1.02; k < 1.09; k += .008) { set = []; for (const c of l) { const g = set[set.length - 1]; if (g && c.r / median(g.list.map(x => x.r)) <= k) g.list.push(c); else set.push({ gold, list: [c] }); } if (set.length <= 4) break; }
    gs.push(...set);
  }
  gs.forEach(g => g.r = g.list.reduce((s, c) => s + c.r, 0) / g.list.length);
  const silver = gs.filter(g => !g.gold); gs.forEach(g => { if (g.gold) { g.value = 500; g.guess = true; } });
  if (mm) silver.forEach(g => { const d = g.r * 2 * mm, b = [...COINS].sort((a, c) => Math.abs(a[1] - d) - Math.abs(c[1] - d))[0]; if (Math.abs(b[1] - d) < 3) { g.value = b[0]; g.guess = true; } });
  else if (silver.length > 1 && silver.length <= 4) {
    let top = null; const pick = (i, from, used) => {
      if (i === silver.length) { const k = used.map((c, j) => Math.log(silver[j].r / c[1])), m = k.reduce((a, b) => a + b, 0) / k.length, e = k.reduce((a, b) => a + (b - m) ** 2, 0); if (!top || e < top.e) top = { e, used }; return; }
      for (let j = from; j < COINS.length; j++) pick(i + 1, j + 1, [...used, COINS[j]]);
    }; pick(0, 0, []);
    if (top && Math.sqrt(top.e / silver.length) < .03) silver.forEach((g, i) => { g.value = top.used[i][0]; g.guess = true; });
  }
  const tot = {}; return gs.flatMap((g, i) => { const v = g.value || 0, key = v ? 'c' + v : 'c?' + i; tot[key] = 1; return g.list.map(c => ({ key, name: v ? 'Koin ' + rp(v) : 'Koin', color: v ? COIN_COLORS[v] : COLORS[(i + 5) % COLORS.length], value: v, unit: 'keping', coin: true, guess: g.guess, m: { p: [c.x / w, c.y / h], r: c.r / w } })); });
}
// Small things: one group, or several when colour or size clearly falls apart.
function fromGrain(list, w, h, split) {
  const full = list; if (!full.length) return [];
  let lab = full.map(() => 0);
  if (split && full.length > 5) {
    const ma = median(full.map(p => p.area)), F = full.map(p => [p.L / 14, p.a / 7, p.b / 7, Math.log2(p.area / ma) * 1.5]); let best = null;
    for (let k = 2; k <= 4; k++) { const r = kmeans(F, k); if (Math.min(...r.n) < Math.max(2, full.length * .04)) continue; const s = silhouette(F, r); if (s > .7 && (!best || s > best.s + .03)) best = { s, l: r.l }; }
    if (best) lab = best.l;
  }
  const order = [...new Set(lab)].sort((a, b) => lab.filter(x => x === b).length - lab.filter(x => x === a).length);
  return order.flatMap((g, i) => full.filter((p, j) => lab[j] === g).map(p => ({ key: 'b' + i, name: order.length > 1 ? 'Jenis ' + 'ABCD'[i] : 'Benda', color: COLORS[i], m: { p: [p.x / w, p.y / h], r: p.r / w } })));
}
function kmeans(F, k) {
  const D = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0), c = [F[0]]; while (c.length < k) { let f = F[0], fd = -1; for (const p of F) { const d = Math.min(...c.map(q => D(p, q))); if (d > fd) { fd = d; f = p; } } c.push(f); }
  let l = [], n = []; for (let t = 0; t < 12; t++) { l = F.map(p => { let b = 0, bd = 1e9; c.forEach((q, i) => { const d = D(p, q); if (d < bd) { bd = d; b = i; } }); return b; }); n = c.map((_, i) => l.filter(x => x === i).length); c.forEach((q, i) => { if (n[i]) c[i] = q.map((_, d) => F.reduce((s, p, j) => s + (l[j] === i ? p[d] : 0), 0) / n[i]); }); }
  return { l, n, c, D };
}
const silhouette = (F, r) => { let s = 0; F.forEach((p, i) => { const d = r.c.map(q => Math.sqrt(r.D(p, q))), a = d[r.l[i]], b = Math.min(...d.filter((_, j) => j !== r.l[i])); s += (b - a) / Math.max(a, b, 1e-6); }); return s / F.length; };
const fromTiles = (list, w, h) => [...list].sort((a, b) => a.edge - b.edge).map(t => ({ key: t.edge ? 'te' : 't', name: t.edge ? 'Ubin terpotong tepi foto' : 'Ubin utuh', color: t.edge ? COLORS[1] : COLORS[0], m: { q: t.quad.map(p => [p[0] / w, p[1] / h]), p: [t.x / w, t.y / h] } }));
const fromSame = (list, w, h) => list.map(s => ({ key: 's', name: 'Benda serupa', color: COLORS[0], m: { b: [s.box[0] / w, s.box[1] / h, s.box[2] / w, s.box[3] / h] } }));

function tally(it) {
  const rows = it.groups.map(g => { const n = it.marks.filter(m => m.g === g.id).length; return { ...g, n, sum: n * (g.value || 0) }; }).filter(r => r.n || r.keep);
  const on = rows.filter(r => !r.off);
  return { rows, n: on.reduce((s, r) => s + r.n, 0), money: on.reduce((s, r) => s + r.sum, 0), open: on.some(r => r.coin && !r.value) };
}

// "8 lembar, 3 keping"
function pieces(t) { const by = new Map(); for (const r of t.rows) if (!r.off) by.set(r.unit || 'pcs', (by.get(r.unit || 'pcs') || 0) + r.n); return [...by].map(([u, n]) => num(n) + ' ' + u).join(', '); }

// ---------- measuring on a photo: the reference gives picture → millimetres on its plane
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; if (Math.abs(A[i][i]) < 1e-12) return null; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
function homog(from, to) { const A = [], b = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }); const h = solve(A, b); return h && [...h, 1]; }
const apply = (H, [x, y]) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
// Length : width of a flat rectangle seen at an angle. f = focal length of a usual phone camera, in picture lengths.
function aspectOf(q, w, h) {
  const f = .77 * Math.max(w, h), H = homog([[0, 0], [1, 0], [1, 1], [0, 1]], q); if (!H) return 0;
  const len = i => Math.hypot((H[i] - w / 2 * H[i + 6]) / f, (H[i + 3] - h / 2 * H[i + 6]) / f, H[i + 6]), a = len(0), b = len(1); return Math.max(a, b) / Math.min(a, b);
}
// Corners may be given in any order and the card may lie on its side: long side of the picture = long side of the card.
function refH(quad, mm) {
  const c = [0, 1].map(i => quad.reduce((s, p) => s + p[i], 0) / 4), q = [...quad].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  const a = dist(q[0], q[1]) + dist(q[2], q[3]), b = dist(q[1], q[2]) + dist(q[3], q[0]), [W, H] = (a >= b) === (mm[0] >= mm[1]) ? mm : [mm[1], mm[0]];
  return homog(q, [[0, 0], [W, 0], [W, H], [0, H]]);
}
function sizeOf(m, H) {   // mm
  const p = m.p.map(x => apply(H, x));
  if (m.type === 'line') return { len: dist(p[0], p[1]) };
  return { w: (dist(p[0], p[1]) + dist(p[2], p[3])) / 2, h: (dist(p[1], p[2]) + dist(p[3], p[0])) / 2, area: poly(p) };
}
// How far off the answer can be when every placed point is e pixels wrong.
function margin(m, quad, mm, off) { const e = off / 8;   // small steps, then scaled: a far object must not blow up
  const H = refH(quad, mm); if (!H) return 0; const main = s => s.len != null ? [s.len] : [s.w, s.h], base = main(sizeOf(m, H)), sum = base.map(() => 0);
  const add = s => main(s).forEach((v, i) => sum[i] += (v - base[i]) ** 2 / 2);
  quad.forEach((_, i) => [[e, 0], [0, e]].forEach(d => { const G = refH(quad.map((p, j) => j === i ? [p[0] + d[0], p[1] + d[1]] : p), mm); G && add(sizeOf(m, G)); }));
  m.p.forEach((_, i) => [[e, 0], [0, e]].forEach(d => add(sizeOf({ ...m, p: m.p.map((p, j) => j === i ? [p[0] + d[0], p[1] + d[1]] : p) }, H))));
  return Math.max(...sum.map(Math.sqrt)) * 8;
}
const cm = mm => mm >= 10000 ? num(mm / 1000, 2) + ' m' : mm >= 1000 ? num(mm / 10, 1) + ' cm' : mm >= 100 ? num(mm / 10, 1) + ' cm' : num(mm / 10, 2) + ' cm';
const m2 = a => a >= 1e5 ? num(a / 1e6, a >= 1e7 ? 2 : 3) + ' m²' : num(a / 100, 1) + ' cm²';
const sizeText = m => !m.size ? '' : m.size.len != null ? cm(m.size.len) : cm(m.size.w) + ' × ' + cm(m.size.h);
const errText = e => e ? '± ' + (e < 10 ? num(e, 1) + ' mm' : num(e / 10, 1) + ' cm') : '';

// ---------- measuring with the motion sensor: the direction the camera looks, in a room with z up
function look(al, be, ga) {
  const r = Math.PI / 180, a = al * r, b = be * r, g = ga * r, cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  // R = Rz(alpha) Rx(beta) Ry(gamma), columns = the phone's x, y, z axes in the room
  const x = [cA * cG - sA * sB * sG, sA * cG + cA * sB * sG, -cB * sG], y = [-sA * cB, cA * cB, sB], z = [cA * sG + sA * sB * cG, sA * sG - cA * sB * cG, cB * cG];
  return { x, y, dir: z.map(v => -v) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Point looked at: on a level surface `at` mm above the floor, or on the upright wall through `base`. Camera = (0,0,h).
function hitLevel(d, h, at) { const t = (at - h) / d[2]; return t > 0 && t < 3e4 ? [d[0] * t, d[1] * t, at] : null; }
function hitWall(d, h, base) { const R = Math.hypot(base[0], base[1]), n = [base[0] / R, base[1] / R, 0], c = dot(d, n); if (c < .12) return null; const t = R / c; return [d[0] * t, d[1] * t, h + d[2] * t]; }
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

window.CT = { NAMES, SURFACE, COLORS, COINS, rp, num, median, dist, poly, inQuad, nms, groupsOf, fromObjects, fromNotes, noteSize, coinGroups, fromGrain, fromTiles, fromSame, tally, pieces, homog, apply, aspectOf, refH, sizeOf, margin, cm, m2, sizeText, errText, look, hitLevel, hitWall, d3, dot };
})();
