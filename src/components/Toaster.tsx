'use client';
import { useEffect, useRef, useState } from 'react';
import { FiCheckCircle, FiAlertTriangle, FiXCircle, FiInfo, FiX } from 'react-icons/fi';
import { TOAST_EVENT, type ToastDetail, type ToastType } from '@/lib/toast';

type Item = ToastDetail & { id: number; leaving?: boolean };

const MAX = 4;
const LIFE: Record<ToastType, number> = { success: 3500, info: 4000, warning: 5500, error: 7000 };

const STYLE: Record<ToastType, { Icon: typeof FiInfo; title: string; box: string; icon: string; bar: string }> = {
  success: { Icon: FiCheckCircle, title: 'Berhasil', box: 'border-emerald-500/30', icon: 'bg-emerald-500/15 text-emerald-500', bar: 'bg-emerald-500' },
  warning: { Icon: FiAlertTriangle, title: 'Perhatian', box: 'border-amber-500/30', icon: 'bg-amber-500/15 text-amber-500', bar: 'bg-amber-500' },
  error: { Icon: FiXCircle, title: 'Gagal', box: 'border-rose-500/30', icon: 'bg-rose-500/15 text-rose-500', bar: 'bg-rose-500' },
  info: { Icon: FiInfo, title: 'Info', box: 'border-sky-500/30', icon: 'bg-sky-500/15 text-sky-500', bar: 'bg-sky-500' },
};

const CSS = `
@keyframes tf-in{0%{opacity:0;transform:translateX(40px) scale(.9)}60%{transform:translateX(-4px) scale(1.01)}100%{opacity:1;transform:none}}
@keyframes tf-out{to{opacity:0;transform:translateX(40px) scale(.92);max-height:0;margin-top:-.5rem}}
@keyframes tf-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes tf-icon{0%{transform:scale(0) rotate(-40deg)}60%{transform:scale(1.25) rotate(8deg)}100%{transform:none}}
@keyframes tf-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
.tf-in{animation:tf-in .5s cubic-bezier(.2,.9,.3,1.1) both}
.tf-out{animation:tf-out .28s ease-in forwards}
.tf-bar{transform-origin:left;animation-name:tf-bar;animation-timing-function:linear;animation-fill-mode:forwards}
.tf-icon{animation:tf-icon .55s .1s cubic-bezier(.34,1.56,.64,1) both}
.tf-shake .tf-icon{animation:tf-icon .55s .1s cubic-bezier(.34,1.56,.64,1) both,tf-shake .45s .15s ease-in-out}
@media (prefers-reduced-motion:reduce){.tf-in,.tf-out,.tf-icon,.tf-shake .tf-icon{animation:none!important}.tf-out{opacity:0}}
`;

export default function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);

  const close = (id: number) => {
    setItems((l) => l.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 280);
  };

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<ToastDetail>).detail;
      if (!d?.message) return;
      setItems((l) => {
        // Pesan identik yang masih tampil tidak digandakan
        if (l.some((t) => !t.leaving && t.type === d.type && t.message === d.message)) return l;
        const next = [...l, { ...d, id: ++seq.current }];
        return next.length > MAX ? next.slice(next.length - MAX) : next;
      });
    };
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-end sm:px-5 sm:pt-5"
      >
        {items.map((t) => {
          const s = STYLE[t.type];
          const assertive = t.type === 'error' || t.type === 'warning';
          return (
            <div
              key={t.id}
              role={assertive ? 'alert' : 'status'}
              className={`group pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border bg-card/95 shadow-[0_16px_40px_-12px] shadow-black/40 backdrop-blur-xl ${s.box} ${t.leaving ? 'tf-out' : 'tf-in'} ${t.type === 'error' ? 'tf-shake' : ''}`}
            >
              <div className="flex items-start gap-3 p-3.5 pr-10">
                <span className={`tf-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl ${s.icon}`}>
                  <s.Icon size={18} />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-sm font-semibold leading-tight">{t.title || s.title}</p>
                  <p className="mt-0.5 break-words text-sm text-ink/70">{t.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => close(t.id)}
                aria-label="Tutup notifikasi"
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-ink/40 transition hover:bg-ink/10 hover:text-ink active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50"
              >
                <FiX size={14} />
              </button>
              {/* Bar hitung mundur: berhenti saat di-hover, menutup toast saat habis */}
              <span
                aria-hidden
                onAnimationEnd={() => close(t.id)}
                className={`tf-bar absolute inset-x-0 bottom-0 h-0.5 ${s.bar} group-hover:[animation-play-state:paused]`}
                style={{ animationDuration: `${LIFE[t.type]}ms` }}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}
