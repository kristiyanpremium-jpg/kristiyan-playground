/*
 * Ultraviolet service worker entry.
 *
 * The sw.js shipped in the source tree was truncated mid-class: no fetch
 * listener, and EventEmitter referenced before it was defined, so the worker
 * installed and controlled /a/ but never intercepted a request. This is the
 * canonical boot: bundle, config, worker core, then the one listener that
 * actually routes.
 */
importScripts("/assets/ultra/bundle.js");
importScripts("/assets/ultra/config.js");
importScripts("/assets/ultra/sw-core.js");

const sw = new UVServiceWorker();
self.addEventListener("fetch", (event) => event.respondWith(sw.fetch(event)));
