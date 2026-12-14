# 配信オーバーレイ

軽減表のタイムラインと軽減のチェックを、OBS の配信画面に出す。
戦闘の開始はカウントダウン後の「START」、ワイプは「RESTART」の表示を、OBS に映っているゲームの画面から見つけて判定する。
ゲームのデータや ACT などの外部ツールは使わない。

## 流れ

1. 軽減表のサイドパネル「配信オーバーレイ」→「設定ページを作る」
   - スプレッドシート側（ライブラリ version 53 以降の `exportOverlayTimeline`、`src/component/spreadsheet/overlay-export.ts`）が
     フェーズタブを読み、タイムラインを返す
   - サイドパネル（`src/app/component/stream-overlay`）が圧縮して `overlay/setup.html#tl=…` のリンクを作る。
     `#` の後ろはサーバーに送られない
2. 設定ページ（`src/overlay/setup.html`）でデザイン・スキルの出し方を選び、OBS につなぎ、ゲームのソースを選ぶ
3. できた URL を OBS のブラウザソース（1920×1080）に貼る（`src/overlay/overlay.html`）
4. 手で動かすときと自分用の小窓は操作ページ（`src/overlay/control.html`）。オーバーレイとは OBS WebSocket の
   BroadcastCustomEvent でやり取りする

`src/overlay/` は Angular のビルドで `overlay/` にそのまま写す（angular.json の assets）。

## 表示のきまり

- 書き出し：種類（G 列）が空で軽減もない行、軽減のない AA、カウントダウン中の行は送らない。
  スキルはチェックを入れ始めた行（使う時点）に付ける
- まとめ（`js/timeline.js` の `prepare`）：同じ名前が 3 秒以内で続くものは「×回数」、同じ秒は 1 枠で名前は「ほか n」
- フェーズの長さは Phase Map の D 列。空のとき（最後のフェーズなど）はそのフェーズの最後の攻撃まで
- 名前が入らないときは文字を縮める（元の 60%・16px まで）。箱とカードは折り返す。狭い帯ではスキルをアイコンだけにする
- アイコンは SaintCoinach で書き出したものを `src/overlay/icons/` に持つ。画面に「© SQUARE ENIX」を出す。
  寄付の募集など営利になるものは置かない（FF14 の著作物利用条件）

## 手元で試す

```
python -m http.server 5501 --bind 127.0.0.1 --directory src/overlay
```

- 見た目だけ：`overlay.html?demo=162&design=A1&skills=icon#tl=…`（開始から 162 秒の状態。OBS にはつながない）
- タイムラインのまとめと位置の計算：`node tools/overlay/timeline.test.mjs`
- 画面判定：
  ```
  python tools/overlay/dump_raw.py <出力フォルダ> <スクリーンショット…> --game 1920x1080 --game 1280x720
  python tools/overlay/dump_raw.py <出力フォルダ> src/overlay/templates/start.png src/overlay/templates/restart.png
  node tools/overlay/detect.test.mjs <出力フォルダ>
  ```
  ファイル名の先頭が 2 の画像は START、4 は RESTART が出ている前提
- 書き出し（GAS）の試験はライブラリ側の `tools/overlay-export-test/run.mjs`

## アイコンの更新

```
python tools/overlay/copy_icons.py <運用ツールの books/*.json …> --sc F:/SaintCoinach.Cmd --out src/overlay/icons
```

Skill タブの「Icon Path」の番号と、21 ジョブ（062100＋ClassJob の番号）、ロール（062581〜062583）を写す。
新しい版の書き出しが壊れていることがある（2026.07.16 版）ので、古い版と絵が大きく違うときは古い版を使う。

## 見本の画像

`src/overlay/templates/` の START / RESTART は、作者の 1920×1080 の画面（極女神ソフィア討滅戦、2026-12-15）から文字の部分だけを切り出したもの。
撮り直したときは、`js/capture.js` と `tools/overlay/detect.test.mjs` の `REF_HEIGHT` を撮った画面の高さに合わせる。
他人の配信から切り出した画像は入れない（試験に使うだけにする）。

## 未確認

- OBS の実機、https の Pages から ws://127.0.0.1 への接続、小窓をゲームの上に出したときの見え方
