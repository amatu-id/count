// Object detection on the device: D-FINE small, 365 kinds of things (Objects365), onnxruntime-web.
// WebGPU with the full model when the device has it, WebAssembly with the small 8-bit model otherwise.
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.mjs';
ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
const CACHE = 'amatu-count-models-v1', N = 640;
let ses = null, ep = '', booting = null;

async function model(name, tell) {
  const url = new URL('models/' + name, import.meta.url).href; let c = null;
  try { c = await caches.open(CACHE); const hit = await c.match(url); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch { }
  const r = await fetch(url); if (!r.ok) throw Error('Model ' + r.status);
  const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (tell) postMessage({ load: total ? Math.min(1, got / total) : 0 }); }
  const b = new Uint8Array(got); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; }
  if (total && !r.headers.get('content-encoding') && got !== total) throw Error('Unduhan terputus');
  try { if (c) await c.put(url, new Response(b)); } catch { }
  return b;
}
// The small model answers first; a phone with WebGPU then fetches the full one and switches to it without a pause.
const opts = p => ({ executionProviders: [p], graphOptimizationLevel: 'all' });
async function boot(force) {
  let gpu = false;
  if (force !== 'wasm') try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); gpu = !!a && !(a.info && a.info.isFallbackAdapter); } catch { }
  if (gpu && (force === 'webgpu' || await cached('dfine_s.onnx'))) { if (await upgrade()) return; gpu = false; }
  ses = await ort.InferenceSession.create(await model('dfine_s_q8.onnx', true), opts('wasm')); ep = 'wasm';
  if (gpu) upgrade();
}
async function cached(n) { try { return !!await (await caches.open(CACHE)).match(new URL('models/' + n, import.meta.url).href); } catch { return false; } }
async function upgrade() {
  try {
    const b = await model('dfine_s.onnx', !ses), old = ses, s = await ort.InferenceSession.create(b, opts('webgpu'));
    await run(s, new Uint8ClampedArray(N * N * 4), .9);   // compiles the shaders before the switch
    await chain0(() => { ses = s; ep = 'webgpu'; if (old) old.release().catch(() => { }); });
    postMessage({ ep }); return true;
  } catch (e) { console.warn('[count] WebGPU', e); return false; }
}
async function run(ses, px, min) {
  const x = new Float32Array(3 * N * N), n = N * N;
  for (let i = 0; i < n; i++) { x[i] = px[i * 4] / 255; x[i + n] = px[i * 4 + 1] / 255; x[i + 2 * n] = px[i * 4 + 2] / 255; }
  const o = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) });
  const L = o.logits, B = o.pred_boxes, l = await L.getData(), b = await B.getData(), q = L.dims[1], c = L.dims[2], out = [];
  const t = Math.log(min / (1 - min));
  for (let i = 0; i < q; i++) {
    let k = -1, v = t; for (let j = 1; j < c; j++) if (l[i * c + j] > v) { v = l[i * c + j]; k = j; }
    if (k > 0) out.push({ c: k, s: 1 / (1 + Math.exp(-v)), b: [b[i * 4] - b[i * 4 + 2] / 2, b[i * 4 + 1] - b[i * 4 + 3] / 2, b[i * 4 + 2], b[i * 4 + 3]] });
  }
  L.dispose && L.dispose(); B.dispose && B.dispose();
  return out;
}
let chain = Promise.resolve();
onmessage = e => { chain = chain.then(() => handle(e.data)); };
// while a question is being answered the old model must stay; during boot (nothing asked yet) switch at once
const chain0 = f => ses ? (chain = chain.then(f)) : f();
async function handle({ id, op, buf, min, force }) {
  try {
    if (!ses) { booting = booting || boot(force); try { await booting; } catch (x) { booting = null; throw x; } }
    if (op === 'warm') return postMessage({ id, out: true, ep });
    const t = performance.now(), out = await run(ses, new Uint8ClampedArray(buf), min || .35);
    postMessage({ id, out, ms: performance.now() - t, ep });
  } catch (x) { postMessage({ id, error: String(x && x.message || x) }); }
}
