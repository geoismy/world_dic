# 위치 지도 데이터

- `world-map.json` — 나라 화면의 위치 지도. 세계지도 색칠하기(geotasoo/coloring_world_map)의 `data/world.json`(Natural Earth 1:50m, public domain)을 메르카토르 도법(북위 84°~남위 60°)으로 미리 그려둔 것입니다.
- `build-map.mjs` — 위 파일을 만드는 스크립트 (`node build-map.mjs 0.2`). 숫자가 작을수록 가볍고 거칠어집니다.
- 나라 id는 상징 사전의 `id`(KOR, COK, GB-ENG …)로 찾고, 지도에 따로 없는 지역(잉글랜드·카탈루냐·티베트 등)은 속한 나라를 옅게 칠하고 위치에 점을 찍습니다.
