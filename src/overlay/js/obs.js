// OBS WebSocket（v5 プロトコル）の最小限のクライアント。切れたら自動でつなぎ直す

export const EVENTS = { General: 1 << 0, SceneItems: 1 << 7 };

async function sha256b64(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

export class ObsClient {
  // reconnect: false にすると、切れてもつなぎ直さない（設定ページの接続確認用）
  constructor({ url, password = '', events = 0, onStatus = () => {}, reconnect = true }) {
    Object.assign(this, { url, password, events, onStatus, reconnect });
    this.ws = null; this.reqId = 0; this.pending = new Map(); this.handlers = new Map();
    this.ready = false; this.closed = false;
  }

  on(eventType, fn) { this.handlers.set(eventType, [...(this.handlers.get(eventType) || []), fn]); }

  connect() {
    this.onStatus('接続中');
    const ws = this.ws = new WebSocket(this.url);
    ws.onmessage = ev => this.#message(JSON.parse(ev.data));
    let opened = false;
    ws.onopen = () => { opened = true; };
    ws.onclose = ev => {
      this.ready = false;
      for (const p of this.pending.values()) p.reject(new Error('切断されました'));
      this.pending.clear();
      if (this.closed) return;
      // 4009 は OBS WebSocket の「認証に失敗」
      const why = ev.code === 4009 ? 'パスワードが違います'
        : !opened ? 'OBS に接続できません（OBS が起動しているか、WebSocket サーバーが有効か、ポート番号が合っているか確認してください）'
        : '切断されました';
      for (const fn of this.handlers.get('#failed') || []) fn(why, ev.code);
      if (!this.reconnect) { this.onStatus(why); return; }
      this.onStatus(`${why}（5 秒後につなぎ直します）`);
      setTimeout(() => this.connect(), 5000);
    };
  }

  close() { this.closed = true; this.ws?.close(); }

  async #message(m) {
    if (m.op === 0) {                       // Hello
      const d = { rpcVersion: 1, eventSubscriptions: this.events };
      const a = m.d.authentication;
      if (a) d.authentication = await sha256b64(await sha256b64(this.password + a.salt) + a.challenge);
      this.ws.send(JSON.stringify({ op: 1, d }));
    } else if (m.op === 2) {                // Identified
      this.ready = true; this.onStatus('接続済み');
      for (const fn of this.handlers.get('#ready') || []) fn();
    } else if (m.op === 5) {                // Event
      for (const fn of this.handlers.get(m.d.eventType) || []) fn(m.d.eventData || {});
    } else if (m.op === 7) {                // RequestResponse
      const p = this.pending.get(m.d.requestId); this.pending.delete(m.d.requestId);
      if (!p) return;
      const st = m.d.requestStatus;
      st.result ? p.resolve(m.d.responseData || {}) : p.reject(new Error(st.comment || `エラー ${st.code}`));
    }
  }

  request(requestType, requestData = {}) {
    if (!this.ready) return Promise.reject(new Error('OBS に接続していません'));
    return new Promise((resolve, reject) => {
      const requestId = String(++this.reqId);
      this.pending.set(requestId, { resolve, reject });
      this.ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    });
  }

  // ほかのページ（操作ページ・オーバーレイ）へ送る。受け取る側は CustomEvent で受ける
  broadcast(eventData) { return this.request('BroadcastCustomEvent', { eventData: { app: 'ffxo', ...eventData } }); }
}
