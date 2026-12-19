<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/c89283c3-b122-4ab2-a3ac-cb4448f11658

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## 次の大会のレポートを作る

ページの中身はすべて `src/data/report.json` に入っています。
原稿を貼るとGeminiがこのファイルを作ってくれる画面もあります。
手順は [docs/HOW_TO_USE.md](docs/HOW_TO_USE.md) を見てください。
