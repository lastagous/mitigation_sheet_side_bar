// タイムライン：サイドパネルが軽減表から書き出したもの（ライブラリの overlay-export.ts、形は v: 1）を
// URL の # の後ろに圧縮して入れて受け渡す。ここでは読み込みと、オーバーレイに出す「枠」へのまとめを行う。

// ---- URL への出し入れ（deflate-raw ＋ base64url） ----
const b64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function encodeTimeline(tl) {
  return b64url(await pipe(new TextEncoder().encode(JSON.stringify(tl)), new CompressionStream('deflate-raw')));
}

export async function decodeTimeline(code) {
  const tl = JSON.parse(new TextDecoder().decode(await pipe(unb64url(code), new DecompressionStream('deflate-raw'))));
  if (tl?.v !== 1 || !Array.isArray(tl.phases) || !Array.isArray(tl.rows)) throw new Error('タイムラインの形が違います');
  return tl;
}

// URL の # から読む（#tl=...）
export function timelineCode(hash = location.hash) {
  return new URLSearchParams(hash.replace(/^#/, '')).get('tl');
}

// ---- ジョブとアイコン ----
// フェーズタブ 3 行目のジョブ名 → icons/job/ のファイル名（ClassJob の番号。ロールの列は役割のアイコン）
export const JOB_FILE = {
  ナイト: 19, モンク: 20, 戦士: 21, 竜騎士: 22, 吟遊詩人: 23, 白魔道士: 24, 黒魔道士: 25, 召喚士: 27, 学者: 28,
  忍者: 30, 機工士: 31, 暗黒騎士: 32, 占星術師: 33, 侍: 34, 赤魔道士: 35, ガンブレイカー: 37, 踊り子: 38,
  リーパー: 39, 賢者: 40, ヴァイパー: 41, ピクトマンサー: 42,
  タンク: 'tank', ヒーラー: 'healer', DPS: 'dps',
};
export const jobIcon = job => (JOB_FILE[job] !== undefined ? `icons/job/${JOB_FILE[job]}.png` : '');
export const skillIcon = id => (id ? `icons/action/${id}.png` : '');

// ---- 枠へのまとめ ----
// 書き出しの時点で「種類が空で軽減もない行」「軽減のない AA」は除かれている。ここでは
//   1. 同じ名前が 3 秒以内の間隔で続くものを 1 つにして「×回数」
//   2. 同じ秒のものを 1 つの枠に（名前は 1 つ目だけ出し、残りは「ほか n」）
// をフェーズごとに行う。
export const isAA = key => key === 'AA' || /[ _]AA$/.test(key);
const RUN_GAP = 3;

export function prepare(tl) {
  let start = 0;
  const phases = tl.phases.map(p => {
    const ph = { name: p.name, label: p.label || p.name, start, end: start + (p.len || 0) };
    start = ph.end;
    return ph;
  });
  // 同じ表示名のフェーズ（絶アルテマの P4 が 2 つのタブに分かれているなど）は、タブ名の違う部分を足す
  for (const ph of phases) {
    const same = phases.filter(x => x.label === ph.label);
    if (same.length < 2 || ph.label.includes(' ')) continue;
    const rest = same.map(x => x.name.replace(/^[^_]*_/, ''));
    let k = 0;
    while (rest.every(r => r[k] && r[k] === rest[0][k])) k++;
    same.forEach((x, i) => { x.label = `${x.label} ${rest[i].slice(k) || i + 1}`; });
  }
  // skills の 4 つ目は、対象を選ぶスキル（鼓舞など）の対象のジョブ名（ライブラリ version 53 から。古い書き出しにはない）
  const skills = tl.skills.map(([j, name, icon, target]) => ({ job: tl.jobs[j], name, icon, target: target || '' }));
  const events = [];
  phases.forEach((ph, pi) => {
    const rows = tl.rows.filter(r => r[0] === pi).sort((a, b) => a[1] - b[1]);
    const runs = [];
    for (const [, t, key, shown, , used] of rows) {
      const name = shown || key.replace(/_AA$/, ' AA');
      const run = runs.find(x => x.key === key && t - x.last <= RUN_GAP && t !== x.last);
      if (run) { run.last = t; run.count++; run.used.push(...used); }
      else runs.push({ key, name, t, last: t, count: 1, used: [...used] });
    }
    runs.sort((a, b) => a.t - b.t);
    for (const r of runs) {
      let e = events.find(x => x.phase === pi && x.t === r.t);
      if (!e) events.push(e = { phase: pi, t: r.t, abs: ph.start + r.t, parts: [], used: [] });
      e.parts.push({ name: r.name, count: r.count, span: r.last - r.t });
      e.used.push(...r.used);
    }
  });
  for (const e of events) {
    e.skills = [...new Set(e.used)].map(i => skills[i]).filter(Boolean);
    delete e.used;
  }
  events.sort((a, b) => a.abs - b.abs);
  // フェーズの長さが分からない（Phase Map が空の）ときは、最後の攻撃までをそのフェーズの長さにする
  phases.forEach((ph, i) => {
    if (ph.end > ph.start) return;
    const last = events.filter(e => e.phase === i).at(-1);
    const len = last ? last.t : 0;
    ph.end = ph.start + len;
    for (let k = i + 1; k < phases.length; k++) { phases[k].start += len; phases[k].end += len; }
    events.forEach(e => { if (e.phase > i) e.abs += len; });
  });
  const jobs = tl.jobs.filter(j => skills.some(s => s.job === j));
  return { title: tl.title, phases, events, jobs, total: phases.at(-1)?.end || 0 };
}
