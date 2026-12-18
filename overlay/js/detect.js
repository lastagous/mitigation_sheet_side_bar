// START / RESTART バナーの検出。ブラウザと Node の両方で動くよう、画素の配列だけを扱う。
//
// 方針：利用者に位置合わせをさせないため、画面中央付近を大きさを変えながら探す。
// 金色の文字だけを浮かせる特徴量（min(R,G) - B）にしてから、正規化相互相関で照合する。

export const WORK_HEIGHT = 144;              // 判定に使う画像の高さ（px）
export const SCALES = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.45];
export const ROI = { x1: 0.15, y1: 0.12, x2: 0.85, y2: 0.72 }; // 探す範囲（画面に対する割合）
export const CENTER_TOLERANCE = 0.06; // バナーは左右中央に出るので、中心が画面中央からこの割合以内の位置だけ探す

// RGBA を面積平均で縮小する
export function resizeRGBA(src, w, h, nw, nh) {
  const out = new Uint8ClampedArray(nw * nh * 4);
  const sx = w / nw, sy = h / nh;
  for (let y = 0; y < nh; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < nw; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < h; yy++) {
        let i = (yy * w + x0) * 4;
        for (let xx = x0; xx < x1 && xx < w; xx++, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; }
      }
      const o = (y * nw + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return out;
}

// 金色らしさ。金の文字は R と G が高く B が低い。床や空の青・灰色は 0 になる。
// セリフの吹き出しのようなベージュ（差が 20 程度）も 0 にするため、差から GOLD_OFFSET を引く
export const GOLD_OFFSET = 40;
export function goldFeature(rgba, w, h) {
  const f = new Float32Array(w * h);
  for (let i = 0, p = 0; p < f.length; i += 4, p++) {
    const v = Math.min(rgba[i], rgba[i + 1]) - rgba[i + 2] - GOLD_OFFSET;
    f[p] = v > 0 ? v : 0;
  }
  return f;
}

// テンプレートを用意する。refHeight は切り出し元の画面の高さ
export function prepareTemplate(name, rgba, w, h, refHeight) {
  const scales = SCALES.map(k => {
    const s = (WORK_HEIGHT / refHeight) * k;
    const tw = Math.max(4, Math.round(w * s)), th = Math.max(3, Math.round(h * s));
    const f = goldFeature(resizeRGBA(rgba, w, h, tw, th), tw, th);
    let mean = 0; for (const v of f) mean += v; mean /= f.length;
    let norm = 0; for (let i = 0; i < f.length; i++) { f[i] -= mean; norm += f[i] * f[i]; }
    return { k, w: tw, h: th, data: f, norm: Math.sqrt(norm) };
  });
  return { name, scales };
}

function integral(f, w, h) {
  const s = new Float64Array((w + 1) * (h + 1)), s2 = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0, row2 = 0;
    for (let x = 0; x < w; x++) {
      const v = f[y * w + x]; row += v; row2 += v * v;
      const o = (y + 1) * (w + 1) + x + 1;
      s[o] = s[o - (w + 1)] + row; s2[o] = s2[o - (w + 1)] + row2;
    }
  }
  return { s, s2 };
}

// フレームの特徴量を作る。rgba は WORK_HEIGHT に縮小済みのもの
export function prepareFrame(rgba, w, h) {
  const f = goldFeature(rgba, w, h);
  const x1 = Math.floor(ROI.x1 * w), x2 = Math.ceil(ROI.x2 * w);
  const y1 = Math.floor(ROI.y1 * h), y2 = Math.ceil(ROI.y2 * h);
  let gold = 0;
  for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) if (f[y * w + x] > 0) gold++;
  return { f, w, h, roi: { x1, y1, x2, y2 }, goldRatio: gold / ((x2 - x1) * (y2 - y1)), ii: null };
}

// 1 つのテンプレートで最もよく合う位置と大きさを返す。onlyK を渡すとその大きさだけ探す
export function matchTemplate(frame, tmpl, onlyK = null) {
  if (!frame.ii) frame.ii = integral(frame.f, frame.w, frame.h);
  const { f, w } = frame, { s, s2 } = frame.ii, W = w + 1;
  let best = { score: -1, k: null, x: 0, y: 0 };
  for (const t of tmpl.scales) {
    if (onlyK !== null && t.k !== onlyK) continue;
    const n = t.w * t.h;
    const { y1 } = frame.roi;
    const cx = w / 2, tol = CENTER_TOLERANCE * w;
    const x1 = Math.max(0, Math.floor(cx - tol - t.w / 2));
    const x2 = Math.min(w - t.w, Math.ceil(cx + tol - t.w / 2));
    const y2 = Math.min(frame.roi.y2, frame.h) - t.h;
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const a = y * W + x, b = a + t.w, c = (y + t.h) * W + x, d = c + t.w;
        const sum = s[d] - s[b] - s[c] + s[a];
        const sum2 = s2[d] - s2[b] - s2[c] + s2[a];
        const varF = sum2 - (sum * sum) / n;
        if (varF < 1e-3) continue;
        let cross = 0;
        for (let ty = 0; ty < t.h; ty++) {
          const fo = (y + ty) * w + x, to = ty * t.w;
          for (let tx = 0; tx < t.w; tx++) cross += t.data[to + tx] * f[fo + tx];
        }
        const score = cross / (t.norm * Math.sqrt(varF));
        if (score > best.score) best = { score, k: t.k, x, y };
      }
    }
  }
  return best;
}

// 判定のしきい値（手元の画像での試験で決めた値。見本を増やしたら見直す）
export const THRESHOLD = { restart: 0.6, start: 0.6, goldRatio: 0.004 };

// 1 フレームを判定する。RESTART の中には START の文字が含まれるので、RESTART を先に見る
export function detectBanners(frame, templates, lockedK = {}) {
  const result = { goldRatio: frame.goldRatio, restart: null, start: null, hit: null };
  if (frame.goldRatio < THRESHOLD.goldRatio) return result;   // 金色がほとんどない画面は照合しない
  result.restart = matchTemplate(frame, templates.restart, lockedK.restart ?? null);
  if (result.restart.score >= THRESHOLD.restart) { result.hit = 'restart'; return result; }
  result.start = matchTemplate(frame, templates.start, lockedK.start ?? null);
  if (result.start.score >= THRESHOLD.start) result.hit = 'start';
  return result;
}
