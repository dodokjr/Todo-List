'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiX } from 'react-icons/fi';

type Result = { passed: boolean; score: number; tries: number; stats: any; results: { ok: boolean; note: string; key: string }[] };

export default function ReviveQuiz({ streak, onRevived, onClose }: { streak: number; onRevived: (stats: any) => void; onClose: () => void }) {
  const [quiz, setQuiz] = useState<{ id: string; questions: string[] } | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  const call = async (body: object) => {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/streak/revive', { method: 'POST', body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || 'Gagal. Coba lagi.'); return null; }
      return d;
    } catch { setError('Koneksi bermasalah.'); return null; } finally { setBusy(false); }
  };
  const start = useCallback(async () => {
    setQuiz(null); setResult(null); setAnswers([]);
    const d = await call({ action: 'start' }); if (d) setQuiz(d);
  }, []);
  useEffect(() => { if (!started.current) { started.current = true; start(); } }, [start]); // sekali saja: tiap mulai memakai satu jatah
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h); }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!quiz) return;
    const d: Result | null = await call({ action: 'answer', id: quiz.id, answers });
    if (d) { setResult(d); if (d.passed) onRevived(d.stats); }
  };
  const filled = !!quiz && quiz.questions.every((_, i) => answers[i]?.trim());
  const primary = 'w-full rounded-xl bg-moss px-4 py-2.5 font-medium text-white hover:bg-moss/90 disabled:opacity-50';

  return createPortal(
    <div className="a-fade fixed inset-0 z-[55] flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="revive-title" className="a-rise max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-ink/10 bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="revive-title" className="text-lg font-semibold">{result?.passed ? 'Streak hidup lagi' : `Hidupkan streak ${streak} hari`}</h2>
            <p className="text-sm text-ink/55">{result ? `Benar ${result.score} dari ${result.results.length}.` : 'Jawab 3 soal mudah. Cukup 2 yang benar.'}</p>
          </div>
          <button autoFocus onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink/60 hover:bg-ink/10"><FiX /></button>
        </div>

        {error && <p role="alert" className="mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-500">{error}</p>}

        {!quiz ? (
          busy ? <p className="py-10 text-center text-sm text-ink/55" role="status">AI sedang menyiapkan soal...</p>
            : <button onClick={start} className={`mt-4 ${primary}`}>Coba lagi</button>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            {quiz.questions.map((q, i) => {
              const r = result?.results[i];
              return (
                <div key={q}>
                  <label htmlFor={`rq${i}`} className="mb-1.5 block text-sm font-medium">{q}</label>
                  <input id={`rq${i}`} className="inp" maxLength={100} autoComplete="off" disabled={busy || !!result} value={answers[i] || ''} onChange={(e) => setAnswers((a) => { const n = [...a]; n[i] = e.target.value; return n; })} />
                  {r && (
                    <p className={`mt-1.5 flex gap-1.5 text-xs ${r.ok ? 'text-moss' : 'text-rose-500'}`}>
                      {r.ok ? <FiCheck className="mt-0.5 shrink-0" /> : <FiX className="mt-0.5 shrink-0" />}
                      <span>{r.ok ? 'Benar.' : `Belum tepat. Jawabannya: ${r.key}.`} {r.note}</span>
                    </p>
                  )}
                </div>
              );
            })}
            {!result ? <button type="submit" disabled={busy || !filled} className={primary}>{busy ? 'AI sedang mengoreksi...' : 'Kirim jawaban'}</button>
              : result.passed ? <><p className="text-sm text-ink/60">Selesaikan 1 tugas hari ini supaya apinya terus menyala.</p><button type="button" onClick={onClose} className={primary}>Selesai</button></>
              : result.tries > 0 ? <button type="button" onClick={start} className={primary}>Soal baru ({result.tries} kesempatan lagi hari ini)</button>
              : <p className="text-sm text-ink/60">Kesempatan hari ini habis.</p>}
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
