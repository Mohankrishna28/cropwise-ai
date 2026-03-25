const CACHE_NAME = 'leafrise-v1';
const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './app.js'
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', event => {
    // Only cache GET requests, leave POST (API calls) alone
    if (event.request.method !== 'GET') return;
    
    event.respondWith(
        caches.match(event.request).then(response => {
            return response || fetch(event.request);
        })
    );
});
