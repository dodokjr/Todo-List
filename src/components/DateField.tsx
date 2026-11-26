'use client';
import { useEffect, useState } from 'react';
import Select from './Select';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_S = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate(); // m = 1..12

type Props = {
  value: string; // 'YYYY-MM-DD' atau ''
  onChange: (v: string) => void;
  invalid?: boolean;
  className?: string;
  compact?: boolean; // gaya kecil untuk di dalam kartu
  late?: boolean; // warna merah (terlambat)
  holdPartial?: boolean; // jangan kirim perubahan sebelum tanggal lengkap (untuk data yang langsung tersimpan)
};

// Pemilih tanggal: Hari (otomatis), Tanggal, Bulan, Tahun
export default function DateField({
  value, onChange, invalid = false, className = '', compact = false, late = false, holdPartial = false,
}: Props) {
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [y, setY] = useState('');

  // Sinkron dengan nilai dari luar (mis. dikosongkan, atau berubah dari anggota lain)
  useEffect(() => {
    if (value) {
      const [yy, mm, dd] = value.split('-');
      setY(yy); setM(String(+mm)); setD(String(+dd));
    } else if (d && m && y) {
      setD(''); setM(''); setY('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (nd: string, nm: string, ny: string) => {
    if (nd && nm && ny) onChange(`${ny}-${pad(+nm)}-${pad(+nd)}`);
    else if (!holdPartial || (!nd && !nm && !ny)) onChange('');
  };

  // Jika tanggal melebihi jumlah hari di bulan itu (mis. 31 Februari), sesuaikan
  const clamp = (nd: string, nm: string, ny: string) => {
    if (!nd || !nm) return nd;
    const max = daysIn(ny ? +ny : 2024, +nm);
    return +nd > max ? String(max) : nd;
  };

  const pickD = (v: string) => { setD(v); emit(v, m, y); };
  const pickM = (v: string) => { const nd = clamp(d, v, y); setM(v); setD(nd); emit(nd, v, y); };
  const pickY = (v: string) => { const nd = clamp(d, m, v); setY(v); setD(nd); emit(nd, m, v); };

  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 7 }, (_, i) => thisYear - 1 + i);
  if (y && !years.includes(+y)) years.push(+y);
  years.sort((a, b) => a - b);

  const maxDay = m ? daysIn(y ? +y : 2024, +m) : 31;
  const complete = !!(d && m && y);
  const dow = complete ? new Date(+y, +m - 1, +d).getDay() : -1;
  const weekday = complete ? (compact ? HARI_S[dow] : HARI[dow]) : '';

  const chipOn = late ? 'border-rose-500/30 bg-rose-500/10 font-medium text-rose-500' : 'border-moss/30 bg-moss/10 font-medium text-moss';
  const tone = late ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20' : undefined;
  const month = compact ? BLN : NAMA;
  // Pada mode compact tombol Select dibuat selebar kolomnya
  const fill = compact ? '[&>button]:w-full [&>button]:justify-between' : '';

  return (
    <div
      className={`${compact ? 'grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.3fr)] gap-1.5' : 'flex items-stretch gap-2'} ${className}`}
    >
      {/* Hari: terisi otomatis */}
      <div
        aria-label="Hari"
        className={`flex items-center justify-center border transition-colors duration-300 ${
          compact ? 'rounded-lg px-1 py-1.5 text-xs' : 'min-w-[4.75rem] rounded-xl px-3 text-sm'
        } ${complete ? chipOn : 'border-ink/10 bg-ink/5 text-ink/40'}`}
      >
        <span key={weekday || 'kosong'} className="a-tick truncate">{weekday || 'Hari'}</span>
      </div>

      <Select
        compact={compact}
        tone={tone}
        className={`min-w-0 ${compact ? '' : 'flex-[1]'} ${fill}`}
        label="Tanggal"
        invalid={invalid && !d}
        value={d}
        onChange={pickD}
        options={[
          { value: '', label: 'Tgl' },
          ...Array.from({ length: maxDay }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
        ]}
      />
      <Select
        compact={compact}
        tone={tone}
        className={`min-w-0 ${compact ? '' : 'flex-[1.8]'} ${fill}`}
        label="Bulan"
        invalid={invalid && !m}
        value={m}
        onChange={pickM}
        options={[{ value: '', label: 'Bulan' }, ...month.map((n, i) => ({ value: String(i + 1), label: n }))]}
      />
      <Select
        compact={compact}
        tone={tone}
        className={`min-w-0 ${compact ? '' : 'flex-[1.3]'} ${fill}`}
        label="Tahun"
        invalid={invalid && !y}
        value={y}
        onChange={pickY}
        options={[{ value: '', label: 'Tahun' }, ...years.map((v) => ({ value: String(v), label: String(v) }))]}
      />
    </div>
  );
}