'use client';

import { useEffect, useRef, useState } from 'react';
import type { IconType } from 'react-icons';
import {
  FiAlertTriangle, FiClock, FiSun, FiMoon, FiCloud, FiCloudRain, FiCloudDrizzle, FiCloudSnow, FiCloudLightning,
  FiMapPin, FiRefreshCw, FiWind, FiDroplet, FiThermometer, FiUmbrella,
} from 'react-icons/fi';

const pad = (n: number) => String(n).padStart(2, '0');
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const CSS = `
@keyframes wx-rise{from{opacity:0;transform:translateY(16px);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}
.wx-rise{opacity:0;animation:wx-rise .8s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes wx-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.wx-fade{animation:wx-fade .45s ease both}
@keyframes wx-tick{from{opacity:0;transform:translateY(-45%);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}
.wx-tick{display:inline-block;animation:wx-tick .35s cubic-bezier(.2,.8,.2,1) both}
@keyframes wx-blink{50%{opacity:.25}}
.wx-blink{animation:wx-blink 1s steps(1) infinite}
@keyframes wx-bob{50%{transform:translateY(-5px)}}
.wx-bob{animation:wx-bob 4s ease-in-out infinite}
@keyframes wx-spin{to{transform:rotate(360deg)}}
.wx-spin{animation:wx-spin 14s linear infinite}
.wx-spin-fast{animation:wx-spin .8s linear infinite}
@keyframes wx-fall{to{transform:translateY(260px)}}
.wx-drop{position:absolute;top:-20px;width:1.5px;height:14px;border-radius:2px;background:linear-gradient(transparent,rgb(56 189 248/.75));animation:wx-fall linear infinite}
@keyframes wx-snow{0%{transform:translate(0,-10px)}50%{transform:translate(12px,130px)}100%{transform:translate(-4px,260px)}}
.wx-flake{position:absolute;top:-10px;height:5px;width:5px;border-radius:50%;background:rgb(255 255 255/.85);animation:wx-snow linear infinite}
@keyframes wx-twinkle{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}
.wx-star{position:absolute;height:3px;width:3px;border-radius:50%;background:rgb(199 210 254);animation:wx-twinkle 2.4s ease-in-out infinite}
@keyframes wx-drift{from{transform:translateX(-35%)}to{transform:translateX(100%)}}
.wx-cloud{animation:wx-drift 40s linear infinite}
@keyframes wx-glow{50%{transform:scale(1.15);opacity:.8}}
.wx-sun{animation:wx-glow 5s ease-in-out infinite}
.wx-flash{opacity:0;animation:wx-flash 6s infinite}
@keyframes wx-flash{0%,92%,100%{opacity:0}94%{opacity:.8}96%{opacity:.1}98%{opacity:.6}}
@media (prefers-reduced-motion:reduce){
  .wx-rise{opacity:1;animation:none;filter:none}
  .wx-fade,.wx-tick,.wx-blink,.wx-bob,.wx-spin,.wx-spin-fast,.wx-drop,.wx-flake,.wx-star,.wx-cloud,.wx-sun,.wx-flash{animation:none!important}
}
`;
const WxStyle = () => <style dangerouslySetInnerHTML={{ __html: CSS }} />;

/* ---------------- Jam dari perangkat ---------------- */
export function LiveClock({ delay = 0 }: { delay?: number }) {
  const [now, setNow] = useState<number | null>(null);
  const [tz, setTz] = useState('');

  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 1000);
    try {
      const z = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const ab = new Intl.DateTimeFormat('id-ID', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value || '';
      setTz([ab, z].filter(Boolean).join(' · '));
    } catch {}
    return () => clearInterval(i);
  }, []);

  const ready = now !== null;
  const d = new Date(now ?? 0);
  const sec = d.getSeconds();
  const C = 2 * Math.PI * 15;
  const dayPct = ((d.getHours() * 3600 + d.getMinutes() * 60 + sec) / 86400) * 100;

  return (
    <section className="wx-rise rounded-2xl border border-ink/10 bg-paper/70 p-4 backdrop-blur-xl transition duration-300 hover:border-moss/30" style={{ animationDelay: `${delay}ms` }}>
      <WxStyle />
      <div className="flex items-center gap-3">
        <div className="relative h-10 w-10 shrink-0" aria-hidden>
          <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3" className="stroke-ink/10" />
            <circle
              cx="18" cy="18" r="15" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-moss"
              strokeDasharray={C} strokeDashoffset={ready ? C * (1 - sec / 60) : C}
              style={{ transition: sec === 0 ? 'none' : 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <FiClock size={14} className="absolute inset-0 m-auto text-moss" />
        </div>
        <p className="min-w-0 flex-1 truncate text-[11px] text-ink/50">Waktu perangkatmu</p>
        {tz && <span className="wx-fade shrink-0 rounded-full border border-ink/10 bg-card/70 px-2.5 py-1 font-mono text-[11px] text-ink/60" title="Zona waktu perangkat">{tz}</span>}
      </div>

      <p className="mt-3 flex items-baseline font-mono text-4xl font-semibold tabular-nums tracking-tight" aria-live="off">
        {ready ? (
          <>
            <span>{pad(d.getHours())}</span>
            <span className="wx-blink mx-0.5 text-moss">:</span>
            <span>{pad(d.getMinutes())}</span>
            <span className="wx-blink mx-0.5 text-moss">:</span>
            <span key={sec} className="wx-tick text-ink/55">{pad(sec)}</span>
          </>
        ) : (
          <span className="text-ink/20">--:--:--</span>
        )}
      </p>
      <p className="mt-1.5 text-sm text-ink/70">{ready ? `${HARI[d.getDay()]}, ${d.getDate()} ${NAMA[d.getMonth()]} ${d.getFullYear()}` : '\u00A0'}</p>

      <div className="mt-3 space-y-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-gradient-to-r from-moss to-accent transition-[width] duration-1000 ease-linear" style={{ width: `${ready ? dayPct : 0}%` }} />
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
  k === 'clear' ? (day ? 'from-amber-400/25 via-card to-sky-400/10' : 'from-indigo-500/25 via-card to-violet-500/10')
  : k === 'rain' ? 'from-sky-500/25 via-card to-slate-400/10'
  : k === 'snow' ? 'from-sky-300/25 via-card to-white/10'
  : k === 'storm' ? 'from-violet-500/30 via-card to-slate-500/15'
  : 'from-slate-400/20 via-card to-sky-400/10';

function Scene({ kind, day }: { kind: Kind; day: boolean }) {
  const n = (len: number) => Array.from({ length: len }, (_, i) => i);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {kind === 'clear' && day && <span className="wx-sun absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-300/40 blur-3xl" />}
      {kind === 'clear' && !day && n(12).map((i) => <span key={i} className="wx-star" style={{ left: `${(i * 37 + 8) % 100}%`, top: `${(i * 23 + 6) % 80}%`, animationDelay: `${(i % 5) * 0.5}s` }} />)}
      {kind !== 'clear' && (
        <>
          <span className="wx-cloud absolute left-0 top-2 w-full"><span className="block h-10 w-36 rounded-full bg-ink/10 blur-xl" /></span>
          <span className="wx-cloud absolute left-0 top-14 w-full [animation-delay:-18s] [animation-duration:55s]"><span className="block h-8 w-28 rounded-full bg-ink/10 blur-xl" /></span>
        </>
      )}
      {(kind === 'rain' || kind === 'storm') && n(18).map((i) => (
        <span key={i} className="wx-drop" style={{ left: `${(i * 5.7 + 3) % 100}%`, animationDelay: `${(i % 7) * 0.17}s`, animationDuration: `${0.7 + (i % 4) * 0.15}s` }} />
      ))}
      {kind === 'snow' && n(16).map((i) => (
        <span key={i} className="wx-flake" style={{ left: `${(i * 6.3 + 2) % 100}%`, animationDelay: `${(i % 8) * 0.6}s`, animationDuration: `${4 + (i % 4)}s` }} />
      ))}
      {kind === 'storm' && <span className="wx-flash absolute inset-0 bg-white/30" />}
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
      for (let k = 0; k < 6; k++) {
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

  const shell = 'wx-rise relative isolate overflow-hidden rounded-2xl border border-ink/10 p-4 backdrop-blur-xl';
  const style = { animationDelay: `${delay}ms` };

  const msg = (Icon: IconType, title: string, text: string, btn?: Btn) => (
    <section className={`${shell} bg-paper/70`} style={style}>
      <WxStyle />
      <div className="flex h-full flex-wrap items-center gap-4">
        <span className="wx-bob grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-moss/10 text-moss"><Icon size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-ink/60">{text}</p>
        </div>
        {btn && (
          <button type="button" onClick={btn.on} className="inline-flex items-center gap-2 rounded-xl bg-moss px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-moss/30 transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:scale-95">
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
      <section className={`${shell} bg-paper/70`} style={style} aria-busy="true">
        <WxStyle />
        <div className="h-28 animate-pulse rounded-xl bg-ink/5" />
      </section>
    );
  }

  const cur = wxInfo(wx.code, wx.day);
  const col = wxColor(cur.kind, wx.day);
  const upd = new Date(wx.updated);
  const pills: [IconType, string, string][] = [
    [FiThermometer, `${Math.round(wx.hi)}° / ${Math.round(wx.lo)}°`, 'Tertinggi / terendah'],
    [FiUmbrella, `${Math.round(wx.pop)}%`, 'Peluang hujan'],
    [FiDroplet, `${Math.round(wx.hum)}%`, 'Lembap'],
    [FiWind, `${Math.round(wx.wind)} km/j`, 'Angin'],
  ];

  return (
    <section className={`${shell} bg-gradient-to-br ${wxBg(cur.kind, wx.day)}`} style={style}>
      <WxStyle />
      <Scene kind={cur.kind} day={wx.day} />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`wx-bob grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-card/70 ring-1 ring-ink/10 backdrop-blur ${col}`}>
            <cur.Icon size={26} className={cur.kind === 'clear' && wx.day ? 'wx-spin' : ''} />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-ink/60"><FiMapPin size={12} /><span className="truncate">{place || 'Lokasimu'}</span></p>
            <p key={Math.round(wx.temp)} className="wx-tick font-display text-4xl font-semibold leading-none tabular-nums">
              {Math.round(wx.temp)}<span className="text-xl text-ink/50">°C</span>
            </p>
            <p className="mt-1 truncate text-sm">{cur.label} <span className="text-ink/50">· terasa {Math.round(wx.feels)}°</span></p>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
          {pills.map(([I, v, l], i) => (
            <div key={l} className="wx-fade rounded-xl bg-card/60 px-2.5 py-2 backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:bg-card/80" style={{ animationDelay: `${300 + i * 70}ms` }}>
              <I size={13} className={col} />
              <p className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums">{v}</p>
              <p className="truncate text-[10px] text-ink/50">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex flex-1 gap-2 overflow-x-auto pb-0.5">
          {wx.hours.map((h, i) => {
            const hi = wxInfo(h.code, h.day);
            return (
              <div key={i} className="wx-fade min-w-[3.6rem] shrink-0 rounded-xl bg-card/60 px-2 py-1.5 text-center backdrop-blur" style={{ animationDelay: `${420 + i * 60}ms` }}>
                <p className={`text-[10px] ${i === 0 ? 'font-medium text-moss' : 'text-ink/50'}`}>{h.h}</p>
                <hi.Icon size={16} className={`mx-auto my-0.5 ${wxColor(hi.kind, h.day)}`} />
                <p className="font-mono text-xs font-semibold tabular-nums">{Math.round(h.t)}°</p>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => coords.current && load(coords.current.lat, coords.current.lon)}
          title="Muat ulang cuaca"
          aria-label="Muat ulang cuaca"
          className="inline-flex shrink-0 flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] text-ink/55 transition hover:bg-ink/5 hover:text-moss active:scale-95"
        >
          <FiRefreshCw size={14} className={busy ? 'wx-spin-fast' : ''} />
          {pad(upd.getHours())}:{pad(upd.getMinutes())}
        </button>
      </div>
    </section>
  );
}