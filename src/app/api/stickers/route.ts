import { NextResponse } from 'next/server';
import { getUid } from '@/lib/auth';
import { limited } from '@/lib/limit';
import { mon } from '@/lib/monitor';
export const dynamic = 'force-dynamic';

// Pencarian stiker lewat API. Sumber (urutan): GIPHY (GIPHY_API_KEY) → Tenor (TENOR_API_KEY) →
// tanpa kunci: stiker bergerak Google Noto Animated Emoji (fonts.gstatic.com), dicocokkan lewat kata kunci.
type Item = { id: string; url: string; preview: string; title?: string };
const NOTO: [string, string][] = [ // [kode unicode, kata kunci]
  ['1f600', 'senyum happy bahagia grin'], ['1f602', 'tertawa ngakak lol haha'], ['1f923', 'ngakak rofl lucu'], ['1f60d', 'cinta suka love heart eyes'], ['1f970', 'sayang love cinta'],
  ['1f60e', 'keren cool'], ['1f973', 'pesta party selamat'], ['1f62d', 'nangis sedih cry'], ['1f622', 'sedih sad'], ['1f621', 'marah angry'],
  ['1f631', 'kaget takut shock scream'], ['1f914', 'mikir think hmm'], ['1f917', 'peluk hug'], ['1f634', 'tidur ngantuk sleep'], ['1f92f', 'kaget mind blown'],
  ['1f44d', 'jempol ok setuju like'], ['1f44f', 'tepuk tangan clap'], ['1f64f', 'terima kasih thanks pray tolong'], ['1f4aa', 'semangat kuat strong'], ['1f525', 'api fire keren hot'],
  ['2764-fe0f', 'hati love cinta heart'], ['1f389', 'selamat party confetti'], ['1f680', 'roket rocket cepat launch'], ['2728', 'bintang sparkle kilau'], ['1f4af', 'seratus 100 sempurna'],
  ['1f480', 'tengkorak mati skull'], ['1f47b', 'hantu ghost'], ['1f929', 'wow kagum star'], ['1f605', 'canggung keringat sweat'], ['1f972', 'terharu tears'],
];
const noto = (code: string) => `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.gif`;
function fallback(q: string): Item[] {
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean);
  return NOTO.filter(([, k]) => !ws.length || ws.every((w) => k.includes(w))).map(([c, k]) => ({ id: 'n' + c, url: noto(c), preview: noto(c), title: k.split(' ')[0] }));
}
async function giphy(q: string, key: string): Promise<Item[]> {
  const u = new URL(`https://api.giphy.com/v1/stickers/${q ? 'search' : 'trending'}`);
  u.searchParams.set('api_key', key); u.searchParams.set('limit', '24'); u.searchParams.set('rating', 'g'); u.searchParams.set('lang', 'id'); if (q) u.searchParams.set('q', q);
  const r = await fetch(u, { signal: AbortSignal.timeout(5000), cache: 'no-store' }); if (!r.ok) throw new Error('giphy ' + r.status);
  const d = await r.json();
  return (d.data || []).map((g: any) => ({ id: String(g.id), url: g.images?.fixed_height?.url, preview: g.images?.fixed_height_small?.url || g.images?.fixed_height?.url, title: g.title })).filter((x: Item) => x.url);
}
async function tenor(q: string, key: string): Promise<Item[]> {
  const u = new URL(`https://tenor.googleapis.com/v2/${q ? 'search' : 'featured'}`);
  u.searchParams.set('key', key); u.searchParams.set('limit', '24'); u.searchParams.set('searchfilter', 'sticker'); u.searchParams.set('media_filter', 'tinygif,gif'); u.searchParams.set('contentfilter', 'high'); if (q) u.searchParams.set('q', q);
  const r = await fetch(u, { signal: AbortSignal.timeout(5000), cache: 'no-store' }); if (!r.ok) throw new Error('tenor ' + r.status);
  const d = await r.json();
  return (d.results || []).map((t: any) => ({ id: String(t.id), url: t.media_formats?.gif?.url, preview: t.media_formats?.tinygif?.url || t.media_formats?.gif?.url, title: t.content_description })).filter((x: Item) => x.url);
}
async function _GET(req: Request) {
  if (!(await getUid())) return NextResponse.json({ error: 'Dilarang' }, { status: 403 });
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 40);
  if (limited(`stk:${await getUid()}`, 30, 10000)) return NextResponse.json({ error: 'Terlalu cepat' }, { status: 429 });
  let source = 'noto'; let items: Item[] = [];
  try {
    if (process.env.GIPHY_API_KEY) { items = await giphy(q, process.env.GIPHY_API_KEY); source = 'giphy'; }
    else if (process.env.TENOR_API_KEY) { items = await tenor(q, process.env.TENOR_API_KEY); source = 'tenor'; }
  } catch {}
  if (!items.length && source === 'noto') items = fallback(q);
  else if (!items.length) { items = fallback(q); source = 'noto'; }
  return NextResponse.json({ source, items }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
export const GET = mon(_GET);
