import { Component } from '@angular/core';
import { GasStore } from 'src/app/store/gas.store';

/** チェックした内容の一覧（全フェーズタブ、時刻・攻撃ごとにスキルのアイコン）をスプレッドシートのダイアログで出す */
@Component({
  selector: 'app-view-checks',
  templateUrl: './view-checks.component.html',
  styleUrls: ['./view-checks.component.css'],
})
export class ViewChecksComponent {
  constructor(private gasStore: GasStore) {}

  public clickViewChecks() {
    this.gasStore.executeGasMethod('viewCheckedSkills', {});
  }
}
