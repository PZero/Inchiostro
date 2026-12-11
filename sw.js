/* Service Worker: offline-first. La versione sta in js/version.js: aggiornala a ogni rilascio.
   Il modello di riconoscimento (models/) e il runtime WASM (vendor/transformers/) non sono
   precaricati: vengono messi in cache al primo uso (o con Impostazioni > Scarica ora). */
importScripts('js/version.js');
const VERSION = APP_VERSION;
const MODELS = 'inchiostro-models'; // cache persistente: non si svuota agli aggiornamenti
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/version.js', 'js/geom.js', 'js/store.js', 'js/render.js', 'js/app.js', 'js/ui.js', 'js/htr-worker.js', 'js/dictate.js', 'js/voice.js', 'js/stt-worker.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'vendor/jspdf.umd.min.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js'
];
self.addEventListener('install', e => {
  // cache: 'reload' salta la cache HTTP del browser (GitHub Pages la tiene valida 10 minuti):
  // senza, una versione nuova poteva finire in cache con i file della precedente, per sempre
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('inchiostro-') && k !== VERSION && k !== MODELS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Pagina «isolata» (intestazioni COOP/COEP aggiunte qui, GitHub Pages non permette di metterle):
   serve a Whisper per usare più core del processore (SharedArrayBuffer). «credentialless» lascia
   scaricare il modello da Hugging Face. Vale dalla seconda apertura, quando il service worker è attivo. */
function coi(r) {
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'credentialless');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // pagina: rete prima (per gli aggiornamenti), cache se offline; risorse: cache prima
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); return r; })
      .catch(() => caches.match('index.html')).then(coi));
    return;
  }
  const heavy = /\/(models|vendor\/transformers)\//.test(new URL(req.url).pathname);
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    if (r.ok && r.status === 200) { const cp = r.clone(); caches.open(heavy ? MODELS : VERSION).then(c => c.put(req, cp)); }
    return r;
  })).then(coi));
});
