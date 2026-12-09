/* Riconoscimento della scrittura a mano, offline, in un Web Worker (modulo).
   Modello: TrOCR small handwritten (quantizzato) servito dalla cartella models/ dell'app,
   runtime ONNX in WebAssembly da vendor/transformers/. Nessuna richiesta a server esterni. */
import { env, pipeline, RawImage } from '../vendor/transformers/transformers.min.js';

const base = new URL('../', import.meta.url).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = base + 'models/';
env.useBrowserCache = false; // la cache offline è gestita dal service worker dell'app
env.backends.onnx.wasm.wasmPaths = base + 'vendor/transformers/';
env.backends.onnx.wasm.numThreads = 1;

const MODEL = 'Xenova/trocr-small-handwritten';
let pipe = null;
const files = {};

function load() {
  if (!pipe) {
    pipe = pipeline('image-to-text', MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: p => {
        if (p.status !== 'progress' || !p.total) return;
        files[p.file] = [p.loaded, p.total];
        let l = 0, t = 0;
        for (const k in files) { l += files[k][0]; t += files[k][1]; }
        postMessage({ type: 'progress', loaded: l, total: t });
      }
    }).catch(e => { pipe = null; throw e; });
  }
  return pipe;
}

onmessage = async e => {
  const { id, kind, images } = e.data;
  try {
    const p = await load();
    if (kind === 'load') { postMessage({ id, type: 'done', texts: [] }); return; }
    const out = [];
    for (let i = 0; i < images.length; i++) {
      const im = images[i];
      const raw = new RawImage(im.data, im.width, im.height, 3);
      const r = await p(raw, { max_new_tokens: 64 });
      out.push(((r && r[0] && r[0].generated_text) || '').trim());
      postMessage({ id, type: 'line', done: i + 1, total: images.length });
    }
    postMessage({ id, type: 'done', texts: out });
  } catch (err) {
    postMessage({ id, type: 'error', message: String((err && err.message) || err) });
  }
};
