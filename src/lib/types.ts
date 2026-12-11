export type User = { id: string; name: string; email: string; passwordHash: string; resetToken?: string | null; resetExp?: number | string | null; lastSeen?: string; sessionVer?: number | string; pendingEmail?: string; emailToken?: string; emailExp?: number | string | null }; // lastSeen: ISO waktu terakhir online (ditulis saat offline); pendingEmail/emailToken/emailExp: ganti email yang menunggu klik tautan aktivasi (emailToken = hash)
export type Workspace = { id: string; code: string; name: string; type: 'personal' | 'team' | string; ownerId: string; visibility?: 'public' | 'private' | string; description?: string; settings?: string }; // settings: JSON, lihat lib/wsettings.ts
export type Role = 'admin' | 'member';
export type Member = { workspaceId: string; userId: string; role: Role | string };
export type JoinRequest = { id: string; workspaceId: string; userId: string; createdAt: string }; // permintaan bergabung ke grup privat (menunggu persetujuan admin)
export type Message = { id: string; workspaceId: string; userId: string; text: string; createdAt: string; reacts?: string; replyTo?: string }; // reacts: JSON {emoji: [userId]}; replyTo: id pesan yang dibalas // pesan chat grup
// Pertemanan lewat ID pengguna. userA = pengirim permintaan, userB = penerima. status: pending | accepted.
// seenA/seenB: ISO waktu terakhir tiap pihak membuka percakapan (dipakai untuk hitung pesan belum dibaca).
export type Contact = { id: string; userA: string; userB: string; status: 'pending' | 'accepted' | string; createdAt: string; seenA: string; seenB: string };
export type DM = { id: string; contactId: string; from: string; to: string; text: string; createdAt: string; reacts?: string; replyTo?: string }; // reacts: JSON {emoji: [userId]}; replyTo: id pesan yang dibalas; // pesan pribadi antar teman
// Alert dari developer. kind: birthday | sleep | info. target: 'all' atau id pengguna.
// daily: '' = sekali kirim; 'HH:MM' = muncul setiap hari pada jam itu (waktu perangkat penerima) sampai dihapus.
// Catatan pembaruan (changelog) dari developer. items: satu perubahan per baris, format "tipe|teks" (tipe: baru | perbaikan | ubah).
export type Update = { id: string; version: string; title: string; items: string; createdAt: string };
export type Alert = { id: string; kind: 'birthday' | 'sleep' | 'info' | string; title: string; message: string; target: string; daily: string; createdAt: string; expiresAt: string };
export type Task = { id: string; workspaceId: string; title: string; status: string; priority: string; due: string; assignee: string; start: string; checklist: string; timeSec: string; timerStart: string; repeat: string; reminded: string; createdBy: string; createdAt: string; labels?: string; links?: string; remind?: string }; // labels: dipisah koma; links: JSON [{t,u}]; remind: hari sebelum tenggat ('' = bawaan)
export type Ev = { id: string; workspaceId: string; taskId: string; userId: string; type: string; text: string; data: string; createdAt: string }; // type: comment | activity | time | template | goal | habit | habitlog | dep | note
export interface Store {
  addEvent(e: Ev): Promise<void>; updateEvent(id: string, p: Partial<Ev>): Promise<void>; listEvents(wid: string): Promise<Ev[]>; listEventsByType(wid: string, type: string): Promise<Ev[]>; deleteEvent(id: string): Promise<void>; dueTasks(upTo: string): Promise<Task[]>;
  userByEmail(e: string): Promise<User | null>; userById(id: string): Promise<User | null>; userByReset(t: string): Promise<User | null>;
  createUser(u: User): Promise<void>; updateUser(id: string, p: Partial<User>): Promise<void>;
  createWorkspace(w: Workspace): Promise<void>; workspaceByCode(c: string): Promise<Workspace | null>; workspaceById(id: string): Promise<Workspace | null>; listPublicWorkspaces(): Promise<Workspace[]>; listWorkspaces(uid: string): Promise<Workspace[]>;
  updateWorkspace(id: string, p: Partial<Workspace>): Promise<void>; deleteWorkspace(id: string): Promise<void>;
  memberRole(wid: string, uid: string): Promise<string | null>; listMembers(wid: string): Promise<Member[]>;
  setRole(wid: string, uid: string, role: string): Promise<void>; removeMember(wid: string, uid: string): Promise<void>;
  addMessage(m: Message): Promise<void>; listMessages(wid: string, limit?: number): Promise<Message[]>; messageById(id: string): Promise<Message | null>; deleteMessage(id: string): Promise<void>; updateMessage(id: string, p: Partial<Message>): Promise<void>;
  createRequest(r: JoinRequest): Promise<void>; listRequests(wid: string): Promise<JoinRequest[]>; requestsByUser(uid: string): Promise<JoinRequest[]>; requestById(id: string): Promise<JoinRequest | null>; deleteRequest(id: string): Promise<void>;
  addMember(m: Member): Promise<void>; isMember(wid: string, uid: string): Promise<boolean>;
  // ---- dashboard developer ----
  listUsers(): Promise<User[]>; deleteUser(id: string): Promise<void>;
  listAllWorkspaces(): Promise<Workspace[]>; listAllMembers(): Promise<Member[]>; listAllTasks(): Promise<Task[]>; listAllMessages(): Promise<Message[]>;
  addAlert(a: Alert): Promise<void>; listAlerts(): Promise<Alert[]>; deleteAlert(id: string): Promise<void>;
  addUpdate(u: Update): Promise<void>; listUpdates(): Promise<Update[]>; deleteUpdate(id: string): Promise<void>;
  // ---- teman & chat pribadi ----
  createContact(c: Contact): Promise<void>; contactById(id: string): Promise<Contact | null>; contactsOf(uid: string): Promise<Contact[]>; contactBetween(a: string, b: string): Promise<Contact | null>;
  updateContact(id: string, p: Partial<Contact>): Promise<void>; deleteContact(id: string): Promise<void>;
  addDM(m: DM): Promise<void>; listDMs(contactId: string, limit?: number): Promise<DM[]>; dmsOf(uid: string): Promise<DM[]>; listDMsSince(contactId: string, since: string): Promise<DM[]>; dmById(id: string): Promise<DM | null>; updateDM(id: string, p: Partial<DM>): Promise<void>; deleteDM(id: string): Promise<void>; deleteDMsOf(contactId: string): Promise<void>;
  listTasks(wid: string): Promise<Task[]>; taskById(id: string): Promise<Task | null>;
  createTask(t: Task): Promise<void>; updateTask(id: string, p: Partial<Task>): Promise<void>; deleteTask(id: string): Promise<void>;
}
