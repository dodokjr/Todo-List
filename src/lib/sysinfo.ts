import { fsRaw } from './db/firestore';
import { sheetsIo } from './db/sheets';
import { TABLES } from './sync';
import { M } from './monitor';
// Pengukuran storage untuk dashboard developer. Hasil di-cache 5 menit karena mengukur Firestore memakai beberapa bacaan (hitung + contoh 15 dokumen per koleksi).
const g = globalThis as any;
export type Storage = {
  at: number;
  firestore: { ok: boolean; skipped?: string; error?: string; limitMB: number; usedMB: number; tables: { name: string; docs: number; avgBytes: number; mb: number }[] };
  sheets: { ok: boolean; error?: string; limitCells: number; usedCells: number; tables: { name: string; rows: number; cells: number }[] };
  server: { rssMB: number; heapMB: number; uptimeSec: number };
};
const mb = (b: number) => Math.round((b / 1048576) * 100) / 100;
export async function storageInfo(force = false): Promise<Storage> {
  const c: Storage | undefined = g.__stor; if (!force && c && Date.now() - c.at < 300000) return c;
  const fsRes: Storage['firestore'] = { ok: false, limitMB: Number(process.env.FIRESTORE_STORAGE_MB) || 1024, usedMB: 0, tables: [] };
  if (M.fo.active === 'sheets' && process.env.DB_DRIVER !== 'sheets') fsRes.skipped = 'Dilewati: Firestore sedang tidak aktif (mode Sheets).';
  else if (process.env.DB_DRIVER === 'sheets') fsRes.skipped = 'Firestore tidak dipakai (DB_DRIVER=sheets).';
  else {
    try {
      for (const t of TABLES) {
        const col = fsRaw().collection(t); const docs = (await col.count().get()).data().count;
        let avg = 0; if (docs) { const s = (await col.limit(15).get()).docs; avg = Math.round(s.reduce((a, d) => a + JSON.stringify(d.data()).length + t.length + 32, 0) / (s.length || 1)); } // +32 ≈ overhead nama dokumen/indeks
        fsRes.tables.push({ name: t, docs, avgBytes: avg, mb: mb(docs * avg) });
      }
      fsRes.usedMB = Math.round(fsRes.tables.reduce((a, t) => a + t.mb, 0) * 100) / 100; fsRes.ok = true;
    } catch (e: any) { fsRes.error = String(e?.message || e).slice(0, 160); }
  }
  const sh: Storage['sheets'] = { ok: false, limitCells: 10_000_000, usedCells: 0, tables: [] };
  if (process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_CLIENT_EMAIL) {
    try {
      const r = await sheetsIo.api().spreadsheets.values.batchGet({ spreadsheetId: sheetsIo.sid(), ranges: TABLES.map((t) => `${t}!A:A`) });
      (r.data.valueRanges || []).forEach((v, i) => { const rows = Math.max(0, (v.values?.length || 0) - 1); const cells = rows * sheetsIo.cols[TABLES[i]].length; sh.tables.push({ name: TABLES[i], rows, cells }); });
      sh.usedCells = sh.tables.reduce((a, t) => a + t.cells, 0); sh.ok = true;
    } catch (e: any) { sh.error = /not found|Unable to parse range/i.test(String(e?.message)) ? 'Tab database belum ada di spreadsheet. Jalankan sinkronisasi Firestore → Sheets.' : String(e?.message || e).slice(0, 160); }
  } else sh.error = 'Google Sheets belum dikonfigurasi.';
  const m = process.memoryUsage();
  return (g.__stor = { at: Date.now(), firestore: fsRes, sheets: sh, server: { rssMB: Math.round(m.rss / 1048576), heapMB: Math.round(m.heapUsed / 1048576), uptimeSec: Math.round(process.uptime()) } });
}
