/*
 * Service worker do APP OBRA: deixa o app abrir SEM internet (no canteiro de obra).
 * Guarda só os arquivos do próprio app (código, estilo, ícones). Os DADOS da obra não passam
 * por aqui: ficam no armazenamento do aparelho, cifrados.
 *
 * - Página (index.html): tenta a internet por até 3 segundos (para pegar versões novas);
 *   sem resposta, usa a cópia guardada.
 * - Demais arquivos: têm o nome com "impressão digital" (mudam a cada versão), então a cópia
 *   guardada serve sempre.
 */
const CACHE = 'app-obra-v1';

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const resp = await fetch('./', { cache: 'no-store' });
      const html = await resp.clone().text();
      await cache.put('./', resp);
      // Guarda também os arquivos que a página usa (scripts, estilos, ícones).
      const urls = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll([...new Set([...urls, './manifest.webmanifest', './icone-192.png', './icone-512.png', './apple-touch-icon.png'])]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
      await self.clients.claim();
    })(),
  );
});

async function paginaComPrazo(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await Promise.race([
      fetch(req, { cache: 'no-store' }),
      new Promise((_, falha) => setTimeout(() => falha(new Error('sem resposta')), 3000)),
    ]);
    if (resp.ok) {
      await cache.put('./', resp.clone());
      // Versão nova: guarda os arquivos novos e apaga os que não são mais usados.
      const html = await resp.clone().text();
      const usados = new Set([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => new URL(m[1], self.registration.scope).href));
      await Promise.all([...usados].map((u) => cache.match(u, { ignoreVary: true }).then((r) => r || cache.add(u).catch(() => {}))));
      for (const r of await cache.keys()) {
        if (r.url.includes('/assets/') && !usados.has(r.url)) await cache.delete(r);
      }
    }
    return resp;
  } catch {
    return (await cache.match('./', { ignoreVary: true })) || Response.error();
  }
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    ev.respondWith(paginaComPrazo(req));
    return;
  }
  // ignoreVary: alguns servidores mandam "Vary: Origin", o que impediria usar a cópia guardada sem internet.
  ev.respondWith(caches.match(req.url, { ignoreVary: true }).then((r) => r || fetch(req)));
});
