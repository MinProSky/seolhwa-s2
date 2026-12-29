// 설화봇 오프라인용 서비스 워커. 앱 파일을 고쳐 배포할 때 VERSION을 올리고, index.html의 업데이트 내역에도 적는다.
// 같은 계정의 다른 Pages 앱과 캐시 저장소를 같이 쓰므로, 이 앱 주소(scope)를 이름에 넣고 자기 캐시만 지운다.
const VERSION = "v78";
const PREFIX = `s2:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
// 설치용 아이콘과 넓은 화면·옛 아이폰용 그림은 넣지 않는다(새 판마다 모두가 다시 받는 양이라 무겁다). 그 그림은 쓰는 기기만 열 때 담아 둔다
const FILES = [
  "./", "index.html", "style.css", "main.js", "manifest.webmanifest",
  "core/alarms.js", "core/craft.js", "core/events.js", "core/factory.js", "core/prices.js", "core/push.js", "core/push-config.js", "core/realfarm.js", "core/reminders.js", "core/report.js", "core/store.js", "core/transfer.js",
  "games/index.js", "games/realfarm/data.js", "games/realfarm/excel.js", "games/realfarm/manual.js",
  "icons/brand.webp", "icons/icon-192.png",
  "icons/back.svg", "icons/tab-sources.svg", "icons/calc-tamjak.svg", "icons/calc-versus.svg", "icons/calc-make.svg", "icons/calc-enhance.svg", "icons/calc-bodda.svg", "icons/calc-goot.svg", "icons/calc-goal.svg", "icons/calc-now.svg", "icons/calc-plant.svg", "icons/calc-months.svg", "icons/calc-costume.svg",
  "icons/tab-guide.svg", "icons/tab-manual.svg", "icons/tab-calc.svg", "icons/tab-craft.svg", "icons/tab-alarms.svg",
  "images/seolhwa-banner-mobile.avif",
];

self.addEventListener("install", (e) => {
  // reload: 브라우저 HTTP 캐시의 옛 파일이 섞이지 않게 한 판을 새로 받는다
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

// 직전 판에 담아 둔 큰 그림은 다시 받지 않고 옮긴다(새 판이 들어온 바로 뒤에 끊겨도 보이게)
const carry = async (old) => {
  const from = await caches.open(old), to = await caches.open(CACHE);
  for (const f of ["images/seolhwa-banner.avif", "images/seolhwa-banner.jpg"]) { const hit = await from.match(f); if (hit) await to.put(f, hit); }
};
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => carry(k).catch(() => {}).then(() => caches.delete(k)))))
    .then(() => self.clients.claim()));
});

// 인터넷이 되면 서버에 물어 새 파일을 쓰고(no-cache: 공개 직후 10분 동안 옛 파일과 새 파일이 섞이지 않게), 끊기거나 서버 오류(5xx)면 설치 때 받아 둔 판으로 연다.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const fromCache = async (fallback) => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("./") : req.url.includes("/images/") ? await c.match("images/seolhwa-banner-mobile.avif") : undefined); // 아직 못 담은 큰 그림은 작은 것으로
    return hit || fallback || Response.error();
  };
  const keep = (res) => {
    if (res.status === 200 && req.url.includes("/images/")) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})); } // 못 담아도 그림은 보인다
    return res;
  };
  e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => (res.status >= 500 ? fromCache(res) : keep(res))).catch(() => fromCache()));
});

// 푸시 알림. 아이폰은 받고도 알림을 띄우지 않으면 허락을 거두므로, 내용을 못 읽어도 꼭 띄운다.
self.addEventListener("push", (e) => {
  let m; try { m = e.data.json(); } catch { /* 아래 기본 글 */ }
  const text = (s, or) => (typeof s === "string" && s ? s : or);
  // 내 알람의 이름은 서버에 없다. 이 기기에 적어 둔 글을 번호로 찾는다(core/push.js가 적는다)
  const mine = async () => { try { return (await (await (await caches.open(`s2-alarms:${self.registration.scope}`)).match("alarms")).json())[m.alarm]; } catch { return ""; } };
  e.waitUntil((m?.alarm ? mine() : Promise.resolve("")).then((named) => self.registration.showNotification(text(m?.title, "설화봇 알림"), { body: text(named, text(m?.body, "눌러서 확인하세요.")), icon: "icons/icon-192.png", tag: text(m?.tag, "push"), data: text(m?.url, "") })));
});

// 알림을 누르면 열려 있는 앱 창으로 간다. 푸시는 그 화면이나 공식 라운지 글을 연다.
const LOUNGE = "https://game.naver.com/lounge/REAL_FARM/";
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const to = typeof e.notification.data === "string" ? e.notification.data : "";
  let out = ""; try { out = new URL(to).href; } catch { /* 앱 안의 화면 */ } // ../로 라운지 밖을 가리키는 주소를 막으려고 풀어서 본다
  if (out.startsWith(LOUNGE)) return e.waitUntil(self.clients.openWindow(out));
  const page = new URL(to.startsWith("#") ? to : "#alarms", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(async ([w]) => {
    if (!w) return self.clients.openWindow(page);
    if (to.startsWith("#")) await w.navigate(page).catch(() => {}); // 못 옮겨도 창은 앞으로 가져온다
    return w.focus();
  }));
});
