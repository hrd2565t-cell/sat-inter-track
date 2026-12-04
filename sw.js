const CACHE_NAME = 'sat-tracking-v22';

const PRECACHE_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon.svg',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png',
    './icon.png'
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
