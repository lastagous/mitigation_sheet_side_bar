import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { GasStore } from 'src/app/store/gas.store';

/**
 * 配信オーバーレイ（2026-12-15）。シートのタイムラインと軽減のチェックをスプレッドシート側（ライブラリの
 * overlay-export.ts）で書き出してもらい、圧縮して設定ページ（src/overlay/setup.html）の URL の # の後ろに入れる。
 * データはどこにも送らない（URL の # の後ろはサーバーに届かない）
 */
@Component({
  selector: 'app-stream-overlay',
  templateUrl: './stream-overlay.component.html',
  styleUrls: ['./stream-overlay.component.css'],
})
export class StreamOverlayComponent implements OnInit, OnDestroy {
  public url = '';
  public summary = '';
  public error = '';

  constructor(private gasStore: GasStore, private zone: NgZone) {}

  private readonly onMessage = (response: MessageEvent) => {
    const timeline = response.data?.method === 'endProgress' ? response.data.option?.overlayTimeline : undefined;
    if (!timeline) return;
    this.makeUrl(timeline).then(
      (url) => this.zone.run(() => {
        this.url = url;
        const count = Array.isArray(timeline.rows) ? timeline.rows.length : 0;
        this.summary = `${timeline.title}：フェーズ ${timeline.phases?.length ?? 0}、攻撃 ${count} 行`;
      }),
      (e) => this.zone.run(() => (this.error = `設定ページを作れませんでした：${e?.message ?? e}`))
    );
  };

  ngOnInit(): void {
    window.addEventListener('message', this.onMessage);
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.onMessage);
  }

  public clickExport() {
    this.url = '';
    this.error = '';
    this.gasStore.executeGasMethod('exportOverlayTimeline', {});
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
