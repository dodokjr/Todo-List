'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import { FiMusic, FiPlay, FiPause, FiSkipBack, FiSkipForward, FiVolume2, FiVolumeX, FiSearch, FiX, FiChevronDown, FiRefreshCw, FiAlertCircle } from 'react-icons/fi';

// Pemutar musik melayang di pojok kanan bawah. Dipasang di root layout (app/layout.tsx), yang tidak dirender ulang
// saat pindah halaman lewat <Link>/router, jadi elemen <audio> tetap hidup dan lagu terus berputar di semua halaman.
// (Memuat ulang halaman penuh atau menutup tab otomatis menghentikan lagu: itu batas browser.)
// Sumber lagu: /api/music. Tab YouTube = trending, diputar penuh lewat IFrame Player (butuh YOUTUBE_API_KEY); Apple = chart per negara (cuplikan 30 detik); Dunia = chart Deezer; Indie = Jamendo + Audius (penuh).

type Mode = 'yt' | 'apple' | 'deezer' | 'full';
// Negara untuk chart Apple Music (kode ISO 2 huruf)
const COUNTRIES: [string, string][] = [['id', 'Indonesia'], ['us', 'Amerika Serikat'], ['gb', 'Inggris'], ['jp', 'Jepang'], ['kr', 'Korea Selatan'], ['br', 'Brasil'], ['de', 'Jerman'], ['in', 'India'], ['au', 'Australia'], ['my', 'Malaysia'], ['sg', 'Singapura'], ['ph', 'Filipina']];
type Track = { id: string; title: string; artist: string; cover: string; duration: number; stream: string; yt?: string };
const LS = 'tf-music-v1';
const fmt = (s: number) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

const CSS = `
@keyframes mp-eq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
.mp-eq i{display:block;width:3px;height:100%;background:currentColor;border-radius:2px;transform-origin:bottom;animation:mp-eq .9s ease-in-out infinite}
.mp-eq i:nth-child(2){animation-delay:.25s}.mp-eq i:nth-child(3){animation-delay:.5s}
@keyframes mp-in{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
.mp-in{animation:mp-in .22s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion:reduce){.mp-eq i,.mp-in{animation:none}}
`;

export default function MusicPlayer() {
  const pathname = usePathname();
  const audio = useRef<HTMLAudioElement>(null);
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState<Track[]>([]);
  const [cur, setCur] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [vol, setVol] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [q, setQ] = useState('');
  const [listLoading, setListLoading] = useState(false);
  const [err, setErr] = useState('');
  const [source, setSource] = useState('');
  const [mode, setMode] = useState<Mode>('yt');
  const modeRef = useRef<Mode>('yt');
  const [note, setNote] = useState('');
  const [cc, setCc] = useState('id');
  const ccRef = useRef('id');
  const loaded = useRef(false);
  const failStreak = useRef(0);
  const reqId = useRef(0);

  // Pengaturan tersimpan (volume, mute)
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(LS) || '{}'); if (typeof v.vol === 'number') setVol(Math.min(1, Math.max(0, v.vol))); if (v.muted) setMuted(true); } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ vol, muted })); } catch {} }, [vol, muted]);
  useEffect(() => {
    const a = audio.current; if (a) { a.volume = vol; a.muted = muted; }
    volRef.current = { vol, muted };
    const y = yt.current;
    if (y && ytReady.current) { try { y.setVolume(Math.round(vol * 100)); if (muted) y.mute(); else y.unMute(); } catch {} }
  }, [vol, muted]);

  const load = useCallback(async (query: string) => {
    const id = ++reqId.current;
    setListLoading(true); setErr('');
    try {
      const url = () => '/api/music?mode=' + modeRef.current + '&cc=' + ccRef.current + '&q=' + encodeURIComponent(query);
      let r = await fetch(url());
      let d = await r.json().catch(() => ({}));
      if (!r.ok && d.code === 'no_key' && modeRef.current === 'yt') { // tanpa kunci YouTube: pakai chart Apple Music
        modeRef.current = 'apple'; setMode('apple'); setNote(String(d.error || ''));
        r = await fetch(url()); d = await r.json().catch(() => ({}));
      }
      if (id !== reqId.current) return;
      if (!r.ok) throw new Error(d.error || 'Gagal memuat musik.');
      setQueue(d.tracks || []);
      setSource(typeof d.source === 'string' ? d.source : '');
      if (!(d.tracks || []).length) setErr(query ? `Tidak ada lagu untuk “${query}”.` : 'Belum ada lagu.');
    } catch (e) {
      if (id !== reqId.current) return;
      setErr(e instanceof Error ? e.message : 'Koneksi bermasalah.');
    } finally { if (id === reqId.current) setListLoading(false); }
  }, []);

  // Daftar lagu baru dimuat saat panel pertama kali dibuka (tidak membebani halaman lain)
  useEffect(() => { if (open && !loaded.current) { loaded.current = true; load(''); } }, [open, load]);

  // ---- Pemutar YouTube (IFrame API resmi): untuk lagu penuh. Video harus tetap terlihat (aturan YouTube), jadi ditampilkan di atas panel.
  const yt = useRef<any>(null);
  const ytHost = useRef<HTMLDivElement>(null);
  const ytReady = useRef(false);
  const ytLoading = useRef(false);
  const ytPending = useRef('');
  const isYt = useRef(false);
  const latest = useRef<{ step: (d: 1 | -1) => void; toggle: () => void }>({ step: () => {}, toggle: () => {} });
  const volRef = useRef({ vol: 0.8, muted: false });

  const ensureYt = useCallback((videoId: string) => {
    ytPending.current = videoId;
    const w = window as any;
    if (yt.current && ytReady.current) { yt.current.loadVideoById(videoId); return; }
    const create = () => {
      if (yt.current || !ytHost.current || !w.YT?.Player) return;
      const el = document.createElement('div');
      ytHost.current.appendChild(el);
      yt.current = new w.YT.Player(el, {
        width: '100%', height: '100%', videoId: ytPending.current,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: (e: any) => {
            ytReady.current = true;
            e.target.setVolume(Math.round(volRef.current.vol * 100));
            if (volRef.current.muted) e.target.mute();
            e.target.loadVideoById(ytPending.current);
          },
          onStateChange: (e: any) => {
            const st = e.data;
            if (st === 1) { setPlaying(true); setBuffering(false); failStreak.current = 0; const d = e.target.getDuration?.(); if (d > 0) setDur(d); }
            else if (st === 2) setPlaying(false);
            else if (st === 3) setBuffering(true);
            else if (st === 0) { setPlaying(false); latest.current.step(1); }
          },
          onError: () => {
            setBuffering(false); setPlaying(false);
            // Video yang tidak boleh diputar di luar YouTube dilewati; berhenti bila 3 berturut-turut gagal
            if (++failStreak.current < 3) latest.current.step(1);
            else { failStreak.current = 0; setErr('Lagu tidak bisa diputar. Coba lagu lain atau muat ulang daftar.'); }
          },
        },
      });
    };
    if (w.YT?.Player) { create(); return; }
    if (!ytLoading.current) {
      ytLoading.current = true;
      const prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); create(); };
      const sc = document.createElement('script');
      sc.src = 'https://www.youtube.com/iframe_api';
      sc.async = true;
      document.head.appendChild(sc);
    }
  }, []);

  const play = useCallback((t: Track) => {
    const a = audio.current; if (!a) return;
    setCur(t); setErr(''); setTime(0); setDur(t.duration || 0); setBuffering(true);
    if (t.yt) {
      isYt.current = true;
      a.pause();
      ensureYt(t.yt);
      return;
    }
    isYt.current = false;
    try { yt.current?.pauseVideo?.(); } catch {}
    a.src = t.stream;
    a.play().catch(() => { setPlaying(false); setBuffering(false); });
  }, [ensureYt]);

  const step = useCallback((dir: 1 | -1) => {
    if (!queue.length) return;
    const i = cur ? queue.findIndex((t) => t.id === cur.id) : -1;
    const n = i < 0 ? 0 : (i + dir + queue.length) % queue.length;
    play(queue[n]);
  }, [queue, cur, play]);

  const toggle = useCallback(() => {
    const a = audio.current; if (!a) return;
    if (!cur) { if (queue.length) play(queue[0]); else { setOpen(true); } return; }
    if (cur.yt) { const y = yt.current; if (y?.getPlayerState) { if (y.getPlayerState() === 1) y.pauseVideo(); else y.playVideo(); } return; }
    if (a.paused) a.play().catch(() => {}); else a.pause();
  }, [cur, queue, play]);

  // Selalu pakai fungsi terbaru di event audio dan Media Session tanpa memasang ulang pendengar
  latest.current = { step, toggle };

  useEffect(() => {
    const a = audio.current; if (!a) return;
    const on = (e: string, f: () => void) => a.addEventListener(e, f);
    const offs: [string, () => void][] = [
      ['play', () => setPlaying(true)],
      ['pause', () => setPlaying(false)],
      ['playing', () => { setBuffering(false); failStreak.current = 0; }],
      ['waiting', () => setBuffering(true)],
      ['timeupdate', () => setTime(a.currentTime)],
      ['loadedmetadata', () => { if (Number.isFinite(a.duration)) setDur(a.duration); }],
      ['ended', () => latest.current.step(1)],
      ['error', () => {
        setBuffering(false); setPlaying(false);
        // Lagu yang gagal dimuat dilewati; berhenti bila 3 lagu berturut-turut gagal
        if (++failStreak.current < 3) latest.current.step(1);
        else { failStreak.current = 0; setErr('Lagu tidak bisa diputar. Coba lagu lain atau muat ulang daftar.'); }
      }],
    ];
    const guarded = offs.map(([e, f]) => [e, () => { if (!isYt.current) f(); }] as [string, () => void]);
    guarded.forEach(([e, f]) => on(e, f));
    return () => guarded.forEach(([e, f]) => a.removeEventListener(e, f));
  }, []);

  // Posisi lagu YouTube (IFrame API tidak punya event timeupdate)
  useEffect(() => {
    if (!cur?.yt || !playing) return;
    const i = setInterval(() => {
      const y = yt.current;
      if (y?.getCurrentTime) { setTime(y.getCurrentTime()); const d = y.getDuration?.(); if (d > 0) setDur(d); }
    }, 500);
    return () => clearInterval(i);
  }, [cur, playing]);

  // Kontrol di layar kunci / tombol media keyboard
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (cur) {
      try { ms.metadata = new MediaMetadata({ title: cur.title, artist: cur.artist, artwork: cur.cover ? [{ src: cur.cover, sizes: '480x480' }] : [] }); } catch {}
    }
    try {
      ms.setActionHandler('play', () => latest.current.toggle());
      ms.setActionHandler('pause', () => latest.current.toggle());
      ms.setActionHandler('previoustrack', () => latest.current.step(-1));
      ms.setActionHandler('nexttrack', () => latest.current.step(1));
    } catch {}
  }, [cur]);

  const changeMode = (m: Mode) => {
    if (m === modeRef.current) return;
    modeRef.current = m; setMode(m); setNote(''); setQueue([]); load(q.trim());
  };
  const changeCc = (c: string) => { ccRef.current = c; setCc(c); setQueue([]); load(q.trim()); };
  const search = (e: FormEvent) => { e.preventDefault(); load(q.trim()); };
  const seek = (v: number) => { if (cur?.yt) { try { yt.current?.seekTo(v, true); } catch {} setTime(v); return; } const a = audio.current; if (a && Number.isFinite(v)) { a.currentTime = v; setTime(v); } };

  // Di dashboard ada bottom bar (dan tombol "Folder baru" di HP pada beranda): pemutar naik di atasnya
  const inDash = pathname.startsWith('/dashboard');
  const bottom = inDash ? 'calc(5.75rem + env(safe-area-inset-bottom, 0px))' : 'max(1rem, env(safe-area-inset-bottom, 0px))';
  const lift = pathname === '/dashboard' ? 'max-sm:mb-14' : '';

  const iconBtn = 'grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink/70 transition hover:bg-ink/10 hover:text-ink active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 disabled:opacity-40';

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <audio ref={audio} preload="none" />
      <div className={`fixed z-30 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 ${lift}`} style={{ bottom, right: 'max(1rem, env(safe-area-inset-right, 0px))' }}>
        {/* Video YouTube: harus tetap terlihat (aturan YouTube), min. 200x200. Tampil bila panel terbuka atau sedang diputar. */}
        <div className={cur?.yt && (open || playing) ? `mp-in h-[200px] overflow-hidden rounded-2xl bg-black shadow-xl shadow-black/30 ${open ? 'w-[min(22rem,calc(100vw-2rem))]' : 'w-[200px]'}` : 'hidden'}>
          <div ref={ytHost} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />
        </div>

        {open && (
          <section aria-label="Pemutar musik" style={{ maxHeight: cur?.yt ? `min(32rem, calc(100dvh - ${bottom} - 200px - 1.5rem))` : 'min(70dvh, 34rem)' }} className={`mp-in flex ${cur?.yt ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'} w-[min(22rem,calc(100vw-2rem))] flex-col  rounded-3xl border border-ink/10 bg-card/95 shadow-2xl shadow-black/20 backdrop-blur-xl`}>
            <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 bg-card/95 px-4 pb-1 pt-3 backdrop-blur">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-moss"><FiMusic size={13} aria-hidden />Musik gratis</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup pemutar" className={iconBtn}><FiChevronDown size={18} /></button>
            </div>

            {/* Sedang diputar */}
            <div className="px-4 pb-3">
              <div className="flex items-center gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-moss/10 ring-1 ring-ink/10">
                  {cur?.cover ? <img src={cur.cover} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-moss"><FiMusic size={22} aria-hidden /></div>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-base font-semibold">{cur?.title || 'Pilih lagu'}</p>
                  <p className="truncate text-sm text-ink/60">{cur?.artist || 'Putar dari daftar di bawah'}</p>
                </div>
              </div>

              <input type="range" min={0} max={dur || 0} step={1} value={Math.min(time, dur || 0)} onChange={(e) => seek(Number(e.target.value))} disabled={!cur || !dur} aria-label="Posisi lagu" className="mt-3 block h-4 w-full cursor-pointer accent-[rgb(var(--moss))] disabled:cursor-default" />
              <div className="mt-1 flex justify-between font-mono text-[11px] tabular-nums text-ink/50"><span>{fmt(time)}</span><span>{fmt(dur)}</span></div>

              <div className="mt-1 flex items-center justify-between">
                <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted || vol === 0 ? 'Aktifkan suara' : 'Matikan suara'} className={iconBtn}>{muted || vol === 0 ? <FiVolumeX size={17} /> : <FiVolume2 size={17} />}</button>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => step(-1)} disabled={!queue.length} aria-label="Lagu sebelumnya" className={iconBtn}><FiSkipBack size={18} /></button>
                  <button type="button" onClick={toggle} aria-label={playing ? 'Jeda' : 'Putar'} className="grid h-12 w-12 place-items-center rounded-full bg-moss text-white shadow-lg shadow-moss/30 transition hover:brightness-110 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30">
                    {buffering ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : playing ? <FiPause size={20} /> : <FiPlay size={20} className="translate-x-px" />}
                  </button>
                  <button type="button" onClick={() => step(1)} disabled={!queue.length} aria-label="Lagu berikutnya" className={iconBtn}><FiSkipForward size={18} /></button>
                </div>
                <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : vol} onChange={(e) => { setVol(Number(e.target.value)); setMuted(false); }} aria-label="Volume" className="h-1.5 w-16 cursor-pointer accent-[rgb(var(--moss))]" />
              </div>
            </div>

            {/* Pilih sumber: YouTube (lagu penuh, trending), Apple Music & Deezer (cuplikan 30 dtk), Indie (lagu penuh) */}
            <div role="tablist" aria-label="Sumber musik" className="mx-3 mb-1.5 grid grid-cols-4 rounded-xl bg-moss/[0.07] p-0.5 text-[11px] font-medium">
              {([['yt', 'YouTube'], ['apple', 'Apple'], ['deezer', 'Dunia'], ['full', 'Indie']] as const).map(([m, label]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => changeMode(m)} className={`rounded-[10px] py-1.5 transition ${mode === m ? 'bg-moss text-white shadow' : 'text-ink/60 hover:text-moss'}`}>{label}</button>
              ))}
            </div>
            <p className="mx-3 mb-2 text-[11px] text-ink/50">
              {mode === 'yt' ? 'Trending, diputar penuh.' : mode === 'apple' ? 'Chart Apple Music, cuplikan 30 detik.' : mode === 'deezer' ? 'Chart dunia Deezer, cuplikan 30 detik.' : 'Musisi independen, diputar penuh.'}
            </p>
            {(mode === 'apple' || mode === 'yt') && (
              <label className="mx-3 mb-2 flex items-center gap-2 text-xs text-ink/60">
                Chart negara
                <select value={cc} onChange={(e) => changeCc(e.target.value)} aria-label="Negara chart" className="min-h-8 flex-1 rounded-lg border border-ink/15 bg-paper/70 px-2 text-xs text-ink outline-none focus:border-moss focus:ring-2 focus:ring-moss/20">
                  {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </label>
            )}

            {/* Cari + daftar lagu */}
            <form onSubmit={search} className="flex gap-2 border-t border-ink/10 px-3 py-2.5">
              <label className="relative min-w-0 flex-1">
                <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" size={14} aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari lagu atau artis…" aria-label="Cari lagu" enterKeyHint="search" className="min-h-10 w-full rounded-xl border border-ink/15 bg-paper/70 py-2 pl-9 pr-8 text-base outline-none transition placeholder:text-ink/40 hover:border-ink/30 focus:border-moss focus:ring-4 focus:ring-moss/15 sm:text-sm" />
                {q && <button type="button" onClick={() => { setQ(''); load(''); }} aria-label="Hapus pencarian" className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-ink/50 hover:bg-ink/10"><FiX size={13} /></button>}
              </label>
              <button type="button" onClick={() => load(q.trim())} aria-label="Muat ulang daftar" title="Muat ulang" className={iconBtn}><FiRefreshCw size={15} className={listLoading ? 'animate-spin' : ''} /></button>
            </form>

            <div className={cur?.yt ? 'min-h-[14rem] shrink-0 px-2 pb-2' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2'} aria-busy={listLoading}>
              {note && <p className="mx-1 mb-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">{note}</p>}
              {err && <p role="alert" className="mx-1 mb-2 flex items-start gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400"><FiAlertCircle className="mt-0.5 shrink-0" aria-hidden />{err}</p>}
              {listLoading && !queue.length && [0, 1, 2, 3].map((i) => <div key={i} className="mx-1 my-1.5 h-12 animate-pulse rounded-xl bg-ink/5" />)}
              <ul className={listLoading ? 'opacity-60' : ''}>
                {queue.map((t) => {
                  const on = cur?.id === t.id;
                  return (
                    <li key={t.id}>
                      <button type="button" onClick={() => (on ? toggle() : play(t))} className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 ${on ? 'bg-moss/10' : ''}`}>
                        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-moss/10">
                          {t.cover && <img src={t.cover} alt="" loading="lazy" className="h-full w-full object-cover" />}
                          {on && <span className="absolute inset-0 grid place-items-center bg-black/45 text-white">{playing ? <span className="mp-eq flex h-3.5 items-end gap-0.5" aria-hidden><i /><i /><i /></span> : <FiPause size={14} />}</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-medium ${on ? 'text-moss' : ''}`}>{t.title}</span>
                          <span className="block truncate text-xs text-ink/55">{t.artist}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink/45">{t.duration ? fmt(t.duration) : ''}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="px-3 pt-2 text-center text-[11px] text-ink/45">Sumber: {source || (mode === 'yt' ? 'YouTube' : mode === 'apple' ? 'Apple Music' : mode === 'deezer' ? 'Deezer' : 'Jamendo / Audius')}. Hak cipta tetap milik artis.</p>
            </div>
          </section>
        )}

        {/* Tombol kecil di pojok: tetap terlihat saat panel ditutup, ada kontrol cepat bila lagu sedang dipilih */}
        {!open && (
          <div className="mp-in flex items-center gap-1 rounded-full border border-ink/10 bg-card/95 p-1 shadow-xl shadow-black/15 backdrop-blur-xl">
            {cur && (
              <button type="button" onClick={toggle} aria-label={playing ? 'Jeda' : 'Putar'} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-moss text-white transition hover:brightness-110 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-moss/30">
                {buffering ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : playing ? <FiPause size={17} /> : <FiPlay size={17} className="translate-x-px" />}
              </button>
            )}
            <button type="button" onClick={() => setOpen(true)} aria-label="Buka pemutar musik" className="flex h-10 min-w-10 items-center gap-2 rounded-full px-2.5 text-ink transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50">
              {playing && !buffering ? <span className="mp-eq flex h-4 items-end gap-0.5 text-moss" aria-hidden><i /><i /><i /></span> : <FiMusic size={18} className="text-moss" aria-hidden />}
              {cur ? <span className="hidden max-w-[9rem] truncate text-sm font-medium sm:block">{cur.title}</span> : <span className="hidden text-sm font-medium sm:block">Musik</span>}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
