import { GoogleGenAI } from '@google/genai';
import { normalizeReport, type Report } from './report';

/**
 * 使うGeminiのモデル名。新しいモデルが出たらここだけ変えればOKです。
 * （2026年12月時点の @google/genai の説明書にある Flash モデル）
 */
export const GEMINI_MODEL = 'gemini-3.8-flash';

const s = { type: 'string' } as const;
const n = { type: 'number' } as const;

/** Geminiに「この形のJSONで返して」と伝えるための設計図（report.json と同じ形） */
const REPORT_SCHEMA = {
  type: 'object',
  properties: {
    event: {
      type: 'object',
      properties: {
        nameEn: s,
        series: s,
        titleJa: s,
        dateLabel: s,
        dateJa: s,
        locationEn: s,
        locationJa: s,
        organizerJa: s,
        organizerEn: s,
        surface: s,
        stageCount: n,
        totalDistanceKm: n,
        conditions: {
          type: 'array',
          items: { type: 'object', properties: { leg: s, label: s }, required: ['leg', 'label'] },
        },
      },
      required: [
        'nameEn', 'series', 'titleJa', 'dateLabel', 'dateJa', 'locationEn', 'locationJa',
        'organizerJa', 'organizerEn', 'surface', 'stageCount', 'totalDistanceKm', 'conditions',
      ],
    },
    article: {
      type: 'object',
      properties: { headline: s, paragraphs: { type: 'array', items: s } },
      required: ['headline', 'paragraphs'],
    },
    quotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: { text: s, speaker: s, team: s },
        required: ['text', 'speaker', 'team'],
      },
    },
    standings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          className: s,
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { pos: n, driver: s, car: s, time: s },
              required: ['pos', 'driver', 'car', 'time'],
            },
          },
        },
        required: ['className', 'rows'],
      },
    },
    readAloudText: s,
    footer: {
      type: 'object',
      properties: { reportNo: s, copyright: s, note: s },
      required: ['reportNo', 'copyright', 'note'],
    },
    unverified: { type: 'array', items: s },
  },
  required: ['event', 'article', 'quotes', 'standings', 'readAloudText', 'footer', 'unverified'],
};

const INSTRUCTIONS = `あなたはモータースポーツ（ラリー）専門の編集者です。
ユーザーが貼った日本語のラリーレポート原稿を読み、Webページ用のデータ（JSON）に整理してください。

いちばん大事なルール:
- 原稿に書かれていないことは絶対に作らないでください。タイム、順位、車名、チーム名、SS数、距離などが原稿に無い場合は、文字なら空文字 ""、数字なら 0 にしてください。
- 原稿に無くて空にした項目、原稿の中で矛盾している点、表記ゆれ（選手名・車名など）は "unverified" に日本語で1行ずつ書いてください。
- 選手名・車名・数字は原稿の表記をそのまま使ってください。

各項目の書き方:
- event.nameEn: 大会名の英字表記（例: "SAGA RALLY"）。原稿に英字が無ければ、大会名をローマ字・英語にしてよいが、その旨を unverified に書く。
- event.series: 例 "2026 JAF ALL JAPAN RALLY CHAMPIONSHIP RD.2"（年・選手権名・第何戦かが原稿にある場合のみ）。
- event.titleJa: 例 "2026年全日本ラリー選手権第2戦「SAGA RALLY」レポート"
- event.dateLabel: 例 "2026.04.03 - 04.05" / event.dateJa: 例 "2026年4月3日(金)〜5日(日)"
- event.locationEn: 開催地の英字（大文字、"/" 区切り。例 "SAGA / TAKU / KARATSU"）/ event.locationJa: 日本語の開催地
- event.surface: "TARMAC" または "GRAVEL" など（原稿から分かる場合のみ）
- event.conditions: 天候・路面を短い英語のタグに（例 {"leg":"Leg 1","label":"Heavy Rain"}）
- article.headline: レポートの見出し（20字程度、原稿の内容から）
- article.paragraphs: ページに載せる本文。原稿の内容を、新聞のレース記事のような締まった文体で段落ごとに。事実は足さない。
- quotes: 選手・関係者のコメント（カギカッコの発言）。text はカギカッコを外した発言そのもの。
- standings: クラスごとの順位。原稿に書かれている順位だけを入れる。time は1位なら総合タイム、2位以下は "+1:01.3" のような差。原稿に無ければ ""。
- readAloudText: 音声読み上げ用の文章。原稿をほぼそのまま、読み上げやすい自然な日本語に。段落の間は改行2つ。
- footer.note: "本レポートは公式情報を元に作成された速報版です。" のような一文。reportNo と copyright は原稿に無ければ ""。`;

/** 原稿を Gemini に渡して、ページ用のデータを作ってもらう */
export async function generateReportFromManuscript(manuscript: string): Promise<Report> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY が設定されていません。AI Studio で開くか、.env.local に GEMINI_API_KEY を書いてください。',
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `次の原稿をページ用のデータにしてください。\n\n----- 原稿ここから -----\n${manuscript}\n----- 原稿ここまで -----`,
    config: {
      systemInstruction: INSTRUCTIONS,
      responseMimeType: 'application/json',
      responseJsonSchema: REPORT_SCHEMA,
    },
  });

  const text = response.text;
  if (!text) throw new Error('Gemini から返事がありませんでした。もう一度試してください。');

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini の返事をデータとして読めませんでした。もう一度試してください。');
  }
  return normalizeReport(parsed);
}
