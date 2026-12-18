// 公開中の軽減表（note の記事の無料部分にリンクがあるもの）を、配信オーバーレイ用のタイムラインにする（2026-12-15）。
//   入力：src/assets/sheets.json（tools/fetch-note-links.mjs が作る一覧。url が null のもの＝有料部分は使わない）
//   出力：src/overlay/timelines/index.json（設定ページの選択肢）と <スプレッドシートの ID>.json（タイムライン）
//   形はライブラリの overlay-export.ts（サイドパネルからの書き出し）と同じ v: 1。行の選び方も同じにすること。
//   公開中の軽減表には軽減のチェックがないので、jobs / skills は空になる。
//   読めない軽減表は前回のファイルを残して続ける（失敗にしない）。1 つも読めなければ終了コード 1。
//   使い方: node tools/overlay/public-timelines.mjs [一覧の JSON] [出力フォルダ]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const LIST = process.argv[2] || new URL('../../src/assets/sheets.json', import.meta.url);
const OUT = process.argv[3] ? pathToFileURL(path.resolve(process.argv[3]) + path.sep) : new URL('../../src/overlay/timelines/', import.meta.url);

// ---- xlsx（zip の中の XML）を読む。式のセルは保存されている計算結果（<v>）を使う ----
function unzip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('zip ではありません');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    files.set(name, () => {
      const data = buf.subarray(start, start + size);
      return (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const texts = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unescape(m[1])).join('');
const colNo = letters => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);

function readBook(buf) {
  const files = unzip(buf);
  const get = n => files.get(n)?.() ?? '';
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const rels = new Map([...get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s[^>]*>/g)].map(m => [attr(m[0], 'Id'), attr(m[0], 'Target')]));
  const sheets = new Map();
  for (const m of get('xl/workbook.xml').matchAll(/<sheet\s[^>]*>/g)) {
    const name = unescape(attr(m[0], 'name'));
    const target = rels.get(attr(m[0], 'r:id')).replace(/^\/?(xl\/)?/, 'xl/');
    sheets.set(name, () => readSheet(get(target), shared));
  }
  return sheets;
}

// 行の配列（0 始まり）。値は数値・文字列・true/false・null
function readSheet(xml, shared) {
  const rows = [];
  for (const m of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = attr(' ' + m[1], 'r');
    const [, letters, rowNo] = /^([A-Z]+)(\d+)$/.exec(ref);
    const type = attr(' ' + m[1], 't');
    const inner = m[2] ?? '';
    const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
    let value = null;
    if (type === 's') value = v != null ? shared[+v] : null;
    else if (type === 'b') value = v === '1';
    else if (type === 'str' || type === 'e') value = v != null ? unescape(v) : null;
    else if (type === 'inlineStr') value = texts(inner);
    else if (v != null) value = Number(v);
    const r = +rowNo - 1, c = colNo(letters) - 1;
    (rows[r] ||= [])[c] = value;
  }
  return rows;
}

// ---- タイムラインにする（overlay-export.ts と同じきまり） ----
const DAY = 86400;
const COL = { time: 3, action: 4, display: 5, type: 6 };   // D・E・F・G（0 始まり）
const FIRST_ROW = 26;                                        // 27 行目から
const isAA = key => key === 'AA' || /[ _]AA$/.test(key);
const seconds = v => (typeof v === 'number' ? Math.round(v * DAY * 10) / 10 : null);
const isPhaseSheet = rows => rows?.[3]?.[COL.action] === 'Skill';

// 戦闘の分け方も overlay-export.ts と同じ：Phase Map に並んだタブで 1 つ、Phase Map にないフェーズタブはタブごとに 1 つ
function toFights(title, sheets) {
  const read = name => sheets.get(name)?.();
  const names = [...sheets.keys()];
  const mapped = [];
  const map = read('Phase Map');
  if (map) {
    for (let r = 2; r <= 11; r++) {
      const name = map[r]?.[2];
      if (!name || !sheets.has(String(name))) continue;
      const rows = read(String(name));
      if (isPhaseSheet(rows)) mapped.push({ name: String(name), rows, len: seconds(map[r]?.[3]) });
    }
  }
  const inMap = new Set(mapped.map(t => t.name));
  const singles = names.filter(n => !inMap.has(n)).map(name => ({ name, rows: read(name) })).filter(x => isPhaseSheet(x.rows))
    .map(x => ({ title: `${title} ${x.name}`, tabs: [{ ...x, len: null }] }));
  const first = mapped.length ? names.findIndex(n => inMap.has(n)) : Infinity;
  const at = f => names.indexOf(f.tabs[0].name);
  // ほかに戦闘があるときは、Phase Map の戦闘の名前にフェーズの範囲を付ける（絶竜詩戦争 P2〜P7）
  const range = () => { const l = mapped.map(t => t.name.match(/P\d+/g)?.join('・') ?? t.name); return l.length > 1 ? `${l[0]}〜${l.at(-1)}` : l[0]; };
  const main = mapped.length ? [{ title: singles.length ? `${title} ${range()}` : title, tabs: mapped }] : [];
  return [...singles.filter(f => at(f) < first), ...main, ...singles.filter(f => at(f) >= first)]
    .map(f => toTimeline(f.title, f.tabs));
}

function toTimeline(title, tabs) {
  const tl = { v: 1, title, phases: [], jobs: [], skills: [], rows: [] };
  tabs.forEach(({ name, rows, len }, p) => {
    let last = 0;
    for (let i = FIRST_ROW; i < rows.length; i++) {
      const r = rows[i] || [];
      const t = seconds(r[COL.time]);
      const key = String(r[COL.action] ?? '').trim();
      if (t === null || !key) continue;
      last = Math.max(last, t);
      if (t < 0) continue;
      const type = String(r[COL.type] ?? '');
      if (isAA(key) || !type) continue;          // 軽減のチェックがないので、AA と種類が空の行は出さない
      const shown = String(r[COL.display] ?? '').trim() || key;
      tl.rows.push([p, t, key, shown === key ? '' : shown, type, []]);
    }
    const labels = name.match(/P\d+/g);
    tl.phases.push({ name, label: labels ? labels.join('・') : name, len: len ?? last });
  });
  return tl;
}

// ---- 一覧の軽減表をまとめて ----
const list = JSON.parse(fs.readFileSync(LIST, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const sections = [];
let ok = 0, failed = 0;
// 前回の一覧（読めなかったときに使う）：スプレッドシートの ID → 項目
const previous = new Map();
try {
  for (const sec of JSON.parse(fs.readFileSync(new URL('index.json', OUT), 'utf8')).sections) {
    for (const x of sec.items) {
      const id = x.file.replace(/(-\d+)?\.json$/, '');
      previous.set(id, [...(previous.get(id) ?? []), x]);
    }
  }
} catch { /* 初回 */ }
for (const section of list.sections ?? []) {
  const items = [];
  for (const item of section.items ?? []) {
    const id = /\/spreadsheets\/d\/([\w-]+)/.exec(item.url ?? '')?.[1];
    if (!id) continue;                             // 有料部分（リンクなし）は使わない
    try {
      const res = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const fights = toFights(item.title, readBook(Buffer.from(await res.arrayBuffer()))).filter(tl => tl.rows.length);
      if (!fights.length) throw new Error('攻撃の行がありません');
      fights.forEach((tl, i) => {
        const file = `${id}${fights.length > 1 ? `-${i + 1}` : ''}.json`;
        fs.writeFileSync(new URL(file, OUT), JSON.stringify(tl));
        console.log(`${tl.title}：フェーズ ${tl.phases.length}、攻撃 ${tl.rows.length} 行`);
        items.push({ title: tl.title, file });
      });
      ok++;
    } catch (e) {
      failed++;
      // 前回のファイルが残っていれば、前回の一覧のまま使う
      const before = previous.get(id) ?? [];
      console.warn(`${item.title}：読めませんでした（${e.message}）${before.length ? '。前回のものを使います' : ''}`);
      items.push(...before.filter(x => fs.existsSync(new URL(x.file, OUT))));
    }
  }
  if (items.length) sections.push({ title: section.title, items });
}
fs.writeFileSync(new URL('index.json', OUT), JSON.stringify({ updated: new Date().toISOString(), sections }, null, 1));
console.log(`読めた ${ok}、読めなかった ${failed}`);
if (!ok) process.exitCode = 1;
