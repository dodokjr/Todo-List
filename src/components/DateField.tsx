'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCalendar, FiChevronLeft, FiChevronRight, FiChevronsLeft, FiChevronsRight } from 'react-icons/fi';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_S = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HEAD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']; // kalender mulai hari Senin
const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`; // m = 0..11
const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };

const W = 288; // lebar popover (px)
const H = 372; // perkiraan tinggi popover (px), untuk memutuskan buka ke atas / ke bawah

type Props = {
  value: string; // 'YYYY-MM-DD' atau ''
  onChange: (v: string) => void;
  invalid?: boolean;
  className?: string;
  compact?: boolean; // gaya kecil untuk di dalam kartu
  late?: boolean; // warna merah (terlambat)
  holdPartial?: boolean; // tanggal selalu lengkap lewat kalender; dipakai di sini hanya untuk menyembunyikan tombol "Hapus"
};

// Pemilih tanggal: kalender, sekali pencet langsung pilih, tanpa scroll.
export default function DateField({
  value, onChange, invalid = false, className = '', compact = false, late = false, holdPartial = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: 0, m: 0 });
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0, top: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const [vy, vm, vd] = value ? value.split('-').map(Number) : [0, 0, 0];
  const complete = !!value;
  const dow = complete ? new Date(vy, vm - 1, vd).getDay() : -1;
  const weekday = complete ? (compact ? HARI_S[dow] : HARI[dow]) : '';
  const label = complete ? `${vd} ${BLN[vm - 1]} ${vy}` : 'Pilih tanggal';
  const today = todayIso();

  const openCal = () => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - W - 8));
    const roomBelow = window.innerHeight - r.bottom;
    setPos(roomBelow >= H + 12 || r.top < H + 12 ? { left, top: r.bottom + 6 } : { left, bottom: window.innerHeight - r.top + 6 });
    const base = complete ? new Date(vy, vm - 1, 1) : new Date();
    setView({ y: base.getFullYear(), m: base.getMonth() });
    setOpen(true);
  };
  const close = (focus = false) => { setOpen(false); if (focus) btnRef.current?.focus(); };

  // Tutup saat klik di luar, Escape, scroll halaman, atau ukuran jendela berubah
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || wrapRef.current?.contains(t)) return;
      setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(true); };
    const scroll = (e: Event) => { if (!popRef.current?.contains(e.target as Node)) setOpen(false); };
    const resize = () => setOpen(false);
    document.addEventListener('mousedown', down);
    document.addEventListener('touchstart', down);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    // Fokus ke tanggal terpilih / hari ini supaya bisa dipakai dengan keyboard
    popRef.current?.querySelector<HTMLElement>('[data-sel="1"],[data-today="1"],[data-day]')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('touchstart', down);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shift = (dm: number) => {
    const n = new Date(view.y, view.m + dm, 1);
    setView({ y: n.getFullYear(), m: n.getMonth() });
  };
  const pick = (v: string) => { onChange(v); close(true); };

  const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const dim = new Date(view.y, view.m + 1, 0).getDate();
  const cells: number[] = [...Array(lead).fill(0), ...Array.from({ length: dim }, (_, i) => i + 1)];

  const chipOn = late ? 'border-rose-500/30 bg-rose-500/10 font-medium text-rose-500' : 'border-moss/30 bg-moss/10 font-medium text-moss';
  const selBg = late ? 'bg-rose-500 shadow-rose-500/30' : 'bg-moss shadow-moss/30';
  const btnTone = complete && late ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20' : complete ? 'bg-ink/5 text-ink hover:border-ink/20' : 'bg-ink/5 text-ink/50 hover:border-ink/20';

  const nav = 'grid h-8 w-8 place-items-center rounded-lg text-ink/60 transition hover:bg-ink/10 hover:text-ink active:scale-90';

  return (
    <div ref={wrapRef} className={`flex items-stretch ${compact ? 'gap-1.5' : 'gap-2'} ${className}`}>
      {/* Hari: terisi otomatis */}
      <div
        aria-label="Hari"
        className={`flex items-center justify-center border transition-colors duration-300 ${
          compact ? 'w-12 shrink-0 rounded-lg px-1 py-1.5 text-xs' : 'min-w-[4.75rem] rounded-xl px-3 text-sm'
        } ${complete ? chipOn : 'border-ink/10 bg-ink/5 text-ink/40'}`}
      >
        <span key={weekday || 'kosong'} className="a-tick truncate">{weekday || 'Hari'}</span>
      </div>

      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? close() : openCal())}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid ? true : undefined}
        aria-label={complete ? `Tanggal ${label}, ubah` : 'Pilih tanggal'}
        className={`flex min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap border outline-none transition focus-visible:border-moss focus-visible:ring-4 focus-visible:ring-moss/15 active:scale-[0.97] ${
          compact ? 'rounded-lg px-2 py-1.5 text-xs' : 'rounded-xl px-3.5 py-2.5 text-sm'
        } ${invalid ? 'border-rose-500/60' : complete && late ? 'border-rose-500/30' : 'border-ink/10'} ${btnTone}`}
      >
        <FiCalendar size={compact ? 13 : 15} className="shrink-0" />
        <span className="truncate">{label}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label="Pilih tanggal"
            // Cegah pintasan keyboard / geser mobile di halaman ikut terpicu dari dalam kalender
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') close(true); }}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            style={{ position: 'fixed', zIndex: 60, width: W, left: pos.left, top: pos.top, bottom: pos.bottom }}
            className="a-rise rounded-2xl border border-ink/10 bg-card p-3 shadow-2xl shadow-black/30"
          >
            {/* Navigasi bulan / tahun */}
            <div className="mb-2 flex items-center gap-0.5">
              <button type="button" onClick={() => shift(-12)} aria-label="Tahun sebelumnya" className={nav}><FiChevronsLeft size={16} /></button>
              <button type="button" onClick={() => shift(-1)} aria-label="Bulan sebelumnya" className={nav}><FiChevronLeft size={16} /></button>
              <span key={`${view.y}-${view.m}`} className="a-tick flex-1 text-center text-sm font-medium">{NAMA[view.m]} {view.y}</span>
              <button type="button" onClick={() => shift(1)} aria-label="Bulan berikutnya" className={nav}><FiChevronRight size={16} /></button>
              <button type="button" onClick={() => shift(12)} aria-label="Tahun berikutnya" className={nav}><FiChevronsRight size={16} /></button>
            </div>

            {/* Nama hari */}
            <div className="grid grid-cols-7 text-center text-[11px] text-ink/45">
              {HEAD.map((h) => <span key={h} className="py-1">{h}</span>)}
            </div>

            {/* Tanggal */}
            <div className="grid grid-cols-7 gap-y-0.5">
              {cells.map((d, i) => {
                if (!d) return <span key={`b${i}`} />;
                const v = iso(view.y, view.m, d);
                const sel = v === value;
                const isToday = v === today;
                return (
                  <button
                    key={v}
                    type="button"
                    data-day
                    data-sel={sel ? '1' : undefined}
                    data-today={isToday ? '1' : undefined}
                    onClick={() => pick(v)}
                    aria-label={`${d} ${NAMA[view.m]} ${view.y}`}
                    aria-pressed={sel}
                    className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm tabular-nums outline-none transition duration-150 focus-visible:ring-2 focus-visible:ring-moss/60 active:scale-90 ${
                      sel ? `${selBg} font-medium text-white shadow-md` : isToday ? 'font-medium text-moss ring-1 ring-moss/50 hover:bg-moss/10' : 'text-ink/80 hover:bg-ink/10'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            {/* Pintasan */}
            <div className="mt-2 flex items-center justify-between border-t border-ink/10 pt-2">
              <button type="button" onClick={() => pick(today)} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-moss transition hover:bg-moss/10 active:scale-95">
                Hari ini
              </button>
              {!holdPartial && value && (
                <button type="button" onClick={() => pick('')} className="rounded-lg px-2.5 py-1.5 text-xs text-ink/60 transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-95">
                  Hapus
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}