/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Trophy, Volume2, VolumeX, ChevronRight } from 'lucide-react';
import type { Report } from '../lib/report';

const POS_COLORS = ['text-[#FFD700]', 'text-[#C0C0C0]'];

/** 1本のレポートを表示するページ。中身はすべて report から読みます。 */
export default function ReportPage({ report }: { report: Report }) {
  const { event, article, quotes, standings, footer } = report;
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = () => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const performSpeak = () => {
      const utterance = new SpeechSynthesisUtterance(report.readAloudText);
      utterance.lang = 'ja-JP';

      // Try to find a female Japanese voice
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(
        (v) =>
          v.lang.startsWith('ja') &&
          (v.name.includes('Female') ||
            v.name.includes('SAYAKA') ||
            v.name.includes('Kyoko') ||
            v.name.includes('Mizuki') ||
            v.name.includes('Nanami')),
      );
      if (femaleVoice) utterance.voice = femaleVoice;

      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      utterance.onend = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = performSpeak;
    } else {
      performSpeak();
    }
  };

  // 別のレポートに切り替わったら読み上げを止める
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      setIsSpeaking(false);
    };
  }, [report]);

  return (
    <div className="min-h-screen bg-rally-bg text-white font-body selection:bg-rally-accent selection:text-white pb-20 p-4 md:p-10">
      {/* Header Section */}
      <header className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-end border-b-2 border-rally-accent pb-5 mb-8">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
          className="title-group"
        >
          <h1 className="text-6xl md:text-[84px] font-black uppercase tracking-tighter leading-[0.9] font-display">
            {event.nameEn || event.titleJa}
          </h1>
          {event.series && (
            <p className="text-lg md:text-xl font-bold text-rally-accent mt-2 uppercase">{event.series}</p>
          )}
        </motion.div>

        <div className="event-meta text-right font-mono text-sm text-rally-text-secondary mt-4 md:mt-0">
          {event.dateLabel && (
            <>
              DATE: {event.dateLabel}
              <br />
            </>
          )}
          {event.locationEn && <>LOC: {event.locationEn}</>}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-10">
          {/* Article Side */}
          <article className="space-y-10">
            <motion.section
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="report-section"
            >
              {article.headline && (
                <h2 className="text-3xl font-bold mb-6 border-l-8 border-rally-accent pl-4 font-display uppercase">
                  {article.headline}
                </h2>
              )}
              <div className="text-base leading-[1.8] text-[#e0e0e0] space-y-4">
                {article.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              {quotes.map((q, idx) => (
                <div
                  key={idx}
                  className="bg-rally-accent/10 border-r-4 border-rally-accent p-6 mt-8 italic text-white quote-box"
                >
                  <span className="text-lg">「{q.text}」</span>
                  <div className="block text-right text-sm italic font-normal text-rally-text-secondary mt-3">
                    — {q.speaker}
                    {q.team && ` (${q.team})`}
                  </div>
                </div>
              ))}
            </motion.section>

            {standings
              .filter((cls) => cls.rows.length > 0)
              .map((cls) => (
                <motion.section
                  key={cls.className}
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  className="space-y-6"
                >
                  <h2 className="text-3xl font-bold border-l-8 border-rally-accent pl-4 font-display uppercase">
                    FINAL STANDINGS [{cls.className}]
                  </h2>

                  <div className="bg-rally-stat-bg border border-rally-card-border p-6 overflow-hidden">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-rally-card-border">
                          <th className="text-left text-rally-text-secondary pb-3 uppercase tracking-wider font-bold">Pos</th>
                          <th className="text-left text-rally-text-secondary pb-3 uppercase tracking-wider font-bold">Driver</th>
                          <th className="text-right text-rally-text-secondary pb-3 uppercase tracking-wider font-bold">
                            Time / Diff
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {cls.rows.map((row, i) => (
                          <tr key={i} className="border-b border-white/5">
                            <td className={`py-4 font-bold ${POS_COLORS[i] ?? 'text-rally-text-secondary'}`}>
                              {row.pos ? String(row.pos).padStart(2, '0') : '—'}
                            </td>
                            <td className="py-4 font-bold">
                              {row.driver}
                              {row.car && ` (${row.car})`}
                            </td>
                            <td className="py-4 text-right font-mono text-white">{row.time || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.section>
              ))}
          </article>

          {/* Side Bar / Utility */}
          <aside className="space-y-6">
            <div className="sticky top-10 space-y-6">
              {/* Media Control / Voice Reader */}
              {report.readAloudText && (
                <div className="bg-rally-stat-bg p-6 border border-rally-card-border">
                  <h4 className="text-[11px] font-bold uppercase tracking-[2px] text-rally-accent mb-4">Voice Reader</h4>
                  <div className="flex items-center gap-4 text-white">
                    <button
                      onClick={speak}
                      className={`w-14 h-14 rounded-none flex items-center justify-center transition-all border-2 border-rally-accent ${
                        isSpeaking
                          ? 'bg-rally-accent text-white animate-pulse'
                          : 'bg-transparent text-rally-accent hover:bg-rally-accent hover:text-white'
                      }`}
                    >
                      {isSpeaking ? <VolumeX size={24} /> : <Volume2 size={24} />}
                    </button>
                    <div>
                      <p className="font-bold text-sm">音声でレポートを聴く</p>
                      <p className="text-xs text-rally-text-secondary font-mono">FEMALE JAPANESE VOICE</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Stage Info Card */}
              {(event.stageCount > 0 || event.totalDistanceKm > 0) && (
                <div className="bg-rally-stat-bg p-6 border border-rally-card-border">
                  <h4 className="text-[11px] font-bold uppercase tracking-[2px] text-rally-accent mb-2">Stage Info</h4>
                  {event.stageCount > 0 && (
                    <div className="text-3xl font-bold font-display text-white">
                      {event.stageCount} SS{' '}
                      {event.surface && (
                        <span className="text-sm font-normal text-rally-text-secondary italic">/ {event.surface}</span>
                      )}
                    </div>
                  )}
                  {event.totalDistanceKm > 0 && (
                    <div className="text-xs mt-2 font-mono text-rally-text-secondary uppercase">
                      Total Distance: {event.totalDistanceKm} km
                    </div>
                  )}
                </div>
              )}

              {/* Conditions Card */}
              {event.conditions.length > 0 && (
                <div className="bg-rally-stat-bg p-6 border border-rally-card-border">
                  <h4 className="text-[11px] font-bold uppercase tracking-[2px] text-rally-accent mb-4">Conditions</h4>
                  <div className="flex flex-wrap gap-2">
                    {event.conditions.map((c, i) => (
                      <span
                        key={i}
                        className="bg-[#333] text-white text-[10px] px-2 py-1 uppercase font-bold tracking-wider"
                      >
                        {c.leg}: {c.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Link Style Placeholder */}
              <div className="bg-rally-accent p-6 text-white">
                <Trophy size={32} className="mb-4 text-white" />
                <h4 className="font-black text-xl italic uppercase mb-2">Offical Report</h4>
                {footer.note && <p className="text-xs opacity-90 mb-4 leading-relaxed">{footer.note}</p>}
                <div className="flex justify-between text-[10px] items-center border-t border-white/30 pt-4 cursor-pointer hover:opacity-100 opacity-80 transition-opacity">
                  <span className="uppercase tracking-widest font-extrabold">View Itinerary</span>
                  <ChevronRight size={14} />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <footer className="max-w-6xl mx-auto mt-20 flex flex-col md:flex-row justify-between items-center text-rally-text-secondary text-xs p-6 border-t border-rally-card-border font-mono">
        <div className="flex gap-4 mb-4 md:mb-0">
          {event.organizerEn && <span className="uppercase">Organizer: {event.organizerEn}</span>}
          {event.organizerEn && footer.reportNo && <span className="hidden md:inline text-white/10">|</span>}
          {footer.reportNo && <span className="uppercase">{footer.reportNo}</span>}
        </div>
        {footer.copyright && <div>{footer.copyright}</div>}
      </footer>
    </div>
  );
}
