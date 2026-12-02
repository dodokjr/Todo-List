import { mon } from '@/lib/monitor';
import { NextResponse } from 'next/server';
import { limited } from '@/lib/limit';
import { getUid } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Empat mode (parameter ?mode=):
//  - yt: chart "Trending Music" YouTube per negara (?cc=id, us, ...), diputar PENUH lewat pemutar embed resmi YouTube.
//    Butuh YOUTUBE_API_KEY (gratis: Google Cloud > YouTube Data API v3). Chart hanya 1 unit kuota per panggilan, pencarian 100.
//  - apple: chart "Most Played" Apple Music per negara (?cc=id, us, gb, ...). Chart dari feed RSS resmi Apple (gratis, tanpa key),
//    cuplikan 30 detik dari iTunes lookup. Spotify tidak punya API chart publik, jadi Apple Music yang paling dekat.
//  - deezer: chart "Top Worldwide" Deezer (API publik, tanpa key), cuplikan 30 detik.
//  - full (bawaan): lagu PENUH dari sumber di bawah. (Lagu hit komersial tidak bisa diputar penuh secara gratis.)
// Sumber lagu PENUH (bukan cuplikan), digabung jadi satu daftar:
//  - Jamendo (https://developer.jamendo.com): lagu penuh legal (Creative Commons). Butuh client_id gratis di
//    JAMENDO_CLIENT_ID (.env.local dan pengaturan hosting). Tanpa itu sumber ini dilewati.
//  - Audius (https://audius.co): lagu penuh, tanpa API key. Wajib menyertakan app_name dan menampilkan nama artis.
// Dipanggil lewat server supaya browser tidak terkena CORS. Bila salah satu sumber gagal, sumber lain tetap dipakai.
const APP = 'TodoFlow';
const FALLBACK = ['https://discoveryprovider.audius.co', 'https://discoveryprovider2.audius.co', 'https://discoveryprovider3.audius.co'];

type Track = { id: string; title: string; artist: string; cover: string; duration: number; stream: string; yt?: string };
type Result = { tracks: Track[]; source: string };

const g = globalThis as any;
const cache: Map<string, { t: number; d: Result }> = g.__music || (g.__music = new Map());
const hostCache: { t: number; h: string[] } = g.__musicHosts || (g.__musicHosts = { t: 0, h: [] });

async function fetchJson(url: string, ms = 8000): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

// YouTube: lagu trending (kategori Music = 10) atau pencarian. Hanya video yang boleh di-embed. Diputar lewat IFrame Player di browser.
const ytArtist = (c: unknown) => String(c || 'Tanpa nama').replace(/\s*-\s*Topic$/i, '');
async function youtubeList(q: string, region: string, key: string): Promise<Track[]> {
  const base = { key, regionCode: region.toUpperCase() };
  const url = q
    ? `https://www.googleapis.com/youtube/v3/search?${new URLSearchParams({ ...base, part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true', maxResults: '30', q })}`
    : `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ ...base, part: 'snippet,status', chart: 'mostPopular', videoCategoryId: '10', maxResults: '50' })}`;
  const d = await fetchJson(url);
  return (Array.isArray(d?.items) ? d.items : [])
    .map((it: any) => ({ vid: typeof it?.id === 'string' ? it.id : it?.id?.videoId, sn: it?.snippet, ok: it?.status?.embeddable !== false }))
    .filter((x: any) => x.vid && x.sn?.title && x.ok)
    .map((x: any) => ({
      id: `y${x.vid}`,
      title: String(x.sn.title),
      artist: ytArtist(x.sn.channelTitle),
      cover: String(x.sn.thumbnails?.medium?.url || x.sn.thumbnails?.default?.url || ''),
      duration: 0, // diketahui setelah video dimuat di pemutar
      stream: '',
      yt: String(x.vid),
    }));
}
// Chart sebagian negara kadang tidak tersedia: coba lagi dengan US
async function youtube(q: string, cc: string, key: string): Promise<Track[]> {
  try { return await youtubeList(q, cc, key); } catch (e) { if (cc === 'us') throw e; return youtubeList(q, 'us', key); }
}

// Apple Music: chart dari feed RSS resmi Apple + cuplikan 30 detik lewat iTunes lookup/search
const itunesTrack = (t: any): Track => ({
  id: `i${t.trackId}`,
  title: String(t.trackName),
  artist: String(t.artistName || 'Tanpa nama'),
  cover: String(t.artworkUrl100 || '').replace(/\/\d+x\d+bb/, '/300x300bb'),
  duration: 30, // hanya cuplikan 30 detik
  stream: String(t.previewUrl).replace(/^http:/, 'https:'),
});
const playable = (t: any) => t?.trackId && t?.trackName && typeof t?.previewUrl === 'string' && t.previewUrl.startsWith('http');

async function apple(q: string, cc: string): Promise<Track[]> {
  if (q) {
    const p = new URLSearchParams({ term: q, media: 'music', entity: 'song', limit: '30', country: cc });
    const d = await fetchJson(`https://itunes.apple.com/search?${p}`);
    return (Array.isArray(d?.results) ? d.results : []).filter(playable).map(itunesTrack);
  }
  const feed = await fetchJson(`https://rss.marketingtools.apple.com/api/v2/${cc}/music/most-played/50/songs.json`);
  const ids: string[] = (Array.isArray(feed?.feed?.results) ? feed.feed.results : []).map((r: any) => String(r?.id)).filter((x: string) => /^\d+$/.test(x));
  if (!ids.length) throw new Error('chart kosong');
  const lk = await fetchJson(`https://itunes.apple.com/lookup?id=${ids.join(',')}&country=${cc}`);
  const byId = new Map<string, any>((Array.isArray(lk?.results) ? lk.results : []).filter(playable).map((t: any) => [String(t.trackId), t]));
  return ids.map((id) => byId.get(id)).filter(Boolean).map(itunesTrack); // urutan sama dengan peringkat chart
}

// Deezer: chart dunia (genre 0 = semua genre) atau pencarian. Link preview bertanda tangan dan kedaluwarsa, jadi cache dibuat singkat.
async function deezer(q: string): Promise<Track[]> {
  const url = q
    ? `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=30`
    : 'https://api.deezer.com/chart/0/tracks?limit=50';
  const d = await fetchJson(url);
  if (d?.error) throw new Error(String(d.error.message || 'deezer'));
  return (Array.isArray(d?.data) ? d.data : [])
    .filter((t: any) => t?.id && t?.title && typeof t?.preview === 'string' && t.preview.startsWith('http'))
    .map((t: any) => ({
      id: `d${t.id}`,
      title: String(t.title),
      artist: String(t.artist?.name || 'Tanpa nama'),
      cover: String(t.album?.cover_medium || t.album?.cover_big || ''),
      duration: 30, // hanya cuplikan 30 detik
      stream: String(t.preview).replace(/^http:/, 'https:'),
    }));
}

async function jamendo(q: string, clientId: string): Promise<Track[]> {
  const p = new URLSearchParams({ client_id: clientId, format: 'json', limit: '30', audioformat: 'mp32', imagesize: '300' });
  if (q) p.set('search', q); else p.set('order', 'popularity_week');
  const d = await fetchJson(`https://api.jamendo.com/v3.0/tracks/?${p}`);
  if (d?.headers?.status && d.headers.status !== 'success') throw new Error(String(d.headers.error_message || 'jamendo'));
  return (Array.isArray(d?.results) ? d.results : [])
    .filter((t: any) => t?.id && t?.name && typeof t?.audio === 'string' && t.audio.startsWith('https://'))
    .map((t: any) => ({
      id: `j${t.id}`,
      title: String(t.name),
      artist: String(t.artist_name || 'Tanpa nama'),
      cover: String(t.image || t.album_image || ''),
      duration: Number(t.duration) || 0,
      stream: String(t.audio),
    }));
}

// Daftar host Audius diambil dari https://api.audius.co dan disimpan 10 menit; bila gagal pakai daftar cadangan
async function audiusHosts(): Promise<string[]> {
  if (hostCache.h.length && Date.now() - hostCache.t < 600000) return hostCache.h;
  try {
    const d = await fetchJson('https://api.audius.co', 5000);
    const h = (Array.isArray(d?.data) ? d.data : []).filter((x: unknown): x is string => typeof x === 'string' && x.startsWith('https://'));
    if (h.length) { hostCache.h = h; hostCache.t = Date.now(); return h; }
  } catch { /* pakai cadangan */ }
  return FALLBACK;
}
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

async function audius(q: string): Promise<Track[]> {
  const path = q
    ? `/v1/tracks/search?query=${encodeURIComponent(q)}&app_name=${APP}`
    : `/v1/tracks/trending?time=week&app_name=${APP}`;
  let lastErr = 'gagal';
  for (const host of shuffle(await audiusHosts()).slice(0, 3)) {
    try {
      const d = await fetchJson(host + path);
      return (Array.isArray(d?.data) ? d.data : [])
        .filter((t: any) => t?.id && t?.title && t?.is_streamable !== false)
        .slice(0, 30)
        .map((t: any) => ({
          id: `a${t.id}`,
          title: String(t.title),
          artist: String(t.user?.name || 'Tanpa nama'),
          cover: String(t.artwork?.['480x480'] || t.artwork?.['150x150'] || ''),
          duration: Number(t.duration) || 0,
          stream: `${host}/v1/tracks/${encodeURIComponent(String(t.id))}/stream?app_name=${APP}`,
        }));
    } catch (e) { lastErr = e instanceof Error ? e.message : 'gagal'; }
  }
  throw new Error(lastErr);
}

// Selang-seling antar sumber supaya daftar beragam
function interleave(lists: Track[][]): Track[] {
  const out: Track[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

async function _GET(req: Request) {
  if (!(await getUid())) return NextResponse.json({ error: 'Masuk dulu untuk memutar musik.' }, { status: 401 });
  const ip = (req.headers.get('x-forwarded-for') || 'x').split(',')[0].trim();
  if (limited(`music:${ip}`, 60, 60000)) return NextResponse.json({ error: 'Terlalu sering, coba lagi sebentar lagi.' }, { status: 429 });

  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 80);
  const sp = new URL(req.url).searchParams;
  const mode = sp.get('mode');
  const cc = /^[a-z]{2}$/i.test(sp.get('cc') || '') ? String(sp.get('cc')).toLowerCase() : 'id';
  const preview = mode === 'apple' || mode === 'deezer'; // sumber cuplikan 30 detik
  const key = `${mode === 'yt' ? `y${cc}` : mode === 'apple' ? `a${cc}` : mode === 'deezer' ? 'd' : 'f'}:${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < (mode === 'yt' ? (q ? 300000 : 600000) : preview ? 90000 : q ? 120000 : 300000)) return NextResponse.json(hit.d);

  if (mode === 'yt') {
    const ykey = process.env.YOUTUBE_API_KEY;
    if (!ykey) return NextResponse.json({ error: 'Tab YouTube butuh YOUTUBE_API_KEY di .env.local (gratis dari Google Cloud). Sementara memakai chart Apple Music.', code: 'no_key' }, { status: 503 });
    try {
      const tracks = await youtube(q, cc, ykey);
      const result: Result = { tracks, source: `YouTube${q ? '' : ` Trending Music (${cc.toUpperCase()})`}, lagu penuh` };
      if (cache.size > 100) cache.clear();
      cache.set(key, { t: Date.now(), d: result });
      return NextResponse.json(result);
    } catch (e) {
      const c = e instanceof Error ? e.message : 'gagal';
      return NextResponse.json({ error: `YouTube tidak bisa dihubungi (${c}).${c === '403' ? ' Cek kunci API atau kuota hariannya.' : ''}` }, { status: 502 });
    }
  }

  if (preview) {
    try {
      const tracks = mode === 'apple' ? await apple(q, cc) : await deezer(q);
      const label = mode === 'apple' ? `Apple Music${q ? '' : ` Top Songs (${cc.toUpperCase()})`}` : `Deezer${q ? '' : ' Top Worldwide'}`;
      const result: Result = { tracks, source: `${label}, cuplikan 30 detik` };
      if (cache.size > 100) cache.clear();
      cache.set(key, { t: Date.now(), d: result });
      return NextResponse.json(result);
    } catch (e) {
      return NextResponse.json({ error: `Layanan musik sedang tidak bisa dihubungi (${e instanceof Error ? e.message : 'gagal'}).` }, { status: 502 });
    }
  }

  const clientId = process.env.JAMENDO_CLIENT_ID;
  const jobs: [string, Promise<Track[]>][] = [['Audius', audius(q)]];
  if (clientId) jobs.unshift(['Jamendo', jamendo(q, clientId)]);

  const settled = await Promise.allSettled(jobs.map(([, p]) => p));
  const ok: { name: string; tracks: Track[] }[] = [];
  let lastErr = '';
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') { if (r.value.length) ok.push({ name: jobs[i][0], tracks: r.value }); }
    else lastErr = r.reason instanceof Error ? r.reason.message : 'gagal';
  });

  if (!ok.length && lastErr) return NextResponse.json({ error: `Layanan musik sedang tidak bisa dihubungi (${lastErr}).` }, { status: 502 });

  const result: Result = { tracks: interleave(ok.map((o) => o.tracks)).slice(0, 40), source: ok.map((o) => o.name).join(' + ') || 'Audius' };
  if (cache.size > 100) cache.clear();
  cache.set(key, { t: Date.now(), d: result });
  return NextResponse.json(result);
}
export const GET = mon(_GET);
