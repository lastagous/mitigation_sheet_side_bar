// 配信画面の 14 案（design.html で決めたもの）。1920×1080 の画面の上に置く前提の HTML を返す。
// v は tracker.js の view()。opts.mode は 'icon'（スキルはアイコンだけ）か 'named'（アイコン＋スキル名）
import { jobIcon, skillIcon } from './timeline.js';
import { fmtTime as T } from './tracker.js';

export const DESIGNS = [
  { id: 'A1', group: 'A', title: '標準', note: '上に時間、下に攻撃を 2 つ。' },
  { id: 'A2', group: 'A', title: '次の攻撃を主役に', note: '次の攻撃までの秒数を大きく出します。' },
  { id: 'A3', group: 'A', title: '縦のタイムライン', note: '上が今、下へ行くほど先（30 秒先まで）。' },
  { id: 'A4', group: 'A', title: 'ゲージ', note: '時間切れと攻撃までを、減っていくバーで出します。' },
  { id: 'A5', group: 'A', title: '表', note: '攻撃を表の行で並べます。' },
  { id: 'B1', group: 'B', title: '1 本の帯', note: '左に時間、右に攻撃を 1 行で。スキルはアイコンだけ。' },
  { id: 'B2', group: 'B', title: '字幕', note: '帯を置かず、字幕のように下の中央に出します。' },
  { id: 'B3', group: 'B', title: '横のタイムライン', note: '30 秒先までの目盛りに攻撃の印。スキルはアイコンだけ。' },
  { id: 'B4', group: 'B', title: '2 段', note: '下の段に次の攻撃、上の段にその次。' },
  { id: 'C1', group: 'C', title: '細いヘッダー', note: '高さ 52px の帯に 1 行で。スキルはアイコンだけ。' },
  { id: 'C2', group: 'C', title: '中央を空ける', note: '左上に時間、右上に攻撃。中央は透明。' },
  { id: 'C3', group: 'C', title: 'フェーズの進行バー付き', note: '上端に戦闘全体の進み具合。' },
  { id: 'C4', group: 'C', title: '右上のカード', note: '右上に時間・次・その次のカード。' },
  { id: 'C5', group: 'C', title: '上の帯にタイムライン', note: 'B3 のタイムラインを上の帯に。' },
];
export const GROUPS = { A: '箱型（ゲーム内のチャットを隠す。16:9）', B: 'ゲーム画面の下の帯', C: 'ゲーム画面の上の帯' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NONE = { in: null, parts: [], skills: [] };

export function render(id, v, opts = {}) {
  const mode = opts.mode === 'named' ? 'named' : 'icon';
  const [N1 = NONE, N2 = NONE] = v.next;
  const S = n => (n.in == null ? '' : Math.ceil(n.in));
  const sec = n => (n.in == null ? '' : `<span class="num">${S(n)}</span><small>秒</small>`);

  // スキル：ジョブアイコンの後ろにそのジョブのスキルを並べる。iconOnly は狭い所（名前を選んでいてもアイコンだけ）
  const chips = (sk, iconOnly, alwaysNamed) => {
    const named = alwaysNamed || (mode === 'named' && !iconOnly);
    const groups = [];
    for (const s of sk) {
      const g = groups.find(x => x.job === s.job);
      g ? g.list.push(s) : groups.push({ job: s.job, list: [s] });
    }
    return `<span class="chips">${groups.map(g => {
      const ji = jobIcon(g.job);
      const head = ji ? `<img class="jb" src="${ji}" alt="${esc(g.job)}" title="${esc(g.job)}">` : `<span class="jbt">${esc(g.job)}</span>`;
      return `<span class="grp">${head}${g.list.map(s => {
        const si = skillIcon(s.icon);
        const img = si ? `<img class="s" src="${si}" alt="">` : '';
        const label = named || !si ? esc(s.name) : '';
        return `<span class="chip ${named || !si ? 'named' : ''}" title="${esc(g.job)}：${esc(s.name)}">${img}${label}</span>`;
      }).join('')}</span>`;
    }).join('')}</span>`;
  };

  // 名前：枠に収まるまで文字を縮める（fitNames）。「A or B」は「A／B」に、同じ秒の 2 つ目以降は「ほか n」
  const piece = p => `<span class="ft">${esc(p.name.replace(/ or /g, '／'))}</span>${p.count > 1 ? `<span class="cnt">×${p.count}</span>` : ''}`;
  const nm = e => {
    const p0 = e.parts[0];
    if (!p0) return '';
    if (e.parts.length === 1) return `<span class="fit">${piece(p0)}</span>${p0.count > 1 ? `<span class="sub">${Math.round(p0.span)} 秒の間に ${p0.count} 回</span>` : ''}`;
    return `<span class="fit">${piece(p0)}<span class="cnt">ほか ${e.parts.length - 1}</span></span>`;
  };

  const inline3 = () => `<span>戦闘<b class="num">${T(v.elapsed)}</b></span><span>${esc(v.phase)} 残り<b class="num">${T(v.phaseLeft)}</b></span><span>全体 残り<b class="num">${T(v.totalLeft)}</b></span>`;
  const times3 = (pl = '残り', tl = '全体 残り') =>
    `<div><span class="lb">戦闘時間</span><span class="num">${T(v.elapsed)}</span></div>
     <div><span class="lb">${esc(v.phase)} ${pl}</span><span class="num">${T(v.phaseLeft)}</span></div>
     <div><span class="lb">${tl}</span><span class="num">${T(v.totalLeft)}</span></div>`;
  const abox = (cls, inner) => `<div class="abox ${cls}">${inner}</div>`;
  const ph = v.phases.find(p => p[0] === v.phase && p[1] <= v.t && v.t < p[2]) || v.phases.find(p => p[0] === v.phase) || ['', 0, 1];

  const R = {
    A1: () => abox('a1', `
      <div class="top">${inline3()}</div>
      <div class="row"><div class="cd soon">${sec(N1)}</div><div><div class="nm">${nm(N1)}</div>${chips(N1.skills)}</div></div>
      <div class="row two"><div class="cd">${sec(N2)}</div><div><div class="nm">${nm(N2)}</div>${chips(N2.skills, true)}</div></div>`),

    A2: () => abox('a2', `
      <div class="lb2">次の攻撃</div>
      <div class="big"><div class="cd soon">${sec(N1)}</div><div class="nm">${nm(N1)}</div></div>
      ${chips(N1.skills)}
      <div class="then"><span class="lb">その次</span><b class="num">${S(N2)}${N2.in == null ? '' : '秒'}</b><b>${nm(N2)}</b>${chips(N2.skills, true)}</div>
      <div class="foot">${inline3()}</div>`),

    A3: () => {
      const y = s => Math.min(s, 30) / 30 * 100;
      const ticks = [0, 10, 20, 30].map(s => `<div class="tick num" style="top:${y(s)}%">${s ? '+' + s + '秒' : '今'}</div>`).join('');
      // 近い攻撃どうしが重ならないよう、2 つ目は 1 つ目から 42% 以上離す（点の位置は少しずれる）
      const t1 = y(N1.in ?? 0), t2 = Math.max(y(N2.in ?? 0), t1 + 42);
      const ev = (n, cls, top) => n.in == null || n.in > 30 ? '' : `<div class="ev ${cls}" style="top:${Math.min(top, 100)}%"><span class="dot"></span><div class="b"><span class="nm">${nm(n)}</span><span class="cd num">${S(n)}秒後</span>${chips(n.skills, true)}</div></div>`;
      return abox('a3', `<div class="top">${inline3()}</div><div class="axis">${ticks}<div class="now"></div>${ev(N1, 'one', t1)}${ev(N2, 'two', t2)}</div>`);
    },

    A4: () => {
      const phPct = Math.min(100, (v.t - ph[1]) / Math.max(1, ph[2] - ph[1]) * 100);
      const totPct = Math.min(100, v.t / Math.max(1, v.total) * 100);
      const atk = (n, cls) => `<div class="atk ${cls}"><div class="h"><span class="nm">${nm(n)}</span><span class="cd num ${cls === 'one' ? 'soon' : ''}">${S(n)}${n.in == null ? '' : '秒'}</span></div>
        <div class="g"><span style="width:${Math.min(30, n.in ?? 0) / 30 * 100}%"></span></div>${chips(n.skills, true)}</div>`;
      return abox('a4', `
      <div class="tms">
        <div>戦闘時間<b class="num">${T(v.elapsed)}</b></div>
        <div>${esc(v.phase)} 時間切れまで<b class="num">${T(v.phaseLeft)}</b><div class="g"><span style="width:${100 - phPct}%"></span></div></div>
        <div>全体の時間切れまで<b class="num">${T(v.totalLeft)}</b><div class="g"><span style="width:${100 - totPct}%"></span></div></div>
      </div>
      <div class="atks">${atk(N1, 'one')}${atk(N2, 'two')}</div>`);
    },

    A5: () => abox('a5', `
      <div class="tbl"><table><tr><th>あと</th><th>攻撃と軽減</th></tr>
        <tr><td class="cd num soon">${S(N1)}${N1.in == null ? '' : '秒'}</td><td class="nm">${nm(N1)}${chips(N1.skills)}</td></tr>
        <tr class="two"><td class="cd num">${S(N2)}${N2.in == null ? '' : '秒'}</td><td class="nm">${nm(N2)}${chips(N2.skills, true)}</td></tr></table></div>
      <div class="foot">${inline3()}</div>`),

    B1: () => `<div class="b1">
      <div class="tm">${inline3()}</div>
      <div class="sep"></div>
      <div class="atk"><span class="cd num soon">${S(N1)}${N1.in == null ? '' : '秒'}</span><span class="nm">${nm(N1)}</span>${chips(N1.skills, true)}</div>
      <span class="arrow">${N2.in == null ? '' : '›'}</span>
      <div class="atk two"><span class="cd num">${S(N2)}${N2.in == null ? '' : '秒'}</span><span class="nm">${nm(N2)}</span>${chips(N2.skills, true)}</div>
    </div>`,

    B2: () => `<div class="b2">
      <div class="lines"><div class="l l1"><span class="num soon">${S(N1)}${N1.in == null ? '' : '秒'}</span>${nm(N1)}${chips(N1.skills)}</div>
      <div class="l l2">${N2.in == null ? '' : `その次　${S(N2)}秒　`}${nm(N2)}${chips(N2.skills, true)}</div></div>
      <div class="tm">戦闘 <b class="num">${T(v.elapsed)}</b><br>${esc(v.phase)} 残り <b class="num">${T(v.phaseLeft)}</b>　全体 残り <b class="num">${T(v.totalLeft)}</b></div>
    </div>`,

    B3: () => {
      const W = 1500, x = s => Math.min(s, 30) / 30 * W;
      const ticks = [0, 5, 10, 15, 20, 25, 30].map(s => `<div class="tk num" style="left:${x(s)}px">${s ? '+' + s : '今'}</div>`).join('');
      const vis = n => n.in != null && n.in <= 30;
      const mk = (n, cls) => vis(n) ? `<div class="mk ${cls}" style="left:${x(n.in)}px"></div>` : '';
      const ev = (n, cls) => vis(n) ? `<div class="ev ${cls}" data-x="${x(n.in)}" style="left:${x(n.in)}px"><div class="nm"><span class="num">${S(n)}秒</span>${nm(n)}</div>${chips(n.skills, true)}</div>` : '';
      return `<div class="b3">
      <div class="tm">戦闘<b class="num">${T(v.elapsed)}</b><br>${esc(v.phase)} 残り<b class="num">${T(v.phaseLeft)}</b>　全体 残り<b class="num">${T(v.totalLeft)}</b></div>
      <div class="tl"><div class="base"></div>${ticks}<div class="nowl"></div>${mk(N1, 'one')}${mk(N2, 'two')}${ev(N1, 'one')}${ev(N2, 'two')}</div>
    </div>`;
    },

    B4: () => `<div class="b4">
      <div class="r r1"><span class="cd num">${S(N2)}${N2.in == null ? '' : '秒'}</span><span>${nm(N2)}</span>${chips(N2.skills, true)}</div>
      <div class="r r2"><span class="cd num soon">${S(N1)}${N1.in == null ? '' : '秒'}</span><span>${nm(N1)}</span>${chips(N1.skills)}</div>
      <div class="tm">${times3()}</div>
    </div>`,

    C1: () => `<div class="c1">
      ${inline3()}
      <span class="sp"></span>
      <span><b class="num soon">${S(N1)}${N1.in == null ? '' : '秒'}</b> <b>${nm(N1)}</b></span>${chips(N1.skills, true)}
      <span class="sep"></span>
      <span class="two"><b class="num">${S(N2)}${N2.in == null ? '' : '秒'}</b> ${nm(N2)}</span><span class="two">${chips(N2.skills, true)}</span>
    </div>`,

    C2: () => `<div class="c2">
      <div class="tm">${times3('時間切れまで', '全体の時間切れまで')}</div>
      <div class="atks">
        <div class="atk one"><span class="cd num soon">${S(N1)}${N1.in == null ? '' : '秒'}</span><span class="nm">${nm(N1)}</span>${chips(N1.skills)}</div>
        <div class="atk two"><span class="cd num">${S(N2)}${N2.in == null ? '' : '秒'}</span><span>${nm(N2)}</span>${chips(N2.skills, true)}</div>
      </div>
    </div>`,

    C3: () => {
      const x = s => s / Math.max(1, v.total) * 1920;
      const segs = v.phases.map(([n, a, b]) => `<div class="seg ${n === v.phase && a <= v.t && v.t < b ? 'cur' : ''}" style="width:${x(b - a)}px">${esc(n)}</div>`).join('');
      return `<div class="c3">
      <div class="fill" style="width:${x(v.t)}px"></div>
      <div class="bar">${segs}</div><div class="nowm" style="left:${x(v.t)}px"></div>
      <div class="row">
        ${inline3()}
        <span class="sp"></span>
        <span><b class="num soon">${S(N1)}${N1.in == null ? '' : '秒'}</b> <b>${nm(N1)}</b></span>${chips(N1.skills, true)}
        <span class="two"><b class="num">${S(N2)}${N2.in == null ? '' : '秒'}</b> ${nm(N2)}</span><span class="two">${chips(N2.skills, true)}</span>
      </div>
    </div>`;
    },

    C4: () => `<div class="c4">
      <div class="card tm"><div><span class="lb">戦闘</span><span class="num">${T(v.elapsed)}</span></div>
        <div><span class="lb">${esc(v.phase)} 残り</span><span class="num">${T(v.phaseLeft)}</span></div>
        <div><span class="lb">全体 残り</span><span class="num">${T(v.totalLeft)}</span></div></div>
      ${N1.in == null ? '' : `<div class="card one"><div class="h"><span class="nm">${nm(N1)}</span><span class="cd num soon">${S(N1)}秒</span></div>${chips(N1.skills)}</div>`}
      ${N2.in == null ? '' : `<div class="card two"><div class="h"><span class="nm">${nm(N2)}</span><span class="cd num">${S(N2)}秒</span></div>${chips(N2.skills)}</div>`}
    </div>`,

    C5: () => {
      const W = 1150, x = s => Math.min(s, 30) / 30 * W;
      const vis = n => n.in != null && n.in <= 30;
      const mk = (n, cls) => vis(n) ? `<div class="mk ${cls}" style="left:${x(n.in)}px"></div>` : '';
      const ev = (n, cls) => vis(n) ? `<div class="ev ${cls}" data-x="${x(n.in)}" style="left:${x(n.in)}px"><div class="h"><span class="cd num">${S(n)}秒</span><span class="nm">${nm(n)}</span></div>${chips(n.skills, true)}</div>` : '';
      return `<div class="c5">
      <div class="tm">${inline3()}</div>
      <div class="tl">${mk(N1, 'one')}${mk(N2, 'two')}${ev(N1, 'one')}${ev(N2, 'two')}</div>
    </div>`;
    },
  };
  // 著作物利用条件の表記（アイコンを使うため）。各案のいちばん外の枠の右下に小さく入れる
  const html = (R[id] || R.A1)().replace(/<\/div>\s*$/, '<span class="cr">© SQUARE ENIX</span></div>');
  return `<div class="design mode-${mode}">${html}</div>`;
}

// 小窓（PiP）：自分のジョブのスキルだけを、名前付きで出す
export function renderPip(v, job) {
  const mine = n => n.skills.filter(s => s.job === job);
  const esc2 = esc;
  const piece = p => `<span class="ft">${esc2(p.name.replace(/ or /g, '／'))}</span>${p.count > 1 ? `<span class="cnt">×${p.count}</span>` : ''}`;
  const nm = e => e.parts[0] ? `<span class="fit">${piece(e.parts[0])}${e.parts.length > 1 ? `<span class="cnt">ほか ${e.parts.length - 1}</span>` : ''}</span>` : '';
  const chipsNamed = sk => `<span class="chips"><span class="grp">${jobIcon(job) ? `<img class="jb" src="${jobIcon(job)}" alt="">` : ''}${sk.map(s =>
    `<span class="chip named">${skillIcon(s.icon) ? `<img class="s" src="${skillIcon(s.icon)}" alt="">` : ''}${esc2(s.name)}</span>`).join('')}</span></span>`;
  const row = (n, cls) => {
    if (!n) return '';
    const sk = mine(n);
    return `<div class="r ${cls}"><div class="cd num ${cls === 'one' ? 'soon' : ''}">${Math.ceil(n.in)}秒</div>
      <div class="b"><span class="nm">${nm(n)}</span>${sk.length ? chipsNamed(sk) : '<span class="none">出番なし</span>'}</div></div>`;
  };
  const [n1, n2] = v.next;
  let html = row(n1, 'one') + row(n2, 'two');
  if (!n1) html = '<div class="none">この先の攻撃はありません</div>';
  else if (job && !mine(n1).length && !(n2 && mine(n2).length)) {
    const n = v.next.slice(2).find(x => mine(x).length);
    if (n) html += `<div class="mine">自分の次の出番　${Math.ceil(n.in)}秒後　${nm(n)}　${mine(n).map(s => esc2(s.name)).join('・')}</div>`;
  }
  return html;
}

// 名前が枠からはみ出すときは、文字を小さくする（元の 60%・16px まで。それでも入らなければ末尾を「…」）
export function fitNames(root) {
  root.querySelectorAll('.fit').forEach(el => {
    el.style.fontSize = '';
    const base = parseFloat(getComputedStyle(el).fontSize);
    const over = () => el.scrollWidth > el.clientWidth || [...el.querySelectorAll('.ft')].some(t => t.scrollWidth > t.clientWidth);
    const min = Math.max(base * 0.6, 16);
    for (let f = base; over() && f > min; f -= 1) el.style.fontSize = f + 'px';
  });
}

// 横のタイムライン（B3・C5）：前の名前と重なるときは右へずらす（本当の時刻は下の印で示す）
export function pushLabels(root) {
  root.querySelectorAll('.tl').forEach(tl => {
    let min = 0;
    tl.querySelectorAll('.ev[data-x]').forEach(ev => {
      const x = +ev.dataset.x, left = Math.max(x, min);
      ev.style.left = left + 'px';
      ev.classList.toggle('shift', left > x);
      min = left + ev.offsetWidth + 16;
    });
  });
}
