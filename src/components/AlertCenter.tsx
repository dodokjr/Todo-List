'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Alert } from '@/lib/types';
import { INBOX_EVENT } from './PresenceBeacon';
import { everyVisible } from '@/lib/visible';
import { notifyDesktop, playSound } from '@/lib/sound';
import { addNotif } from '@/lib/notifs';

// Menampilkan alert dari developer (ulang tahun, pengingat tidur, info).
//  - Sekali kirim: tampil satu kali per perangkat, langsung bila sedang online.
//  - Harian ("HH:MM"): tampil sekali per hari setelah jam itu lewat (jam perangkat).
const SEEN = 'tf-alerts-seen';
const STYLE: Record<string, { emoji: string; bg: string; ring: string }> = {
  birthday: { emoji: '🎂', bg: 'from-amber-400/25 to-rose-400/25', ring: 'ring-amber-400/40' },
  sleep: { emoji: '🌙', bg: 'from-indigo-500/25 to-violet-500/25', ring: 'ring-indigo-400/40' },
  info: { emoji: '📢', bg: 'from-moss/25 to-sky-500/20', ring: 'ring-moss/40' },
};
const CONFETTI = ['#f59e0b', '#f43f5e', '#38bdf8', '#a78bfa', '#34d399'];
const CSS = `
@keyframes ac-fall{0%{transform:translateY(-20px) rotate(0);opacity:0}10%{opacity:1}100%{transform:translateY(340px) rotate(540deg);opacity:0}}
.ac-fall{animation:ac-fall 2.6s ease-in infinite}
@keyframes ac-zzz{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.ac-zzz{animation:ac-zzz 3s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.ac-fall,.ac-zzz{animation:none!important}}
`;
const read = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}'); } catch { return {}; } };
const write = (o: Record<string, number>) => { try { const keys = Object.keys(o); if (keys.length > 300) keys.slice(0, keys.length - 300).forEach((k) => delete o[k]); localStorage.setItem(SEEN, JSON.stringify(o)); } catch {} };
const ymd = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export default function AlertCenter({ name, uid }: { name: string; uid?: string }) {
  const [queue, setQueue] = useState<Alert[]>([]);
  const all = useRef<Map<string, Alert>>(new Map());
  const first = name.trim().split(/\s+/)[0] || name;

  // Pilih alert yang jatuh tempo dan belum pernah ditampilkan
  const check = useCallback(() => {
    const seen = read(); const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes(); const fresh: Alert[] = []; const keys: string[] = [];
    all.current.forEach((a) => {
      if (a.expiresAt && Date.parse(a.expiresAt) < Date.now()) return;
      let key = a.id;
      if (a.daily) { const [h, m] = a.daily.split(':').map(Number); if (mins < h * 60 + m) return; key = `${a.id}:${ymd(now)}`; }
      if (seen[key]) return; seen[key] = Date.now(); fresh.push(a); keys.push(key);
    });
    if (fresh.length) { write(seen);
      if (uid) fresh.forEach((a, i) => addNotif(uid, { id: 'al:' + keys[i], kind: 'update', title: a.title.replace(/\{nama\}/gi, first), body: a.message.replace(/\{nama\}/gi, first).slice(0, 200), href: '/dashboard/notifikasi' })); playSound('alert'); notifyDesktop(fresh[0].title.replace(/\{nama\}/gi, first), fresh[0].message.replace(/\{nama\}/gi, first).slice(0, 120), 'alert'); setQueue((q) => [...q, ...fresh.filter((f) => !q.some((x) => x.id === f.id))]); }
  }, [first, uid]);

  useEffect(() => {
    let off = false;
    fetch('/api/alerts', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).then((l: Alert[]) => { if (off) return; l.forEach((a) => all.current.set(a.id, a)); check(); }).catch(() => {});
    const stop = everyVisible(check, 30000);
    const h = (e: Event) => {
      const d = String((e as CustomEvent).detail || '');
      if (!d.startsWith('alert+')) return;
      try { const a: Alert = JSON.parse(d.slice(6)); all.current.set(a.id, a); check(); } catch {}
    };
    window.addEventListener(INBOX_EVENT, h);
    return () => { off = true; stop(); window.removeEventListener(INBOX_EVENT, h); };
  }, [check]);

  const a = queue[0]; if (!a) return null;
  const s = STYLE[a.kind] || STYLE.info; const text = (t: string) => t.replace(/\{nama\}/gi, first);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="a-fade fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4 backdrop-blur-sm" role="alertdialog" aria-modal aria-labelledby="ac-t" aria-describedby="ac-m">
        <div key={a.id} className={`a-sheet relative w-full max-w-sm overflow-hidden rounded-3xl bg-card p-6 text-center shadow-2xl ring-1 ${s.ring}`}>
          <div aria-hidden className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${s.bg}`} />
          {a.kind === 'birthday' && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden">
              {Array.from({ length: 22 }, (_, i) => <span key={i} className="ac-fall absolute top-0 block h-2 w-1.5 rounded-sm" style={{ left: `${(i * 4.7 + 3) % 100}%`, background: CONFETTI[i % 5], animationDelay: `${(i % 7) * 0.35}s`, animationDuration: `${2.2 + (i % 5) * 0.3}s` }} />)}
            </div>
          )}
          <div className="relative">
            <div className={`mx-auto mb-3 text-6xl ${a.kind === 'sleep' ? 'ac-zzz' : ''}`}>{s.emoji}</div>
            <h2 id="ac-t" className="font-display text-xl font-semibold">{text(a.title)}</h2>
            <p id="ac-m" className="mt-2 whitespace-pre-wrap break-words text-sm text-ink/75">{text(a.message)}</p>
            <button autoFocus onClick={() => setQueue((q) => q.slice(1))} className="btn mt-5 w-full">{queue.length > 1 ? `Oke (${queue.length - 1} lagi)` : 'Oke'}</button>
          </div>
        </div>
      </div>
    </>
  );
}
