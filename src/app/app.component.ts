import { Component, OnInit } from '@angular/core';
import { MessageService, PrimeNGConfig } from 'primeng/api';
import { GasStore } from './store/gas.store';
import { JobStore } from './store/job.store';
import { Job_JP } from './enum/job';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit {
  constructor(
    private primengConfig: PrimeNGConfig,
    private messageService: MessageService,
    private gasStore: GasStore,
    private jobStore: JobStore
  ) {}

  ngOnInit(): void {
    this.primengConfig.ripple = true;
    // スプレッドシート側（ライブラリの side-panel.html）からの返事。
    // 初期値（API キーの有無、設定タブの有無、ジョブのチェック）は、最初と API キーの設定の後だけ届く。それ以外は終わった知らせとエラーだけ
    window.addEventListener('message', (response) => {
      if (response.data?.method !== 'endProgress') return;
      const option = response.data.option ?? {};
      this.gasStore.isProgress = false;
      if (option.hasApiKey !== undefined) this.gasStore.hasApiKey = option.hasApiKey;
      if (option.existSettingSheet !== undefined) this.gasStore.existSettingSheet = option.existSettingSheet;
      (option.viewJobList ?? []).forEach((viewJob: { name: Job_JP; check: boolean }) => {
        const job = this.jobStore.jobList.find((job) => job.name.jp === viewJob.name);
        if (job) job.check = viewJob.check;
      });
      if (option.error) {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: option.error.message,
          sticky: true,
        });
      }
    });
  }

  public get isProgress(): boolean {
    return this.gasStore.isProgress;
  }

  public get existSettingSheet(): boolean {
    return this.gasStore.existSettingSheet;
  }

}
