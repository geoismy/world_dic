/**
 * 세계 상징 사전 — 시트 내용을 사이트에 반영하기
 *
 * 시트 메뉴 [세계 상징 사전 → 사이트에 반영]을 누르면
 * main_DB 탭을 data.json으로 만들어 깃허브(geoismy/world_dic)에 올립니다.
 * 1~2분 뒤 사이트(https://geoismy.github.io/world_dic/)에 나타납니다.
 *
 * 처음 한 번: [세계 상징 사전 → 깃허브 토큰 넣기]로 토큰을 저장하세요.
 * 토큰은 이 스크립트 안(스크립트 속성)에만 저장되고 시트에는 보이지 않습니다.
 */

const REPO = 'geoismy/world_dic';
const BRANCH = 'main';
const PATH = 'data.json';
const SHEET_NAME = 'main_DB';

// 사이트가 쓰는 칸만 담습니다(국가 가사 anthem_lyrics는 화면에 안 쓰므로 뺌)
const FIELDS = [
  'id', 'code', 'name', 'name_en', 'name_local', 'region', 'name_meaning',
  'capital', 'language', 'greet_hello', 'greet_thanks', 'greet_love',
  'nicknames', 'tags', 'flag_tags', 'emblem_tags', 'football_tags', 'colors',
  'emblem_url', 'flag_url', 'football_url', 'football_desc', 'football_wiki',
  'anthem_title', 'anthem_sub', 'anthem_youtube', 'anthem_note',
  'flag_meaning', 'emblem_meaning', 'football_meaning',
  'population', 'area', 'pop_area_source', 'major_cities', 'culture_tags',
  'emblem_desc', 'flag_desc', 'safety_url',
  'flag_wiki', 'flag_wiki_link', 'emblem_wiki', 'emblem_wiki_link'
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('세계 상징 사전')
    .addItem('사이트에 반영', 'publishToSite')
    .addSeparator()
    .addItem('깃허브 토큰 넣기', 'setGithubToken')
    .addToUi();
}

function setGithubToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('깃허브 토큰 넣기', '깃허브에서 만든 토큰(github_pat_로 시작)을 붙여 넣으세요.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim();
  if (!t) { ui.alert('토큰이 비어 있어요.'); return; }
  PropertiesService.getScriptProperties().setProperty('GITHUB_TOKEN', t);
  ui.alert('토큰을 저장했어요. 이제 [사이트에 반영]을 눌러 보세요.');
}

function buildData_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sh) throw new Error(SHEET_NAME + ' 탭을 찾지 못했어요.');
  const values = sh.getDataRange().getDisplayValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const idx = {};
  headers.forEach(function (h, i) { if (h) idx[h] = i; });
  if (idx.code === undefined) throw new Error('main_DB에 code 칸이 없어요.');

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const line = values[r];
    const code = String(line[idx.code] || '').trim();
    if (!code) continue;
    const obj = {};
    FIELDS.forEach(function (f) {
      if (idx[f] === undefined) return;
      const v = String(line[idx[f]] || '').trim();
      if (v) obj[f] = v;
    });
    rows.push(obj);
  }
  const stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ss");
  return { updated: stamp, count: rows.length, rows: rows };
}

function publishToSite() {
  const ui = SpreadsheetApp.getUi();
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) { ui.alert('먼저 [깃허브 토큰 넣기]로 토큰을 저장해 주세요.'); return; }

  let data;
  try { data = buildData_(); } catch (e) { ui.alert('데이터를 만들지 못했어요: ' + e.message); return; }

  const json = JSON.stringify(data);
  const content = Utilities.base64Encode(Utilities.newBlob(json).getBytes());
  const api = 'https://api.github.com/repos/' + REPO + '/contents/' + PATH;
  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };

  // 이미 있는 파일이면 sha가 필요함
  let sha = null;
  const g = UrlFetchApp.fetch(api + '?ref=' + BRANCH, { method: 'get', headers: headers, muteHttpExceptions: true });
  if (g.getResponseCode() === 200) sha = JSON.parse(g.getContentText()).sha;
  else if (g.getResponseCode() !== 404) {
    ui.alert('깃허브에 접속하지 못했어요 (' + g.getResponseCode() + ').\n토큰이 맞는지, 기한이 지나지 않았는지 확인해 주세요.');
    return;
  }

  const body = {
    message: '시트 반영 ' + data.updated + ' (' + data.count + '곳)',
    content: content,
    branch: BRANCH
  };
  if (sha) body.sha = sha;

  const p = UrlFetchApp.fetch(api, {
    method: 'put', headers: headers, contentType: 'application/json',
    payload: JSON.stringify(body), muteHttpExceptions: true
  });
  const code = p.getResponseCode();
  if (code === 200 || code === 201) {
    const kb = Math.round(json.length / 1024);
    ui.alert('반영했어요! (' + data.count + '곳, 약 ' + kb + 'KB)\n1~2분 뒤 사이트를 새로고침하면 보여요.');
  } else {
    ui.alert('올리지 못했어요 (' + code + ').\n' + p.getContentText().slice(0, 300));
  }
}
