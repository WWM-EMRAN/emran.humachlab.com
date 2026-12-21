const CACHE_NAME = 'emran-site-pwa-v9';
const OFFLINE_URL = './404.html';

const CORE_ASSETS = [
    './',
    './index.html',
    './curriculum_vitae.html',
    './section_details.html',
    './page_details.html',
    './404.html',
    './manifest.webmanifest',

    './assets/css/style.css',
    './assets/css/style_custom.css',

    './assets/img/myimg/EA_Logo_Footer.jpg',

    './assets/js/site-core.js',
    './assets/js/site-util.js',
    './assets/js/site-common.js',
    './assets/js/site-loader.js',
    './assets/js/site-index.js',
    './assets/js/site-section.js',
    './assets/js/site-cv.js',
    './assets/js/site-page.js',
    './assets/js/scripts.js',

    './assets/img/pwa/icon-192.png',
    './assets/img/pwa/icon-512.png',
    './assets/img/pwa/icon-maskable-512.png',
    './assets/img/pwa/apple-touch-icon.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

/** Put a successful basic GET response into the runtime cache. */
function putInCache(request, response) {
    if (!response || !response.ok || response.type === 'opaque') return;
    const copy = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    const isNavigate = request.mode === 'navigate';
    const isData = url.pathname.includes('/assets/data/');

    // 1. Page navigations and JSON data: network-first, cache fallback.
    //    This keeps content fresh and still works offline.
    if (isNavigate || isData) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    putInCache(request, response);
                    return response;
                })
                .catch(async () => {
                    const cached = await caches.match(request, { ignoreSearch: true });
                    if (cached) return cached;

                    if (isNavigate) {
                        const offline = await caches.match(OFFLINE_URL);
                        if (offline) return offline;
                    }

                    return new Response('', {
                        status: 408,
                        statusText: 'Offline'
                    });
                })
        );
        return;
    }

    // 2. Static assets: cache-first with background refresh (stale-while-revalidate).
    event.respondWith(
        caches.match(request).then(cached => {
            const networkFetch = fetch(request)
                .then(response => {
                    putInCache(request, response);
                    return response;
                })
                .catch(() => null);

            if (cached) {
                event.waitUntil(networkFetch);
                return cached;
            }

            return networkFetch.then(response => response || new Response('', {
                status: 408,
                statusText: 'Offline'
            }));
        })
    );
});
