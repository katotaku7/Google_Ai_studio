/**
 * レポート1本分のデータの形。
 * ページに出る文字はすべて src/data/report.json に入っていて、
 * 次の大会では report.json を差し替えるだけでページが変わります。
 */

export interface Condition {
  /** 例: "Leg 1" */
  leg: string;
  /** 例: "Heavy Rain" */
  label: string;
}

export interface Quote {
  text: string;
  speaker: string;
  /** 原稿に無ければ空文字 */
  team: string;
}

export interface StandingRow {
  pos: number;
  driver: string;
  car: string;
  /** 1位は総合タイム、2位以下は差（例: "+1:01.3"）。原稿に無ければ空文字 */
  time: string;
}

export interface ClassStandings {
  className: string;
  rows: StandingRow[];
}

export interface Report {
  event: {
    nameEn: string;
    series: string;
    titleJa: string;
    dateLabel: string;
    dateJa: string;
    locationEn: string;
    locationJa: string;
    organizerJa: string;
    organizerEn: string;
    surface: string;
    /** 原稿に無ければ 0 */
    stageCount: number;
    /** 原稿に無ければ 0 */
    totalDistanceKm: number;
    conditions: Condition[];
  };
  article: {
    headline: string;
    paragraphs: string[];
  };
  quotes: Quote[];
  standings: ClassStandings[];
  /** 「音声でレポートを聴く」で読み上げる文章 */
  readAloudText: string;
  footer: {
    reportNo: string;
    copyright: string;
    note: string;
  };
  /** 原稿に書かれていない・確認が必要なことのメモ（ページには出ません） */
  unverified: string[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(str(v));
  return Number.isFinite(n) ? n : 0;
};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/**
 * Geminiの返事など、形が少し崩れているかもしれないデータを
 * ページが壊れない形に整えます。足りない項目は空にします。
 */
export function normalizeReport(input: unknown): Report {
  const r = obj(input);
  const e = obj(r.event);
  const a = obj(r.article);
  const f = obj(r.footer);
  return {
    event: {
      nameEn: str(e.nameEn),
      series: str(e.series),
      titleJa: str(e.titleJa),
      dateLabel: str(e.dateLabel),
      dateJa: str(e.dateJa),
      locationEn: str(e.locationEn),
      locationJa: str(e.locationJa),
      organizerJa: str(e.organizerJa),
      organizerEn: str(e.organizerEn),
      surface: str(e.surface),
      stageCount: num(e.stageCount),
      totalDistanceKm: num(e.totalDistanceKm),
      conditions: arr(e.conditions).map((c) => {
        const o = obj(c);
        return { leg: str(o.leg), label: str(o.label) };
      }),
    },
    article: {
      headline: str(a.headline),
      paragraphs: arr(a.paragraphs).map(str).filter((p) => p.trim() !== ''),
    },
    quotes: arr(r.quotes).map((q) => {
      const o = obj(q);
      return { text: str(o.text), speaker: str(o.speaker), team: str(o.team) };
    }),
    standings: arr(r.standings).map((s) => {
      const o = obj(s);
      return {
        className: str(o.className),
        rows: arr(o.rows).map((row) => {
          const x = obj(row);
          return { pos: num(x.pos), driver: str(x.driver), car: str(x.car), time: str(x.time) };
        }),
      };
    }),
    readAloudText: str(r.readAloudText),
    footer: { reportNo: str(f.reportNo), copyright: str(f.copyright), note: str(f.note) },
    unverified: arr(r.unverified).map(str).filter((u) => u.trim() !== ''),
  };
}
