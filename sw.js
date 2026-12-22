// 설화S2 오프라인용 서비스 워커. 파일을 고치면 VERSION을 올려 옛 캐시를 비운다.
const VERSION = "s2-v1";
const FILES = [
  "./", "index.html", "style.css", "main.js", "manifest.webmanifest",
  "core/calc.js", "core/maker.js", "core/reminders.js",
  "games/index.js", "games/realfarm/data.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 같은 주소의 파일은 인터넷을 먼저 쓰고(새 판 반영), 끊기면 캐시로 연다.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))));
});

// 알림을 누르면 열려 있는 앱 창으로 간다.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow("./#alarms"))));
});
