// ブラウザ側：見本画像の読み込みと、OBS から受け取った画面の判定
import { WORK_HEIGHT, resizeRGBA, prepareTemplate, prepareFrame, detectBanners } from './detect.js';

const REF_HEIGHT = 1080;  // 見本（templates/*.png）を切り出した画面の高さ（作者の 1920×1080 の画面）

async function imageData(src) {
  const bmp = await createImageBitmap(await (await fetch(src)).blob());
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, bmp.width, bmp.height);
}

export async function loadTemplates(base = new URL('../templates/', import.meta.url)) {
  const t = async n => { const d = await imageData(new URL(`${n}.png`, base)); return prepareTemplate(n, d.data, d.width, d.height, REF_HEIGHT); };
  return { start: await t('start'), restart: await t('restart') };
}

// 画像（URL か data URL）を判定する
export async function detectImage(src, templates) {
  const d = await imageData(src);
  const w = Math.round(d.width * WORK_HEIGHT / d.height);
  const frame = prepareFrame(resizeRGBA(d.data, d.width, d.height, w, WORK_HEIGHT), w, WORK_HEIGHT);
  return detectBanners(frame, templates);
}

// OBS のソースの画面を受け取って判定する。
// 転送を軽くするため、縦 WORK_HEIGHT×2 に縮めたものを OBS に作らせる（初回だけ元の大きさで受けて縦横比を知る）
export class SourceWatcher {
  constructor(obs, sourceName, templates) {
    Object.assign(this, { obs, sourceName, templates });
    this.size = null;
  }
  async grab() {
    const req = { sourceName: this.sourceName, imageFormat: 'jpg', imageCompressionQuality: 85 };
    if (this.size) { req.imageHeight = WORK_HEIGHT * 2; req.imageWidth = Math.round(WORK_HEIGHT * 2 * this.size.w / this.size.h); }
    const { imageData: url } = await this.obs.request('GetSourceScreenshot', req);
    const t0 = performance.now();
    const d = await imageData(url);
    if (!this.size) this.size = { w: d.width, h: d.height };
    const w = Math.round(d.width * WORK_HEIGHT / d.height);
    const frame = prepareFrame(resizeRGBA(d.data, d.width, d.height, w, WORK_HEIGHT), w, WORK_HEIGHT);
    const r = detectBanners(frame, this.templates);
    r.ms = performance.now() - t0;
    return r;
  }
}
