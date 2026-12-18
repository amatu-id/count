// Count: measuring with AR (WebXR). Android phones with ARCore; the phone's own depth sensor is used by ARCore when it has
// one. Points are placed where the ring lies, distances are real metres. Lines are drawn on a plain canvas over the camera.
(() => {
'use strict';
const C = window.CT, R = window.CR;
const can = async () => { try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch { return false; } };
const mul = (m, [x, y, z, w = 1]) => [0, 1, 2, 3].map(i => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12] * w);

// Resolves with { sizes, photo: canvas | null } or null when nothing was measured.
async function run(root) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { xrCompatible: true, alpha: true }) || cv.getContext('webgl', { xrCompatible: true, alpha: true });
  if (!gl) throw Error('WebGL tidak tersedia');
  root.innerHTML = '<canvas></canvas><div class="say" role="status">Gerakkan HP pelan-pelan ke arah meja, lantai, atau dinding</div><div class="bar"><button type="button" class="btn" data-a="undo">Urungkan</button><button type="button" class="btn hot" data-a="put" disabled>Taruh titik</button><button type="button" class="btn" data-a="done">Selesai</button></div>';
  root.hidden = false;
  const over = root.querySelector('canvas'), say = root.querySelector('.say'), x = over.getContext('2d');
  let ses;
  try { ses = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors', 'camera-access'], domOverlay: { root } }); }
  catch (e) { root.hidden = true; throw e; }
  await (gl.makeXRCompatible ? gl.makeXRCompatible() : 0);
  const layer = new XRWebGLLayer(ses, gl); ses.updateRenderState({ baseLayer: layer });
  const space = await ses.requestReferenceSpace('local'), viewer = await ses.requestReferenceSpace('viewer'), src = await ses.requestHitTestSource({ space: viewer });
  let bind = null; try { if (window.XRWebGLBinding) bind = new XRWebGLBinding(ses, gl); } catch { }
  const pts = []; let aim = null, hit = null, shot = null, want = false, shotPts = null, finish;
  const over2d = v => { const m = v.projectionMatrix, i = v.transform.inverse.matrix; return p => { const c = mul(m, mul(i, p)); return c[3] <= 0 ? null : [(c[0] / c[3] + 1) / 2, (1 - c[1] / c[3]) / 2]; }; };
  const mm = (a, b) => C.d3(a, b) * 1000;
  // pairs of points: every two make one measure
  function paint(g, W, H, proj, u) {
    for (let i = 0; i < pts.length; i += 2) {
      const a = proj(pts[i].p), last = i + 1 >= pts.length, q = last ? aim : pts[i + 1].p, b = q && proj(q), col = C.COLORS[(i / 2) % C.COLORS.length];
      if (a && b) { g.lineCap = 'round'; for (const [w, c] of [[6, 'rgba(0,0,0,.5)'], [3.5, col]]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(a[0] * W, a[1] * H); g.lineTo(b[0] * W, b[1] * H); g.stroke(); } R.pill(g, C.cm(mm(pts[i].p, q)), (a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * H, u * 1.2, col); }
      for (const d of last ? [a] : [a, b]) if (d) { g.beginPath(); g.arc(d[0] * W, d[1] * H, 5 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = col; g.lineWidth = 3 * u; g.stroke(); }
    }
  }
  function frame(t, f) {
    if (root.hidden) return; ses.requestAnimationFrame(frame); const pose = f.getViewerPose(space); gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!pose) return;
    const v = pose.views[0], h = f.getHitTestResults(src); hit = h[0] || null; const hp = hit && hit.getPose(space); aim = hp ? [hp.transform.position.x, hp.transform.position.y, hp.transform.position.z] : null;
    for (const p of pts) if (p.anchor) { const a = f.getPose(p.anchor.anchorSpace, space); if (a) p.p = [a.transform.position.x, a.transform.position.y, a.transform.position.z]; }
    const D = Math.min(2, devicePixelRatio || 1), W = over.width = Math.round(innerWidth * D), H = over.height = Math.round(innerHeight * D), proj = over2d(v); x.clearRect(0, 0, W, H);
    if (aim) { const m = hp.transform.matrix, ring = []; for (let i = 0; i < 32; i++) { const c = Math.cos(i * Math.PI / 16) * .035, s = Math.sin(i * Math.PI / 16) * .035, q = proj(mul(m, [c, 0, s]).slice(0, 3)); if (q) ring.push(q); } x.beginPath(); ring.forEach((q, i) => i ? x.lineTo(q[0] * W, q[1] * H) : x.moveTo(q[0] * W, q[1] * H)); x.closePath(); x.lineWidth = 3 * D; x.strokeStyle = '#ff6a1a'; x.stroke(); const c = proj(aim); if (c) { x.beginPath(); x.arc(c[0] * W, c[1] * H, 4 * D, 0, 7); x.fillStyle = '#ff6a1a'; x.fill(); } }
    paint(x, W, H, proj, D * 1.1);
    const b = root.querySelector('[data-a=put]'); b.disabled = !aim; say.textContent = !aim ? 'Gerakkan HP pelan-pelan sampai lingkaran oranye muncul' : pts.length % 2 ? 'Arahkan ke ujung satunya, lalu taruh titik' : pts.length ? 'Ukur lagi, atau tekan Selesai' : 'Arahkan ke ujung pertama, lalu taruh titik';
    if (want) { want = false; try { if (bind && v.camera) shot = grab(bind.getCameraImage(v.camera), v.camera.width, v.camera.height, g => paint(g, g.canvas.width, g.canvas.height, proj, Math.max(g.canvas.width, g.canvas.height) / 800)); } catch (e) { console.warn('[count] foto AR', e); } finish(); }
  }
  function grab(tex, w, h, draw) {
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.deleteFramebuffer(fb);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); draw(g); return c;
  }
  ses.requestAnimationFrame(frame);
  return new Promise(res => {
    const out = () => { const sizes = []; for (let i = 0; i + 1 < pts.length; i += 2) sizes.push({ type: 'line', size: { len: mm(pts[i].p, pts[i + 1].p) }, color: C.COLORS[(i / 2) % C.COLORS.length] }); return sizes.length ? { sizes, photo: shot } : null; };
    finish = () => ses.end().catch(() => { });
    ses.addEventListener('end', () => { root.hidden = true; root.innerHTML = ''; res(out()); });
    root.addEventListener('beforexrselect', e => e.preventDefault());
    root.querySelector('.bar').onclick = e => {
      const a = e.target.dataset.a; if (a === 'undo') pts.pop(); if (a === 'done') { if (pts.length > 1) { want = true; setTimeout(() => want && finish(), 800); } else finish(); }
      if (a === 'put' && aim) { const p = { p: aim }; pts.push(p); if (hit && hit.createAnchor) hit.createAnchor().then(n => p.anchor = n).catch(() => { }); if (navigator.vibrate) navigator.vibrate(20); }
    };
  });
}
window.AR = { can, run };
})();
