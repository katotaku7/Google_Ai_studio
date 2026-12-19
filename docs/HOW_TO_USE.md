# 次の大会のレポートを作る手順

ページに出る文字・数字は、すべて **`src/data/report.json`** という1つのファイルに入っています。
次の大会では、このファイルを差し替えるだけでページが新しくなります。デザインはそのままです。

## いちばん簡単なやり方（アプリの作成画面を使う）

1. AI Studio でこのアプリを開きます（プレビュー画面）。
2. 右下の **「新しいレポートを作る」** ボタンを押します。
   - ボタンが見えないときは、URLの最後に `?edit` を付けて開きます。
   - このボタンは作業中の画面だけに出ます。公開したページには出ません。
3. 原稿を枠に貼り付けて **「Geminiでページを作る」** を押します。
4. 黄色い **「確認が必要なこと」** を読みます。
   Gemini は原稿に書かれていないこと（タイム、車名、チーム名など）を空にして、ここに書き出します。
5. 下の完成見本を見て問題なければ **「report.json を保存」** を押します。
6. 保存した `report.json` で、`src/data/report.json` を置き換えます。
   - AI Studio のコード画面で `src/data/report.json` を開き、**「中身をコピー」** した内容を全部貼り替えてもOKです。

## 手で直したいとき

`src/data/report.json` を開いて、文字を直接書き換えます。主な項目:

| 項目 | ページのどこ |
| --- | --- |
| `event.nameEn` | いちばん上の大きな英字タイトル |
| `event.series` | タイトル下の赤い文字 |
| `event.dateLabel` / `event.locationEn` | 右上の DATE / LOC |
| `event.stageCount` / `event.surface` / `event.totalDistanceKm` | STAGE INFO（0 にすると表示しない） |
| `event.conditions` | CONDITIONS のタグ |
| `article.headline` / `article.paragraphs` | 本文の見出しと段落 |
| `quotes` | 選手コメントの枠 |
| `standings` | FINAL STANDINGS の表（クラスを増やすと表も増える） |
| `readAloudText` | 「音声でレポートを聴く」で読む文章 |
| `footer` | いちばん下の文字と赤いカードの説明文 |
| `unverified` | 確認メモ。ページには出ません |

## 注意

- Gemini を使うには APIキー（`GEMINI_API_KEY`）が必要です。AI Studio で開いている場合は自動で入ります。
- 使うモデル名は `src/lib/gemini.ts` の `GEMINI_MODEL` です。新しいモデルが出たらここを変えます。
- 前の大会のデータは GitHub の履歴に残ります。別名（例: `report-2026-rd2-saga.json`）で取っておいてもかまいません。
