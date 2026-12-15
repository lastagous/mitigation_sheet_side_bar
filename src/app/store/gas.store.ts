import { Injectable } from '@angular/core';

@Injectable()
export class GasStore {
  /**
   * 返事をくれる相手（スプレッドシートの side-panel.html か tools/debug.html）がいないとき＝ページを直接開いたとき。
   * 「読み込み中」を出すと消えないので出さず、全部の欄を出す。ng serve でもシートの中から開いたときは普段どおり
   */
  private readonly debug = window.parent === window;
  private _isProgress = false;
  private _hasApiKey = false;
  private _existSettingSheet = this.debug;

  constructor() {}

  public get isProgress(): boolean {
    return this._isProgress;
  }

  public set isProgress(value: boolean) {
    this._isProgress = this.debug ? false : value;
  }

  public get hasApiKey(): boolean {
    return this._hasApiKey;
  }

  public set hasApiKey(value: boolean) {
    this._hasApiKey = value;
  }

  public get existSettingSheet(): boolean {
    return this._existSettingSheet;
  }

  public set existSettingSheet(value: boolean) {
    this._existSettingSheet = value;
  }

  public executeGasMethod(method: string, option: Object) {
    if (this.debug) {
      // スプレッドシートからの返事は来ないので、待たない（何を頼んだかはコンソールに出す）
      console.log('GAS への要求（返事をくれる相手なし）', method, option);
    } else {
      this.isProgress = true;
    }
    window?.parent?.postMessage({ method: method, param: option }, '*');
  }
}
