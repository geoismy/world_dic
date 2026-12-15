// 세계 상징 사전 - Service Worker
// 국기·국장 그림을 캐시해서 느린 인터넷에서도 빠르게 로드

const CACHE = 'wsd-img-v2';  // v1에는 실패한 그림이 저장돼 있을 수 있어 버림

self.addEventListener('install', function() {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
  // 이전 버전 캐시 정리
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE; })
            .map(function(k) { return caches.delete(k); })
      );
    })
  );
});

self.addEventListener('fetch', function(event) {
  var url = event.request.url;
  // Wikimedia 이미지와 사이트의 국기 아이콘만 캐시
  var isWiki = url.indexOf('upload.wikimedia.org') !== -1;
  var isFlag = url.indexOf('/flags/') !== -1 && url.slice(-4) === '.png';
  var isMap = url.indexOf('/map/world-map.json') !== -1;
  var isThumb = url.indexOf('i.ytimg.com') !== -1;
  if (!isWiki && !isFlag && !isMap && !isThumb) return;

  // 캐시 우선: 한 번 받은 그림은 다시 받지 않음 (느린 학교 인터넷용)
  event.respondWith(
    caches.open(CACHE).then(function(cache) {
      return cache.match(event.request).then(function(cached) {
        if (cached) return cached;
        // 다른 사이트 그림은 cors로 받아야 '제대로 받았는지'를 알 수 있음
        // (예전 방식은 결과가 가려져서, 실패한 응답까지 저장돼 그림이 계속 안 보였음)
        var req = (isWiki || isThumb) ? new Request(url, { mode: 'cors', credentials: 'omit' }) : event.request;
        return fetch(req).then(function(response) {
          if (response.ok) cache.put(event.request, response.clone());  // 성공한 그림만 저장
          return response;
        }, function() {
          return fetch(event.request);  // cors가 안 되면 원래 방식으로 받되 저장하지 않음
        });
      });
    })
  );
});
