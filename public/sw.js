const CACHE_NAME = "nutrievolution-v3-shell";
const OFFLINE_SHELL_URLS = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_SHELL_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Network-First para navegación HTML y rutas de la app, con respaldo en caché
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const root = await caches.match("/");
          if (root) return root;
          return new Response(
            `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nutrievolution — Sin conexión</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#F7FAF5;color:#181D1A;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px}main{max-width:420px;background:#fff;border-radius:20px;padding:32px;box-shadow:0 2px 12px rgba(24,29,26,.06);text-align:center}h1{color:#005036;font-size:22px;margin:0 0 12px}p{color:#3F4943;line-height:1.5;margin:0 0 20px}button{background:#005036;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-weight:600;cursor:pointer}</style></head><body><main><h1>Sin conexión a internet</h1><p>Tus registros locales siguen a salvo en este dispositivo. Vuelve a intentarlo cuando recuperes la conexión.</p><button onclick="location.reload()">Reintentar</button></main></body></html>`,
            {
              status: 200,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          );
        })
    );
    return;
  }

  // Network-First con fallback a caché para activos locales
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
