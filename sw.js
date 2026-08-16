const CACHE_NAME = 'home-expenses-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './css/style.css',
    './js/app.js',
    './manifest.json'
];

// ১. Install Event - ফাইলগুলো ক্যাশ মেমোরিতে সেভ করা
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
        .then(cache => {
            console.log('Service Worker: Caching Core Assets');
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// ২. Activate Event - পুরনো ক্যাশ ডিলিট করা
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        console.log('Service Worker: Clearing Old Cache');
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// ৩. Fetch Event - নেটওয়ার্ক ইন্টারসেপ্ট করা (Cache-First Strategy)
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
        .then(response => {
            // ক্যাশে থাকলে ক্যাশ থেকে রিটার্ন করবে, নাহলে নেটওয়ার্ক কল করবে
            return response || fetch(event.request);
        }).catch(() => {
            // যদি ইন্টারনেট না থাকে এবং ক্যাশেও না থাকে
            console.log("Offline mode fallback.");
        })
    );
});