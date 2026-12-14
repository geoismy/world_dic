// 컬러링 지도(world-lo.json, Natural Earth)로 상징 사전용 위치 지도 데이터 만들기
import fs from 'fs';
import { geoMercator, geoPath, geoGraticule } from 'd3-geo';
import * as topojson from 'topojson-client';
import { presimplify, quantile, simplify } from 'topojson-simplify';

let topo = JSON.parse(fs.readFileSync('/tmp/cwm/data/world.json'));
topo = presimplify(topo);
topo = simplify(topo, quantile(topo, parseFloat(process.argv[2] || '0.7')));
const db = JSON.parse(fs.readFileSync('/home/claude/data/main_db_new.json')).values;
const H = db[0].map(s => s.trim());
const rows = db.slice(1).map(r => Object.fromEntries(H.map((h, i) => [h, (r[i] || '').trim()])));

const W = 1000;
// 메르카토르: 가로 1000 = 경도 360°, 위도는 북위 84° ~ 남위 60° (남극 제외)
const LAT_N = 84, LAT_S = -60;
const proj = geoMercator().scale(W / (2 * Math.PI)).translate([W / 2, 0]);
const yN = proj([0, LAT_N])[1], yS = proj([0, LAT_S])[1];
proj.translate([W / 2, -yN]);
const Hh = Math.round(yS - yN);
proj.clipExtent([[0, 0], [W, Hh]]);
const path = geoPath(proj);
const r1 = s => s.replace(/(\d+\.\d)\d+/g, '$1');
const feats = topojson.feature(topo, topo.objects.countries).features;
const shapes = {};
const boxes = {};
for (const f of feats) {
  const d = path(f);
  if (!d) continue;
  shapes[f.id] = r1(d);
  // 가장 큰 덩어리의 범위 (러시아·프랑스처럼 흩어진 나라도 본토 중심으로 확대)
  let best = null, bestA = -1;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const p of polys) {
    const g = { type: 'Polygon', coordinates: p };
    const a = path.area(g);
    if (a > bestA) { bestA = a; best = g; }
  }
  const b = path.bounds(best);
  boxes[f.id] = b.flat().map(v => Math.round(v * 10) / 10);
}
const sphere = `M0,0H${W}V${Hh}H0Z`;
const grat = r1(path(geoGraticule().step([30, 30]).extent([[-180, LAT_S], [180, LAT_N + 0.01]])()));

// 사전의 나라 id → 지도 id
const ALIAS = { XKX: 'KOS', ESH: 'SAH', SSD: 'SDS', PSE: 'PSX', 'CN-XZ': 'CHN' };
const map = {};
const miss = [];
for (const r of rows) {
  const id = r.id;
  let mid = ALIAS[id] || id;
  let sub = false;
  if (!shapes[mid]) {
    if (r.parent_id && shapes[r.parent_id]) { mid = r.parent_id; sub = true; }
    else if (id.startsWith('GB-') && shapes.GBR) { mid = 'GBR'; sub = true; }
    else if (id.startsWith('ES-') && shapes.ESP) { mid = 'ESP'; sub = true; }
    else { miss.push(id + ' ' + r.name); mid = null; }
  }
  if (id === 'CN-XZ') sub = true;
  let lat = parseFloat(r.center_lat), lng = parseFloat(r.center_lng);
  if (isNaN(lat)) { lat = parseFloat(r.capital_lat); lng = parseFloat(r.capital_lng); }
  const pt = isNaN(lat) ? null : proj([lng, lat]).map(v => Math.round(v * 10) / 10);
  map[id] = { m: mid, sub, pt };
}
const out = { w: W, h: Hh, sphere, grat, shapes, boxes, map };
fs.writeFileSync('/home/claude/world_dic/map/world-map.json', JSON.stringify(out));
console.log('size', fs.statSync('/home/claude/world_dic/map/world-map.json').size, 'h', Hh, 'missing', miss);
console.log('no point', Object.entries(map).filter(([k, v]) => !v.pt).map(([k]) => k));
