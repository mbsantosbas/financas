// Finanças — service worker: deixa o app abrir sem internet.
// Abertura: cópia guardada primeiro, versão nova buscada por trás e usada na próxima abertura.
// Biblioteca do Supabase, fontes e ícones: cache primeiro.
const CACHE = "fin-v43";
const SHELL = ["./", "./index.html", "./manifest.json", "./alvo6-180.png", "./alvo6-192.png", "./alvo6-512.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname.endsWith("supabase.co")) return; // dados: o app cuida (cache próprio + fila)
  if (req.mode === "navigate" && /\/(index\.html)?$/.test(url.pathname)) { // abre na hora com a cópia guardada e busca a versão nova por trás
    e.respondWith(caches.match("./index.html").then(hit => {
      const net = fetch(new Request(url.origin + url.pathname, { cache: "no-store", credentials: "same-origin" })).then(r => { if (!r.ok) return r; const cp = r.clone(); return caches.open(CACHE).then(c => c.put("./index.html", cp)).then(() => r); });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => caches.match("./", { ignoreSearch: true }));
    }));
    return;
  }
  if (req.mode !== "navigate" && (url.origin === location.origin && url.pathname.endsWith("/index.html"))) {
    e.respondWith(fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" })).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put("./index.html", cp)); return r; })
      .catch(() => caches.match("./index.html",{ignoreSearch:true}).then(r => r || caches.match("./",{ignoreSearch:true}))));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:url.origin===location.origin}).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
