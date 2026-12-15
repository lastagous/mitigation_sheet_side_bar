import { Component, ElementRef, HostListener, Input } from '@angular/core';

/**
 * パネルの見出しの右端に置く「i」のアイコン。マウスを乗せている間か、クリックして開いている間、説明を出す。
 * クリックで開いたものは、もう一度クリックするか、ほかの場所をクリックすると閉じる
 */
@Component({
  selector: 'app-info-tip',
  templateUrl: './info-tip.component.html',
  styleUrls: ['./info-tip.component.css'],
})
export class InfoTipComponent {
  @Input() text = '';
  public hover = false;
  public pinned = false;

  constructor(private host: ElementRef<HTMLElement>) {}

  public toggle(event: Event) {
    event.stopPropagation(); // 折りたたみのあるパネルで、見出しのクリックとして扱われないように
    this.pinned = !this.pinned;
  }

  @HostListener('document:click', ['$event'])
  public onDocumentClick(event: Event) {
    if (this.pinned && !this.host.nativeElement.contains(event.target as Node)) this.pinned = false;
  }
}
