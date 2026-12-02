import { fsRaw } from './db/firestore';
import { sheetsIo } from './db/sheets';
import { M, event } from './monitor';
// Sinkronisasi dua arah antara Firestore dan tab database di Google Spreadsheet (GOOGLE_SHEET_ID), supaya Sheets siap dipakai saat failover.
//  - firestoreToSheets: salin semua dokumen ke tab (menimpa isi baris data; baris 1 = header dipertahankan). Memakai bacaan Firestore sebanyak jumlah dokumen!
//  - sheetsToFirestore: setelah failover, kirim data yang ditulis selama Sheets aktif kembali ke Firestore (upsert; baris yang dihapus di Sheets TIDAK menghapus dokumen).
export const TABLES = ['users', 'workspaces', 'members', 'tasks', 'events', 'messages', 'requests', 'contacts', 'dms', 'alerts', 'updates'];
const cell = (v: unknown) => (v == null ? '' : String(v)).slice(0, 49000);
const colLetter = (n: number) => String.fromCharCode(64 + n);

async function ensureTabs() {
  const a = sheetsIo.api(); const id = sheetsIo.sid();
  const meta = await a.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties.title' });
  const have = new Set((meta.data.sheets || []).map((s) => s.properties?.title));
  const miss = TABLES.filter((t) => !have.has(t));
  if (miss.length) {
    await a.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: miss.map((t) => ({ addSheet: { properties: { title: t } } })) } });
  }
  // header baris 1 selalu disamakan dengan skema
  await a.spreadsheets.values.batchUpdate({ spreadsheetId: id, requestBody: { valueInputOption: 'RAW', data: TABLES.map((t) => ({ range: `${t}!A1:${colLetter(sheetsIo.cols[t].length)}1`, values: [sheetsIo.cols[t]] })) } });
}
async function log(dir: string, counts: Record<string, number>) {
  const at = new Date().toISOString(); M.fo.lastSync = `${at} (${dir})`;
  try {
    const a = sheetsIo.api(); const id = sheetsIo.sid();
    const meta = await a.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties.title' });
    if (!(meta.data.sheets || []).some((s) => s.properties?.title === 'sync_log')) await a.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ addSheet: { properties: { title: 'sync_log' } } }] } });
    await a.spreadsheets.values.append({ spreadsheetId: id, range: 'sync_log!A1', valueInputOption: 'RAW', requestBody: { values: [[at, dir, JSON.stringify(counts)]] } });
  } catch { /* log opsional */ }
}
export async function lastSyncFromSheet(): Promise<string> {
  try {
    const r = await sheetsIo.api().spreadsheets.values.get({ spreadsheetId: sheetsIo.sid(), range: 'sync_log!A:B' });
    const v = r.data.values || []; const l = v[v.length - 1]; return l ? `${l[0]} (${l[1]})` : '';
  } catch { return ''; }
}

export async function firestoreToSheets() {
  if (M.fo.active === 'sheets') throw new Error('Sheets sedang menjadi database aktif; menimpa Sheets dengan data Firestore akan menghapus data terbaru.');
  await ensureTabs(); const a = sheetsIo.api(); const id = sheetsIo.sid(); const counts: Record<string, number> = {};
  for (const t of TABLES) {
    const docs = (await fsRaw().collection(t).get()).docs.map((d) => d.data() as any);
    const cols = sheetsIo.cols[t]; const rows = docs.map((o) => cols.map((c) => cell(o[c])));
    await a.spreadsheets.values.clear({ spreadsheetId: id, range: `${t}!A2:Z` });
    for (let i = 0; i < rows.length; i += 2000) await a.spreadsheets.values.update({ spreadsheetId: id, range: `${t}!A${i + 2}`, valueInputOption: 'RAW', requestBody: { values: rows.slice(i, i + 2000) } });
    counts[t] = rows.length;
  }
  await log('firestore→sheets', counts); event('sync', `Firestore → Sheets selesai (${Object.values(counts).reduce((x, y) => x + y, 0)} baris)`);
  return counts;
}

export async function sheetsToFirestore() {
  const counts: Record<string, number> = {};
  for (const t of TABLES) {
    const rows = (await sheetsIo.all<Record<string, string>>(t)).filter((r) => (t === 'members' ? r.workspaceId && r.userId : r.id));
    for (let i = 0; i < rows.length; i += 400) {
      const b = fsRaw().batch();
      for (const r of rows.slice(i, i + 400)) {
        const o: Record<string, any> = { ...r };
        if (t === 'users') { o.resetToken = r.resetToken || null; o.resetExp = r.resetExp ? (Number.isNaN(Number(r.resetExp)) ? r.resetExp : Number(r.resetExp)) : null; }
        b.set(fsRaw().collection(t).doc(t === 'members' ? `${r.workspaceId}_${r.userId}` : r.id), o);
      }
      await b.commit();
    }
    counts[t] = rows.length;
  }
  await log('sheets→firestore', counts); M.fo.dirty = false; event('sync', `Sheets → Firestore selesai (${Object.values(counts).reduce((x, y) => x + y, 0)} dokumen)`);
  return counts;
}
