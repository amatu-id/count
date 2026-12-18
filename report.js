// Count: draws the marks, the side panel, and makes the JPG / PNG / PDF / CSV files. Everything at the full size of the photo.
(() => {
'use strict';
const C = window.CT, FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,Arial,sans-serif', INK = '#16130f';
const dateText = t => new Date(t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const dark = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 < 120; };

// P = [0..1, 0..1] → pixels of the canvas; u = size of one "unit" (text and lines grow with the picture)
function pill(x, text, cx, cy, u, bg, fg, box) {   // box: the photo on the canvas, a label never hangs over its edge
  x.font = `700 ${12 * u}px ${FONT}`; const w = x.measureText(text).width + 12 * u, h = 19 * u;
  if (box) { const g = 3 * u, [a, b] = box; cx = Math.max(Math.min(a[0], b[0]) + w / 2 + g, Math.min(Math.max(a[0], b[0]) - w / 2 - g, cx)); cy = Math.max(Math.min(a[1], b[1]) + h / 2 + g, Math.min(Math.max(a[1], b[1]) - h / 2 - g, cy)); }
  x.fillStyle = bg; x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, 5 * u); x.fill();
  x.fillStyle = fg || (dark(bg) ? '#fff' : INK); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cx, cy + .5 * u);
}
function path(x, q) { x.beginPath(); q.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); }
function marks(x, it, P, u, opt = {}) {
  const by = new Map(it.groups.map(g => [g.id, { ...g, i: 0 }])), many = it.marks.length > 60, box = [P([0, 0]), P([1, 1])], W = Math.abs(box[1][0] - box[0][0]);
  x.save(); x.lineJoin = 'round';
  const labels = [];
  it.marks.forEach((m, k) => {
    const g = by.get(m.g); if (!g) return; const n = ++g.i; if (g.off) return;
    const hot = opt.hot === k, col = g.color, lw = (many ? 1.6 : 2.6) * u * (hot ? 1.8 : 1);
    let c, r;
    if (m.q || m.b) {
      const q = (m.q || [[m.b[0], m.b[1]], [m.b[0] + m.b[2], m.b[1]], [m.b[0] + m.b[2], m.b[1] + m.b[3]], [m.b[0], m.b[1] + m.b[3]]]).map(P);
      path(x, q); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = lw + 2 * u; x.stroke(); x.fillStyle = col + '22'; x.fill(); x.strokeStyle = col; x.lineWidth = lw; x.stroke();
      c = m.p ? P(m.p) : [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length]; r = Math.sqrt(C.poly(q)) / 2;
    } else {
      c = P(m.p); r = Math.max(3 * u, (m.r || .008) * W); x.beginPath(); x.arc(c[0], c[1], r * .92, 0, 7);
      x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = lw + 1.6 * u; x.stroke(); x.strokeStyle = col; x.lineWidth = lw; x.stroke();
    }
    labels.push(() => {
      if (g.value && m.q) return pill(x, C.num(g.value / 1000) + ' rb', c[0], c[1], u * Math.min(1.2, Math.max(.7, r / 34 / u)), col, null, box);
      if (r < 5.5 * u) { x.beginPath(); x.arc(c[0], c[1], 2 * u, 0, 7); x.fillStyle = col; x.fill(); return; }
      const t = String(n), z = Math.min(1, r / 11 / u) * u; pill(x, t, c[0], c[1], z, col, null, box);
    });
  });
  labels.forEach(f => f()); x.restore();
}
function measures(x, it, P, u, opt = {}) {
  x.save(); x.lineJoin = x.lineCap = 'round';
  if (it.ref && it.ref.quad) { path(x, it.ref.quad.map(P)); x.setLineDash([7 * u, 6 * u]); x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.stroke(); x.setLineDash([]); }
  const box = [P([0, 0]), P([1, 1])];
  (it.sizes || []).forEach((m, k) => {
    if (!m.p) return; const p = m.p.map(P), col = m.color || C.COLORS[k % C.COLORS.length];
    const draw = (w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); p.forEach((a, i) => i ? x.lineTo(...a) : x.moveTo(...a)); if (m.type === 'rect') x.closePath(); x.stroke(); };
    draw(5.5 * u, 'rgba(0,0,0,.5)'); draw(3 * u, col);
    p.forEach(a => { x.beginPath(); x.arc(a[0], a[1], 4.5 * u, 0, 7); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = col; x.lineWidth = 2.4 * u; x.stroke(); });
    if (!m.size) return; const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (m.type === 'line') { const q = mid(p[0], p[1]); pill(x, C.cm(m.size.len), q[0], q[1], u * 1.15, col, null, box); }
    else { const a = mid(p[0], p[1]), b = mid(p[1], p[2]); pill(x, C.cm(m.size.w), a[0], a[1], u * 1.1, col, null, box); pill(x, C.cm(m.size.h), b[0], b[1], u * 1.1, col, null, box); const c = p.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0]); if (m.name) pill(x, m.name, c[0], c[1], u, '#16130f', '#fff', box); }
  });
  x.restore();
}
function overlay(x, it, P, u, opt) { if (it.kind === 'size') measures(x, it, P, u, opt); else marks(x, it, P, u, opt); }

// rows of the table: [colour, name, amount, value]; last = total
const ROUGH = 'Benda bertumpuk atau berdempetan. Jumlah ini perkiraan.';
function table(it) {
  if (it.kind === 'size') return { head: ['Benda', 'Ukuran'], rows: (it.sizes || []).filter(m => m.size).map((m, k) => ({ color: m.color || C.COLORS[k % C.COLORS.length], name: m.name || 'Ukuran ' + (k + 1), amount: C.sizeText(m), sub: [m.size.area ? 'Luas ' + C.m2(m.size.area) : '', C.errText(m.err)].filter(Boolean).join(', ') })), total: null,
    foot: it.how || '' };
  const t = C.tally(it), money = t.rows.some(r => !r.off && (r.value || r.unit === 'lembar' || r.unit === 'keping'));
  return { head: money ? ['Nominal', 'Jumlah', 'Nilai'] : ['Benda', 'Jumlah'], rows: t.rows.filter(r => !r.off).map(r => ({ color: r.color, name: r.name, amount: C.num(r.n) + ' ' + r.unit, value: money ? (r.value ? C.rp(r.sum) : r.coin ? 'pilih nominal' : '') : '' })),
    total: { name: 'Total', amount: money ? C.pieces(t) : C.num(t.n) + ' pcs', value: money ? C.rp(t.money) : '' }, foot: it.rough ? ROUGH : '' };
}
const cut = (x, s, w) => { if (x.measureText(s).width <= w) return s; while (s && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
// The result panel. Returns the height it needs; draws when x is given a real canvas.
function panel(x, it, X, Y, W, H, u, dry) {
  const t = table(it), p = 22 * u, money = t.head.length > 2; let y = Y + p;
  const font = (w, s) => x.font = `${w} ${s * u}px ${FONT}`, txt = (s, a, b, al, c) => { if (dry) return; x.fillStyle = c || INK; x.textAlign = al || 'left'; x.textBaseline = 'alphabetic'; x.fillText(s, a, b); };
  if (!dry) { x.fillStyle = '#fff'; x.fillRect(X, Y, W, H); x.fillStyle = '#ff6a1a'; x.fillRect(X, Y, W, 6 * u); }
  font(750, 23); y += 22 * u; txt(cut(x, it.title || 'Laporan', W - p * 2), X + p, y);
  font(400, 12.5); y += 20 * u; txt(dateText(it.at), X + p, y, 'left', '#6b645b'); y += 18 * u;
  if (t.total) { const big = money ? t.total.value : C.num(C.tally(it).n); let s = 50; font(800, s); while (x.measureText(big).width > W - p * 2 && s > 14) font(800, --s); y += s * .86 * u + 6 * u; txt(big, X + p, y); font(500, 13.5); y += 20 * u; txt(money ? t.total.amount + ' uang' : 'pcs, semua benda', X + p, y, 'left', '#6b645b'); y += 12 * u; }
  font(600, 12); y += 18 * u; txt(t.head[0], X + p, y, 'left', '#6b645b'); txt(t.head[1], money ? X + W - p - 118 * u : X + W - p, y, 'right', '#6b645b'); if (money) txt(t.head[2], X + W - p, y, 'right', '#6b645b'); y += 8 * u;
  const rule = a => { if (!dry) { x.fillStyle = INK; x.fillRect(X + p, y, W - p * 2, a * u); } };
  rule(1.5);
  for (const r of t.rows) {
    const h = (r.sub ? 46 : 31) * u, b = y + 20.5 * u; if (!dry) { x.fillStyle = r.color; x.beginPath(); x.roundRect(X + p, y + 10 * u, 12 * u, 12 * u, 3 * u); x.fill(); }
    font(650, 14.5); const aw = money ? 0 : x.measureText(r.amount).width; txt(r.amount, money ? X + W - p - 118 * u : X + W - p, b, 'right'); if (money) txt(r.value, X + W - p, b, 'right');
    font(500, 14.5); txt(cut(x, r.name, money ? W - p * 2 - 225 * u : W - p * 2 - 30 * u - aw), X + p + 20 * u, b); if (r.sub) { font(400, 12); txt(cut(x, r.sub, W - p * 2 - 20 * u), X + p + 20 * u, b + 16 * u, 'left', '#6b645b'); }
    y += h; if (!dry) { x.fillStyle = '#e4dfd8'; x.fillRect(X + p, y, W - p * 2, u); }
  }
  if (t.total) { rule(1.5); font(750, 15); y += 22 * u; txt('Total', X + p, y); txt(t.total.amount, money ? X + W - p - 118 * u : X + W - p, y, 'right'); if (money) txt(t.total.value, X + W - p, y, 'right'); y += 8 * u; }
  for (const s of [t.foot, it.note].filter(Boolean)) { font(400, 12.5); y += 8 * u; let line = ''; for (const w of String(s).split(/\s+/)) { if (x.measureText(line + ' ' + w).width > W - p * 2 && line) { y += 17 * u; txt(line, X + p, y, 'left', '#453f37'); line = w; } else line = line ? line + ' ' + w : w; } y += 17 * u; txt(line, X + p, y, 'left', '#453f37'); }
  return y + p - Y;
}
// Phones refuse canvases above about 16.7 million pixels (iOS); elsewhere 60 million is safe.
const LIMIT = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 16.5e6 : 60e6;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const unit = (w, h) => Math.max(w, h) / 900;
function photo(it, img, withMarks) {
  const w = it.w, h = it.h, k = Math.min(1, Math.sqrt(LIMIT / (w * h))), c = canvas(w * k, h * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  if (withMarks) overlay(x, it, p => [p[0] * c.width, p[1] * c.height], unit(c.width, c.height)); return c;
}
function sheet(it) {   // result on its own
  const probe = canvas(8, 8).getContext('2d'), u = 3.2, W = 440 * u, H = panel(probe, it, 0, 0, W, 0, u, true), k = Math.min(1, Math.sqrt(LIMIT / (W * H)), 16000 / H), c = canvas(W * k, H * k); panel(c.getContext('2d'), it, 0, 0, W * k, H * k, u * k); return c;
}
function side(it, img, withMarks) {   // photo and result next to each other
  const probe = canvas(8, 8).getContext('2d'), w = it.w, h = it.h; let u = h / 620, W = 400 * u;
  if (W > w * .9) { W = w * .9; u = W / 400; } if (W < w * .3) { W = w * .3; u = W / 400; }
  for (let i = 0; i < 60 && panel(probe, it, 0, 0, W, 0, u, true) > h; i++) u *= .96;   // long lists: smaller text, same panel
  const k = Math.min(1, Math.sqrt(LIMIT / ((w + W) * h))), c = canvas((w + W) * k, h * k), x = c.getContext('2d'), pw = Math.round(w * k);
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, pw, c.height); if (withMarks) { x.save(); x.beginPath(); x.rect(0, 0, pw, c.height); x.clip(); overlay(x, it, p => [p[0] * pw, p[1] * c.height], unit(pw, c.height)); x.restore(); }
  panel(x, it, pw, 0, c.width - pw, c.height, u * k); return c;
}
const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('Gambar terlalu besar untuk perangkat ini')), type, q));

// ---------- PDF (A4): real text, the photo as it is (JPEG)
const W1252 = { '€': 128, '…': 133, '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149 };
const pdfStr = s => '(' + [...String(s)].map(c => { const n = W1252[c] || c.codePointAt(0); return n > 255 ? '?' : n < 32 ? ' ' : /[()\\]/.test(c) ? '\\' + c : n > 126 ? '\\' + n.toString(8).padStart(3, '0') : c; }).join('') + ')';
async function pdf(it, img, opt) {
  const jc = photo(it, img, opt.marks), jpg = new Uint8Array(await (await blob(jc, 'image/jpeg', .94)).arrayBuffer()), mx = canvas(8, 8).getContext('2d');
  const wid = (s, z, b) => { mx.font = `${b ? 'bold ' : ''}${z}px Helvetica,Arial,sans-serif`; return mx.measureText(s).width; }, t = table(it), money = t.head.length > 2, pages = [];
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255).toFixed(3)).join(' '); };
  const page = (w, h) => { const p = { w, h, s: [] }; pages.push(p); p.text = (s, x, y, z, b, c, al) => { const X = al === 'r' ? x - wid(s, z, b) : x; p.s.push(`BT /F${b ? 2 : 1} ${z} Tf ${rgb(c || INK)} rg 1 0 0 1 ${X.toFixed(2)} ${(h - y).toFixed(2)} Tm ${pdfStr(s)} Tj ET`); }; p.rect = (x, y, a, b, c) => p.s.push(`${rgb(c)} rg ${x.toFixed(2)} ${(h - y - b).toFixed(2)} ${a.toFixed(2)} ${b.toFixed(2)} re f`); p.img = (x, y, a, b) => p.s.push(`q ${a.toFixed(2)} 0 0 ${b.toFixed(2)} ${x.toFixed(2)} ${(h - y - b).toFixed(2)} cm /I Do Q`); return p; };
  const fitI = (x, y, w, h) => { const k = Math.min(w / jc.width, h / jc.height), a = jc.width * k, b = jc.height * k; return [x + (w - a) / 2, y, a, b]; };
  const clipT = (s, z, b, w) => { if (wid(s, z, b) <= w) return s; while (s && wid(s + '…', z, b) > w) s = s.slice(0, -1); return s + '…'; };
  const M = 36, sideBy = opt.layout === 'side', land = jc.width >= jc.height;
  let p = sideBy ? page(842, 595) : page(...(land ? [842, 595] : [595, 842])), tx, tw, ty;
  if (sideBy) { const iw = land ? 480 : 340; p.img(...fitI(M, M, iw, 595 - M * 2)); tx = M + iw + 22; tw = 842 - M - tx; ty = M; }
  else { p.text(clipT(it.title || 'Laporan', 16, 1, p.w - M * 2), M, M + 12, 16, 1); p.text(dateText(it.at), M, M + 28, 9.5, 0, '#6b645b'); p.img(...fitI(M, M + 42, p.w - M * 2, p.h - M * 2 - 42)); p = page(595, 842); tx = M; tw = 595 - M * 2; ty = M; }
  p.rect(tx, ty, tw, 3, '#ff6a1a'); let y = ty + 26; p.text(clipT(it.title || 'Laporan', 17, 1, tw), tx, y, 17, 1); y += 16; p.text(dateText(it.at), tx, y, 9, 0, '#6b645b');
  const num = money ? tx + tw - Math.min(96, tw * .34) : tx + tw;
  if (t.total) { const big = money ? t.total.value : t.total.amount; let z = 32; while (wid(big, z, 1) > tw && z > 10) z--; y += z + 8; p.text(big, tx, y, z, 1); if (money) { y += 15; p.text(t.total.amount + ' uang', tx, y, 10, 0, '#6b645b'); } }
  const head = () => { y += 24; p.text(t.head[0], tx, y, 9, 1, '#6b645b'); p.text(t.head[1], num, y, 9, 1, '#6b645b', 'r'); if (money) p.text(t.head[2], tx + tw, y, 9, 1, '#6b645b', 'r'); y += 6; p.rect(tx, y, tw, 1, INK); };
  const room = n => { if (y + n > p.h - M) { p = page(595, 842); tx = M; tw = 595 - M * 2; y = M; } };
  head();
  for (const r of t.rows) { room(34); p.rect(tx, y + 7, 8, 8, r.color); p.text(clipT(r.name, 10.5, 0, (money ? num - tx - 70 : tw - 24 - wid(r.amount, 10.5, 1))), tx + 14, y + 15, 10.5); p.text(r.amount, num, y + 15, 10.5, 1, INK, 'r'); if (money) p.text(r.value, tx + tw, y + 15, 10.5, 1, INK, 'r'); y += 22; if (r.sub) { p.text(clipT(r.sub, 8.5, 0, tw - 14), tx + 14, y + 4, 8.5, 0, '#6b645b'); y += 10; } p.rect(tx, y, tw, .5, '#e4dfd8'); }
  if (t.total) { room(26); p.rect(tx, y, tw, 1, INK); y += 17; p.text('Total', tx, y, 11, 1); p.text(t.total.amount, num, y, 11, 1, INK, 'r'); if (money) p.text(t.total.value, tx + tw, y, 11, 1, INK, 'r'); }
  for (const s of [t.foot, it.note].filter(Boolean)) { y += 12; let line = ''; const out = l => { room(14); y += 12; p.text(l, tx, y, 9, 0, '#453f37'); }; for (const w of String(s).split(/\s+/)) { if (line && wid(line + ' ' + w, 9, 0) > tw) { out(line); line = w; } else line = line ? line + ' ' + w : w; } out(line); }
  // file
  const enc = new TextEncoder(), parts = [], off = []; let at = 0; const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); at += b.length; }, obj = (n, f) => { off[n] = at; put(n + ' 0 obj\n'); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); const kids = pages.map((_, i) => 6 + i * 2);
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${kids.map(k => k + ' 0 R').join(' ')}]>>`));
  obj(3, () => put('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>')); obj(4, () => put('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'));
  obj(5, () => { put(`<</Type/XObject/Subtype/Image/Width ${jc.width}/Height ${jc.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); put(jpg); put('\nendstream'); });
  pages.forEach((q, i) => { const s = q.s.join('\n'); obj(kids[i], () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${q.w} ${q.h}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<</I 5 0 R>>>>/Contents ${kids[i] + 1} 0 R>>`)); obj(kids[i] + 1, () => put(`<</Length ${s.length}>>\nstream\n${s}\nendstream`)); });
  const n = off.length, x0 = at; put(`xref\n0 ${n}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${n}/Root 1 0 R>>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
function csv(it) {
  // a cell that starts like a formula is kept as text
  const q = s => { s = String(s == null ? '' : s); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, L = [[it.title || 'Laporan'], [dateText(it.at)], []];
  if (it.kind === 'size') { L.push(['Benda', 'Panjang/lebar (cm)', 'Tinggi (cm)', 'Luas (m2)', 'Selisih (cm)']); (it.sizes || []).filter(m => m.size).forEach((m, k) => L.push([m.name || 'Ukuran ' + (k + 1), ((m.size.len ?? m.size.w) / 10).toFixed(2).replace('.', ','), m.size.h != null ? (m.size.h / 10).toFixed(2).replace('.', ',') : '', m.size.area ? (m.size.area / 1e6).toFixed(4).replace('.', ',') : '', m.err ? (m.err / 10).toFixed(2).replace('.', ',') : ''])); }
  else { const t = C.tally(it), money = t.rows.some(r => r.value); L.push(money ? ['Nama', 'Jumlah', 'Satuan', 'Nominal', 'Nilai'] : ['Nama', 'Jumlah', 'Satuan']); t.rows.filter(r => !r.off).forEach(r => L.push(money ? [r.name, r.n, r.unit, r.value, r.sum] : [r.name, r.n, r.unit])); L.push(money ? ['Total', t.n, '', '', t.money] : ['Total', t.n, 'pcs']); }
  if (it.note) L.push([], ['Catatan', it.note]);
  return new Blob(['\ufeff' + L.map(r => r.map(v => typeof v === 'number' ? v : q(v)).join(';')).join('\r\n')], { type: 'text/csv' });
}
window.CR = { overlay, marks, measures, photo, sheet, side, pdf, csv, blob, dateText, pill, unit, table };
})();
