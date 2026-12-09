const CACHE_NAME = 'sat-tracking-v49';

const PRECACHE_ASSETS = [
    './',
    './index.html',
    './css/styles.css',
    './js/01-core-export.js',
    './js/02-auth-admin.js',
    './js/03-master-tracker.js',
    './js/04-forms-dashboard.js',
    './js/05-map-productivity.js',
    './js/06-trainees.js',
    './js/07-personnel-batch.js',
    './js/08-pwa-master-init.js',
    './js/09-pathway-l1l3.js',
    './manifest.json',
    './icon.svg',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png',
    './icon.png'
];

const CDN_SWR_ORIGINS = [
    'https://cdn.jsdelivr.net',
    'https://unpkg.com',
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
    );
});

self.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// เคลียร์ไฟล์แคชเวอร์ชันเก่าทิ้ง (สำคัญมากสำหรับการอัปเดตแอปที่ผู้ใช้โหลดไปแล้ว)
self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    // ปล่อยผ่านการเชื่อมต่อฐานข้อมูล Google เสมอ ไม่ให้ติดแคช
    if (e.request.url.includes('script.google') || e.request.url.includes('googleusercontent')) {
        return;
    }
    if (e.request.method !== 'GET') {
        return;
    }

    // Stale-While-Revalidate สำหรับ CDN ไลบรารีคงที่และฟอนต์ (โหลดไวแม้เน็ตอ่อน)
    if (CDN_SWR_ORIGINS.some((origin) => e.request.url.startsWith(origin))) {
        e.respondWith(
            caches.match(e.request).then((cached) => {
                const networkPromise = fetch(e.request).then((response) => {
                    if (response && (response.ok || response.type === 'opaque')) {
                        const cloned = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, cloned)).catch(() => {});
                    }
                    return response;
                }).catch(() => cached);
                return cached || networkPromise;
            })
        );
        return;
    }

    e.respondWith(
        // Network-First Strategy: พยายามดึงจากเน็ตก่อน ถ้าเน็ตหลุดถึงค่อยเอาจาก Cache
        fetch(e.request)
            .then((response) => {
                if (response && response.ok && e.request.url.startsWith(self.location.origin)) {
                    const cloned = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(e.request, cloned)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(e.request))
    );
});
