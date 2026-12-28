const CACHE_NAME = "supplylink-shell-v2";
const APP_SHELL_PATHS = [
    "index.html",
    "styles.css",
    "app.js",
    "supabase/config.js",
    "manifest.webmanifest",
    "icons/icon.svg",
    "icons/icon-192.png",
    "icons/icon-512.png"
];
const APP_SHELL_URLS = APP_SHELL_PATHS.map(path => new URL(path, self.registration.scope).href);
const INDEX_URL = new URL("index.html", self.registration.scope).href;
const APP_SHELL_URL_SET = new Set(APP_SHELL_URLS);

async function cacheResponse(request, response) {
    if (response.ok) {
        try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
        } catch (error) {
            console.warn("SupplyLink could not update its offline cache.", error);
        }
    }

    return response;
}

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_SHELL_URLS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => Promise.all(
                cacheNames
                    .filter(cacheName => cacheName.startsWith("supplylink-shell-") && cacheName !== CACHE_NAME)
                    .map(cacheName => caches.delete(cacheName))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const request = event.request;
    const requestUrl = new URL(request.url);

    if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;

    if (request.mode === "navigate") {
        event.respondWith((async () => {
            try {
                const response = await fetch(request);
                return await cacheResponse(INDEX_URL, response);
            } catch (error) {
                console.warn("SupplyLink is offline; loading the cached app shell.", error);
                const cachedPage = await caches.match(INDEX_URL);
                if (cachedPage) return cachedPage;
                throw error;
            }
        })());
        return;
    }

    if (!APP_SHELL_URL_SET.has(requestUrl.href)) return;

    event.respondWith((async () => {
        try {
            const response = await fetch(request);
            return await cacheResponse(request, response);
        } catch (error) {
            console.warn(`SupplyLink could not fetch ${requestUrl.pathname}; trying the app cache.`, error);
            const cachedResource = await caches.match(request);
            if (cachedResource) return cachedResource;
            throw error;
        }
    })());
});
