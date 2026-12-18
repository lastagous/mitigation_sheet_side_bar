// 描き直しを、作り直しではなく「差分の書き換え」にして、攻撃の出入りと入れ替わりを動かす。
// - data-k（攻撃ごとの目印）が付いた要素は、同じ目印どうしを同じ要素として使い続ける
//   ・新しく現れた要素：fx-in（ふわっと出る）
//   ・なくなった要素：その場に残して fx-out（ふわっと消える）、終わったら外す
//   ・位置が変わった要素（「その次」が「次」に繰り上がるなど）：元の位置からすべらせる
//   ・class の付け替え（two → one、黄色の soon など）は、CSS の transition で色が移る
// - 目印のない要素は、同じ並びの同じタグどうしで中身を書き換える
// 時刻の文字など、目印のない所は今までどおりすぐ変わる。

const DUR_MOVE = 450;
const DUR_OUT = 350;
// 入れ替わりの順番：過ぎた攻撃が消える → 少し遅れて繰り上がる → 新しい攻撃が出る（同じ場所で重ならないように）
const DELAY_MOVE = 150;
const DELAY_IN = 450;

export function patch(root, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const scale = root.getBoundingClientRect().width / (root.offsetWidth || 1) || 1;
  const base = root.getBoundingClientRect();

  // 書き換える前の、目印つき要素の位置（すべらせる・消える場所に残すのに使う）
  const before = new Map();
  root.querySelectorAll('[data-k]').forEach(el => {
    const r = el.getBoundingClientRect();
    before.set(el, { x: (r.left - base.left) / scale, y: (r.top - base.top) / scale,
                     left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
  });

  const entered = [];
  const left = [];
  morphChildren(root, tpl.content, entered, left);

  // 消えるもの：元の場所に浮かせて残し、消えてから外す（表の行は浮かせられないので、その場で消す）
  for (const el of left) {
    const b = before.get(el);
    el.removeAttribute('data-k');
    el.classList.add('fx-leave');
    if (b && el.tagName !== 'TR' && el.tagName !== 'TD') {
      Object.assign(el.style, { position: 'absolute', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', margin: '0', transform: '', transition: 'none' });
    }
    el.classList.add('fx-out');
    setTimeout(() => el.remove(), DUR_OUT);
  }

  // すべらせる：前の位置との差を transform で打ち消してから、0 に戻す
  const swap = left.length > 0;
  root.querySelectorAll('[data-k]').forEach(el => {
    const b = before.get(el);
    if (!b || getComputedStyle(el).position === 'absolute') return; // タイムラインの印は left・top の transition で動く
    const r = el.getBoundingClientRect();
    const dx = b.x - (r.left - base.left) / scale, dy = b.y - (r.top - base.top) / scale;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    el.getBoundingClientRect(); // 打ち消した位置をいったん確定させる
    el.style.transition = `transform ${DUR_MOVE}ms cubic-bezier(.2,.7,.2,1) ${swap ? DELAY_MOVE : 0}ms`;
    el.style.transform = '';
  });

  for (const el of entered) {
    if (swap) el.style.animationDelay = DELAY_IN + 'ms';
    el.classList.add('fx-in');
    el.addEventListener('animationend', () => { el.classList.remove('fx-in'); el.style.animationDelay = ''; }, { once: true });
  }
}

const keyOf = n => (n.nodeType === 1 ? n.getAttribute('data-k') : null);
const alive = n => !(n.nodeType === 1 && n.classList.contains('fx-leave'));

function morphChildren(oldParent, newParent, entered, left) {
  const olds = [...oldParent.childNodes].filter(alive);
  const byKey = new Map();
  olds.forEach(n => { const k = keyOf(n); if (k) byKey.set(k, n); });
  const used = new Set();
  const plain = olds.filter(n => !keyOf(n));

  let cursor = firstAlive(oldParent.firstChild);
  for (const nn of [...newParent.childNodes]) {
    const k = keyOf(nn);
    let match = null;
    if (k) {
      const o = byKey.get(k);
      if (o && o.tagName === nn.tagName) match = o;
    } else {
      const i = plain.findIndex(o => !used.has(o) && o.nodeType === nn.nodeType && o.nodeName === nn.nodeName);
      if (i >= 0) match = plain[i];
    }
    let node;
    if (match) {
      used.add(match);
      morph(match, nn, entered, left);
      node = match;
    } else {
      node = nn; // 新しい要素はそのまま入れる
      if (k) entered.push(node);
    }
    if (node !== cursor) oldParent.insertBefore(node, cursor);
    else cursor = firstAlive(cursor.nextSibling);
  }
  for (const o of olds) {
    if (used.has(o)) continue;
    if (keyOf(o)) left.push(o);
    else o.remove();
  }
}

function firstAlive(n) {
  while (n && !alive(n)) n = n.nextSibling;
  return n;
}

function morph(o, n, entered, left) {
  if (o.nodeType !== 1) {
    if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
    return;
  }
  // 属性：新しい側に合わせる（すべらせる途中の transform・transition は style の書き換えで消えないよう残す）
  for (const a of [...o.attributes]) {
    if (!n.hasAttribute(a.name)) {
      if (a.name === 'style') keepMotion(o, '');
      else o.removeAttribute(a.name);
    }
  }
  for (const a of [...n.attributes]) {
    if (a.name === 'class') {
      const fx = [...o.classList].filter(c => c.startsWith('fx-'));
      const next = [a.value, ...fx].join(' ').trim();
      if (o.getAttribute('class') !== next) o.setAttribute('class', next);
    } else if (a.name === 'style') {
      keepMotion(o, a.value);
    } else if (o.getAttribute(a.name) !== a.value) {
      o.setAttribute(a.name, a.value);
    }
  }
  morphChildren(o, n, entered, left);
}

/**
 * style を新しい値にしつつ、描いた後に JS で決めた値は残す：patch の transform・transition、
 * fitNames の文字の大きさ、pushLabels の位置（data-x・data-y のある要素の left・top。元に戻すと一瞬跳ねる）
 */
function keepMotion(el, value) {
  const t = el.style.transform, tr = el.style.transition;
  const fit = el.classList.contains('fit') ? el.style.fontSize : '';
  const placed = el.hasAttribute('data-x') || el.hasAttribute('data-y');
  const pos = placed ? { left: el.style.left, top: el.style.top } : null;
  if ((el.getAttribute('style') || '') !== value) el.setAttribute('style', value);
  if (t) el.style.transform = t;
  if (tr) el.style.transition = tr;
  if (fit) el.style.fontSize = fit;
  if (pos) { if (pos.left) el.style.left = pos.left; if (pos.top) el.style.top = pos.top; }
}
