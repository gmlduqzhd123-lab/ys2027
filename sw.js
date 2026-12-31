// 교직실무 포털 서비스 워커
// - 화면(HTML)은 언제나 서버에서 먼저 받아 와 최신 버전을 보여 주고, 오프라인일 때만 저장본을 쓴다.
// - CSS·JS는 주소에 ?v=버전 이 붙어 있어 버전이 바뀌면 새 파일을 받는다 (같은 버전은 저장본을 바로 사용).
// - 버전은 `node scripts/bump-version.mjs 3.2.0` 으로 이 파일과 index.html을 함께 올린다.
const VERSION = "6.1.0";
const CACHE_PREFIX = "ys2027-"; // 같은 주소의 다른 앱 캐시는 지우지 않는다
const CACHE_NAME = `${CACHE_PREFIX}edupotal-v${VERSION}`;
const NETWORK_TIMEOUT_MS = 3500;

const ASSETS = [
  "./",
  "./index.html",
  `./css/fonts.css?v=${VERSION}`,
  `./css/styles.css?v=${VERSION}`,
  `./js/data.js?v=${VERSION}`,
  `./js/qr.js?v=${VERSION}`,
  `./js/app/core.js?v=${VERSION}`,
  `./js/app/shell.js?v=${VERSION}`,
  `./js/app/home.js?v=${VERSION}`,
  `./js/app/doc.js?v=${VERSION}`,
  `./js/app/budget.js?v=${VERSION}`,
  `./js/app/role.js?v=${VERSION}`,
  `./js/app/lab.js?v=${VERSION}`,
  `./js/app/quiz.js?v=${VERSION}`,
  `./js/app/search.js?v=${VERSION}`,
  `./js/app/workshop-data.js?v=${VERSION}`,
  `./js/app/workshop.js?v=${VERSION}`,
  `./js/app.js?v=${VERSION}`,
  "./review.html",
  `./css/review.css?v=${VERSION}`,
  `./js/review.js?v=${VERSION}`,
  `./ys-install.js?v=${VERSION}`,
  // 글꼴은 첫 화면용(core)만 미리 저장한다. 나머지(ext)는 그 글자가 화면에 나올 때 받아 저장된다.
  "./fonts/pretendard-core.woff2",
  "./manifest.json",
  "./icons/icon.svg",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/landing-editorial.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function putInCache(request, response) {
  if (response && response.status === 200 && response.type === "basic") {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
}

// 화면: 네트워크 우선 (느리거나 끊기면 저장본)
function networkFirst(request) {
  return new Promise((resolve) => {
    let settled = false;
    const fallback = () =>
      caches
        .match(request, { ignoreSearch: true })
        .then((hit) => hit || caches.match("./index.html"))
        .then((hit) => hit || caches.match("./"));
    const timer = setTimeout(() => {
      fallback().then((hit) => {
        if (hit && !settled) {
          settled = true;
          resolve(hit);
        }
      });
    }, NETWORK_TIMEOUT_MS);

    fetch(request)
      .then((response) => {
        clearTimeout(timer);
        putInCache(request, response);
        if (!settled) {
          settled = true;
          resolve(response);
        }
      })
      .catch(() => {
        clearTimeout(timer);
        fallback().then((hit) => {
          if (!settled) {
            settled = true;
            resolve(hit || Response.error());
          }
        });
      });
  });
}

// 버전이 붙은 파일: 저장본 우선 (버전이 바뀌면 주소가 달라지므로 안전)
function cacheFirst(request) {
  return caches.match(request).then((hit) => hit || fetch(request).then((res) => putInCache(request, res)));
}

// 그 밖의 파일(아이콘 등): 저장본을 바로 보여 주고 뒤에서 새로 받아 둔다
function staleWhileRevalidate(request) {
  return caches.match(request).then((hit) => {
    const network = fetch(request)
      .then((res) => putInCache(request, res))
      .catch(() => hit);
    return hit || network;
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(networkFirst(request));
  } else if (url.searchParams.has("v")) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});
