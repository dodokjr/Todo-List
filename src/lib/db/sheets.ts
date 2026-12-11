import { google } from 'googleapis';
import type { Store, User, Workspace, Member, Task, Ev, JoinRequest, Message, Contact, DM, Alert, Update } from '../types';
// Buat 11 tab di Spreadsheet (tab baru: requests, messages, contacts, dms, alerts, updates; kolom baru users: lastSeen) dengan header baris 1 persis seperti di bawah.
const cols: Record<string, string[]> = {
  users: ['id', 'name', 'email', 'passwordHash', 'resetToken', 'resetExp', 'lastSeen', 'sessionVer', 'pendingEmail', 'emailToken', 'emailExp'], // lastSeen & sessionVer: header kolom G dan H di tab users; pendingEmail, emailToken, emailExp: tambah 3 header baru di kolom I, J, K
  workspaces: ['id', 'code', 'name', 'type', 'ownerId', 'visibility', 'description', 'settings'], // settings: kolom H; visibility & description: tambah 2 kolom baru di tab workspaces
  members: ['workspaceId', 'userId', 'role'],
  tasks: ['id', 'workspaceId', 'title', 'status', 'priority', 'due', 'createdBy', 'createdAt', 'assignee', 'start', 'checklist', 'timeSec', 'timerStart', 'repeat', 'reminded', 'labels', 'links', 'remind'], // labels, links, remind: tambah 3 header baru di kolom P, Q, R tab tasks
  events: ['id', 'workspaceId', 'taskId', 'userId', 'type', 'text', 'data', 'createdAt'],
  messages: ['id', 'workspaceId', 'userId', 'text', 'createdAt', 'reacts', 'replyTo'], // reacts, replyTo: tambah 2 header baru di kolom F, G tab messages; // tab baru: chat grup
  requests: ['id', 'workspaceId', 'userId', 'createdAt'], // tab baru: permintaan gabung grup privat
  contacts: ['id', 'userA', 'userB', 'status', 'createdAt', 'seenA', 'seenB'], // tab baru: teman (tambah lewat ID pengguna)
  dms: ['id', 'contactId', 'from', 'to', 'text', 'createdAt', 'reacts', 'replyTo'], // tab baru: chat pribadi; reacts, replyTo: tambah 2 header baru di kolom G, H tab dms
  alerts: ['id', 'kind', 'title', 'message', 'target', 'daily', 'createdAt', 'expiresAt'], // tab baru: alert dari developer
  updates: ['id', 'version', 'title', 'items', 'createdAt'], // tab baru: catatan pembaruan (changelog) dari developer
};
const SID = () => process.env.GOOGLE_SHEET_ID!;
const api = () => google.sheets({ version: 'v4', auth: new google.auth.JWT(process.env.GOOGLE_CLIENT_EMAIL, undefined, (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'), ['https://www.googleapis.com/auth/spreadsheets']) });
async function all<T>(tab: string): Promise<T[]> {
  const r = await api().spreadsheets.values.get({ spreadsheetId: SID(), range: `${tab}!A2:Z` });
  return (r.data.values || []).map((v) => Object.fromEntries(cols[tab].map((c, i) => [c, v[i] ?? '']))) as T[];
}
const row = (tab: string, o: any) => [cols[tab].map((c) => o[c] ?? '')];
const add = async (tab: string, o: any) => { await api().spreadsheets.values.append({ spreadsheetId: SID(), range: `${tab}!A1`, valueInputOption: 'RAW', requestBody: { values: row(tab, o) } }); };
type Row = Record<string, string>;
async function upd(tab: string, match: (r: Row) => boolean, p: any) {
  const rs = await all<Row>(tab); const i = rs.findIndex(match); if (i < 0) return;
  await api().spreadsheets.values.update({ spreadsheetId: SID(), range: `${tab}!A${i + 2}`, valueInputOption: 'RAW', requestBody: { values: row(tab, { ...rs[i], ...p }) } });
}
async function del(tab: string, match: (r: Row) => boolean) {
  const a = api(); const rs = await all<Row>(tab);
  const idx = rs.map((r, i) => (match(r) ? i : -1)).filter((i) => i >= 0).reverse(); if (!idx.length) return;
  const m = await a.spreadsheets.get({ spreadsheetId: SID() });
  const sheetId = m.data.sheets!.find((s) => s.properties!.title === tab)!.properties!.sheetId;
  await a.spreadsheets.batchUpdate({ spreadsheetId: SID(), requestBody: { requests: idx.map((i) => ({ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: i + 1, endIndex: i + 2 } } })) } });
}
const byId = (id: string) => (r: Row) => r.id === id;
const find = async <T>(tab: string, f: (x: T) => boolean) => (await all<T>(tab)).find(f) || null;
export const sheetsStore: Store = {
  userByEmail: (e) => find<User>('users', (u) => u.email === e),
  userById: (id) => find<User>('users', (u) => u.id === id),
  userByReset: (t) => find<User>('users', (u) => u.resetToken === t),
  createUser: (u) => add('users', u), updateUser: (id, p) => upd('users', byId(id), p),
  createWorkspace: (w) => add('workspaces', w),
  workspaceByCode: (c) => find<Workspace>('workspaces', (w) => w.code === c),
  workspaceById: (id) => find<Workspace>('workspaces', (w) => w.id === id),
  listPublicWorkspaces: async () => (await all<Workspace>('workspaces')).filter((w) => w.type === 'team' && w.visibility === 'public'),
  listWorkspaces: async (uid) => {
    const ids = (await all<Member>('members')).filter((m) => m.userId === uid).map((m) => m.workspaceId);
    return (await all<Workspace>('workspaces')).filter((w) => ids.includes(w.id));
  },
  updateWorkspace: (id, p) => upd('workspaces', byId(id), p),
  deleteWorkspace: async (id) => { await del('tasks', (r) => r.workspaceId === id); await del('events', (r) => r.workspaceId === id); await del('requests', (r) => r.workspaceId === id); await del('messages', (r) => r.workspaceId === id); await del('members', (r) => r.workspaceId === id); await del('workspaces', byId(id)); },
  memberRole: async (w, u) => { const m = (await all<Member>('members')).find((m) => m.workspaceId === w && m.userId === u); return m ? m.role || 'member' : null; },
  listMembers: async (w) => (await all<Member>('members')).filter((m) => m.workspaceId === w).map((m) => ({ ...m, role: m.role || 'member' })),
  setRole: (w, u, role) => upd('members', (r) => r.workspaceId === w && r.userId === u, { role }),
  removeMember: (w, u) => del('members', (r) => r.workspaceId === w && r.userId === u),
  addMessage: (m) => add('messages', m),
  listMessages: async (w, limit = 100) => (await all<Message>('messages')).filter((m) => m.workspaceId === w).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-limit),
  messageById: (id) => find<Message>('messages', (m) => m.id === id),
  deleteMessage: (id) => del('messages', byId(id)),
  updateMessage: (id, p) => upd('messages', byId(id), p),
  createRequest: (r) => add('requests', r),
  listRequests: async (w) => (await all<JoinRequest>('requests')).filter((r) => r.workspaceId === w),
  requestsByUser: async (u) => (await all<JoinRequest>('requests')).filter((r) => r.userId === u),
  requestById: (id) => find<JoinRequest>('requests', (r) => r.id === id),
  deleteRequest: (id) => del('requests', byId(id)),
  addMember: (m) => add('members', m),
  addEvent: (e) => add('events', e), updateEvent: (id, p) => upd('events', byId(id), p), deleteEvent: (id) => del('events', byId(id)),
  listEvents: async (w) => (await all<Ev>('events')).filter((e) => e.workspaceId === w),
  dueTasks: async (up) => (await all<Task>('tasks')).filter((t) => t.due && t.due <= up && t.status !== 'done' && t.reminded !== '1'),
  listEventsByType: async (w, type) => (await all<Ev>('events')).filter((e) => e.workspaceId === w && e.type === type),
  listDMsSince: async (cid, since) => (await all<DM>('dms')).filter((m) => m.contactId === cid && m.createdAt > since),
  listUsers: () => all<User>('users'), deleteUser: (id) => del('users', byId(id)),
  listAllWorkspaces: () => all<Workspace>('workspaces'), listAllMembers: () => all<Member>('members'), listAllTasks: () => all<Task>('tasks'), listAllMessages: () => all<Message>('messages'),
  addAlert: (a) => add('alerts', a), listAlerts: async () => (await all<Alert>('alerts')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), deleteAlert: (id) => del('alerts', byId(id)),
  addUpdate: (u) => add('updates', u), listUpdates: async () => (await all<Update>('updates')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), deleteUpdate: (id) => del('updates', byId(id)),
  createContact: (c) => add('contacts', c), contactById: (id) => find<Contact>('contacts', (c) => c.id === id),
  contactsOf: async (u) => (await all<Contact>('contacts')).filter((c) => c.userA === u || c.userB === u),
  contactBetween: (a, b) => find<Contact>('contacts', (c) => (c.userA === a && c.userB === b) || (c.userA === b && c.userB === a)),
  updateContact: (id, p) => upd('contacts', byId(id), p), deleteContact: (id) => del('contacts', byId(id)),
  addDM: (m) => add('dms', m), listDMs: async (cid, limit = 100) => (await all<DM>('dms')).filter((m) => m.contactId === cid).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-limit),
  dmsOf: async (u) => (await all<DM>('dms')).filter((m) => m.from === u || m.to === u).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  dmById: (id) => find<DM>('dms', (m) => m.id === id), updateDM: (id, p) => upd('dms', byId(id), p), deleteDM: (id) => del('dms', byId(id)), deleteDMsOf: (cid) => del('dms', (r) => r.contactId === cid),
  isMember: async (w, u) => (await all<Member>('members')).some((m) => m.workspaceId === w && m.userId === u),
  listTasks: async (w) => (await all<Task>('tasks')).filter((t) => t.workspaceId === w),
  taskById: (id) => find<Task>('tasks', (t) => t.id === id),
  createTask: (t) => add('tasks', t), updateTask: (id, p) => upd('tasks', byId(id), p), deleteTask: (id) => del('tasks', byId(id)),
};

// Dipakai lib/sync.ts dan lib/sysinfo.ts (penyalinan data & pengukuran storage)
export const sheetsIo = { cols, api, sid: SID, all: all as <T>(tab: string) => Promise<T[]> };
