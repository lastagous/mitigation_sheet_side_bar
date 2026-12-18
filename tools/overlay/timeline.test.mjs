// タイムラインのまとめ方と、戦闘の位置の計算の試験。使い方: node tools/overlay/timeline.test.mjs
import assert from 'node:assert/strict';
import { prepare, encodeTimeline, decodeTimeline } from '../../src/overlay/js/timeline.js';
import { Tracker } from '../../src/overlay/js/tracker.js';

// 書き出し（ライブラリの overlay-export.ts）と同じ形
const tl = {
  v: 1, title: '試験',
  phases: [{ name: 'P1_a', label: 'P1', len: 100 }, { name: 'P2_b', label: 'P2', len: 0 }],
  jobs: ['戦士', '白魔道士'],
  skills: [[0, 'ランパート', '000801'], [1, 'アサイラム', '002632']],
  rows: [
    [0, 10, '攻撃A or 攻撃B', '', 'Magic', [0]],
    [0, 10, '攻撃C', '', 'Physical', [1]],
    [0, 20, '連打', '', 'Magic', [0]],
    [0, 22, '連打', '', 'Magic', [0]],
    [0, 24, '連打', '', 'Magic', []],
    [0, 30, 'ボス_AA', '', 'Physical', [1]],
    [1, 5, '後半', 'Second half', 'Magic', []],
    [1, 40, '時間切れ', '', 'Unique', []],
  ],
};
const p = prepare(await decodeTimeline(await encodeTimeline(tl)));
assert.equal(p.events.length, 5);
assert.deepEqual(p.events[0].parts.map(x => x.name), ['攻撃A or 攻撃B', '攻撃C']);          // 同じ秒は 1 枠
assert.deepEqual(p.events[0].skills.map(s => s.name), ['ランパート', 'アサイラム']);
assert.deepEqual([p.events[1].parts[0].count, p.events[1].parts[0].span], [3, 4]);           // 3 秒以内の同じ名前は ×3
assert.equal(p.events[1].skills.length, 1);                                                    // 同じスキルは 1 つ
assert.equal(p.events[2].parts[0].name, 'ボス AA');                                            // _AA は「 AA」
assert.equal(p.events[3].parts[0].name, 'Second half');                                        // 表示名があればそちら
assert.deepEqual(p.phases.map(x => [x.start, x.end]), [[0, 100], [100, 140]]);                 // 長さ 0 は最後の攻撃まで
assert.equal(p.total, 140);
assert.deepEqual(p.jobs, ['戦士', '白魔道士']);

const tr = new Tracker(p);
assert.equal(tr.view(0).next[0].in, 10);                                                       // 戦闘前は 0 秒の位置
assert.equal(tr.onDetect('start', 1000), 'start');
let v = tr.view(1000 + 12000);
assert.equal(v.phase, 'P1'); assert.equal(v.next[0].in, 8); assert.equal(v.phaseLeft, 88); assert.equal(v.totalLeft, 128);
tr.shiftPhase(1000 + 50000, +1);                                                               // 手で次のフェーズへ
v = tr.view(1000 + 52000);
assert.equal(v.phase, 'P2'); assert.equal(v.t, 102); assert.equal(v.next[0].in, 3);
assert.equal(tr.onDetect('start', 1000 + 5000), null);                                         // 開始直後（15 秒以内）の START は無視
assert.equal(tr.onDetect('restart', 1000 + 60000), 'wipe');
assert.equal(tr.onDetect('start', 1000 + 62000), null);                                        // RESTART の表示中の START は無視
assert.equal(tr.onDetect('start', 1000 + 70000), 'start');
console.log('ok');
