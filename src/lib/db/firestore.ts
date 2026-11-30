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
    const ds = await Promise.all(ms.map((m) => col('workspaces').doc(m.workspaceId).get()));
    return ds.filter((d) => d.exists).map((d) => d.data() as Workspace);
  },
  updateWorkspace: async (id, p) => { await col('workspaces').doc(id).update(p as any); },
  deleteWorkspace: async (id) => {
    const b = fs().batch();
    for (const c of ['tasks', 'members', 'events', 'requests', 'messages']) (await col(c).where('workspaceId', '==', id).get()).docs.forEach((d) => b.delete(d.ref));
    b.delete(col('workspaces').doc(id)); await b.commit();
  },
  memberRole: async (w, u) => { const m = await get<Member>('members', mid(w, u)); return m ? m.role || 'member' : null; },
  listMembers: (w) => list<Member>(col('members').where('workspaceId', '==', w)),
  setRole: async (w, u, role) => { await col('members').doc(mid(w, u)).update({ role }); },
  removeMember: async (w, u) => { await col('members').doc(mid(w, u)).delete(); },
  addEvent: async (e) => { await col('events').doc(e.id).set(e); },
  deleteEvent: async (id) => { await col('events').doc(id).delete(); },
  listEvents: async (w) => (await list<Ev>(col('events').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  dueTasks: async (up) => (await list<Task>(col('tasks').where('due', '>=', '2000-01-01').where('due', '<=', up))).filter((t) => t.status !== 'done' && t.reminded !== '1'),
  addMessage: async (m) => { await col('messages').doc(m.id).set(m); },
  listMessages: async (w, limit = 100) => (await list<Message>(col('messages').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-limit),
  messageById: (id) => get<Message>('messages', id),
  deleteMessage: async (id) => { await col('messages').doc(id).delete(); },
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
  listDMs: async (cid, limit = 100) => (await list<DM>(col('dms').where('contactId', '==', cid))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-limit),
  dmsOf: async (u) => { const [a, b] = await Promise.all([list<DM>(col('dms').where('from', '==', u)), list<DM>(col('dms').where('to', '==', u))]); return [...a, ...b].sort((x, y) => x.createdAt.localeCompare(y.createdAt)); },
  dmById: (id) => get<DM>('dms', id),
  deleteDM: async (id) => { await col('dms').doc(id).delete(); },
  deleteDMsOf: async (cid) => { const b = fs().batch(); (await col('dms').where('contactId', '==', cid).get()).docs.forEach((d) => b.delete(d.ref)); await b.commit(); },
  listTasks: async (w) => (await list<Task>(col('tasks').where('workspaceId', '==', w))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  taskById: (id) => get<Task>('tasks', id),
  createTask: async (t) => { await col('tasks').doc(t.id).set(t); },
  updateTask: async (id, p) => { await col('tasks').doc(id).update(p as any); },
  deleteTask: async (id) => { await col('tasks').doc(id).delete(); },
};
