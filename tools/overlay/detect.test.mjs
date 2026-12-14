// 使い方: node tools/overlay/detect.test.mjs <tools/overlay/dump_raw.py の出力フォルダ>
// 各画像の RESTART / START の照合結果を表にする。期待値は 2=START, 4=RESTART、それ以外は何もなし
import fs from 'node:fs';
import path from 'node:path';
import { WORK_HEIGHT, resizeRGBA, prepareTemplate, prepareFrame, detectBanners, matchTemplate } from '../../src/overlay/js/detect.js';

const dir = process.argv[2];
const load = n => {
  const { w, h } = JSON.parse(fs.readFileSync(path.join(dir, n + '.json')));
  return { w, h, rgba: new Uint8ClampedArray(fs.readFileSync(path.join(dir, n + '.raw')).buffer) };
};
const REF_HEIGHT = 752; // 見本を切り出した配信画面の高さ
const tp = n => { const t = load(n); return prepareTemplate(n, t.rgba, t.w, t.h, REF_HEIGHT); };
const templates = { start: tp('start'), restart: tp('restart') };

const expected = n => n.startsWith('2') ? 'start' : n.startsWith('4') ? 'restart' : null;
let fail = 0;
const names = fs.readdirSync(dir).filter(f => f.endsWith('.json') && /^\d/.test(f)).map(f => f.slice(0, -5)).sort();
for (const n of names) {
  const im = load(n);
  const w = Math.round(im.w * WORK_HEIGHT / im.h);
  const t0 = performance.now();
  const frame = prepareFrame(resizeRGBA(im.rgba, im.w, im.h, w, WORK_HEIGHT), w, WORK_HEIGHT);
  const r = detectBanners(frame, templates);
  const ms = performance.now() - t0;
  // 判定に使わなかった側も、参考にスコアを出す
  const rs = r.restart ?? matchTemplate(frame, templates.restart);
  const ss = r.start ?? matchTemplate(frame, templates.start);
  const ok = r.hit === expected(n);
  if (!ok) fail++;
  console.log(`${ok ? 'OK ' : 'NG '} ${n.padEnd(12)} 判定=${String(r.hit).padEnd(8)} 期待=${String(expected(n)).padEnd(8)} RESTART=${rs.score.toFixed(3)}(k${rs.k}) START=${ss.score.toFixed(3)}(k${ss.k}) 金色=${(frame.goldRatio * 100).toFixed(2)}% ${ms.toFixed(0)}ms`);
}
console.log(fail ? `${fail} 件不一致` : 'すべて一致');
process.exitCode = fail ? 1 : 0;
