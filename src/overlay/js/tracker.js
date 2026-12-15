// 戦闘の状態とタイムラインの位置。時刻はすべて呼び出し側から渡す（ミリ秒）
//
// タイムライン上の位置 t（秒）＝ anchorT ＋（経過秒 − anchorElapsed）
// 開始時は anchorT = 0。手動でフェーズを切り替えると、そのフェーズの開始秒に合わせ直す。
// 戦闘前とワイプの後は t = 0（最初の攻撃までを出しておく）。

const START_GUARD_MS = 15000;   // 開始直後に START をもう一度拾っても無視する時間
const AFTER_WIPE_MS = 8000;     // RESTART の表示中は START を無視する（RESTART に START の文字が含まれるため）

export class Tracker {
  // tl は timeline.js の prepare() の結果
  constructor(tl) {
    this.tl = tl;
    this.mode = 'idle';
    this.startAt = 0; this.anchorT = 0; this.anchorElapsed = 0;
    this.lastWipeAt = -Infinity;
  }

  elapsed(now) { return this.mode === 'combat' ? Math.max(0, (now - this.startAt) / 1000) : 0; }
  position(now) { return this.mode === 'combat' ? this.anchorT + (this.elapsed(now) - this.anchorElapsed) : 0; }

  phaseAt(t) {
    let idx = 0;
    this.tl.phases.forEach((p, i) => { if (p.start <= t) idx = i; });
    return idx;
  }

  // ---- 操作 ----
  start(now) {
    this.mode = 'combat'; this.startAt = now; this.anchorT = 0; this.anchorElapsed = 0;
    return 'start';
  }

  wipe(now) {
    if (this.mode !== 'combat') return null;
    this.mode = 'idle'; this.lastWipeAt = now;
    return 'wipe';
  }

  // フェーズを手動で切り替える（step = +1 / -1）
  shiftPhase(now, step) {
    if (this.mode !== 'combat') return null;
    const cur = this.phaseAt(this.position(now));
    const next = Math.min(this.tl.phases.length - 1, Math.max(0, cur + step));
    this.anchorT = this.tl.phases[next].start;
    this.anchorElapsed = this.elapsed(now);
    return 'phase';
  }

  // 画面の検出結果を受け取る。'start' / 'restart' / null
  onDetect(hit, now) {
    if (hit === 'restart') return this.wipe(now);
    if (hit === 'start') {
      if (now - this.lastWipeAt < AFTER_WIPE_MS) return null;
      if (this.mode === 'combat' && now - this.startAt < START_GUARD_MS) return null;
      return this.start(now);
    }
    return null;
  }

  // ---- 表示用 ----
  // next：これから来る枠（in は残り秒）。デザインは 2 つ、カンペは自分の次の出番を探すので多めに渡す
  view(now, count = 12) {
    const t = this.position(now);
    const pi = this.phaseAt(t);
    const ph = this.tl.phases[pi];
    return {
      title: this.tl.title,
      mode: this.mode,
      elapsed: this.elapsed(now),
      t,
      phase: ph?.label ?? '',
      phaseLeft: ph ? Math.max(0, ph.end - t) : 0,
      totalLeft: Math.max(0, this.tl.total - t),
      total: this.tl.total,
      phases: this.tl.phases.map(p => [p.label, p.start, p.end]),
      jobs: this.tl.jobs,
      next: this.tl.events.filter(e => e.abs > t + 1e-6).slice(0, count)
        .map(e => ({ k: e.abs.toFixed(2), in: e.abs - t, parts: e.parts, skills: e.skills })), // k：攻撃ごとの目印（描き直しのアニメーション用）
    };
  }
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
