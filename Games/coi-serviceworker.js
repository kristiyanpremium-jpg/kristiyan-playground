/*! coi-serviceworker v0.1.7 — cross-origin isolation for static hosts.
   Adds COOP/COEP so SharedArrayBuffer, WASM threads and Unity multithreaded
   builds work on GitHub Pages / Cloudflare Pages without server config.
   Scoped to /Games/ — registers once, reloads once, then stays passive. */
if (typeof window === "undefined") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener("message", (event) => {
    if (event.data && event.data.type === "deregister") {
      self.registration
        .unregister()
        .then(() => self.clients.matchAll())
        .then((clients) => {
          clients.forEach((client) => client.navigate(client.url));
        });
    }
  });

  async function coiHeader(path, request) {
    const cache = await caches.open("coi-serviceworker");
    try {
      const cached = await cache.match(request);
      let response;
      if (cached) {
        response = cached;
      } else {
        response = await fetch(request);
        if (response.status === 0) return response;
        await cache.put(request, response.clone());
      }
      const headers = new Headers(response.headers);
      headers.set("Cross-Origin-Embedder-Policy", "credentialless");
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    } catch (err) {
      return fetch(request);
    }
  }

  self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.cache === "only-if-cached" && req.mode !== "same-origin") return;
    if (req.method !== "GET") return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    event.respondWith(coiHeader(url.pathname, req));
  });
} else {
  (() => {
    const reloadedKey = "coiReloadedBySelf";
    if (window.crossOriginIsolated) {
      sessionStorage.removeItem(reloadedKey);
    } else {
      if (sessionStorage.getItem(reloadedKey)) return;
      if (!window.isSecureContext) return;
      const coi = {
        shouldRegister: () => !window.crossOriginIsolated,
        shouldDeregister: () => false,
        doReload: () => {
          sessionStorage.setItem(reloadedKey, "1");
          window.location.reload();
        },
        quiet: false,
        force: false
      };
      if (window.coi === undefined) window.coi = coi;
      else Object.assign(window.coi, coi);
    }

    navigator.serviceWorker
      .register(window.document.currentScript ? window.document.currentScript.src : "coi-serviceworker.js", { scope: "./" })
      .then((registration) => {
        registration.addEventListener("updatefound", () => {
          if (window.coi.shouldReload && !window.coi.shouldReload()) return;
        });
        if (window.crossOriginIsolated) return;
        if (registration.active && !navigator.serviceWorker.controller) {
          window.location.reload();
        } else if (registration.active) {
          window.location.reload();
        }
      })
      .catch((err) => {
        console.warn("[coi] registration failed", err);
      });

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (window.crossOriginIsolated) return;
      window.location.reload();
    });
  })();
}
