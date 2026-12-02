import { google } from 'googleapis';
import { db } from './db';
import type { Task } from './types';
// Backup data TodoFlow ke Google Spreadsheet (berjalan di server).
// .env yang dibutuhkan:
//   GOOGLE_BACKUP_SHEET_ID = ID spreadsheet tujuan backup (bagian antara /d/ dan /edit pada URL)
//   GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY = service account (sama dengan DB_DRIVER=sheets)
// Spreadsheet tujuan HARUS di-share ke GOOGLE_CLIENT_EMAIL sebagai Editor.
// Backup menimpa isi tab miliknya sendiri (awalan "Folder - " dan "bk_"), tab lain tidak disentuh.
export const backupSheetId = () => process.env.GOOGLE_BACKUP_SHEET_ID || '';
export const backupEnabled = () => !!(backupSheetId() && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
export const backupUrl = () => `https://docs.google.com/spreadsheets/d/${backupSheetId()}/edit`;
const api = () => google.sheets({ version: 'v4', auth: new google.auth.JWT(process.env.GOOGLE_CLIENT_EMAIL, undefined, (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'), ['https://www.googleapis.com/auth/spreadsheets']) });

type Cell = string | number;
const cell = (v: unknown): Cell => { const s = v == null ? '' : String(v); return (/^[=+\-@]/.test(s) ? "'" + s : s).slice(0, 49000); }; // awalan ' mencegah isi dibaca sebagai rumus
const safeTab = (s: string) => s.replace(/[\[\]*?:/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Folder';

// Tulis beberapa tab sekaligus: buat tab bila belum ada, kosongkan, lalu isi ulang
async function writeTabs(tabs: { name: string; rows: Cell[][] }[]) {
  const a = api(); const id = backupSheetId();
  const meta = await a.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties.title' });
  const have = new Set((meta.data.sheets || []).map((s) => s.properties?.title));
  const add = tabs.filter((t) => !have.has(t.name));
  if (add.length) await a.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: add.map((t) => ({ addSheet: { properties: { title: t.name } } })) } });
  await a.spreadsheets.values.batchClear({ spreadsheetId: id, requestBody: { ranges: tabs.map((t) => `'${t.name}'`) } });
  for (const t of tabs) {
    for (let i = 0; i < t.rows.length; i += 2000) { // kirim per 2000 baris agar permintaan tidak terlalu besar
      await a.spreadsheets.values.update({ spreadsheetId: id, range: `'${t.name}'!A${i + 1}`, valueInputOption: 'RAW', requestBody: { values: t.rows.slice(i, i + 2000) } });
    }
  }
}

const TASK_HEAD = ['id', 'judul', 'status', 'prioritas', 'mulai', 'tenggat', 'penanggung_jawab', 'label', 'checklist', 'waktu_fokus_detik', 'ulang', 'tautan', 'dibuat_oleh', 'dibuat'];
const taskRow = (t: Task, nameOf: (u: string) => string): Cell[] => [t.id, t.title, t.status, t.priority, t.start, t.due, t.assignee ? nameOf(t.assignee) : '', (t.labels || '').split(',').join('; '), t.checklist, t.timeSec, t.repeat, t.links || '', nameOf(t.createdBy), t.createdAt].map(cell);

// Backup satu folder (grup / pribadi): satu tab berisi semua tugasnya
export async function backupWorkspace(wid: string) {
  const w = await db.workspaceById(wid); if (!w) throw new Error('Folder tidak ditemukan');
  const [tasks, members] = await Promise.all([db.listTasks(wid), db.listMembers(wid)]);
  const names = new Map<string, string>();
  await Promise.all(members.map(async (m) => { names.set(m.userId, (await db.userById(m.userId))?.name || m.userId); }));
  const nameOf = (u: string) => names.get(u) || u;
  const at = new Date().toISOString();
  const tab = safeTab(`Folder - ${w.name} (${w.id.slice(0, 4)})`);
  await writeTabs([{ name: tab, rows: [[cell(`Backup folder "${w.name}"`), `Waktu: ${at}`, `Jumlah tugas: ${tasks.length}`], [], TASK_HEAD, ...tasks.map((t) => taskRow(t, nameOf))] }]);
  return { tab, count: tasks.length, at };
}

// Backup seluruh database (untuk developer / jadwal harian). Kolom rahasia (hash sandi, token reset) TIDAK ikut disalin.
export async function backupAll() {
  const [users, wss, members, tasks, msgs] = await Promise.all([db.listUsers(), db.listAllWorkspaces(), db.listAllMembers(), db.listAllTasks(), db.listAllMessages()]);
  const toRows = (head: string[], list: any[]): Cell[][] => [head, ...list.map((o) => head.map((h) => cell(o[h])))];
  const at = new Date().toISOString();
  const tabs = [
    { name: 'bk_users', rows: toRows(['id', 'name', 'email', 'lastSeen'], users) },
    { name: 'bk_workspaces', rows: toRows(['id', 'code', 'name', 'type', 'ownerId', 'visibility', 'description'], wss) },
    { name: 'bk_members', rows: toRows(['workspaceId', 'userId', 'role'], members) },
    { name: 'bk_tasks', rows: toRows(['id', 'workspaceId', 'title', 'status', 'priority', 'due', 'start', 'assignee', 'checklist', 'timeSec', 'repeat', 'labels', 'links', 'remind', 'createdBy', 'createdAt'], tasks) },
    { name: 'bk_messages', rows: toRows(['id', 'workspaceId', 'userId', 'text', 'createdAt'], msgs) },
    { name: 'bk_info', rows: [['waktu_backup', 'pengguna', 'folder', 'tugas', 'pesan'], [at, users.length, wss.length, tasks.length, msgs.length]] },
  ];
  await writeTabs(tabs);
  return { at, users: users.length, workspaces: wss.length, tasks: tasks.length, messages: msgs.length };
}
