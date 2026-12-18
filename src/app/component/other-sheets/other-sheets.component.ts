import { Component, OnInit } from '@angular/core';

interface SheetLink {
  title: string;
  /** null は note の有料部分にある軽減表（note の記事へ飛ばす） */
  url: string | null;
}

interface SheetList {
  title: string;
  noteUrl: string;
  sections: { title: string; items: SheetLink[] }[];
}

/**
 * ほかの軽減表の一覧。note の記事の無料部分から作った assets/sheets.json を表示する
 * （tools/fetch-note-links.mjs が作る。note を直接読むことはできない）
 */
@Component({
  selector: 'app-other-sheets',
  templateUrl: './other-sheets.component.html',
  styleUrls: ['./other-sheets.component.css'],
})
export class OtherSheetsComponent implements OnInit {
  public list: SheetList | null = null;
  public failed = false;

  async ngOnInit() {
    try {
      const res = await fetch('assets/sheets.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(String(res.status));
      const list: SheetList = await res.json();
      // リンクのない項目（note の有料部分にある軽減表）は出さない。それらは下の「一覧の記事を開く」から
      list.sections = list.sections
        .map((section) => ({ ...section, items: section.items.filter((item) => item.url) }))
        .filter((section) => section.items.length);
      this.list = list;
    } catch {
      this.failed = true;
    }
  }
}
