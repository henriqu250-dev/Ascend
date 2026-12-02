// Service worker do ASCEND.
// - Pré-cache de todo o app a cada build (cache com nome versionado pelo ID do build).
// - Cache primeiro: o app abre offline depois do primeiro carregamento.
// - Uma versão nova fica em espera até o usuário tocar em "Atualizar" (mensagem SKIP_WAITING).
// - Caches de versões antigas são apagados na ativação.

declare const __BUILD_ID__: string;
declare const __PRECACHE__: string[];

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE_PREFIX = "ascend-app-";
const CACHE = `${CACHE_PREFIX}${__BUILD_ID__}`;

sw.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(__PRECACHE__.map((url) => new Request(url, { cache: "reload" })))),
  );
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  const data: unknown = event.data;
  if (typeof data !== "object" || data === null) return;
  const type = (data as { type?: unknown }).type;
  if (type === "SKIP_WAITING") void sw.skipWaiting();
  if (type === "GET_BUILD_ID") event.ports[0]?.postMessage(__BUILD_ID__);
});

sw.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Navegações sempre recebem o index.html do build atual (o app usa rotas por hash).
      const hit =
        request.mode === "navigate"
          ? ((await cache.match("./index.html")) ?? (await cache.match("./")))
          : await cache.match(request, { ignoreSearch: true });
      return hit ?? fetch(request);
    })(),
  );
});
