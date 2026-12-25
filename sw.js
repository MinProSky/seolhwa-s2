// 설화봇 오프라인용 서비스 워커. 앱 파일을 고쳐 배포할 때 VERSION을 올리고, index.html의 업데이트 내역에도 적는다.
// 같은 계정의 다른 Pages 앱과 캐시 저장소를 같이 쓰므로, 이 앱 주소(scope)를 이름에 넣고 자기 캐시만 지운다.
const VERSION = "v23";
const PREFIX = `s2:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const FILES = [
  "./", "index.html", "style.css", "main.js", "manifest.webmanifest",
  "core/craft.js", "core/events.js", "core/factory.js", "core/prices.js", "core/realfarm.js", "core/reminders.js", "core/store.js", "core/transfer.js",
  "games/index.js", "games/realfarm/data.js", "games/realfarm/excel.js", "games/realfarm/manual.js",
  "icons/brand.webp", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  "icons/back.svg", "icons/tab-sources.svg", "icons/calc-tamjak.svg", "icons/calc-make.svg", "icons/calc-enhance.svg", "icons/calc-bodda.svg", "icons/calc-goot.svg", "icons/calc-costume.svg",
  "icons/tab-guide.svg", "icons/tab-manual.svg", "icons/tab-calc.svg", "icons/tab-craft.svg", "icons/tab-recipes.svg", "icons/tab-alarms.svg",
  "images/seolhwa-banner-mobile.avif", "images/seolhwa-square-mobile.avif",
  "images/seolhwa-banner.avif", "images/seolhwa-square.avif",
  "images/seolhwa-banner.jpg", "images/seolhwa-square.jpg", "images/title-seolhwa.svg",
];

self.addEventListener("install", (e) => {
  // reload: 브라우저 HTTP 캐시의 옛 파일이 섞이지 않게 한 판을 새로 받는다
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 인터넷이 되면 서버에 물어 새 파일을 쓰고(no-cache: 공개 직후 10분 동안 옛 파일과 새 파일이 섞이지 않게), 끊기거나 서버 오류(5xx)면 설치 때 받아 둔 판으로 연다.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const fromCache = async (fallback) => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("./") : undefined);
    return hit || fallback || Response.error();
  };
  e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => (res.status >= 500 ? fromCache(res) : res)).catch(() => fromCache()));
});

// 알림을 누르면 열려 있는 앱 창으로 간다.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow("./#alarms"))));
});
