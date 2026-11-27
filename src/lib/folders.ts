// Aturan "folder tidak terpakai" (murni, boleh dipakai di server maupun client).
export type FolderRow = {
  id: string; name: string; type: string; code: string; visibility: string; ownerId: string; ownerName: string; ownerExists: boolean;
  members: number; tasks: number; messages: number; lastActivity: string; // ISO tugas/pesan terbaru, '' bila belum ada
};
export const DAY_MS = 864e5;
// Alasan sebuah folder dianggap tidak terpakai. Array kosong = masih terpakai.
// Folder pribadi milik pengguna yang masih ada tidak pernah ditandai.
export function unusedReasons(f: FolderRow, days: number, now = Date.now()): string[] {
  const r: string[] = [];
  if (!f.ownerExists) r.push('Pemilik sudah dihapus');
  if (f.members === 0) r.push('Tanpa anggota');
  if (f.type === 'team') {
    if (f.tasks === 0 && f.messages === 0) r.push('Kosong (tanpa tugas & pesan)');
    else if (f.lastActivity && days > 0 && now - Date.parse(f.lastActivity) > days * DAY_MS) r.push(`Tidak aktif > ${days} hari`);
  }
  return r;
}
