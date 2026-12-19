/* Leitura sem internet dos livros da Editora Cacique Enir Terena.
   Só responde com o que o leitor guardou de propósito (botão "Sem internet"), nos caches "icet-livro-*".
   Páginas e textos: tenta a rede primeiro e, sem conexão, usa a cópia guardada.
   Imagens das páginas (com versão no endereço): usa a cópia guardada e evita baixar de novo. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
function guardado(req) {
  return caches.keys().then(function (ks) {
    ks = ks.filter(function (k) { return k.indexOf('icet-livro-') === 0; });
    return ks.reduce(function (p, k) { return p.then(function (r) { return r || caches.open(k).then(function (c) { return c.match(req).then(function (m) { return m || c.match(req, { ignoreSearch: true }); }); }); }); }, Promise.resolve(null));
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var u = new URL(req.url); if (u.origin !== location.origin) return;
  if (/\.(webp|jpe?g|png|svg|woff2?)$/i.test(u.pathname)) {
    e.respondWith(guardado(req).then(function (r) { return r || fetch(req); }));
    return;
  }
  if (req.mode === 'navigate' || /\.(json|js|css|html)$/i.test(u.pathname) || /\/$/.test(u.pathname)) {
    e.respondWith(fetch(req).catch(function () { return guardado(req).then(function (r) { return r || Response.error(); }); }));
  }
});
