/* 능률 보카 수능 고난도 - 서비스 워커
   앱 껍데기(HTML·단어 데이터·매니페스트·아이콘)를 캐시해서
   재방문 시 즉시 열리고 오프라인에서도 동작하게 한다. */
const CACHE = 'nhv-shell-v1';
const SHELL = [
  './',
  './index.html',
  './vocab-data.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function putCopy(request, response) {
  if (!response || !response.ok || response.type === 'opaque') return;
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  // 페이지 이동(HTML)은 네트워크 우선, 실패하면 캐시된 index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          putCopy('./index.html', response);
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 나머지 정적 파일은 캐시 우선 + 백그라운드 갱신
  const network = fetch(request).then((response) => {
    putCopy(request, response);
    return response;
  });

  event.respondWith(
    caches.match(request, { ignoreSearch: true })
      .then((cached) => cached || network.catch(() => cached))
  );
  event.waitUntil(network.then(() => {}).catch(() => {}));
});
