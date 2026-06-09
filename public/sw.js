const CACHE_NAME = 'scanmerge-v1';
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/assets/index.css',
    '/assets/index.js',
    '/manifest.json',
    'https://cdn.jsdelivr.net/npm/lucide/dist/umd/lucide.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

// Cache all core assets on install
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[Service Worker] Caching app assets');
            return cache.addAll(ASSETS_TO_CACHE).catch(err => {
                console.error('[Service Worker] Caching failed:', err);
            });
        })
    );
    self.skipWaiting();
});

// Clean up old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        console.log('[Service Worker] Clearing old cache');
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Network-first falling back to cache Strategy
self.addEventListener('fetch', (event) => {
    // Only cache GET requests (do not cache local API POST routes)
    if (event.request.method !== 'GET' || event.request.url.includes('/api/')) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                // Check if response is valid
                if (!response || response.status !== 200 || response.type !== 'basic') {
                    return response;
                }
                // Clone response to save in cache
                const responseToCache = response.clone();
                caches.open(CACHE_NAME).then((cache) => {
                    cache.put(event.request, responseToCache);
                });
                return response;
            })
            .catch(() => {
                // If offline/network fails, load from cache
                return caches.match(event.request);
            })
    );
});
