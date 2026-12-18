(() => {
'use strict';
const $ = id => document.getElementById(id), C = window.CT, R = window.CR;
const stage = $('stage'), view = $('view'), video = $('video'), marks = $('marks'), pc = $('pc');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const use = n => `<svg><use href="#i-${n}"/></svg>`;
const phone = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), apple = phone && !/Android/.test(navigator.userAgent);
const narrow = matchMedia('(max-width:860px)'), pause = ms => new Promise(r => setTimeout(r, ms)), canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

// ---------- settings follow the account, the chosen camera stays on this device
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const P = { mode: 'auto', how: 'foto', sens: {}, res: 'tajam', layout: 'side', marks: true, ref: 'kartu', mm: [85.6, 54], eye: 1400, table: 750, plane: 'lantai', ...jget('count.prefs', {}) };
const keep = () => { try { localStorage.setItem('count.prefs', JSON.stringify(P)); } catch { } };
const CAM = 'pt.count.cam';

let toastT, undo = null;
function toast(msg, onUndo) {
  const t = $('toast'); t.firstElementChild.textContent = msg; undo = onUndo || null; t.lastElementChild.textContent = 'Urungkan'; t.lastElementChild.hidden = !undo;
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); undo = null; }, undo ? 5000 : 2600);
}
$('toast').lastElementChild.onclick = () => { const f = undo; $('toast').classList.remove('on'); undo = null; f && f(); };

// ---------- the two engines
function engine(url, opt, onNote) {
  let w = null, n = 0; const wait = new Map();
  const stop = m => { console.error('[count]', url, m); if (w) w.terminate(); w = null; for (const f of wait.values()) f[1](Error(m)); wait.clear(); };
  return (o, tr) => {
    if (!w) { w = new Worker(url, opt); w.onmessage = e => { const d = e.data; if (d.id == null) return onNote && onNote(d); const f = wait.get(d.id); if (!f) return; wait.delete(d.id); d.error ? f[1](Error(d.error)) : f[0](d); }; w.onerror = e => stop(e.message || 'mesin gagal dimuat'); }
    return new Promise((a, b) => { const id = ++n; wait.set(id, [a, b]); w.postMessage({ id, ...o }, tr || []); });
  };
}
let loadPart = 0, detReady = false;
const cvq = engine('cv.worker.js?v=1'), detq = engine('det.worker.js?v=1', { type: 'module' }, d => { if (d.load != null) { loadPart = d.load; if (!detReady && P.mode === 'auto' && !inSize() && !editing()) tip(`Menyiapkan pengenal benda, ${Math.round(d.load * 100)}%`, 4000); } if (d.ep) detEp = d.ep; });
let detEp = '';
const bits = c => { const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); return { buf: d.data.buffer, w: c.width, h: c.height }; };
const cvrun = async (op, c, opt) => { const q = bits(c); return (await cvq({ op, opt, ...q }, [q.buf])).out; };
async function detect(get, min, deep) {
  const one = async (x, y, w, h) => { const q = bits(get.box(x, y, w, h, 640, 640)), r = await detq({ op: 'run', buf: q.buf, min }, [q.buf]); detReady = true; detEp = r.ep; return r.out.map(d => ({ ...d, b: [x + d.b[0] * w, y + d.b[1] * h, d.b[2] * w, d.b[3] * h] })); };
  let all = await one(0, 0, 1, 1);
  if (deep && detEp === 'webgpu') for (const [x, y] of [[0, 0], [.4, 0], [0, .4], [.4, .4]]) {   // closer looks find small things
    const s = .6, l = await one(x, y, s, s), e = .008;
    all = all.concat(l.filter(d => !(x > 0 && d.b[0] < x + e || y > 0 && d.b[1] < y + e || x + s < 1 && d.b[0] + d.b[2] > x + s - e || y + s < 1 && d.b[1] + d.b[3] > y + s - e)));
  }
  return C.nms(all);
}

// ---------- counting one picture. get(max) = the picture at that size; get.box = a part of it
const S = m => P.sens[m] == null ? .5 : P.sens[m];
const rough = r => r.list.length > 4 && (r.way !== 0 || r.cvr > .8);   // a heap: pieces hide each other, so say it is an estimate
async function analyse(get, mode, o = {}) {
  const live = o.live, sens = o.sens == null ? S(mode) : o.sens;
  if (mode === 'butir') { const c = get(live ? 800 : 1400), r = await cvrun('grain', c, { sens }); return { ...C.groupsOf(C.fromGrain(r.list, c.width, c.height, !live)), rough: rough(r) }; }
  if (mode === 'ubin') { const c = get(live ? 640 : 1280); return C.groupsOf(C.fromTiles(await cvrun('tile', c, { sens }), c.width, c.height)); }
  if (mode === 'contoh') { if (!o.box) return { groups: [], marks: [] }; const c = get(1400), b = o.box; return C.groupsOf(C.fromSame(await cvrun('same', c, { sens, box: [b[0] * c.width, b[1] * c.height, b[2] * c.width, b[3] * c.height] }), c.width, c.height)); }
  const c = get(live ? 1440 : 1700), money = cvrun('money', c, { n: live ? 4500 : 6000, scales: live ? [1] : [1, .78], like: .5 + (.5 - sens) * .3 });
  if (mode === 'uang') { const n = await money, k = await cvrun('coins', c, { edge: .55 + (.5 - sens) * .3 }); return C.groupsOf([...C.fromNotes(n, c.width, c.height), ...C.coinGroups(k, n, c.width, c.height)]); }
  const [n, d0] = await Promise.all([money, detect(get, .62 - sens * .4, !live)]);
  const inNote = d => n.some(q => C.inQuad(q.quad, (d.b[0] + d.b[2] / 2) * c.width, (d.b[1] + d.b[3] / 2) * c.height));
  const d = d0.filter(d => !(C.SURFACE.has(d.c) && d.b[2] * d.b[3] > .3) && d.b[2] * d.b[3] < .97 && !inNote(d));
  if (!n.length && !d.length) {
    const g = get(live ? 800 : 1400), r = await cvrun('grain', g, { sens: .5 });
    if (r.list.length > 2 && r.score > .45 && r.list.length < 2500) return { ...C.groupsOf(C.fromGrain(r.list, g.width, g.height, !live)), small: true, rough: rough(r) };
  }
  return C.groupsOf([...C.fromNotes(n, c.width, c.height), ...C.fromObjects(d)]);
}
const picture = (src, sx, sy, sw, sh) => {
  const made = new Map(), draw = (c, ...a) => { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, ...a, 0, 0, c.width, c.height); return c; };
  const get = max => { const k = Math.min(1, max / Math.max(sw, sh)), key = Math.round(k * 1e4); if (!made.has(key)) made.set(key, draw(canvas(sw * k, sh * k), sx, sy, sw, sh)); return made.get(key); };
  get.box = (x, y, w, h, W, H) => draw(canvas(W, H), sx + x * sw, sy + y * sh, w * sw, h * sh); return get;
};

// ---------- camera
let stream = null, track = null, cams = [], opening = null, on = false;
const inSize = () => document.body.dataset.view === 'size', editing = () => !$('edit').hidden;
const shouldRun = () => on && !(inSize() && P.how === 'ar') && !document.hidden && !editing() && !arOn && !(narrow.matches && document.body.dataset.view === 'hist');
const CAM_ERR = { NotAllowedError: 'Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi.', NotFoundError: 'Kamera tidak ditemukan. Foto dari galeri tetap bisa dihitung.', NotReadableError: 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.' };
function showStart(msg, btn) { if (msg) $('startMsg').textContent = msg; if (btn) $('startBtn').textContent = btn; $('start').hidden = false; tip(''); }
const ask = v => { const s = P.res === 'hemat' ? [1920, 1080] : [3840, 2160]; return navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: s[0] }, height: { ideal: s[1] }, ...v } }); };
const byId = id => ({ deviceId: { exact: id } }), back = { facingMode: { ideal: 'environment' } };
async function openCam() {
  const saved = localStorage.getItem(CAM); let s;
  try { s = await ask(saved ? byId(saved) : back); } catch (e) { if (!saved || e.name === 'NotAllowedError') throw e; localStorage.removeItem(CAM); s = await ask(back); }
  cams = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && d.deviceId);
  return s;
}
async function sync() {
  if (!shouldRun()) return stopCam();
  if (stream || opening) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { on = false; return showStart('Browser ini tidak memberi akses kamera. Buka di Safari atau Chrome terbaru, atau pilih foto dari galeri.', 'Coba lagi'); }
  $('startBtn').disabled = true; opening = openCam();
  try {
    const s = await opening; opening = null;
    if (!shouldRun()) return s.getTracks().forEach(t => t.stop());
    stream = s; track = s.getVideoTracks()[0]; track.addEventListener('ended', () => { if (stream === s) { stopCam(); sync(); } });
    video.srcObject = s; await video.play().catch(() => { }); if (stream !== s) return;
    const set = track.getSettings(), front = set.facingMode === 'user' || (!set.facingMode && /facetime|front|integrated|built-?in|user/i.test(track.label));
    view.classList.toggle('mirror', front);
    const c = track.getCapabilities ? track.getCapabilities() : {}; $('tTorch').hidden = !c.torch; $('tTorch').setAttribute('aria-pressed', 'false'); $('tFlip').hidden = cams.length < 2;
    if (c.focusMode && c.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
    $('start').hidden = true; paintMode(); loop(); draw3d();
  } catch (e) { opening = null; on = false; console.warn('[count] kamera', e.name, e.message); showStart(CAM_ERR[e.name] || 'Kamera gagal dinyalakan. Coba lagi, atau pilih foto dari galeri.', 'Coba lagi'); }
  finally { $('startBtn').disabled = false; }
}
function stopCam() { if (stream) { const s = stream; stream = track = null; s.getTracks().forEach(t => t.stop()); video.srcObject = null; } clearMarks(); $('live').hidden = true; if (on && !editing()) paintMode(); }
$('startBtn').onclick = () => { on = true; warm(); sensorAsk(); if (inSize() && P.how === 'ar') return startAR(); sync(); };
$('tTorch').onclick = () => { if (!track) return; const b = $('tTorch'), v = b.getAttribute('aria-pressed') !== 'true'; track.applyConstraints({ advanced: [{ torch: v }] }).then(() => b.setAttribute('aria-pressed', v)).catch(() => toast('Lampu tidak bisa dinyalakan')); };
$('tFlip').onclick = () => { if (!track || cams.length < 2) return; const i = cams.findIndex(c => c.deviceId === track.getSettings().deviceId), n = cams[(i + 1) % cams.length]; localStorage.setItem(CAM, n.deviceId); toast(n.label || 'Kamera berikutnya'); stopCam(); sync(); };
let warmed = false;
function warm() { if (warmed) return; warmed = true; cvq({ op: 'warm', opt: { refs: 1 } }).catch(() => { warmed = false; }); if (P.mode === 'auto' && !inSize()) detq({ op: 'warm' }).then(() => { detReady = true; tip(''); }).catch(() => { warmed = false; }); }
// the part of the picture that is on screen (object-fit: cover)
function region() { const vw = video.videoWidth, vh = video.videoHeight, W = stage.clientWidth, H = stage.clientHeight, k = Math.max(W / vw, H / vh), w = W / k, h = H / k; return [(vw - w) / 2, (vh - h) / 2, w, h]; }

// ---------- live counting
let looping = false, tipT = 0; const seen = [];
function tip(s, ms) { const h = $('hint'); h.hidden = !s; h.textContent = s || ''; clearTimeout(tipT); if (s && ms) tipT = setTimeout(() => { h.hidden = true; baseTip(); }, ms); }
function baseTip() {
  if (!stream) return;
  if (inSize()) return P.how === 'gerak' ? tip3d() : tip('Letakkan kartu, kertas A4, atau uang di samping benda pada bidang yang sama, lalu foto');
  if (P.mode === 'contoh') return tip('Ambil foto, lalu tandai satu benda sebagai contoh');
  tip('');
}
async function loop() {
  if (looping) return; looping = true; let fails = 0;
  try {
    while (stream && shouldRun() && !inSize() && P.mode !== 'contoh') {
      if (video.readyState < 2 || !video.videoWidth || snapping) { await pause(80); continue; }
      const mode = P.mode, t0 = performance.now();
      try {
        const r = await analyse(picture(grabFrame(1440), ...full), mode, { live: true }); fails = 0;
        if (!stream || inSize() || P.mode !== mode || snapping) continue; showLive(r, mode);
      } catch (e) { console.warn('[count] langsung', e); if (++fails > 2) { tip('Mesin hitung gagal dimuat. Periksa koneksi internet, lalu buka ulang halaman ini.'); warmed = false; break; } await pause(600); }
      await pause(Math.max(30, Math.min(900, (performance.now() - t0) * .35)));   // leaves the phone room to breathe
    }
  } finally { looping = false; }
}
// one still frame, so that all engines look at the same moment
let full = [0, 0, 1, 1]; const held = canvas(2, 2);
function grabFrame(max) { const r = region(), k = Math.min(1, max / Math.max(r[2], r[3])); held.width = Math.round(r[2] * k); held.height = Math.round(r[3] * k); const x = held.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(video, ...r, 0, 0, held.width, held.height); full = [0, 0, held.width, held.height]; return held; }
function fitMarks() { const d = Math.min(2, devicePixelRatio || 1), w = Math.round(stage.clientWidth * d), h = Math.round(stage.clientHeight * d); if (marks.width !== w || marks.height !== h) { marks.width = w; marks.height = h; } const x = marks.getContext('2d'); x.clearRect(0, 0, w, h); return [x, w, h, d]; }
const clearMarks = () => fitMarks();
let looks = [], shown = null;
function showLive(r, mode) {
  const [x, w, h, d] = fitMarks(), flip = view.classList.contains('mirror'); R.marks(x, { kind: 'count', ...r }, p => [(flip ? 1 - p[0] : p[0]) * w, p[1] * h], d);
  const t = C.tally(r), money = t.rows.some(q => q.value), el = $('live');
  // The number only changes when a second look agrees with it, so it does not jump while the hand moves.
  const sig = mode + t.rows.map(q => q.name + q.n).join(), now = performance.now(), sure = looks.includes(sig); looks = [sig, ...looks].slice(0, 2);
  if (!sure && shown && shown.mode === mode && now - shown.at < 1800 && !el.hidden) return; shown = { mode, at: now };
  el.hidden = !t.n; if (!t.n) return;
  const rows = t.rows.slice(0, 7), big = money ? C.rp(t.money) : C.num(t.n);
  el.innerHTML = `<b>${big}</b><small>${money ? C.pieces(t) : t.rows.length > 1 ? 'benda, ' + t.rows.length + ' jenis' : r.rough ? 'pcs, perkiraan' : 'pcs'}</small><ul>${rows.map(q => `<li><i style="background:${q.color}"></i><span>${esc(q.name)}</span><em>${C.num(q.n)}</em></li>`).join('')}</ul>${t.rows.length > 7 ? `<small>dan ${t.rows.length - 7} jenis lain</small>` : ''}`;
}

// ---------- modes under the camera
const MODES = { count: [['auto', 'Otomatis'], ['uang', 'Uang'], ['butir', 'Butiran'], ['ubin', 'Ubin'], ['contoh', 'Contoh']], size: [['foto', 'Foto + acuan'], ['gerak', 'Sensor gerak'], ['ar', 'AR']] };
const START = { count: ['Arahkan, lalu terhitung', 'Uang, botol, batu, biji-bijian, ubin, dan benda lain dihitung langsung di perangkat ini. Gambar tidak dikirim ke mana pun.'],
  foto: ['Ukur dari foto', 'Letakkan KTP, kartu ATM, kertas A4, atau uang kertas di samping benda. Ukurannya dipakai sebagai penggaris.'],
  gerak: ['Ukur dengan sensor gerak', 'Bidik ujung benda dengan tanda silang. Jarak dihitung dari kemiringan HP dan tinggi HP dari lantai.'],
  ar: ['Ukur dengan AR', 'Taruh titik langsung di ruangan. Untuk HP Android yang mendukung ARCore; sensor kedalaman dipakai bila ada.'] };
const MODE_TIP = { uang: 'Rupiah kertas emisi 2016 dan 2022, dan koin', butir: 'Sebarkan di alas polos agar hitungannya tepat', ubin: 'Ambil dari depan, nat terlihat jelas' };
function paintMode() {
  const size = inSize(), cur = size ? P.how : P.mode, list = MODES[size ? 'size' : 'count'].filter(m => m[0] !== 'ar' || phone || arCan);
  $('modes').innerHTML = list.map(m => `<button type="button" role="radio" aria-checked="${m[0] === cur}" data-m="${m[0]}">${m[1]}</button>`).join('');
  const s = START[size ? P.how : 'count']; $('startTitle').textContent = s[0]; if (!/ditolak|gagal|tidak/.test($('startMsg').textContent) || on) $('startMsg').textContent = s[1]; $('startBtn').textContent = size && P.how === 'ar' ? 'Mulai AR' : 'Nyalakan kamera';
  if (size && P.how === 'ar') $('startBtn').disabled = false;
  $('start').hidden = !!stream; $('cross').hidden = !(size && P.how === 'gerak' && stream); $('live').hidden = true;
  const snap = $('snap'); snap.disabled = !stream; snap.setAttribute('aria-label', size && P.how === 'gerak' ? 'Taruh titik' : 'Ambil foto');
  const q = $('sense');
  if (size && P.how === 'gerak') q.innerHTML = `<label>Bidang <select id="plane" style="background:#1c1b1a;color:#fff;border:1px solid #56514a;border-radius:8px;height:34px">${[['lantai', 'Lantai'], ['meja', 'Atas meja'], ['dinding', 'Dinding']].map(o => `<option value="${o[0]}"${o[0] === P.plane ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label><label>Tinggi HP <input id="eye" type="number" inputmode="numeric" min="20" max="300" value="${Math.round(P.eye / 10)}" aria-label="Tinggi HP dari lantai, cm"> cm</label>${P.plane === 'meja' ? `<label>Meja <input id="tbl" type="number" inputmode="numeric" min="1" max="250" value="${Math.round(P.table / 10)}" aria-label="Tinggi meja, cm"> cm</label>` : ''}`;
  else if (!size && P.mode !== 'contoh') q.innerHTML = `<label>Kepekaan <input id="sens" type="range" min="0" max="1" step="0.05" value="${S(P.mode)}" aria-label="Kepekaan"></label>`;
  else q.innerHTML = '';
  q.style.flexWrap = 'wrap'; if (stream) { const t = !size && MODE_TIP[P.mode]; t ? tip(t, 4500) : baseTip(); }
}
$('modes').onclick = e => { const m = e.target.dataset.m; if (!m) return; if (inSize()) P.how = m; else P.mode = m; keep(); pts3 = []; base3 = null; clearMarks(); if (m === 'auto' && on) { warmed = false; warm(); } if (m === 'gerak') sensorAsk(); if (m === 'ar' && stream) { stopCam(); } paintMode(); if (m !== 'ar' && on) sync(); loop(); draw3d(); };
$('sense').addEventListener('input', e => { if (e.target.id === 'sens') { P.sens[P.mode] = +e.target.value; keep(); } });
$('sense').addEventListener('change', e => { const v = +e.target.value * 10; if (e.target.id === 'eye' && v > 0) P.eye = v; if (e.target.id === 'tbl' && v > 0) P.table = v; if (e.target.id === 'plane') { P.plane = e.target.value; pts3 = []; base3 = null; paintMode(); } keep(); });
function go(v) {
  document.body.dataset.view = v; document.querySelectorAll('#tabs button').forEach(b => b.dataset.go === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (v !== 'hist') { clearMarks(); paintMode(); } if (on) sensorAsk(); sync(); loop(); draw3d();
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go === 'hist' && !narrow.matches) { $('list').scrollTop = 0; return; } go(b.dataset.go); };

// ---------- taking the picture
let snapping = false;
const sharp = c => { const s = canvas(320, 320 * c.height / c.width), x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, s.width, s.height); const d = x.getImageData(0, 0, s.width, s.height).data; let q = 0; for (let i = 4; i < d.length - 4 - s.width * 4; i += 4) { const a = d[i + 1] * 2 - d[i + 5] - d[i + 1 + s.width * 4]; q += a * a; } return q; };
async function still() {
  const r = region();
  if (P.res === 'maks' && window.ImageCapture && track) try {   // the whole sensor, cut to what was on screen
    const b = await createImageBitmap(await Promise.race([new ImageCapture(track).takePhoto(), pause(5000).then(() => { throw Error('lama'); })])), want = r[2] / r[3], land = b.width > b.height === video.videoWidth > video.videoHeight;
    if (land) { const w = Math.min(b.width, b.height * want), h = w / want, c = canvas(w, h); c.getContext('2d').drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, c.width, c.height); if (c.width * c.height > r[2] * r[3]) return c; }
  } catch (e) { console.warn('[count] foto sensor', e); }
  let best = null, bq = -1;   // the sharpest of three frames
  for (let i = 0; i < 3 && stream; i++) { const c = canvas(r[2], r[3]), x = c.getContext('2d'); x.drawImage(video, ...r, 0, 0, c.width, c.height); const q = sharp(c); if (q > bq) { bq = q; best = c; } if (i < 2) await pause(70); }
  return best;
}
$('snap').onclick = async () => {
  if (!stream || snapping || !video.videoWidth) return;
  if (inSize() && P.how === 'gerak') return put3d();
  snapping = true; $('snap').disabled = true; if (navigator.vibrate) try { navigator.vibrate(25); } catch { }
  try { const c = await still(); if (c) await take(c, inSize() ? 'size' : 'count'); } finally { snapping = false; $('snap').disabled = !stream; }
};
const TITLE = { auto: 'Hitung benda', uang: 'Hitung uang', butir: 'Hitung butiran', ubin: 'Hitung ubin', contoh: 'Hitung benda serupa', foto: 'Ukuran benda', gerak: 'Ukuran benda', ar: 'Ukuran benda' };
const newItem = (c, kind, how) => ({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), kind, mode: how, title: TITLE[how], w: c.width, h: c.height, groups: [], marks: [], sizes: [], note: '' });
async function take(c, kind, extra) {
  const it = { ...newItem(c, kind, kind === 'size' ? 'foto' : P.mode), ...extra };
  it.img = await R.blob(c, 'image/jpeg', .95); it.thumb = thumb(c);
  await open(it, c, true);
}
const thumb = c => { const k = 160 / Math.min(c.width, c.height), t = canvas(160, 160); t.getContext('2d').drawImage(c, (160 - c.width * k) / 2, (160 - c.height * k) / 2, c.width * k, c.height * k); return t.toDataURL('image/jpeg', .72); };
async function fromFile(f) {
  let b; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { try { const i = new Image(), u = URL.createObjectURL(f); i.src = u; await i.decode(); b = i; setTimeout(() => URL.revokeObjectURL(u), 5000); } catch { return toast('Itu bukan gambar yang bisa dibuka'); } }
  const w = b.width || b.naturalWidth, h = b.height || b.naturalHeight, k = Math.min(1, 5000 / Math.max(w, h), Math.sqrt((apple ? 16e6 : 24e6) / (w * h))), c = canvas(w * k, h * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  await take(c, inSize() ? 'size' : 'count');
}
$('pick').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromFile(f); };
addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])].find(x => x.type.startsWith('image/')); if (f && !editing()) { e.preventDefault(); fromFile(f); } });
const hasFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragover', e => { if (hasFile(e)) { e.preventDefault(); $('drop').hidden = editing(); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', e => { if (!hasFile(e)) return; e.preventDefault(); $('drop').hidden = true; const f = e.dataTransfer.files[0]; if (f && !editing()) fromFile(f); });

// ---------- storage: IndexedDB, carried to the other devices by amatu.js
let dbp = null;
const db = () => dbp = dbp || new Promise((ok, no) => { const r = indexedDB.open('amatu-count', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => { dbp = null; no(r.error); }; });
const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('items', mode), q = f(t.objectStore('items')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || Error('gagal')); }); };
let saveT = 0, saving = null;
function save(now) { clearTimeout(saveT); const it = cur; if (!it) return; const f = () => { it.upd = Date.now(); saving = tx('readwrite', s => s.put({ ...it })).then(renderList).catch(e => { console.error('[count] simpan', e); toast('Belum tersimpan: penyimpanan perangkat penuh. Unduh laporannya dulu.'); }); return saving; }; if (now) return f(); saveT = setTimeout(f, 450); }
let items = [];
async function renderList() {
  try { items = (await tx('readonly', s => s.getAll())).sort((a, b) => b.at - a.at); } catch (e) { console.warn('[count] daftar', e); }
  const day = t => { const d = new Date(t), n = new Date(), a = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return a <= 0 ? 'Hari ini' : a === 1 ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  let last = ''; $('list').innerHTML = items.map(i => { const d = day(i.at), h = d !== last ? `<h3>${d}</h3>` : ''; last = d; const s = summary(i); return `${h}<button type="button" class="row" data-id="${esc(i.id)}"><img src="${esc(i.thumb || '')}" alt=""><span><b>${esc(i.title)}</b><small>${esc(s.sub)}</small></span><strong>${esc(s.main)}</strong></button>`; }).join('') || '<p class="empty">Belum ada laporan. Setiap foto yang dihitung atau diukur tersimpan di sini.</p>';
  const l = items[0], b = $('last'); b.disabled = !l; b.innerHTML = (l && l.thumb ? `<img src="${esc(l.thumb)}" alt="">` : use('report')) + 'Terakhir';
}
function summary(i) {
  const c = new Date(i.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (i.kind === 'size') { const m = (i.sizes || []).filter(m => m.size); return { main: m.length === 1 ? C.sizeText(m[0]) : m.length ? m.length + ' ukuran' : '', sub: [c, ...m.map(x => x.name).filter(Boolean)].join(' · ') }; }
  const t = C.tally(i), money = t.rows.some(r => r.value); return { main: money ? C.rp(t.money) : C.num(t.n) + ' pcs', sub: [c, ...t.rows.slice(0, 3).map(r => r.name + ' ' + C.num(r.n))].join(' · ') };
}
$('list').onclick = e => { const b = e.target.closest('.row'); if (b) openSaved(b.dataset.id); };
$('last').onclick = () => items[0] && openSaved(items[0].id);
async function openSaved(id) { const it = await tx('readonly', s => s.get(id)); if (!it) return renderList(); try { const b = await createImageBitmap(it.img), c = canvas(it.w, it.h); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); await open(it, c, false); } catch (e) { console.error(e); toast('Fotonya belum selesai diunduh dari akun. Coba lagi sebentar.'); } }
addEventListener('amatu:change', e => { if ((e.detail && e.detail.keys || []).some(k => k === 'db:amatu-count')) renderList(); if (!editing()) Object.assign(P, jget('count.prefs', {})); });

// ---------- one result: picture on the left, list on the right
let cur = null, img = null, V = { k: 1, x: 0, y: 0 }, tool = 'pan', act = null, draft = null, drag = null, sample = null;
const TOOLS = { count: [['pan', 'hand', 'Geser'], ['add', 'plus', 'Tambah'], ['del', 'x', 'Hapus'], ['sample', 'rect', 'Contoh']], size: [['pan', 'hand', 'Geser'], ['ref', 'card', 'Acuan'], ['line', 'line', 'Garis'], ['rect', 'rect', 'Kotak']] };
async function open(it, c, fresh) {
  cur = it; img = c; draft = drag = sample = null; act = it.groups[0] && it.groups[0].id; tool = 'pan'; $('eTitle').value = it.title;
  if ($('edit').hidden) { $('edit').hidden = false; history.pushState({ edit: 1 }, ''); } stopCam(); fitView(); side(); tools();
  if (!fresh) return;
  if (it.kind === 'count') { if (it.mode === 'contoh') { setTool('sample'); save(true); } else await recount(); }
  else if (it.mode === 'foto') await findRef(); else { save(true); }
}
function close() { if (cur) { clearTimeout(saveT); save(true); } cur = img = null; $('edit').hidden = true; sync(); loop(); draw3d(); }
addEventListener('popstate', () => { if ($('dlg').open) $('dlg').close(); if (editing()) close(); });
$('eBack').onclick = () => history.state && history.state.edit ? history.back() : close();
$('eTitle').oninput = e => { cur.title = e.target.value; save(); };
$('eTitle').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('eDel').onclick = async () => { const it = cur; clearTimeout(saveT); cur = null; await saving; await tx('readwrite', s => s.delete(it.id)); $('edit').hidden = true; if (history.state && history.state.edit) history.back(); else sync(); renderList(); sync(); loop(); toast('Laporan dihapus', async () => { await tx('readwrite', s => s.put(it)); renderList(); }); };
const busy = s => { $('busy').hidden = !s; $('busy').lastElementChild.textContent = s || ''; };
async function recount(o = {}) {
  const it = cur, c = img; busy('Menghitung…');
  try {
    const r = await analyse(picture(c, 0, 0, c.width, c.height), o.mode || it.mode, o); if (cur !== it) return;
    it.groups = r.groups; it.marks = r.marks; if (r.rough) it.rough = 1; else delete it.rough; if (o.mode) it.mode = o.mode; if (!it.marks.length && it.mode !== 'contoh') it.empty = true; else delete it.empty; act = it.groups[0] && it.groups[0].id; save(true);
  } catch (e) { console.error('[count] hitung', e); toast('Gagal menghitung. Periksa koneksi internet untuk unduhan pertama, lalu coba lagi.'); save(true); }
  finally { if (cur === it) { busy(''); side(); tools(); paint(); } }
}
// ---- view
function size() { const d = Math.min(3, devicePixelRatio || 1), w = pc.clientWidth, h = pc.clientHeight; if (pc.width !== Math.round(w * d) || pc.height !== Math.round(h * d)) { pc.width = Math.round(w * d); pc.height = Math.round(h * d); } return [w, h, d]; }
function fitView() { const [w, h] = size(); if (!w || !cur) return; const top = 44, bot = 70, k = Math.min(w / cur.w, (h - top - bot) / cur.h); V = { k, x: (w - cur.w * k) / 2, y: top + (h - top - bot - cur.h * k) / 2, fit: k }; paint(); }
const toS = p => [V.x + p[0] * cur.w * V.k, V.y + p[1] * cur.h * V.k], toP = (x, y) => [(x - V.x) / V.k / cur.w, (y - V.y) / V.k / cur.h];
let raf = 0; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintNow(); }); };
function paintNow() {
  if (!cur || !img) return; const [w, h, d] = size(), x = pc.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = V.k * d < 3; x.imageSmoothingQuality = 'high'; x.drawImage(img, V.x, V.y, cur.w * V.k, cur.h * V.k);
  const u = Math.min(1.25, Math.max(.8, Math.min(w, h) / 520)); R.overlay(x, cur, toS, u);
  if (cur.kind === 'size' && cur.ref && tool === 'ref') cur.ref.quad.forEach(p => { const s = toS(p); x.beginPath(); x.arc(s[0], s[1], 11, 0, 7); x.fillStyle = 'rgba(255,106,26,.35)'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#ff6a1a'; x.stroke(); x.beginPath(); x.arc(s[0], s[1], 1.6, 0, 7); x.fillStyle = '#fff'; x.fill(); });
  if (draft) { x.strokeStyle = '#ff6a1a'; x.lineWidth = 3; x.beginPath(); draft.p.map(toS).forEach((s, i) => i ? x.lineTo(...s) : x.moveTo(...s)); x.stroke(); for (const s of draft.p.map(toS)) { x.beginPath(); x.arc(s[0], s[1], 5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.stroke(); } }
  if (sample) { const a = toS(sample[0]), b = toS(sample[1]); x.setLineDash([7, 5]); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); x.setLineDash([]); }
  if (drag && drag.loupe) {   // magnifier, in the corner away from the finger
    const s = toS(drag.at), r = 62, cx = s[0] < w / 2 ? w - r - 12 : r + 12, cy = r + 12, z = Math.max(V.k * 3, 1.5); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = '#000'; x.fill(); x.clip(); x.drawImage(img, cx - drag.at[0] * cur.w * z, cy - drag.at[1] * cur.h * z, cur.w * z, cur.h * z);
    x.strokeStyle = '#ff6a1a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); x.stroke(); x.restore(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke();
  }
}
new ResizeObserver(() => { if (editing()) { const was = V.k === V.fit; was ? fitView() : paint(); } }).observe($('pic'));
new ResizeObserver(() => { if (!stream) clearMarks(); }).observe(stage);
// ---- tools
const HINT = { add: 'Ketuk benda yang terlewat', del: 'Ketuk tanda yang salah', sample: 'Tarik kotak di sekeliling satu benda. Benda yang mirip akan dihitung.', ref: 'Geser keempat titik ke sudut benda acuan', line: 'Ketuk ujung pertama, lalu ujung kedua', rect: 'Ketuk keempat sudut secara berurutan' };
function tools() {
  if (!cur) return; const l = cur.kind === 'size' && cur.mode !== 'foto' ? [] : TOOLS[cur.kind]; $('eTools').hidden = !l.length;
  $('eTools').innerHTML = l.map(t => `<button type="button" data-t="${t[0]}" aria-pressed="${t[0] === tool}">${use(t[1])}${t[2]}</button>`).join(''); $('eHint').textContent = HINT[tool] || ''; pc.classList.toggle('move', tool === 'pan');
}
function setTool(t) { tool = t; draft = sample = null; tools(); paint(); }
$('eTools').onclick = e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.t); };
const px = p => [p[0] * cur.w, p[1] * cur.h];
function near(x, y) {   // a handle under the finger
  if (cur.kind !== 'size' || cur.mode !== 'foto') return null; let top = null, td = 26; const test = (p, o) => { const s = toS(p), d = Math.hypot(s[0] - x, s[1] - y); if (d < td) { td = d; top = o; } };
  if (tool === 'ref') cur.ref.quad.forEach((p, i) => test(p, { list: cur.ref.quad, i })); else if (tool === 'pan') cur.sizes.forEach(m => m.p && m.p.forEach((p, i) => test(p, { list: m.p, i }))); return top;
}
function hitMark(x, y) { let top = -1, td = 1e9; const off = new Set(cur.groups.filter(g => g.off).map(g => g.id)); cur.marks.forEach((m, i) => { if (off.has(m.g)) return; const q = m.q || (m.b && [[m.b[0], m.b[1]], [m.b[0] + m.b[2], m.b[1]], [m.b[0] + m.b[2], m.b[1] + m.b[3]], [m.b[0], m.b[1] + m.b[3]]]), c = toS(m.p || [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length]), d = Math.hypot(c[0] - x, c[1] - y), r = Math.max(22, (m.r || 0) * cur.w * V.k), inn = q && C.inQuad(q.map(toS), x, y); if ((d < r || inn) && d < td) { td = d; top = i; } }); return top; }
const fingers = new Map(); let pinch = null, moved = 0;
const at = e => { const r = pc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const clampP = p => p.map(v => Math.min(1, Math.max(0, v)));
pc.onpointerdown = e => {
  if (!cur || !$('busy').hidden) return; try { pc.setPointerCapture(e.pointerId); } catch { } const [x, y] = at(e); fingers.set(e.pointerId, [x, y]); moved = 0;
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: C.dist(a, b), k: V.k, p: toP((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; drag = sample = null; return; }
  const h = near(x, y);
  if (h) drag = { ...h, loupe: true, at: h.list[h.i], off: [toS(h.list[h.i])[0] - x, toS(h.list[h.i])[1] - y] };
  else if (tool === 'sample') { const p = clampP(toP(x, y)); sample = [p, p]; drag = { sample: true }; }
  else if (tool === 'line' || tool === 'rect') drag = { place: true, loupe: true, at: clampP(toP(x, y)) };
  else drag = { pan: [x - V.x, y - V.y] };
  paint();
};
pc.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return; const [x, y] = at(e), o = fingers.get(e.pointerId); moved += Math.hypot(x - o[0], y - o[1]); fingers.set(e.pointerId, [x, y]);
  if (pinch && fingers.size > 1) { const [a, b] = [...fingers.values()], k = Math.min(V.fit * 24, Math.max(V.fit * .7, pinch.k * C.dist(a, b) / pinch.d)); V.k = k; V.x = (a[0] + b[0]) / 2 - pinch.p[0] * cur.w * k; V.y = (a[1] + b[1]) / 2 - pinch.p[1] * cur.h * k; return paint(); }
  if (!drag) return;
  if (drag.pan) { if (moved > 6) { V.x = x - drag.pan[0]; V.y = y - drag.pan[1]; } }
  else if (drag.sample) sample[1] = clampP(toP(x, y)); else if (drag.place) drag.at = clampP(toP(x, y));
  else { drag.at = drag.list[drag.i] = clampP(toP(x + drag.off[0], y + drag.off[1])); if (cur.kind === 'size') measure(); }
  paint();
};
pc.onpointerup = pc.onpointercancel = e => {
  if (!fingers.has(e.pointerId)) return; const [x, y] = at(e), d = drag; fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = null; drag = null; return paint(); } drag = null;
  if (!d || e.type === 'pointercancel') return paint();
  if (d.list) { side(); save(); }
  else if (d.sample) { const [a, b] = sample, q = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; sample = null; if (q[2] * cur.w < 12 || q[3] * cur.h < 12) toast('Tarik kotak yang lebih besar di sekeliling bendanya'); else { cur.box = q; tool = 'pan'; recount({ mode: 'contoh', box: q }); } }
  else if (d.place) { draft = draft || { p: [] }; draft.p.push(d.at); if (draft.p.length === (tool === 'line' ? 2 : 4)) { cur.sizes.push({ type: tool, p: draft.p, name: '', color: C.COLORS[(cur.sizes.length) % C.COLORS.length] }); draft = null; measure(); side(); save(); } }
  else if (moved < 8 && cur.kind === 'count') tap(x, y);
  paint();
};
function tap(x, y) {
  if (tool === 'del') { const i = hitMark(x, y); if (i < 0) return; const m = cur.marks.splice(i, 1)[0]; side(); save(); toast('Satu tanda dihapus', () => { if (cur) { cur.marks.splice(i, 0, m); side(); save(); paint(); } }); }
  if (tool === 'add') { const p = toP(x, y); if (p.some(v => v < 0 || v > 1)) return; let g = cur.groups.find(g => g.id === act); if (!g) { g = { id: 'g' + Date.now().toString(36), key: 'm', name: 'Benda', color: C.COLORS[0], value: 0, unit: 'pcs' }; cur.groups.push(g); act = g.id; } delete cur.empty; const rs = cur.marks.filter(m => m.g === g.id && m.r).map(m => m.r); cur.marks.push({ g: g.id, p, r: rs.length ? C.median(rs) : .014 }); side(); save(); }
}
pc.addEventListener('wheel', e => { e.preventDefault(); if (!cur) return; const [x, y] = at(e), p = toP(x, y); V.k = Math.min(V.fit * 24, Math.max(V.fit * .7, V.k * Math.exp(-e.deltaY * .0022))); V.x = x - p[0] * cur.w * V.k; V.y = y - p[1] * cur.h * V.k; paint(); }, { passive: false });
pc.ondblclick = () => { if (tool === 'pan') fitView(); };
// ---- measuring on the photo
const REFS = { kartu: ['KTP, SIM, kartu ATM', [85.6, 54]], a4: ['Kertas A4', [297, 210]], f4: ['Kertas F4 / folio', [330, 215]], u100: ['Uang Rp100.000', [151, 65]], u50: ['Uang Rp50.000 (2022)', [146, 65]], k30: ['Keramik 30 × 30 cm', [300, 300]], k40: ['Keramik 40 × 40 cm', [400, 400]], k60: ['Keramik 60 × 60 cm', [600, 600]], uang: ['Uang yang dikenali', null], lain: ['Ukuran lain', null] };
// the same corners again, from the full-size picture
async function finer(get, q, c) {
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]), mx = (Math.max(...xs) - Math.min(...xs)) * .18 + .004, my = (Math.max(...ys) - Math.min(...ys)) * .18 + .004, x = Math.max(0, Math.min(...xs) - mx), y = Math.max(0, Math.min(...ys) - my), w = Math.min(1, Math.max(...xs) + mx) - x, h = Math.min(1, Math.max(...ys) + my) - y, k = Math.min(2, 1200 / Math.max(w * c.width, h * c.height)), W = Math.round(w * c.width * k), H = Math.round(h * c.height * k);
  const l = (await cvrun('quads', get.box(x, y, w, h, W, H), { min: .1 })).map(s => s.map(p => [x + p[0] / W * w, y + p[1] / H * h])); let best = null, bd = .03 * Math.max(w, h) * 4;
  for (const s of l) for (let r = 0; r < 4; r++) for (const t of [s, [...s].reverse()]) { const o = t.map((_, i) => t[(i + r) % 4]), d = o.reduce((a, p, i) => a + C.dist(p, q[i]), 0); if (d < bd) { bd = d; best = o; } }
  return best || q;
}
async function findRef() {
  const it = cur, c = img; busy('Mencari benda acuan…'); let q = null, mm = P.mm, type = P.ref === 'uang' ? 'kartu' : P.ref; if (REFS[type][1]) mm = REFS[type][1];
  try {
    const get = picture(c, 0, 0, c.width, c.height); let g = get(1440), n = (await cvrun('money', g, { n: 5500 }))[0], top = .34;
    if (!n && Math.max(c.width, c.height) > 2000) { g = get(2600); n = (await cvrun('money', g, { n: 9000 }))[0]; }   // a note far away
    if (n) { q = n.quad.map(p => [p[0] / g.width, p[1] / g.height]); type = 'uang'; mm = C.noteSize(n); it.refName = 'uang ' + C.rp(n.value); }
    else {
      g = get(1440); const want = Math.log(Math.max(...mm) / Math.min(...mm)), G = g.width * g.height;
      // the shape that fits best, and of two nested ones the smaller: the card, not the table it lies on
      for (const s of await cvrun('quads', g, {})) { const a = (C.dist(s[0], s[1]) + C.dist(s[2], s[3])) / 2, b = (C.dist(s[1], s[2]) + C.dist(s[3], s[0])) / 2, flat = Math.abs(Math.log(Math.max(a, b) / Math.min(a, b)) - want), tilt = Math.abs(Math.log(C.aspectOf(s, g.width, g.height) || 9) - want), e = Math.min(flat + .04, tilt) + C.poly(s) / G * .6; if (e < top) { top = e; q = s.map(p => [p[0] / g.width, p[1] / g.height]); } }
      if (q) q = await finer(get, q, c);
    }
    if (q) q = q.map(clampP);
  } catch (e) { console.warn('[count] acuan', e); }
  if (cur !== it) return; const found = !!q;
  if (!q) { const w = .3, h = w * cur.w / cur.h / (mm[0] / mm[1]); q = [[.35, .5 - h / 2], [.65, .5 - h / 2], [.65, .5 + h / 2], [.35, .5 + h / 2]]; }
  it.ref = { type, mm, quad: q }; busy(''); setTool('ref'); measure(); side(); save(true);
  toast(type === 'uang' ? `${it.refName[0].toUpperCase() + it.refName.slice(1)} dikenali sebagai acuan` : found ? 'Periksa keempat titik acuan, lalu pilih Garis atau Kotak' : 'Geser keempat titik ke sudut benda acuan');
}
function measure() {
  if (!cur || cur.mode !== 'foto' || !cur.ref) return; const q = cur.ref.quad.map(px), H = C.refH(q, cur.ref.mm), e = Math.max(cur.w, cur.h) / 2600;
  for (const m of cur.sizes) { if (!H) { m.size = null; continue; } const s = { type: m.type, p: m.p.map(px) }; m.size = C.sizeOf(s, H); m.err = C.margin(s, q, cur.ref.mm, e); if (!isFinite(m.size.len ?? m.size.w)) m.size = null; }
  cur.how = `Diukur terhadap ${cur.ref.type === 'uang' ? cur.refName : cur.ref.type === 'lain' ? 'acuan ' + C.num(cur.ref.mm[0] / 10, 1) + ' × ' + C.num(cur.ref.mm[1] / 10, 1) + ' cm' : REFS[cur.ref.type][0]} pada bidang yang sama.`; extra();
}
// tiles: counted tiles → area, measured area → tiles needed
const TILE = ['20x20', '25x40', '30x30', '30x60', '40x40', '50x50', '60x60', '60x120', '80x80'];
function extra() {
  const t = cur.tile && cur.tile.split('x').map(Number); cur.foot = ''; if (!t) return; const one = t[0] * t[1] / 1e4, nm = t.join(' × ') + ' cm';
  if (cur.kind === 'count') { const n = C.tally(cur).rows.filter(r => !r.off && r.key === 't').reduce((s, r) => s + r.n, 0); cur.foot = `${C.num(n)} ubin utuh ${nm} = ${C.num(n * one, 2)} m².`; }
  else { const a = cur.sizes.filter(m => m.size && m.size.area).reduce((s, m) => s + m.size.area, 0) / 1e6; if (a) cur.foot = `Keramik ${nm} untuk ${C.num(a, 2)} m²: ${C.num(Math.ceil(a / one - 1e-6))} keping, ${C.num(Math.ceil(a / one * 1.1 - 1e-6))} keping dengan cadangan 10%.`; }
}
// ---- the list
function side() {
  if (!cur) return; extra(); const el = $('side'), top = el.scrollTop, tileOpt = `<select data-f="tile"><option value="">Ukuran ubin…</option>${TILE.map(t => `<option value="${t}"${t === cur.tile ? ' selected' : ''}>${t.replace('x', ' × ')} cm</option>`).join('')}</select>`; let h = '';
  if (cur.kind === 'count') {
    const t = C.tally(cur), money = t.rows.some(r => !r.off && (r.value || r.coin));
    h = `<div class="sum"><b>${money ? C.rp(t.money) : C.num(t.n)}</b><small>${money ? C.pieces(t) : 'pcs dihitung'}</small></div>`;
    if (cur.empty) h += '<p class="warn">Belum ada yang terhitung. Coba cara hitung lain di bawah, naikkan kepekaan, atau tandai satu benda dengan Contoh.</p>';
    if (cur.rough && !cur.empty) h += '<p class="warn">Benda bertumpuk atau berdempetan, jadi jumlah ini perkiraan. Sebarkan di alas polos lalu foto lagi agar tepat.</p>';
    if (t.open) h += '<p class="warn">Ada koin yang nominalnya belum jelas. Pilih nominalnya agar ikut dijumlahkan.</p>'; else if (t.rows.some(r => r.guess && !r.off)) h += '<p class="warn">Nominal koin ditebak dari ukurannya. Periksa sekali lagi.</p>';
    h += t.rows.map(r => `<div class="g${r.off ? ' off' : ''}" data-g="${r.id}"><button type="button" class="dot" data-a="act" style="background:${r.color}" title="Pilih untuk Tambah" aria-label="Pilih ${esc(r.name)} untuk Tambah" aria-pressed="${r.id === act}">${r.id === act && t.rows.length > 1 ? use('plus') : ''}</button>` +
      (r.coin ? `<select data-f="coin" aria-label="Nominal koin"><option value="0">Koin, pilih nominal</option>${[100, 200, 500, 1000].map(v => `<option value="${v}"${v === r.value ? ' selected' : ''}>Koin ${C.rp(v)}</option>`).join('')}</select>` : `<input class="n" data-f="name" value="${esc(r.name)}" maxlength="50" aria-label="Nama benda">`) +
      `<span class="q">${C.num(r.n)}</span><button type="button" class="ib" data-a="off" title="${r.off ? 'Hitung lagi' : 'Jangan dihitung'}" aria-label="${r.off ? 'Hitung lagi' : 'Jangan dihitung'}">${use(r.off ? 'eyeoff' : 'eye')}</button>${r.value ? `<span class="v">${C.num(r.n)} ${r.unit} = ${C.rp(r.sum)}</span>` : ''}</div>`).join('');
    h += `<button type="button" class="btn wide" data-a="group" style="margin-top:12px">${use('plus')}Jenis baru</button>`;
    if (cur.mode === 'ubin') h += `<div class="f"><span>Luas dari jumlah ubin</span>${tileOpt}${cur.foot ? `<small>${esc(cur.foot)}</small>` : ''}</div>`;
    h += `<fieldset class="f"><legend>Hitung ulang dengan cara lain</legend><div class="two"><select data-f="mode" aria-label="Cara hitung">${MODES.count.filter(m => m[0] !== 'contoh' || cur.box).map(m => `<option value="${m[0]}"${m[0] === cur.mode ? ' selected' : ''}>${m[1]}</option>`).join('')}</select><label class="sw"><input type="range" data-f="sens" min="0" max="1" step="0.05" value="${cur.sens == null ? S(cur.mode) : cur.sens}" aria-label="Kepekaan" style="width:100%;height:auto"></label></div><small>Geser kepekaan bila ada yang terlewat atau terhitung berlebih. Tanda yang Anda ubah sendiri akan diganti.</small></fieldset>`;
  } else {
    const foto = cur.mode === 'foto', r = cur.ref;
    h = (cur.sizes.length ? '' : `<p class="warn">${foto ? 'Cocokkan titik acuan, lalu pilih Garis untuk panjang atau Kotak untuk meja, pintu, jendela, dan keramik.' : 'Belum ada ukuran.'}</p>`) +
      cur.sizes.map((m, i) => `<div class="g sz" data-s="${i}"><span class="dot" style="background:${m.color}"></span><input class="n" data-f="sname" list="things" value="${esc(m.name || '')}" placeholder="Nama benda" maxlength="50" aria-label="Nama benda"><span class="q">${esc(C.sizeText(m))}</span><button type="button" class="ib" data-a="sdel" title="Hapus ukuran" aria-label="Hapus ukuran">${use('x')}</button><span class="v">${[m.size && m.size.area ? 'Luas ' + C.m2(m.size.area) : '', C.errText(m.err)].filter(Boolean).join(', ')}</span></div>`).join('') +
      `<datalist id="things">${['Meja', 'Pintu', 'Kusen', 'Jendela', 'Keramik', 'Dinding', 'Lantai', 'Lemari', 'Papan', 'Kardus', 'Kaca'].map(n => `<option value="${n}">`).join('')}</datalist>`;
    if (foto && cur.sizes.some(m => m.size && m.err > .04 * (m.size.len || Math.max(m.size.w, m.size.h)))) h += '<p class="warn">Acuan terlalu kecil di foto ini. Untuk benda besar pakai kertas A4, atau taruh acuan lebih dekat ke kamera.</p>';
    if (foto && r) h += `<div class="f"><span>Benda acuan</span><select data-f="ref">${Object.entries(REFS).filter(([k]) => k !== 'uang' || r.type === 'uang').map(([k, v]) => `<option value="${k}"${k === r.type ? ' selected' : ''}>${k === 'uang' ? esc(cur.refName[0].toUpperCase() + cur.refName.slice(1)) : v[0]}</option>`).join('')}</select>${r.type === 'lain' ? `<div class="two"><input type="number" inputmode="decimal" step="0.1" min="0.5" data-f="rw" value="${r.mm[0] / 10}" aria-label="Panjang acuan, cm"><input type="number" inputmode="decimal" step="0.1" min="0.5" data-f="rh" value="${r.mm[1] / 10}" aria-label="Lebar acuan, cm"></div><small>Panjang dan lebar dalam cm.</small>` : ''}<small>Acuan dan benda harus di bidang yang sama: rebah di meja yang sama, atau menempel di dinding yang sama.</small></div>`;
    if (cur.sizes.some(m => m.size && m.size.area)) h += `<div class="f"><span>Kebutuhan keramik</span>${tileOpt}${cur.foot ? `<small>${esc(cur.foot)}</small>` : ''}</div>`;
  }
  h += `<div class="f"><span>Catatan</span><textarea data-f="note" maxlength="600" placeholder="Lokasi, proyek, atau keterangan lain">${esc(cur.note || '')}</textarea></div>`;
  el.innerHTML = h; el.scrollTop = top; paint();
}
$('side').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, gid = (b.closest('[data-g]') || { dataset: {} }).dataset.g, g = cur.groups.find(x => x.id === gid);
  if (a === 'act') { act = gid; setTool('add'); } if (a === 'off') { g.off = !g.off; save(); }
  if (a === 'sdel') { const i = +b.closest('[data-s]').dataset.s, m = cur.sizes.splice(i, 1)[0]; save(); toast('Ukuran dihapus', () => { if (cur) { cur.sizes.splice(i, 0, m); side(); save(); } }); }
  if (a === 'group') { const n = { id: 'g' + Date.now().toString(36), key: 'm' + Date.now(), name: 'Jenis baru', color: C.COLORS[cur.groups.length % C.COLORS.length], value: 0, unit: 'pcs', keep: true }; cur.groups.push(n); act = n.id; delete cur.empty; setTool('add'); save(); side(); const i = $('side').querySelector(`[data-g="${n.id}"] input`); i && i.select(); return; }
  side();
};
$('side').addEventListener('input', e => { const f = e.target.dataset.f, v = e.target.value; if (f === 'name') { cur.groups.find(x => x.id === e.target.closest('[data-g]').dataset.g).name = v; save(); } if (f === 'sname') { cur.sizes[+e.target.closest('[data-s]').dataset.s].name = v; save(); paint(); } if (f === 'note') { cur.note = v; save(); } });
$('side').addEventListener('change', e => {
  const f = e.target.dataset.f, v = e.target.value;
  if (f === 'coin') { const g = cur.groups.find(x => x.id === e.target.closest('[data-g]').dataset.g); g.value = +v; g.name = +v ? 'Koin ' + C.rp(+v) : 'Koin'; g.guess = false; const same = cur.groups.find(x => x !== g && x.coin && x.value && x.value === g.value); if (same) { cur.marks.forEach(m => { if (m.g === g.id) m.g = same.id; }); same.guess = false; cur.groups = cur.groups.filter(x => x !== g); } save(); side(); }
  if (f === 'mode') { cur.sens = null; recount({ mode: v, box: cur.box }); } if (f === 'sens') { cur.sens = +v; recount({ mode: cur.mode, box: cur.box, sens: +v }); }
  if (f === 'tile') { cur.tile = v; save(); side(); }
  if (f === 'ref') { cur.ref.type = v; if (REFS[v][1]) cur.ref.mm = [...REFS[v][1]]; if (v !== 'uang') { P.ref = v; P.mm = cur.ref.mm; keep(); } measure(); save(); side(); }
  if ((f === 'rw' || f === 'rh') && +v > 0) { cur.ref.mm[f === 'rw' ? 0 : 1] = +v * 10; P.mm = cur.ref.mm; keep(); measure(); save(); side(); }
});

// ---------- download and share
const dlg = $('dlg'); dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
$('eOut').onclick = () => {
  const draw = () => { dlg.innerHTML = `<h2>Unduh laporan</h2><p>Foto dan hasilnya dalam ukuran penuh, ${cur.w} × ${cur.h} piksel.</p><div class="lay"><button type="button" data-l="side" aria-pressed="${P.layout === 'side'}"><i></i>Berdampingan</button><button type="button" class="apart" data-l="apart" aria-pressed="${P.layout === 'apart'}"><i></i>Terpisah</button></div><label class="sw"><input type="checkbox" ${P.marks ? 'checked' : ''}>Tampilkan tanda di foto</label><div class="opt">` +
    [['jpg', 'Gambar JPG', P.layout === 'side' ? 'Foto dan hasil dalam satu gambar' : 'Dua file: foto, lalu hasil'], ['png', 'Gambar PNG', 'Tanpa kompresi, file lebih besar'], ['pdf', 'Dokumen PDF', P.layout === 'side' ? 'Foto dan tabel di satu halaman A4' : 'Foto dan tabel di halaman terpisah'], ['csv', 'Tabel CSV', 'Untuk Excel atau Spreadsheet']].map(o => `<button type="button" class="btn" data-o="${o[0]}">${use(o[0] === 'csv' || o[0] === 'pdf' ? 'report' : 'image')}<span>${o[1]}<small>${o[2]}</small></span></button>`).join('') + `</div><div class="end">${navigator.canShare ? `<button type="button" class="btn" data-o="share">${use('share')}Bagikan</button>` : ''}<button type="button" class="btn" data-o="x">Tutup</button></div>`; };
  draw(); dlg.showModal(); dlg.onchange = e => { if (e.target.type === 'checkbox') { P.marks = e.target.checked; keep(); } };
  dlg.onclick = async e => {
    if (e.target === dlg) return dlg.close(); const l = e.target.closest('[data-l]'), o = e.target.closest('[data-o]'); if (l) { P.layout = l.dataset.l; keep(); return draw(); } if (!o) return; const k = o.dataset.o; if (k === 'x') return dlg.close();
    dlg.querySelectorAll('button').forEach(b => b.disabled = true);
    try { const fs = await files(k === 'share' ? 'jpg' : k); if (k === 'share') { if (navigator.canShare({ files: fs })) await navigator.share({ files: fs, title: cur.title }); else toast('Browser ini tidak bisa membagikan file. Pakai Unduh.'); } else { for (const f of fs) { download(f); await pause(500); } toast(fs.length > 1 ? fs.length + ' file diunduh' : 'Laporan diunduh'); } dlg.close(); }
    catch (x) { if (x.name !== 'AbortError') { console.error('[count] unduh', x); toast(x.message || 'Gagal membuat file'); } draw(); }
  };
};
async function files(k) {
  const d = new Date(cur.at), z = n => String(n).padStart(2, '0'), name = (cur.title || 'laporan').replace(/[\\/:*?"<>|]+/g, ' ').trim() + ` ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}`, it = { ...cur, foot: undefined, how: [cur.how, cur.foot].filter(Boolean).join(' '), note: [cur.kind === 'count' ? cur.foot : '', cur.note].filter(Boolean).join(' ') };
  if (k === 'csv') return [new File([R.csv(it)], name + '.csv', { type: 'text/csv' })];
  if (k === 'pdf') return [new File([await R.pdf(it, img, { layout: P.layout, marks: P.marks })], name + '.pdf', { type: 'application/pdf' })];
  const type = k === 'png' ? 'image/png' : 'image/jpeg', f = async (c, s) => new File([await R.blob(c, type, .95)], name + s + '.' + k, { type });
  return P.layout === 'side' ? [await f(R.side(it, img, P.marks), '')] : [await f(R.photo(it, img, P.marks), ' - foto'), await f(R.sheet(it), ' - hasil')];
}
function download(f) { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
$('tSet').onclick = () => {
  dlg.innerHTML = `<h2>Ketajaman foto</h2><div class="opt">${[['tajam', 'Tajam', 'Sampai 4K, pilihan awal'], ['maks', 'Maksimal', 'Seluruh sensor bila browser mendukung, lebih lambat'], ['hemat', 'Hemat', 'Full HD, file lebih kecil']].map(o => `<button type="button" class="btn" data-r="${o[0]}" ${o[0] === P.res ? 'style="border:2px solid var(--hot)"' : ''}><span>${o[1]}<small>${o[2]}</small></span></button>`).join('')}</div><div class="end"><button type="button" class="btn" data-r="">Tutup</button></div>`;
  dlg.onchange = null; dlg.onclick = e => { if (e.target === dlg) return dlg.close(); const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r && b.dataset.r !== P.res) { P.res = b.dataset.r; keep(); stopCam(); sync(); } dlg.close(); }; dlg.showModal();
};

// ---------- motion sensor: aim with the cross, the tilt gives the distance
let ori = null, pts3 = [], base3 = null, sensorOn = false, drawing = false;
function sensorAsk() {
  if (!(inSize() && P.how === 'gerak') || sensorOn) return; const add = () => { sensorOn = true; addEventListener('deviceorientation', e => { if (e.beta == null) return; const l = C.look(e.alpha || 0, e.beta, e.gamma), s = ori ? .35 : 1, mix = (a, b) => { const v = a.map((q, i) => q + (b[i] - q) * s), n = Math.hypot(...v); return v.map(q => q / n); }; ori = ori ? { x: mix(ori.x, l.x), y: mix(ori.y, l.y), dir: mix(ori.dir, l.dir) } : l; }); };
  const D = window.DeviceOrientationEvent; if (D && D.requestPermission) D.requestPermission().then(r => r === 'granted' ? add() : toast('Izin sensor gerak ditolak. Muat ulang halaman untuk mencoba lagi.')).catch(() => { }); else add();
}
const level = () => P.plane === 'meja' ? P.table : 0;
const aim3 = () => !ori ? null : P.plane === 'dinding' && base3 ? C.hitWall(ori.dir, P.eye, base3) : C.hitLevel(ori.dir, P.eye, level());
function tip3d() { if (!ori) return tip(phone ? 'Menunggu sensor gerak…' : 'Cara ini butuh HP dengan sensor gerak. Di komputer, pakai Foto + acuan.'); if (P.plane === 'dinding' && !base3) return tip('Berdiri menghadap dinding. Bidik garis pertemuan lantai dan dinding, lalu tekan tombol'); tip(pts3.length % 2 ? 'Bidik ujung kedua' : pts3.length ? 'Bidik ujung berikutnya, atau tekan Selesai' : 'Bidik ujung pertama, lalu tekan tombol'); }
function put3d() {
  const p = aim3(); if (!p) return toast(ori ? 'Arahkan tanda silang ke bidang yang diukur' : 'Sensor gerak tidak tersedia'); if (navigator.vibrate) try { navigator.vibrate(20); } catch { }
  if (P.plane === 'dinding' && !base3) base3 = p; else pts3.push(p); tip3d(); bar3d();
}
function bar3d() { const q = $('sense'); let b = q.querySelector('.b3'); if (!pts3.length && !base3) { b && b.remove(); return; } if (!b) { b = document.createElement('div'); b.className = 'b3'; b.style.cssText = 'display:flex;gap:8px'; q.append(b); } b.innerHTML = `<button type="button" class="btn" data-b="undo">Urungkan</button>${pts3.length > 1 ? '<button type="button" class="btn hot" data-b="done" style="background:var(--hot);color:var(--ink)">Selesai</button>' : ''}`; }
$('sense').addEventListener('click', async e => {
  const a = e.target.dataset.b; if (a === 'undo') { if (pts3.length) pts3.pop(); else base3 = null; tip3d(); bar3d(); }
  if (a === 'done' && !snapping) { snapping = true; try { const pr = project(), c = await still(), sizes = []; for (let i = 0; i + 1 < pts3.length; i += 2) { const p = [pts3[i], pts3[i + 1]].map(pr); sizes.push({ type: 'line', name: '', color: C.COLORS[(i / 2) % C.COLORS.length], size: { len: C.d3(pts3[i], pts3[i + 1]) }, err: C.d3(pts3[i], pts3[i + 1]) * .04, p: p.every(Boolean) ? p : undefined }); } pts3 = []; base3 = null; await take(c, 'size', { mode: 'gerak', sizes, how: `Perkiraan dari sensor gerak, tinggi HP ${C.num(P.eye / 10)} cm.` }); } finally { snapping = false; } }
});
// where a point of the room is on the screen, 0..1 (phone cameras see about 66° along the long side)
function project() {
  const o = ori, W = stage.clientWidth, H = stage.clientHeight, vw = video.videoWidth, vh = video.videoHeight, f = Math.max(vw, vh) / 2 / Math.tan(33 * Math.PI / 180) * Math.max(W / vw, H / vh), a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), rt = o.x.map((v, i) => v * c + o.y[i] * s), up = o.y.map((v, i) => v * c - o.x[i] * s);
  return p => { const d = [p[0], p[1], p[2] - P.eye], z = C.dot(d, o.dir); return z < 50 ? null : [.5 + C.dot(d, rt) / z * f / W, .5 - C.dot(d, up) / z * f / H]; };
}
function draw3d() {
  if (drawing) return; drawing = true; let lastSay = 0;
  const step = () => {
    if (!stream || !inSize() || P.how !== 'gerak') { drawing = false; return; } requestAnimationFrame(step); const [x, w, h, d] = fitMarks(); if (!ori) { if (performance.now() - lastSay > 1500) { lastSay = performance.now(); tip3d(); } return; } if (lastSay) { lastSay = 0; tip3d(); }
    const pr = project(), a = aim3(), S2 = p => { const q = p && pr(p); return q && [q[0] * w, q[1] * h]; };
    for (let i = 0; i < pts3.length; i += 2) { const b = pts3[i + 1] || a, p = S2(pts3[i]), q = pts3[i + 1] ? S2(b) : [w / 2, h / 2], col = C.COLORS[(i / 2) % C.COLORS.length]; if (!b) continue; if (p && q) { x.lineCap = 'round'; x.lineWidth = 4 * d; x.strokeStyle = col; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); } const t = C.cm(C.d3(pts3[i], b)); if (pts3[i + 1]) { if (p && q) R.pill(x, t, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, d * 1.1, col); } else R.pill(x, t, w / 2, h / 2 - 62 * d, d * 1.7, col); }
    if (base3) { const p = S2(base3); if (p) { x.beginPath(); x.arc(p[0], p[1], 6 * d, 0, 7); x.fillStyle = '#fff'; x.fill(); } }
    for (const p of pts3) { const q = S2(p); if (q) { x.beginPath(); x.arc(q[0], q[1], 6 * d, 0, 7); x.fillStyle = '#fff'; x.fill(); } }
  }; step();
}

// ---------- AR
let arCan = false, arOn = false;
window.AR.can().then(v => { arCan = v; paintMode(); });
async function startAR() {
  if (!arCan) { on = false; dlg.onchange = null; dlg.innerHTML = `<h2>AR belum tersedia di browser ini</h2><p>${apple ? 'Safari dan browser lain di iPhone tidak memberi situs web akses ke LiDAR maupun ARKit.' : 'Perlu Chrome di HP Android yang mendukung ARCore.'} Pakai Foto + acuan untuk hasil paling teliti, atau Sensor gerak untuk perkiraan cepat.</p><div class="end"><button type="button" class="btn" data-h="gerak">Sensor gerak</button><button type="button" class="btn hot" data-h="foto">Foto + acuan</button></div>`; dlg.onclick = e => { const h = e.target.dataset.h; if (h) { P.how = h; keep(); dlg.close(); on = true; sensorAsk(); paintMode(); sync(); } else if (e.target === dlg) dlg.close(); }; return dlg.showModal(); }
  arOn = true; stopCam(); let r = null;
  try { r = await window.AR.run($('arRoot')); } catch (e) { console.error('[count] AR', e); toast('AR gagal dimulai. Coba lagi, atau pakai Foto + acuan.'); } arOn = false; on = false; paintMode();
  if (!r) return; let c = r.photo; if (!c) { c = canvas(1200, 900); const x = c.getContext('2d'); x.fillStyle = '#2a2724'; x.fillRect(0, 0, 1200, 900); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 40px -apple-system,Roboto,sans-serif'; r.sizes.slice(0, 12).forEach((m, i) => x.fillText('Ukuran ' + (i + 1) + ': ' + C.sizeText(m), 600, 450 + (i - (Math.min(12, r.sizes.length) - 1) / 2) * 62)); }
  await take(c, 'size', { mode: 'ar', sizes: r.sizes.map(m => ({ ...m, name: '' })), how: 'Diukur dengan AR.' });
}

document.addEventListener('visibilitychange', () => { if (document.hidden && cur) save(true); sync(); loop(); draw3d(); }); addEventListener('pagehide', () => { if (cur) save(true); stopCam(); });
narrow.addEventListener('change', () => { if (!narrow.matches && document.body.dataset.view === 'hist') go('count'); else sync(); });
if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'camera' }).then(p => { if (p.state === 'granted' && !on && !editing()) { on = true; warm(); sync(); } }).catch(() => { });
go('count'); renderList(); if (editing()) close();
window.COUNT = { get item() { return cur; }, analyse, picture, fromFile };
})();
