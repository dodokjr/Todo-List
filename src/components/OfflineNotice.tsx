'use client';

import { useEffect, useRef, useState } from 'react';
import { FiCheck } from 'react-icons/fi';

type Status = 'idle' | 'offline' | 'back' | 'leaving';

const CSS = `
@keyframes off-in{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}
@keyframes off-out{to{opacity:0;transform:translateY(24px) scale(.96)}}
.off-in{animation:off-in .5s cubic-bezier(.2,.8,.2,1) both}
.off-out{animation:off-out .35s ease-in both}

@keyframes wave{0%,100%{opacity:.18}40%{opacity:1}}
.wifi-arc{animation:wave 1.6s ease-in-out infinite}
.wifi-arc.a3{animation-delay:0s}
.wifi-arc.a2{animation-delay:.2s}
.wifi-arc.a1{animation-delay:.4s}

@keyframes slash{from{stroke-dashoffset:26}to{stroke-dashoffset:0}}
.wifi-slash{stroke-dasharray:26;animation:slash .5s .15s ease-out both}

@keyframes shake{0%,100%{transform:rotate(0)}20%{transform:rotate(-8deg)}40%{transform:rotate(7deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(3deg)}}
.wifi-shake{animation:shake .7s .1s ease-in-out both}

@keyframes scan{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
.scan-bar{animation:scan 1.4s ease-in-out infinite}

@keyframes pop{0%{transform:scale(0) rotate(-30deg)}60%{transform:scale(1.25) rotate(6deg)}100%{transform:scale(1) rotate(0)}}
.pop{animation:pop .55s cubic-bezier(.2,.8,.2,1) both}

@keyframes ring{from{transform:scale(.6);opacity:.6}to{transform:scale(1.9);opacity:0}}
.ring{animation:ring .9s ease-out both}

@keyframes drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.drain{transform-origin:left;animation:drain 2.2s linear both}

@media (prefers-reduced-motion:reduce){
  .off-in,.off-out,.wifi-arc,.wifi-slash,.wifi-shake,.scan-bar,.pop,.ring,.drain{animation:none!important}
  .wifi-slash{stroke-dashoffset:0}
}
`;

export default function OfflineNotice() {
  const [status, setStatus] = useState<Status>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };

    const goOffline = () => {
      clear();
      setStatus('offline');
    };

    const goOnline = () => {
      clear();
      setStatus('back');
      timers.current.push(
        setTimeout(() => setStatus('leaving'), 2200),
        setTimeout(() => setStatus('idle'), 2600),
      );
    };

    if (!navigator.onLine) setStatus('offline');
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      clear();
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (status === 'idle') return null;

  const offline = status === 'offline';

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4" role="status" aria-live="polite">
        <div
          className={`${status === 'leaving' ? 'off-out' : 'off-in'} pointer-events-auto relative flex w-full max-w-sm items-center gap-4 overflow-hidden rounded-2xl border-2 border-ink bg-card px-4 py-3.5 shadow-[5px_5px_0_0_rgb(var(--ink,20_20_20)/1)]`}
        >
          {/* Ikon */}
          <div className="relative grid h-12 w-12 shrink-0 place-items-center">
            {offline ? (
              <div className="wifi-shake grid h-12 w-12 place-items-center rounded-xl bg-rose-500/10 text-rose-500">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path className="wifi-arc a1" d="M2 9a15 15 0 0 1 20 0" />
                  <path className="wifi-arc a2" d="M5 12.5a10 10 0 0 1 14 0" />
                  <path className="wifi-arc a3" d="M8.5 16a5 5 0 0 1 7 0" />
                  <circle cx="12" cy="19.5" r="1" fill="currentColor" />
                  <path className="wifi-slash" d="M3 3l18 18" stroke="currentColor" strokeWidth="2.4" />
                </svg>
              </div>
            ) : (
              <>
                <span className="ring absolute inset-0 rounded-xl bg-moss/40" />
                <div className="pop relative grid h-12 w-12 place-items-center rounded-xl bg-moss text-white">
                  <FiCheck size={24} strokeWidth={3} />
                </div>
              </>
            )}
          </div>

          {/* Teks */}
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight">{offline ? 'Kamu sedang offline' : 'Kembali online'}</p>
            <p className="mt-0.5 text-xs leading-snug text-ink/65">
              {offline ? 'Menunggu koneksi. Perubahan terbaru mungkin belum tersimpan.' : 'Koneksi pulih, semuanya tersinkron lagi.'}
            </p>
          </div>

          {/* Garis bawah animasi */}
          {offline ? (
            <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-rose-500/15">
              <div className="scan-bar h-full w-2/5 rounded-full bg-rose-500" />
            </div>
          ) : (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-moss/15">
              <div className="drain h-full w-full bg-moss" />
            </div>
          )}
        </div>
      </div>
    </>
  );
}