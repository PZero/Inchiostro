/* Dettatura offline: Whisper in un Web Worker (modulo).
   Il modello si scarica una volta da Hugging Face e resta nella cache del browser
   (Cache API "transformers-cache"): dopo funziona anche senza rete.
   - "turbo": whisper-large-v3-turbo quantizzato, qualità massima, richiede WebGPU (~560 MB)
   - "small": whisper-small quantizzato, funziona ovunque anche solo su CPU (~250 MB) */
import { env, pipeline } from '../vendor/transformers/transformers.min.js';

const base = new URL('../', import.meta.url).href;
env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = base + 'vendor/transformers/';
// Più core del processore solo se la pagina è isolata (SharedArrayBuffer, intestazioni messe dal service worker).
// Ryzen 7 4700U (8 core, grafica integrata): 13,3 s di parlato in 17 s con 1 core, 11,5 s con 2, 8 s con 4,
// ma con 4 il disegno si blocca anche per un secondo. Il numero arriva dalle impostazioni (?t=), di base 2
const TQ = +new URL(import.meta.url).searchParams.get('t') || 2;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(TQ, (navigator.hardwareConcurrency || 4) - 1)) : 1;

const MODELS = {
  turbo: { id: 'onnx-community/whisper-large-v3-turbo', webgpu: { encoder_model: 'q4f16', decoder_model_merged: 'q4f16' } },
  small: { id: 'onnx-community/whisper-small', webgpu: { encoder_model: 'fp16', decoder_model_merged: 'q4' }, wasm: { encoder_model: 'q8', decoder_model_merged: 'q8' } }
};
let pipe = null, cur = '';
const files = {};

async function hasGPU() {
  try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); return a ? a : null; } catch (e) { return null; }
}

async function load(model) {
  if (pipe && cur === model) return pipe;
  pipe = null; cur = model;
  // "small-cpu": modello small sul processore, lascia libera la scheda grafica per il disegno
  const cpu = model.endsWith('-cpu');
  let ad = cpu ? null : await hasGPU();
  let key = model === 'auto' ? (ad && ad.features.has('shader-f16') ? 'turbo' : 'small') : model.replace('-cpu', '');
  if (key === 'turbo' && !(ad && ad.features.has('shader-f16'))) key = 'small';
  // small su GPU senza shader-f16 dà testo ripetuto («gli gli gli…»): in automatico va sul processore
  if (key === 'small' && model === 'auto') ad = null;
  const m = MODELS[key], device = ad && m.webgpu ? 'webgpu' : 'wasm';
  postMessage({ type: 'info', model: key, device });
  pipe = pipeline('automatic-speech-recognition', m.id, {
    dtype: m[device], device,
    progress_callback: p => {
      if (p.status !== 'progress' || !p.total) return;
      files[p.file] = [p.loaded, p.total];
      let l = 0, t = 0;
      for (const k in files) { l += files[k][0]; t += files[k][1]; }
      postMessage({ type: 'progress', loaded: l, total: t });
    }
  }).catch(e => { pipe = null; cur = ''; throw e; });
  return pipe;
}

onmessage = async e => {
  const { id, kind, audio, model, lang } = e.data;
  try {
    const p = await load(model || 'auto');
    if (kind === 'load') { postMessage({ id, type: 'done', text: '' }); return; }
    const t0 = performance.now();
    const r = await p(audio, {
      language: lang || 'italian', task: 'transcribe',
      chunk_length_s: 30, stride_length_s: 5
    });
    postMessage({ id, type: 'done', text: ((r && r.text) || '').trim(), ms: performance.now() - t0 });
  } catch (err) {
    postMessage({ id, type: 'error', message: String((err && err.message) || err) });
  }
};
