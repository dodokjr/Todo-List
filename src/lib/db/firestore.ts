import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore, type Query } from 'firebase-admin/firestore';
import type { Store, User, Workspace, Member, Task, Ev, JoinRequest, Message, Contact, DM, Alert, Update } from '../types';
// Firestore (server-side via Admin SDK). Koleksi: users, workspaces, members, tasks, events, requests, messages, contacts, dms, alerts.
function fs() {
  if (!getApps().length) initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') }) });
  return getFirestore();
}
const col = (c: string) => fs().collection(c);
const list = async <T>(q: Query): Promise<T[]> => (await q.get()).docs.map((d) => d.data() as T);
const first = async <T>(q: Query): Promise<T | null> => { const s = await q.limit(1).get(); return s.empty ? null : (s.docs[0].data() as T); };
const get = async <T>(c: string, id: string): Promise<T | null> => { const d = await col(c).doc(id).get(); return d.exists ? (d.data() as T) : null; };
const mid = (w: string, u: string) => `${w}_${u}`;
// Firestore membatasi satu batch maksimal 500 operasi: hapus dalam potongan agar menghapus teman/grup dengan riwayat panjang tidak error
async function wipe(q: Query) {
  const docs = (await q.get()).docs;
  for (let i = 0; i < docs.length; i += 400) { const b = fs().batch(); docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
}
// N dokumen terbaru satu percakapan. Memakai query terindeks (where + orderBy + limit) supaya riwayat panjang tetap cepat;
// bila indeks komposit belum dibuat (Firestore menolak dengan FAILED_PRECONDITION), jatuh ke cara lama: ambil semua lalu urutkan.
async function recent<T extends { createdAt: string }>(c: string, field: string, value: string, limit: number): Promise<T[]> {
  try {
    const docs = (await col(c).where(field, '==', value).orderBy('createdAt', 'desc').limit(limit).get()).docs;
    return docs.map((d) => d.data() as T).reverse();
  } catch (e: any) {
    if (e?.code !== 9 && !/index/i.test(String(e?.message))) throw e;
    return (await list<T>(col(c).where(field, '==', value))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-limit);
  }
}
export const firestoreStore: Store = {
  userByEmail: (e) => first<User>(col('users').where('email', '==', e)),
  userById: (id) => get<User>('users', id),
  userByReset: (t) => first<User>(col('users').where('resetToken', '==', t)),
  createUser: async (u) => { await col('users').doc(u.id).set(u); },
  updateUser: async (id, p) => { await col('users').doc(id).update(p as any); },
  createWorkspace: async (w) => { await col('workspaces').doc(w.id).set(w); },
  workspaceByCode: (c) => first<Workspace>(col('workspaces').where('code', '==', c)),
  workspaceById: (id) => get<Workspace>('workspaces', id),
  listPublicWorkspaces: () => list<Workspace>(col('workspaces').where('visibility', '==', 'public')),
  listWorkspaces: async (uid) => {
    const ms = await list<Member>(col('members').where('userId', '==', uid));
    if (!ms.length) return [];
    const ds = await fs().getAll(...ms.map((m) => col('workspaces').doc(m.workspaceId))); // satu RPC untuk semua folder
    return ds.filter((d) => d.exists).map((d) => d.data() as Workspace);
  },
  updateWorkspace: async (id, p) => { await col('workspaces').doc(id).update(p as any); },
  deleteWorkspace: async (id) => {
    for (const c of ['tasks', 'members', 'events', 'requests', 'messages']) await wipe(col(c).where('workspaceId', '==', id));
    await col('workspaces').doc(id).delete();
  },
  memberRole: async (w, u) => { const m = await get<Member>('members', mid(w, u)); return m ? m.role || 'member' : null; },
  listMembers: (w) => list<Member>(col('members').where('workspaceId', '==', w)),
  setRole: async (w, u, role) => { await col('members').doc(mid(w, u)).update({ role }); },
  removeMember: async (w, u) => { await col('members').doc(mid(w, u)).delete(); },
  addEvent: async (e) => { await col('events').doc(e.id).set(e); },
  updateEvent: async (id, p) => { await col('events').doc(id).update(p as any); },
  deleteEvent: async (id) => { await col('events').doc(id).delete(); },
  listEvents: async (w) => (await list<Ev>(col('events').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  // dua filter "==" tidak butuh indeks komposit
  listEventsByType: async (w, type) => (await list<Ev>(col('events').where('workspaceId', '==', w).where('type', '==', type))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  dueTasks: async (up) => (await list<Task>(col('tasks').where('due', '>=', '2000-01-01').where('due', '<=', up))).filter((t) => t.status !== 'done' && t.reminded !== '1'),
  addMessage: async (m) => { await col('messages').doc(m.id).set(m); },
  listMessages: (w, limit = 100) => recent<Message>('messages', 'workspaceId', w, limit),
  messageById: (id) => get<Message>('messages', id),
  deleteMessage: async (id) => { await col('messages').doc(id).delete(); },
  updateMessage: async (id, p) => { await col('messages').doc(id).update(p as any); },
  createRequest: async (r) => { await col('requests').doc(r.id).set(r); },
  listRequests: async (w) => (await list<JoinRequest>(col('requests').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  requestsByUser: async (u) => (await list<JoinRequest>(col('requests').where('userId', '==', u))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  requestById: (id) => get<JoinRequest>('requests', id),
  deleteRequest: async (id) => { await col('requests').doc(id).delete(); },
  addMember: async (m) => { await col('members').doc(mid(m.workspaceId, m.userId)).set(m); },
  isMember: async (w, u) => (await col('members').doc(mid(w, u)).get()).exists,
  listUsers: () => list<User>(col('users')),
  deleteUser: async (id) => { await col('users').doc(id).delete(); },
  listAllWorkspaces: () => list<Workspace>(col('workspaces')),
  listAllMembers: () => list<Member>(col('members')),
  listAllTasks: () => list<Task>(col('tasks')),
  listAllMessages: () => list<Message>(col('messages')),
  addAlert: async (a) => { await col('alerts').doc(a.id).set(a); },
  listAlerts: async () => (await list<Alert>(col('alerts'))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  deleteAlert: async (id) => { await col('alerts').doc(id).delete(); },
  addUpdate: async (u) => { await col('updates').doc(u.id).set(u); },
  listUpdates: async () => (await list<Update>(col('updates'))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  deleteUpdate: async (id) => { await col('updates').doc(id).delete(); },
  createContact: async (c) => { await col('contacts').doc(c.id).set(c); },
  contactById: (id) => get<Contact>('contacts', id),
  contactsOf: async (u) => { const [a, b] = await Promise.all([list<Contact>(col('contacts').where('userA', '==', u)), list<Contact>(col('contacts').where('userB', '==', u))]); return [...a, ...b]; },
  contactBetween: async (a, b) => (await first<Contact>(col('contacts').where('userA', '==', a).where('userB', '==', b))) || (await first<Contact>(col('contacts').where('userA', '==', b).where('userB', '==', a))),
  updateContact: async (id, p) => { await col('contacts').doc(id).update(p as any); },
  deleteContact: async (id) => { await col('contacts').doc(id).delete(); },
  addDM: async (m) => { await col('dms').doc(m.id).set(m); },
  listDMs: (cid, limit = 100) => recent<DM>('dms', 'contactId', cid, limit),
  dmsOf: async (u) => { const [a, b] = await Promise.all([list<DM>(col('dms').where('from', '==', u)), list<DM>(col('dms').where('to', '==', u))]); return [...a, ...b].sort((x, y) => x.createdAt.localeCompare(y.createdAt)); },
  // Hanya pesan yang lebih baru dari `since` (untuk hitung belum dibaca). Memakai indeks yang sama dengan recent();
  // bila indeks belum ada, jatuh ke cara lama untuk satu percakapan saja.
  listDMsSince: async (cid, since) => {
    try { return await list<DM>(col('dms').where('contactId', '==', cid).where('createdAt', '>', since).orderBy('createdAt', 'desc').limit(100)); }
    catch (e: any) {
      if (e?.code !== 9 && !/index/i.test(String(e?.message))) throw e;
      return (await list<DM>(col('dms').where('contactId', '==', cid))).filter((m) => m.createdAt > since);
    }
  },
  dmById: (id) => get<DM>('dms', id),
  updateDM: async (id, p) => { await col('dms').doc(id).update(p as any); },
  deleteDM: async (id) => { await col('dms').doc(id).delete(); },
  deleteDMsOf: (cid) => wipe(col('dms').where('contactId', '==', cid)),
  listTasks: async (w) => (await list<Task>(col('tasks').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  taskById: (id) => get<Task>('tasks', id),
  createTask: async (t) => { await col('tasks').doc(t.id).set(t); },
  updateTask: async (id, p) => { await col('tasks').doc(id).update(p as any); },
  deleteTask: async (id) => { await col('tasks').doc(id).delete(); },
};

// Akses mentah Firestore untuk sinkronisasi & pengukuran (lib/sync.ts, lib/sysinfo.ts)
export const fsRaw = fs;
