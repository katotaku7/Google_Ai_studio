import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Loader2, Sparkles, X } from 'lucide-react';
import ReportPage from './ReportPage';
import { generateReportFromManuscript, GEMINI_MODEL } from '../lib/gemini';
import type { Report } from '../lib/report';

/**
 * 原稿を貼る → Geminiでページ用データを作る → 見た目を確認 → report.json を保存
 * のための画面。URLの最後に ?edit を付けると開きます。
 */
export default function EditorPage({ onClose }: { onClose: () => void }) {
  const [manuscript, setManuscript] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Report | null>(null);
  const [copied, setCopied] = useState(false);

  const json = result ? JSON.stringify(result, null, 2) + '\n' : '';

  const generate = async () => {
    setLoading(true);
    setError('');
    try {
      setResult(await generateReportFromManuscript(manuscript));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const download = () => {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-rally-bg text-white font-body">
      <div className="max-w-6xl mx-auto p-4 md:p-10 space-y-6">
        <div className="flex items-center justify-between border-b-2 border-rally-accent pb-4">
          <div>
            <h1 className="text-2xl font-black">レポート作成</h1>
            <p className="text-xs text-rally-text-secondary font-mono mt-1">MODEL: {GEMINI_MODEL}</p>
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-2 text-sm border border-rally-card-border px-3 py-2 hover:bg-white/10"
          >
            <X size={16} /> 公開中のページに戻る
          </button>
        </div>

        <ol className="text-sm text-[#e0e0e0] list-decimal pl-5 space-y-1">
          <li>下の枠にレポート原稿を貼り付けます。</li>
          <li>「Geminiでページを作る」を押すと、下に完成見本が出ます。</li>
          <li>「確認が必要なこと」を読んで、内容をチェックします。</li>
          <li>
            よければ「report.json を保存」を押し、<code className="text-rally-accent">src/data/report.json</code>{' '}
            と入れ替えます。
          </li>
        </ol>

        <textarea
          value={manuscript}
          onChange={(e) => setManuscript(e.target.value)}
          placeholder="ここに原稿を貼り付け"
          className="w-full h-64 bg-rally-stat-bg border border-rally-card-border p-4 text-sm leading-relaxed focus:outline-none focus:border-rally-accent"
        />

        <button
          onClick={generate}
          disabled={loading || manuscript.trim() === ''}
          className="flex items-center gap-2 bg-rally-accent px-6 py-3 font-bold disabled:opacity-40"
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
          {loading ? 'Geminiが作成中…' : 'Geminiでページを作る'}
        </button>

        {error && <p className="text-sm text-red-400 border border-red-400/50 p-3">{error}</p>}

        {result && (
          <div className="space-y-4">
            <div className="border border-yellow-400/60 bg-yellow-400/10 p-4">
              <h2 className="flex items-center gap-2 font-bold text-yellow-300">
                <AlertTriangle size={18} /> 確認が必要なこと
              </h2>
              {result.unverified.length > 0 ? (
                <ul className="list-disc pl-5 mt-2 text-sm space-y-1">
                  {result.unverified.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm mt-2">Geminiからの指摘はありません。念のため、数字と名前は原稿と見比べてください。</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button onClick={download} className="flex items-center gap-2 bg-white text-black px-4 py-2 font-bold">
                <Download size={16} /> report.json を保存
              </button>
              <button
                onClick={copy}
                className="flex items-center gap-2 border border-rally-card-border px-4 py-2 hover:bg-white/10"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'コピーしました' : '中身をコピー'}
              </button>
            </div>

            <p className="text-xs text-rally-text-secondary font-mono uppercase tracking-widest pt-4">Preview ↓</p>
          </div>
        )}
      </div>

      {result && (
        <div className="border-t-4 border-dashed border-rally-card-border">
          <ReportPage report={result} />
        </div>
      )}
    </div>
  );
}
