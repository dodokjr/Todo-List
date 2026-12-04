// Klien Gemini (Google AI) lewat REST, tanpa paket tambahan. Atur di .env:
//   GEMINI_API_KEY = kunci dari https://aistudio.google.com/apikey
//   GEMINI_MODEL   = (opsional) nama model; kosong = pakai daftar model gratis di bawah
// Bila model tidak ditemukan (404) atau kuotanya habis (429), dicoba model berikutnya.
import { recordAi } from '@/lib/aiusage';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// Urutan model yang punya tier gratis di Gemini API (per halaman harga Google). Bila satu model 404 atau kuotanya habis (429), dicoba model berikutnya.
const FALLBACKS = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];

export const aiEnabled = () => !!process.env.GEMINI_API_KEY;
export class AiError extends Error { constructor(m: string, public status = 500) { super(m); } }

export type Turn = { role: 'user' | 'model'; text: string };
type Opts = { json?: boolean; temperature?: number; maxTokens?: number; system?: string; history?: Turn[]; feature?: string; user?: string }; // feature & user: untuk monitor token // history: giliran sebelumnya untuk percakapan multi-giliran

export async function gemini(prompt: string, o: Opts = {}): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError('GEMINI_API_KEY belum diatur di server.', 503);
  const models = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : FALLBACKS;
  let last: AiError = new AiError('Gemini tidak merespons.', 502);
  for (const model of models) {
    const start = Date.now();
    const track = (ok: boolean, m: any = {}) => recordAi({
      at: start, model, feature: o.feature || 'lain', user: o.user || 'sistem', ok, ms: Date.now() - start,
      input: m.promptTokenCount || 0, output: m.candidatesTokenCount || 0, think: m.thoughtsTokenCount || 0, total: m.totalTokenCount || 0,
    });
    let tracked = false;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch(`${BASE}/${model}:generateContent`, {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
          contents: [...(o.history || []).map((h) => ({ role: h.role, parts: [{ text: h.text }] })), { role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: o.temperature ?? 0.4, maxOutputTokens: o.maxTokens ?? 2048, ...(o.json ? { responseMimeType: 'application/json' } : {}) },
        }),
      }).finally(() => clearTimeout(to));
      if (r.status === 404 || r.status === 429) { tracked = true; await track(false); }
      if (r.status === 404 && models.length > 1) { last = new AiError(`Model ${model} tidak tersedia.`, 502); continue; }
      if (r.status === 429 && models.length > 1) { last = new AiError('Kuota Gemini habis, coba lagi nanti.', 429); continue; }
      const d: any = await r.json().catch(() => ({}));
      if (!r.ok) throw new AiError(r.status === 429 ? 'Kuota Gemini habis, coba lagi nanti.' : d?.error?.message || `Gemini error ${r.status}`, r.status === 429 ? 429 : 502);
      const answered = !!d?.candidates?.[0]?.content?.parts?.some((p: any) => p?.text?.trim());
      // dicatat juga saat jawabannya kosong, karena token tetap terpakai
      if (!tracked) { tracked = true; await track(r.ok && answered, d?.usageMetadata); }
      const text = (d?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || '').join('').trim();
      if (!text) throw new AiError('Gemini tidak memberi jawaban (mungkin diblokir filter keamanan).', 502);
      return text;
    } catch (e: any) {
      if (!tracked) await track(false); // waktu habis atau jaringan putus
      if (e instanceof AiError) { if ((e.status !== 502 && e.status !== 429) || models.length === 1) throw e; last = e; continue; }
      last = new AiError(e?.name === 'AbortError' ? 'Gemini terlalu lama menjawab.' : 'Tidak bisa menghubungi Gemini.', 504);
    }
  }
  throw last;
}

// Ambil objek/array JSON dari jawaban model (menoleransi pagar ```json)
export function parseJson<T>(s: string): T | null {
  const t = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(t) as T; } catch {}
  const m = t.match(/[\[{][\s\S]*[\]}]/); if (!m) return null;
  try { return JSON.parse(m[0]) as T; } catch { return null; }
}
