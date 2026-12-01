'use client';

import { useEffect, useRef, useState } from 'react';
import type { IconType } from 'react-icons';
import {
  FiAlertTriangle, FiClock, FiSun, FiMoon, FiCloud, FiCloudRain, FiCloudDrizzle, FiCloudSnow, FiCloudLightning,
  FiMapPin, FiRefreshCw, FiWind, FiDroplet, FiThermometer, FiUmbrella,
} from 'react-icons/fi';
import { everyVisible } from '@/lib/visible';

const pad = (n: number) => String(n).padStart(2, '0');
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const CSS = `
@keyframes wx-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.wx-in{opacity:0;animation:wx-in .6s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes wx-tick{from{opacity:0;transform:translateY(-35%)}to{opacity:1;transform:none}}
.wx-tick{display:inline-block;animation:wx-tick .3s cubic-bezier(.2,.8,.2,1) both}
@keyframes wx-blink{50%{opacity:.25}}
.wx-blink{animation:wx-blink 1s steps(1) infinite}
@keyframes wx-spin{to{transform:rotate(360deg)}}
.wx-spin-fast{animation:wx-spin .8s linear infinite}
@keyframes wx-fall{to{transform:translateY(260px)}}
.wx-drop{position:absolute;top:-20px;width:1.5px;height:14px;border-radius:2px;background:linear-gradient(transparent,rgb(56 189 248/.6));animation:wx-fall linear infinite}
@keyframes wx-snow{0%{transform:translate(0,-10px)}50%{transform:translate(12px,130px)}100%{transform:translate(-4px,260px)}}
.wx-flake{position:absolute;top:-10px;height:5px;width:5px;border-radius:50%;background:rgb(255 255 255/.8);animation:wx-snow linear infinite}
@keyframes wx-twinkle{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}
.wx-star{position:absolute;height:3px;width:3px;border-radius:50%;background:rgb(199 210 254);animation:wx-twinkle 2.4s ease-in-out infinite}
@keyframes wx-drift{from{transform:translateX(-35%)}to{transform:translateX(100%)}}
.wx-cloud{animation:wx-drift 50s linear infinite}
.wx-scroll{scrollbar-width:none;-webkit-overflow-scrolling:touch}
.wx-scroll::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion:reduce){
  .wx-in{opacity:1;animation:none}
  .wx-tick,.wx-blink,.wx-spin-fast,.wx-drop,.wx-flake,.wx-star,.wx-cloud{animation:none!important}
}
`;
const WxStyle = () => <style dangerouslySetInnerHTML={{ __html: CSS }} />;

/* ---------------- Jam dari perangkat ---------------- */
export function LiveClock({ delay = 0 }: { delay?: number }) {
  const [now, setNow] = useState<number | null>(null);
  const [tz, setTz] = useState('');

  useEffect(() => {
    setNow(Date.now());
    // timer berhenti saat tab tersembunyi
    const stop = everyVisible(() => setNow(Date.now()), 1000);
    try {
      const z = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const ab = new Intl.DateTimeFormat('id-ID', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || '';
      setTz([ab, z].filter(Boolean).join(' · '));
    } catch {}
    return stop;
  }, []);

  const ready = now !== null;
  const d = new Date(now ?? 0); // hanya dibaca saat ready
  const sec = d.getSeconds();
  // PENTING: sebelum ready jangan hitung dari new Date(0). Hasilnya bergantung pada zona waktu
  // (server UTC = 0%, perangkat WIB = 29%) dan itulah penyebab hydration mismatch aria-valuenow.
  const dayPct = ready ? ((d.getHours() * 3600 + d.getMinutes() * 60 + sec) / 86400) * 100 : 0;

  return (
    <section className="wx-in flex flex-col justify-between rounded-2xl border border-ink/10 bg-card p-4 sm:p-5" style={{ animationDelay: `${delay}ms` }}>
      <WxStyle />
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-medium text-ink/60">
          <FiClock size={14} className="text-moss" aria-hidden />Waktu perangkatmu
        </p>
        {tz && <span className="max-w-[55%] truncate rounded-full bg-ink/5 px-2.5 py-1 text-[11px] text-ink/60" title="Zona waktu perangkat">{tz}</span>}
      </div>

      <p className="mt-4 flex items-baseline font-mono text-[2.5rem] font-semibold leading-none tabular-nums tracking-tight sm:text-5xl" aria-live="off">
        {ready ? (
          <>
            <span>{pad(d.getHours())}</span>
            <span className="wx-blink mx-0.5 text-moss">:</span>
            <span>{pad(d.getMinutes())}</span>
            <span className="wx-blink mx-0.5 text-moss/70">:</span>
            <span key={sec} className="wx-tick text-lg text-ink/45 sm:text-xl">{pad(sec)}</span>
          </>
        ) : (
          <span className="text-ink/15">--:--</span>
        )}
      </p>
      <p className="mt-2 text-sm text-ink/70">{ready ? `${HARI[d.getDay()]}, ${d.getDate()} ${NAMA[d.getMonth()]} ${d.getFullYear()}` : '\u00A0'}</p>

      <div className="mt-4 space-y-1.5">
        <div className="h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(dayPct)} aria-label="Hari ini berlalu">
          <div className="h-full rounded-full bg-moss transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${dayPct}%` }} />
        </div>
        <p className="text-[11px] text-ink/50">{ready ? `${Math.round(dayPct)}% hari ini sudah berlalu` : '\u00A0'}</p>
      </div>
    </section>
  );
}

/* ---------------- Cuaca berdasarkan lokasi ---------------- */
type Kind = 'clear' | 'cloud' | 'rain' | 'snow' | 'storm';
type Hour = { h: string; t: number; code: number; pop: number; day: boolean };
type Wx = { temp: number; feels: number; hum: number; wind: number; code: number; day: boolean; hi: number; lo: number; pop: number; hours: Hour[]; updated: number };
type Status = 'boot' | 'idle' | 'loading' | 'ok' | 'denied' | 'error' | 'nogeo';
const GEO_KEY = 'hero-geo';

function wxInfo(code: number, day: boolean): { label: string; kind: Kind; Icon: IconType } {
  if (code <= 1) return { label: code === 0 ? 'Cerah' : 'Sebagian besar cerah', kind: 'clear', Icon: day ? FiSun : FiMoon };
  if (code === 2) return { label: 'Berawan sebagian', kind: 'cloud', Icon: FiCloud };
  if (code === 3) return { label: 'Mendung', kind: 'cloud', Icon: FiCloud };
  if (code === 45 || code === 48) return { label: 'Berkabut', kind: 'cloud', Icon: FiCloud };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', kind: 'rain', Icon: FiCloudDrizzle };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { label: code === 65 || code === 82 ? 'Hujan lebat' : code === 63 || code === 81 ? 'Hujan sedang' : 'Hujan ringan', kind: 'rain', Icon: FiCloudRain };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Salju', kind: 'snow', Icon: FiCloudSnow };
  return { label: 'Badai petir', kind: 'storm', Icon: FiCloudLightning };
}
const wxColor = (k: Kind, day: boolean) =>
  k === 'clear' ? (day ? 'text-amber-500' : 'text-indigo-400') : k === 'rain' ? 'text-sky-500' : k === 'snow' ? 'text-sky-400' : k === 'storm' ? 'text-violet-500' : 'text-slate-500';
const wxBg = (k: Kind, day: boolean) =>
  k === 'clear' ? (day ? 'from-amber-400/20 via-card to-card' : 'from-indigo-500/20 via-card to-card')
  : k === 'rain' ? 'from-sky-500/20 via-card to-card'
  : k === 'snow' ? 'from-sky-300/20 via-card to-card'
  : k === 'storm' ? 'from-violet-500/25 via-card to-card'
  : 'from-slate-400/15 via-card to-card';

// Latar animasi ringan: hanya bagian efek cuaca yang bergerak
function Scene({ kind, day }: { kind: Kind; day: boolean }) {
  const n = (len: number) => Array.from({ length: len }, (_, i) => i);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {kind === 'clear' && day && <span className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-amber-300/30 blur-3xl" />}
      {kind === 'clear' && !day && n(12).map((i) => <span key={i} className="wx-star" style={{ left: `${(i * 37 + 8) % 100}%`, top: `${(i * 23 + 6) % 80}%`, animationDelay: `${(i % 5) * 0.5}s` }} />)}
      {kind !== 'clear' && (
        <span className="wx-cloud absolute left-0 top-2 w-full"><span className="block h-10 w-36 rounded-full bg-ink/10 blur-xl" /></span>
      )}
      {(kind === 'rain' || kind === 'storm') && n(16).map((i) => (
        <span key={i} className="wx-drop" style={{ left: `${(i * 6.1 + 3) % 100}%`, animationDelay: `${(i % 7) * 0.17}s`, animationDuration: `${0.7 + (i % 4) * 0.15}s` }} />
      ))}
      {kind === 'snow' && n(14).map((i) => (
        <span key={i} className="wx-flake" style={{ left: `${(i * 7.1 + 2) % 100}%`, animationDelay: `${(i % 8) * 0.6}s`, animationDuration: `${4 + (i % 4)}s` }} />
      ))}
    </div>
  );
}

type Btn = { label: string; on: () => void };

export function WeatherCard({ delay = 120 }: { delay?: number }) {
  const [status, setStatus] = useState<Status>('boot');
  const [wx, setWx] = useState<Wx | null>(null);
  const [place, setPlace] = useState('');
  const [busy, setBusy] = useState(false);
  const coords = useRef<{ lat: number; lon: number } | null>(null);

  async function findPlace(lat: number, lon: number) {
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`);
      const j = await r.json();
      const name = j.city || j.locality || j.principalSubdivision || '';
      if (name) {
        setPlace(name);
        try { localStorage.setItem(GEO_KEY, JSON.stringify({ lat, lon, place: name })); } catch {}
      }
    } catch {}
  }

  async function load(lat: number, lon: number, silent = false) {
    coords.current = { lat, lon };
    if (!silent) setBusy(true);
    try {
      const u =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
        `&hourly=temperature_2m,weather_code,precipitation_probability` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`;
      const r = await fetch(u);
      if (!r.ok) throw new Error('wx');
      const j = await r.json();
      const c = j.current, dl = j.daily, hr = j.hourly;
      const idx = Math.max(0, hr.time.findIndex((t: string) => t >= c.time.slice(0, 13) + ':00'));
      const hours: Hour[] = [];
      for (let k = 0; k < 8; k++) {
        const i = idx + k;
        if (!hr.time[i]) break;
        const hh = parseInt(hr.time[i].slice(11, 13), 10);
        hours.push({ h: k === 0 ? 'Kini' : `${pad(hh)}:00`, t: hr.temperature_2m[i], code: hr.weather_code[i], pop: hr.precipitation_probability?.[i] ?? 0, day: hh >= 6 && hh < 18 });
      }
      setWx({
        temp: c.temperature_2m, feels: c.apparent_temperature, hum: c.relative_humidity_2m, wind: c.wind_speed_10m,
        code: c.weather_code, day: c.is_day === 1, hi: dl.temperature_2m_max[0], lo: dl.temperature_2m_min[0],
        pop: dl.precipitation_probability_max?.[0] ?? 0, hours, updated: Date.now(),
      });
      setStatus('ok');
    } catch {
      setStatus((s) => (s === 'ok' ? 'ok' : 'error'));
    } finally {
      setBusy(false);
    }
  }

  function locate(silent = false) {
    if (!('geolocation' in navigator)) { setStatus('nogeo'); return; }
    if (!silent) setStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lon } = p.coords;
        try { localStorage.setItem(GEO_KEY, JSON.stringify({ lat, lon, place: '' })); } catch {}
        findPlace(lat, lon);
        load(lat, lon, silent);
      },
      (e) => { if (!silent) setStatus(e.code === 1 ? 'denied' : 'error'); },
      { timeout: 12000, maximumAge: 600000 },
    );
  }

  useEffect(() => {
    let dead = false;
    if (!('geolocation' in navigator)) { setStatus('nogeo'); return; }
    let cached: { lat: number; lon: number; place?: string } | null = null;
    try { cached = JSON.parse(localStorage.getItem(GEO_KEY) || 'null'); } catch {}
    const useCached = () => {
      if (!cached) return false;
      if (cached.place) setPlace(cached.place); else findPlace(cached.lat, cached.lon);
      setStatus('loading');
      load(cached.lat, cached.lon);
      return true;
    };
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((s) => {
        if (dead) return;
        if (s.state === 'granted') { if (!useCached()) locate(); else locate(true); }
        else if (s.state === 'denied') setStatus('denied');
        else setStatus('idle');
      }).catch(() => { if (!dead) setStatus(useCached() ? 'loading' : 'idle'); });
    } else {
      setStatus(useCached() ? 'loading' : 'idle');
    }
    const i = setInterval(() => { if (coords.current) load(coords.current.lat, coords.current.lon, true); }, 15 * 60 * 1000);
    return () => { dead = true; clearInterval(i); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shell = 'wx-in relative isolate overflow-hidden rounded-2xl border border-ink/10 p-4 sm:p-5';
  const style = { animationDelay: `${delay}ms` };

  const msg = (Icon: IconType, title: string, text: string, btn?: Btn) => (
    <section className={`${shell} bg-card`} style={style}>
      <WxStyle />
      <div className="flex h-full flex-col justify-center gap-4 sm:flex-row sm:items-center">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-moss/10 text-moss"><Icon size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          <p className="mt-0.5 text-sm text-ink/60">{text}</p>
        </div>
        {btn && (
          <button type="button" onClick={btn.on} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-moss px-4 text-sm font-medium text-white transition hover:brightness-110 active:scale-[.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30">
            <FiMapPin size={15} />{btn.label}
          </button>
        )}
      </div>
    </section>
  );

  if (status === 'idle') return msg(FiCloud, 'Lihat cuaca di lokasimu', 'Izinkan akses lokasi untuk menampilkan cuaca hari ini. Lokasi hanya dipakai untuk mengambil data cuaca.', { label: 'Tampilkan cuaca', on: () => locate() });
  if (status === 'denied') return msg(FiMapPin, 'Izin lokasi ditolak', 'Aktifkan izin lokasi lewat ikon gembok di address bar, lalu coba lagi.', { label: 'Coba lagi', on: () => locate() });
  if (status === 'error') return msg(FiAlertTriangle, 'Cuaca belum bisa dimuat', 'Periksa koneksi internet, lalu coba lagi.', { label: 'Muat ulang', on: () => (coords.current ? (setStatus('loading'), load(coords.current.lat, coords.current.lon)) : locate()) });
  if (status === 'nogeo') return msg(FiMapPin, 'Lokasi tidak tersedia', 'Browser atau perangkat ini tidak mendukung layanan lokasi.');
  if (status !== 'ok' || !wx) {
    return (
      <section className={`${shell} bg-card`} style={style} aria-busy="true">
        <WxStyle />
        <div className="h-32 animate-pulse rounded-xl bg-ink/5" />
      </section>
    );
  }

  const cur = wxInfo(wx.code, wx.day);
  const col = wxColor(cur.kind, wx.day);
  const upd = new Date(wx.updated);
  const pills: [IconType, string, string][] = [
    [FiThermometer, `${Math.round(wx.hi)}° / ${Math.round(wx.lo)}°`, 'Tertinggi / terendah'],
    [FiUmbrella, `${Math.round(wx.pop)}%`, 'Peluang hujan'],
    [FiDroplet, `${Math.round(wx.hum)}%`, 'Kelembapan'],
    [FiWind, `${Math.round(wx.wind)} km/j`, 'Angin'],
  ];

  return (
    <section className={`${shell} bg-gradient-to-br ${wxBg(cur.kind, wx.day)}`} style={style}>
      <WxStyle />
      <Scene kind={cur.kind} day={wx.day} />

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-card/80 ring-1 ring-ink/10 sm:h-16 sm:w-16 ${col}`}>
            <cur.Icon size={28} />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-ink/60"><FiMapPin size={12} /><span className="truncate">{place || 'Lokasimu'}</span></p>
            <p key={Math.round(wx.temp)} className="wx-tick font-display text-4xl font-semibold leading-none tabular-nums sm:text-5xl">
              {Math.round(wx.temp)}<span className="text-xl text-ink/50">°C</span>
            </p>
            <p className="mt-1 truncate text-sm">{cur.label}<span className="text-ink/50"> · terasa {Math.round(wx.feels)}°</span></p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => coords.current && load(coords.current.lat, coords.current.lon)}
          title="Muat ulang cuaca"
          aria-label={`Muat ulang cuaca, diperbarui ${pad(upd.getHours())}:${pad(upd.getMinutes())}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-card/70 px-3 text-[11px] text-ink/60 ring-1 ring-ink/10 transition hover:text-moss active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50"
        >
          <FiRefreshCw size={14} className={busy ? 'wx-spin-fast' : ''} />
          <span className="tabular-nums">{pad(upd.getHours())}:{pad(upd.getMinutes())}</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {pills.map(([I, v, l]) => (
          <div key={l} className="rounded-xl bg-card/70 px-3 py-2.5 ring-1 ring-ink/5">
            <I size={14} className={col} />
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums">{v}</p>
            <p className="truncate text-[11px] text-ink/55">{l}</p>
          </div>
        ))}
      </div>

      <div className="wx-scroll -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 pb-0.5 sm:-mx-5 sm:px-5">
        {wx.hours.map((h, i) => {
          const hi = wxInfo(h.code, h.day);
          return (
            <div key={i} className={`min-w-[4rem] shrink-0 snap-start rounded-xl px-2 py-2 text-center ring-1 ${i === 0 ? 'bg-moss/10 ring-moss/25' : 'bg-card/70 ring-ink/5'}`}>
              <p className={`text-[11px] ${i === 0 ? 'font-medium text-moss' : 'text-ink/55'}`}>{h.h}</p>
              <hi.Icon size={18} className={`mx-auto my-1 ${wxColor(hi.kind, h.day)}`} />
              <p className="font-mono text-xs font-semibold tabular-nums">{Math.round(h.t)}°</p>
              {h.pop >= 30 && <p className="mt-0.5 text-[10px] text-sky-500">{Math.round(h.pop)}%</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}