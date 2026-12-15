import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { GasStore } from 'src/app/store/gas.store';

/** ライブラリの overlay-export.ts が返すタイムライン（v: 1）のうち、ここで使うところ */
interface OverlayTimeline {
  title: string;
  phases?: unknown[];
  rows?: unknown[];
}

/**
 * 配信オーバーレイ（2026-12-15）。シートのタイムラインと軽減のチェックをスプレッドシート側（ライブラリの
 * overlay-export.ts）で戦闘ごとに書き出してもらい、選んだ戦闘を圧縮して設定ページ（src/overlay/setup.html）の
 * URL の # の後ろに入れる。データはどこにも送らない（URL の # の後ろはサーバーに届かない）
 */
@Component({
  selector: 'app-stream-overlay',
  templateUrl: './stream-overlay.component.html',
  styleUrls: ['./stream-overlay.component.css'],
})
export class StreamOverlayComponent implements OnInit, OnDestroy {
  public timelines: OverlayTimeline[] = [];
  public selected = 0;
  public url = '';
  public summary = '';
  public error = '';
  /** 「設定ページを作る」を押してから、シートの返事が来るまで */
  public waiting = false;

  constructor(private gasStore: GasStore, private zone: NgZone) {}

  private readonly onMessage = (response: MessageEvent) => {
    const option = response.data?.method === 'endProgress' ? response.data.option : undefined;
    if (!option || !this.waiting) return;
    if (!Array.isArray(option.overlayTimelines)) {
      // 失敗したか、シートのライブラリが配信オーバーレイに対応していない（古い版）
      this.zone.run(() => {
        this.waiting = false;
        this.error = option.error?.message
          ? `シートから書き出せませんでした：${option.error.message}`
          : 'シートから書き出せませんでした。シートのライブラリが配信オーバーレイに対応した版か確かめてください';
      });
      return;
    }
    this.zone.run(() => {
      this.waiting = false;
      this.timelines = option.overlayTimelines;
      if (!this.timelines.length) {
        this.error = 'フェーズタブが見つかりませんでした';
        return;
      }
      this.select(Math.min(Number(option.overlayActive) || 0, this.timelines.length - 1));
    });
  };

  ngOnInit(): void {
    window.addEventListener('message', this.onMessage);
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.onMessage);
  }

  public clickExport() {
    this.timelines = [];
    this.url = '';
    this.error = '';
    this.waiting = true;
    this.gasStore.executeGasMethod('exportOverlayTimeline', {});
  }

  /** 設定ページを新しいタブで開く（作るまでは押せない） */
  public clickOpen() {
    if (this.url) window.open(this.url, '_blank', 'noopener');
  }

  public select(index: number) {
    this.selected = index;
    this.url = '';
    const timeline = this.timelines[index];
    this.makeUrl(timeline).then(
      (url) => this.zone.run(() => {
        this.url = url;
        this.summary = `${timeline.title}：フェーズ ${timeline.phases?.length ?? 0}、攻撃 ${timeline.rows?.length ?? 0} 行`;
      }),
      (e) => this.zone.run(() => (this.error = `設定ページを作れませんでした：${e?.message ?? e}`))
    );
  }

  /** JSON → deflate-raw → base64url（オーバーレイの js/timeline.js の encodeTimeline と同じ） */
  private async makeUrl(timeline: unknown): Promise<string> {
    const w = window as any;
    if (!w.CompressionStream) throw new Error('このブラウザは圧縮に対応していません');
    const bytes = new TextEncoder().encode(JSON.stringify(timeline));
    const stream = new Blob([bytes]).stream().pipeThrough(new w.CompressionStream('deflate-raw'));
    const packed = new Uint8Array(await new Response(stream).arrayBuffer());
    let s = '';
    for (let i = 0; i < packed.length; i += 0x8000) s += String.fromCharCode(...packed.subarray(i, i + 0x8000));
    const code = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return new URL(`overlay/setup.html#tl=${code}`, document.baseURI).href;
  }
}
