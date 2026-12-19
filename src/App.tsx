/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { PencilLine } from 'lucide-react';
import ReportPage from './components/ReportPage';
import EditorPage from './components/EditorPage';
import { normalizeReport } from './lib/report';
// ページの中身はすべてこのファイルに入っています。次の大会ではここを差し替えます。
import reportData from './data/report.json';

const report = normalizeReport(reportData);

const isEditUrl = () => new URLSearchParams(window.location.search).has('edit');

export default function App() {
  const [editing, setEditing] = useState(isEditUrl);

  const setMode = (edit: boolean) => {
    const url = new URL(window.location.href);
    if (edit) url.searchParams.set('edit', '');
    else url.searchParams.delete('edit');
    window.history.replaceState(null, '', url);
    setEditing(edit);
  };

  if (editing) return <EditorPage onClose={() => setMode(false)} />;

  return (
    <>
      <ReportPage report={report} />
      {/* 作業中（npm run dev / AI Studio のプレビュー）だけ出る「作成」ボタン。公開版には出ません */}
      {import.meta.env.DEV && (
        <button
          onClick={() => setMode(true)}
          className="fixed bottom-4 right-4 flex items-center gap-2 bg-white text-black text-sm font-bold px-4 py-2 shadow-lg"
        >
          <PencilLine size={16} /> 新しいレポートを作る
        </button>
      )}
    </>
  );
}
