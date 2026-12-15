// note の記事「FF XIV固定活動用軽減表一覧」の無料部分から、軽減表へのリンクの一覧を作る（2026-11-27）。
//   出力：src/assets/sheets.json（サイドバーの「ほかの軽減表」が読む）
//   無料部分の見出し（h2 が区切り、h3 が軽減表）と、その下にある Google スプレッドシートのリンクを組にする。
//   リンクのない見出し（有料部分にあるもの）は url を null にし、サイドバーでは note の記事へ飛ばす。
//   note の API は公式に公開されたものではないので、読めない・形が違うときは前回の一覧のまま終える（失敗にしない）
//   使い方: node tools/fetch-note-links.mjs
import { readFileSync, writeFileSync } from "node:fs";

const NOTE_KEY = "ncfcb027117fd";
const NOTE_URL = `https://note.com/lastagous/n/${NOTE_KEY}`;
const OUT = new URL("../src/assets/sheets.json", import.meta.url);

const text = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();

async function main() {
  const res = await fetch(`https://note.com/api/v3/notes/${NOTE_KEY}`);
  if (!res.ok) throw new Error(`note の API が ${res.status} を返しました`);
  const { data } = await res.json();
  const body = data?.body;
  if (typeof body !== "string" || !body) throw new Error("記事の本文がありません");

  const sections = [];
  let section = null;
  let item = null;
  // 見出しとリンクを、本文に出てくる順に読む
  for (const m of body.matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>|<a [^>]*href="([^"]+)"/g)) {
    if (m[1] === "2") {
      section = { title: text(m[2]), items: [] };
      sections.push(section);
      item = null;
    } else if (m[1] === "3") {
      if (!section) sections.push((section = { title: "", items: [] }));
      item = { title: text(m[2]), url: null };
      section.items.push(item);
    } else if (item && !item.url && /^https:\/\/docs\.google\.com\/spreadsheets\//.test(m[3])) {
      item.url = m[3].replace(/&amp;/g, "&");
    }
  }
  const items = sections.flatMap((v) => v.items);
  if (!items.some((v) => v.url)) throw new Error("軽減表のリンクが 1 本も見つかりません（記事の形が変わった可能性）");

  const out = { title: data.name, noteUrl: NOTE_URL, updated: new Date().toISOString(), sections: sections.filter((v) => v.items.length) };
  // 中身が前回と同じなら書き換えない（毎日の実行で、日時だけ変わった公開をしないため）
  try {
    const before = JSON.parse(readFileSync(OUT, "utf8"));
    if (JSON.stringify({ ...before, updated: "" }) === JSON.stringify({ ...out, updated: "" })) {
      console.log("前回と同じなので書き換えません");
      return;
    }
  } catch {}
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`${items.length} 件（リンクあり ${items.filter((v) => v.url).length} 件）を書きました`);
}

main().catch((e) => {
  let kept = "なし";
  try {
    kept = JSON.parse(readFileSync(OUT, "utf8")).updated;
  } catch {}
  console.log(`note から読めなかったので、前回の一覧のままにします（${kept}）：${e.message}`);
});
